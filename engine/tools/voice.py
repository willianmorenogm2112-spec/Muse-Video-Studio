#!/usr/bin/env python3
"""voice.py — gera a locução (TTS), corta pausas longas e (opcional) ajusta para a duração-alvo.

    python tools/voice.py roteiro.txt --provider edge --voice pt-BR-AntonioNeural --out projects/x/voice.wav
    python tools/voice.py roteiro.txt --provider elevenlabs --voice <VOICE_ID> --out projects/x/voice.wav
    python tools/voice.py roteiro.txt --provider kokoro --voice pm_alex --out projects/x/voice.wav
    opções: --target 60   (ajusta o tempo com atempo, 0.85–1.25 recomendado)   --pause-max 0.24 --pause-to 0.16

Provedores:
  edge        GRÁTIS, sem chave.            pip install edge-tts          vozes pt-BR: pt-BR-AntonioNeural, pt-BR-FranciscaNeural, pt-BR-ThalitaMultilingualNeural
  elevenlabs  pago, qualidade máxima.       defina ELEVENLABS_API_KEY no .env/ambiente (NUNCA cole a chave no prompt)
  kokoro      grátis, 100% local.           pip install kokoro soundfile   (lang 'p' = pt-BR; vozes pf_dora, pm_alex, pm_santa)

Depois rode tools/align.py para obter o timestamp de cada palavra e ancorar cortes/placas/efeitos nelas.
Precisa de ffmpeg no PATH. As pausas são encurtadas com numpy (silêncios > pause-max viram pause-to).
"""
import argparse, asyncio, json, os, subprocess, sys, tempfile, urllib.request, wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phonetic_dictionary import apply_phonetics, find_unexpanded_tokens


def trim_silence_edges(seg, ws=None, sr=44100, db_thresh=-42.0, min_lead_ms=18, min_tail_ms=28):
    """Remove silêncio morto nas pontas de um trecho de voz sem cortar consoantes ou timestamps."""
    seg = np.asarray(seg, dtype=np.float32)
    n = len(seg)
    if n < max(64, int(0.06 * sr)):
        return seg, list(ws or [])
    peak = float(np.max(np.abs(seg)))
    if peak < 1e-6:
        return seg, list(ws or [])
    thr = max(10.0 ** (db_thresh / 20.0), peak * 0.015)
    win = max(1, int(0.004 * sr))
    n_blocks = n // win
    if n_blocks > 0:
        blk = np.max(np.abs(seg[:n_blocks * win].reshape(n_blocks, win)), axis=1)
        active = np.where(blk >= thr)[0]
    else:
        active = np.where(np.abs(seg) >= thr)[0]
        win = 1
    if len(active) == 0:
        return seg, list(ws or [])

    lead_s = int(min_lead_ms * sr / 1000.0)
    tail_s = int(min_tail_ms * sr / 1000.0)
    idx0 = max(0, int(active[0]) * win - lead_s)
    idx1 = min(n, (int(active[-1]) + 1) * win + tail_s)

    if ws:
        w_min = min(float(w.get("start", 0.0)) for w in ws)
        w_max = max(float(w.get("end", 0.0)) for w in ws)
        idx0 = min(idx0, max(0, int((w_min - 0.025) * sr)))
        idx1 = max(idx1, min(n, int((w_max + 0.035) * sr)))

    if idx1 - idx0 < max(32, int(0.04 * sr)):
        return seg, list(ws or [])

    trimmed = seg[idx0:idx1].copy()
    fi = min(len(trimmed) // 4, max(1, int(0.004 * sr)))
    fo = min(len(trimmed) // 4, max(1, int(0.006 * sr)))
    if fi > 1:
        trimmed[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    if fo > 1:
        trimmed[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)

    shift = idx0 / float(sr)
    new_dur = len(trimmed) / float(sr)
    new_ws = []
    for w in (ws or []):
        nw = dict(w)
        nw["start"] = round(max(0.0, float(w["start"]) - shift), 3)
        nw["end"] = round(min(new_dur, max(nw["start"] + 0.01, float(w["end"]) - shift)), 3)
        new_ws.append(nw)
    return trimmed, new_ws


def apply_speed_atempo(seg, ws=None, sr=44100, speed=1.0):
    """Aplica modificador de ritmo/energia (ex: 1.06-1.10 em tensão) via FFmpeg atempo preservando pitch."""
    seg = np.asarray(seg, dtype=np.float32)
    if speed is None or abs(float(speed) - 1.0) < 0.005 or len(seg) < int(0.04 * sr):
        return seg, list(ws or [])
    k = max(0.75, min(1.45, float(speed)))
    old_n = len(seg)
    with tempfile.TemporaryDirectory() as tmpd:
        inp = os.path.join(tmpd, "in.wav")
        outp = os.path.join(tmpd, "out.wav")
        pcm = np.clip(seg * 32767.0, -32768, 32767).astype(np.int16)
        with wave.open(inp, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(pcm.tobytes())
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", inp, "-filter:a", f"atempo={k:.4f}", "-ar", str(sr), "-ac", "1", outp],
            check=True,
        )
        with wave.open(outp, "rb") as rf:
            raw = np.frombuffer(rf.readframes(rf.getnframes()), dtype=np.int16).astype(np.float32) / 32767.0
    ratio = len(raw) / float(max(1, old_n))
    new_dur = len(raw) / float(sr)
    new_ws = []
    for w in (ws or []):
        nw = dict(w)
        nw["start"] = round(max(0.0, float(w["start"]) * ratio), 3)
        nw["end"] = round(min(new_dur, max(nw["start"] + 0.01, float(w["end"]) * ratio)), 3)
        new_ws.append(nw)
    return raw, new_ws


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def tts_edge(text, voice, out):
    import edge_tts
    async def run():
        await edge_tts.Communicate(text, voice or "pt-BR-AntonioNeural", rate="+0%").save(out)
    asyncio.run(run())


def tts_elevenlabs(text, voice, out):
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:
        env = os.path.join(os.getcwd(), ".env")
        if os.path.exists(env):
            for line in open(env, encoding="utf-8"):
                if line.startswith("ELEVENLABS_API_KEY="):
                    key = line.split("=", 1)[1].strip().strip('"')
    if not key:
        sys.exit("Defina ELEVENLABS_API_KEY no ambiente ou em .env")
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128",
        data=json.dumps({"text": text, "model_id": "eleven_multilingual_v2"}).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req) as r, open(out, "wb") as f:
        f.write(r.read())


def tts_kokoro(text, voice, out):
    import soundfile as sf
    from kokoro import KPipeline
    pipe = KPipeline(lang_code="p")
    chunks = [np.asarray(a) for _, _, a in pipe(text, voice=voice or "pm_alex")]
    sf.write(out, np.concatenate(chunks), 24000)


def shorten_pauses(wav_in, wav_out, pause_max=0.24, pause_to=0.16, thr_db=-42):
    with wave.open(wav_in, "rb") as w:
        sr, n = w.getframerate(), w.getnframes()
        y = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768
    hop = int(sr * 0.01)
    rms = np.array([np.sqrt(np.mean(y[i:i + hop] ** 2) + 1e-12) for i in range(0, len(y) - hop, hop)])
    silent = 20 * np.log10(rms + 1e-12) < thr_db
    out, i = [], 0
    while i < len(silent):
        j = i
        while j < len(silent) and silent[j] == silent[i]:
            j += 1
        seg = y[i * hop:j * hop]
        if silent[i] and (j - i) * 0.01 > pause_max and i > 0 and j < len(silent):
            seg = seg[: int(pause_to * sr)]
        out.append(seg)
        i = j
    z = np.concatenate(out)
    with wave.open(wav_out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(z, -1, 1) * 32767).astype(np.int16).tobytes())
    return len(z) / sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--provider", default="edge", choices=["edge", "elevenlabs", "kokoro"])
    ap.add_argument("--voice", default=None)
    ap.add_argument("--out", default="voice.wav")
    ap.add_argument("--target", type=float, default=None)
    ap.add_argument("--pause-max", type=float, default=0.24)
    ap.add_argument("--pause-to", type=float, default=0.16)
    ap.add_argument("--no-phonetics", action="store_true", help="Desativa dicionário fonético pré-TTS")
    a = ap.parse_args()
    raw_text = open(a.script, encoding="utf-8").read().strip()
    if a.no_phonetics:
        text = raw_text
        unexpanded = []
    else:
        text = apply_phonetics(raw_text)
        unexpanded = find_unexpanded_tokens(text)
    meta_out = os.path.abspath(a.out) + ".phonetics.json"
    os.makedirs(os.path.dirname(meta_out), exist_ok=True)
    with open(meta_out, "w", encoding="utf-8") as mf:
        json.dump({
            "phoneticsApplied": (not a.no_phonetics),
            "originalText": raw_text,
            "ttsText": text,
            "changed": text != raw_text,
            "unexpandedTokens": unexpanded,
        }, mf, ensure_ascii=False, indent=2)
    tmpd = tempfile.mkdtemp()
    raw = os.path.join(tmpd, "raw.mp3" if a.provider != "kokoro" else "raw.wav")
    {"edge": tts_edge, "elevenlabs": tts_elevenlabs, "kokoro": tts_kokoro}[a.provider](text, a.voice, raw)
    w1 = os.path.join(tmpd, "a.wav")
    ff("-i", raw, "-ac", "1", "-ar", "24000", w1)
    w2 = os.path.join(tmpd, "b.wav")
    dur = shorten_pauses(w1, w2, a.pause_max, a.pause_to)
    final = w2
    if a.target:
        k = max(0.8, min(1.3, dur / a.target))
        final = os.path.join(tmpd, "c.wav")
        ff("-i", w2, "-filter:a", f"atempo={k:.4f}", final)
        print(f"duração {dur:.1f}s -> alvo {a.target}s (atempo {k:.3f}; se k fugir de 0.9–1.15 reescreva o roteiro)")
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    ff("-i", final, "-ar", "44100", a.out)
    print("ok ->", a.out)


if __name__ == "__main__":
    main()
