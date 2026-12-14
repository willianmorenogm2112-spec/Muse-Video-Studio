#!/usr/bin/env python3
"""sync_audio.py — Motor Unificado de Sincronização Acústica (Padrão V6 + Motion Studio).

Suporta:
  A) Áudio único exportado do Google TTS 3.8 Flash (single ou dual-speaker):
     python tools/sync_audio.py projects/meu-video/voice.wav --out projects/meu-video --lang pt --fps 60

  B) Dois arquivos separados (Charon + Puck) + roteiro em JSON:
     python tools/sync_audio.py --narr charon.wav --bugui puck.wav --script script.json --out projects/meu-video

Saídas automáticas (prontas para <script src> em file://):
  - voice.wav           (PCM 16-bit mono 48kHz padronizado)
  - words.json / words.js (window.WORDS = [{w, raw, start, end, sp, turn, i}])
  - voice_envelope.js   (window.AUDIO_DUR, window.SPEAKER_TURNS, window.VOICE_AMP @ 60 FPS)
  - legendas.srt        (blocos curtos V6 de 3 a 5 palavras)
"""
import argparse
import json
import math
import os
import re
import subprocess
import unicodedata
import wave
from pathlib import Path
import numpy as np


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s)


def ensure_pcm16_wav(src: Path, dst: Path, sr: int = 48000):
    if src.resolve() == dst.resolve():
        tmp = dst.with_suffix(".tmp.wav")
        subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", str(sr), "-c:a", "pcm_s16le", str(tmp)],
            check=True,
        )
        tmp.replace(dst)
    else:
        subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", str(sr), "-c:a", "pcm_s16le", str(dst)],
            check=True,
        )


def read_wav_mono(path: Path):
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        n_ch = wf.getnchannels()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())
    dtype = np.int16 if sw == 2 else np.int32
    max_val = 32768.0 if sw == 2 else 2147483648.0
    samples = np.frombuffer(raw, dtype=dtype).astype(np.float32) / max_val
    if n_ch > 1:
        samples = samples.reshape(-1, n_ch).mean(axis=1)
    return samples, sr


def write_wav_mono(path: Path, samples: np.ndarray, sr: int = 48000):
    clipped = np.clip(samples, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def extract_rms_envelope(samples: np.ndarray, sr: int, dur: float, fps: int = 60):
    total_out = int(math.ceil(dur * fps)) + 2
    win = max(1, int(sr * 0.04))
    amps = []
    for i in range(total_out):
        t = i / fps
        center = int(t * sr)
        a = max(0, center - win // 2)
        b = min(len(samples), center + win // 2)
        if b <= a:
            amps.append(0.0)
        else:
            amps.append(float(np.sqrt(np.mean(samples[a:b] ** 2))))
    arr = np.array(amps, dtype=np.float32)
    nz = arr[arr > 0.005]
    p95 = float(np.percentile(nz, 95)) if len(nz) > 0 else 0.1
    normed = np.clip((arr - 0.006) / max(1e-5, p95 - 0.006), 0.0, 1.0)
    smoothed = np.zeros_like(normed)
    for i in range(len(normed)):
        pv = normed[i - 1] if i > 0 else 0.0
        nv = normed[i + 1] if i + 1 < len(normed) else 0.0
        v = 0.25 * pv + 0.50 * normed[i] + 0.25 * nv
        smoothed[i] = round(float(v ** 0.72), 3)
    return smoothed.tolist()


def resample_linear(samples: np.ndarray, src_sr: int, dst_sr: int) -> np.ndarray:
    if src_sr == dst_sr:
        return samples.astype(np.float32)
    n_out = max(1, int(round(len(samples) * dst_sr / src_sr)))
    x_old = np.linspace(0.0, 1.0, len(samples), endpoint=False)
    x_new = np.linspace(0.0, 1.0, n_out, endpoint=False)
    return np.interp(x_new, x_old, samples).astype(np.float32)


def get_silent_regions(samples: np.ndarray, sr: int, win_sec: float = 0.02, thresh: float = 0.010, min_dur: float = 0.25):
    win = max(1, int(win_sec * sr))
    rms = np.array([np.sqrt(np.mean(samples[i:i + win] ** 2)) for i in range(0, len(samples) - win, win)])
    is_sil = rms < thresh
    min_frames = int(round(min_dur / win_sec))
    regions = []
    start = None
    for idx, val in enumerate(is_sil):
        if val and start is None:
            start = idx
        elif not val and start is not None:
            if idx - start >= min_frames:
                regions.append((round(start * win_sec, 3), round(idx * win_sec, 3), round((idx - start) * win_sec, 3)))
            start = None
    if start is not None and len(is_sil) - start >= min_frames:
        regions.append((round(start * win_sec, 3), round(len(is_sil) * win_sec, 3), round((len(is_sil) - start) * win_sec, 3)))
    return regions


def tighten_segment_silences(seg: np.ndarray, rel_w: list, sr: int, max_pause: float = 0.22, keep_pause: float = 0.11, thresh: float = 0.016):
    """Comprime pausas mortas entre palavras mantendo fades suaves sem clique e ajustando os timestamps."""
    if not rel_w or len(rel_w) < 2 or max_pause <= keep_pause:
        return seg, rel_w

    seg = seg.copy()
    hop = max(1, int(0.010 * sr))
    xf = max(1, int(0.008 * sr))
    parts = []
    pos = 0
    removed_total = 0.0
    updated_w = [{**w} for w in rel_w]

    for k in range(len(updated_w) - 1):
        w0 = updated_w[k]
        w1 = updated_w[k + 1]
        gap = w1["start"] - w0["end"]
        if gap <= max_pause:
            continue

        # Converte coordenadas já deslocadas de updated_w de volta ao array original seg
        orig_start_sec = w0["end"] + removed_total + 0.045
        orig_end_sec = w1["start"] + removed_total - 0.040
        orig_s = max(pos + xf, int(orig_start_sec * sr))
        orig_e = min(len(seg) - xf, int(orig_end_sec * sr))
        if orig_e - orig_s <= int(keep_pause * sr) + xf * 2:
            continue

        slice_arr = seg[orig_s:orig_e]
        silent_mask = [
            float(np.sqrt(np.mean(slice_arr[i:i + hop] ** 2))) < thresh
            for i in range(0, len(slice_arr) - hop + 1, hop)
        ]
        # Encontra o maior bloco contínuo silencioso
        best_a, best_b, cur_a = 0, 0, None
        for idx, is_s in enumerate(silent_mask):
            if is_s and cur_a is None:
                cur_a = idx
            elif not is_s and cur_a is not None:
                if idx - cur_a > best_b - best_a:
                    best_a, best_b = cur_a, idx
                cur_a = None
        if cur_a is not None and len(silent_mask) - cur_a > best_b - best_a:
            best_a, best_b = cur_a, len(silent_mask)

        sil_samples = (best_b - best_a) * hop
        target_sil = max(xf * 2, int(max(0.03, keep_pause - 0.085) * sr))
        cut_samples = sil_samples - target_sil
        if cut_samples < int(0.05 * sr):
            continue

        sil_start = orig_s + best_a * hop
        sil_end = sil_start + sil_samples
        left_keep = max(0, (sil_samples - cut_samples) // 2)
        cut_a = sil_start + left_keep
        cut_b = cut_a + cut_samples
        if cut_a <= pos + xf or cut_b + xf >= len(seg):
            continue

        chunk_pre = seg[pos:cut_a].copy()
        chunk_pre[-xf:] *= np.linspace(1.0, 0.0, xf, dtype=np.float32)
        parts.append(chunk_pre)
        seg[cut_b:cut_b + xf] *= np.linspace(0.0, 1.0, xf, dtype=np.float32)
        pos = cut_b

        cut_sec = cut_samples / sr
        removed_total += cut_sec
        for m in range(k + 1, len(updated_w)):
            updated_w[m]["start"] = round(updated_w[m]["start"] - cut_sec, 3)
            updated_w[m]["end"] = round(updated_w[m]["end"] - cut_sec, 3)

    if pos < len(seg):
        parts.append(seg[pos:].copy())
    new_seg = np.concatenate(parts) if parts else seg
    return new_seg, updated_w


def transcribe_words(wav_path: Path, lang: str = "pt", model_name: str = "small"):
    from faster_whisper import WhisperModel
    samples, sr = read_wav_mono(wav_path)
    audio_16k = resample_linear(samples, sr, 16000)
    m = WhisperModel(model_name, device="cpu", compute_type="int8")
    segs, _ = m.transcribe(audio_16k, language=lang, word_timestamps=True, vad_filter=False)
    words = []
    for s in segs:
        for w in s.words:
            clean = norm(w.word)
            raw = w.word.strip()
            # Proteção de marca: corrige transcrições comuns de "Bugui" (inclusive grafia fonética "Búgui")
            if clean in {"bug", "bugs", "boogie", "buggy", "bugi", "buge", "bugui", "búgui", "bogue", "bogui", "bugue"}:
                clean = "bugui"
                punct = re.sub(r"[A-Za-zÀ-ÿ0-9]+", "", raw)
                raw = "Bugui" + punct
            if clean:
                words.append({
                    "w": clean,
                    "raw": raw,
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "i": len(words),
                })
    return words


def infer_turns_by_pauses(words, total_dur: float, min_gap: float = 0.35, default_sp: str = "narrator"):
    if not words:
        return [[0.0, round(total_dur, 3), default_sp]]
    turns = []
    start_t = 0.0
    cur_sp = default_sp
    for idx in range(len(words) - 1):
        gap = words[idx + 1]["start"] - words[idx]["end"]
        if gap >= min_gap:
            mid = round(0.5 * (words[idx]["end"] + words[idx + 1]["start"]), 3)
            turns.append([round(start_t, 3), mid, cur_sp])
            start_t = mid
            cur_sp = "bugui" if cur_sp == "narrator" else "narrator"
    turns.append([round(start_t, 3), round(total_dur, 3), cur_sp])
    return turns


def build_srt(words, block_max_words: int = 4):
    blocks = []
    cur = []
    for w in words:
        if cur and (len(cur) >= block_max_words or sum(len(x["raw"]) for x in cur) + len(w["raw"]) > 24 or (cur[-1]["sp"] != w["sp"])):
            blocks.append(cur)
            cur = []
        cur.append(w)
    if cur:
        blocks.append(cur)

    def fmt_ts(sec: float) -> str:
        h = int(sec // 3600)
        m = int((sec % 3600) // 60)
        s = int(sec % 60)
        ms = int(round((sec - int(sec)) * 1000))
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

    lines = []
    for idx, grp in enumerate(blocks, 1):
        lines.append(f"{idx}\n{fmt_ts(grp[0]['start'])} --> {fmt_ts(grp[-1]['end'])}\n{' '.join(x['raw'] for x in grp)}\n")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio", nargs="?", help="WAV principal (single ou dual-speaker do Google TTS 3.8 Flash)")
    ap.add_argument("--narr", help="WAV separado do narrador (Charon)")
    ap.add_argument("--bugui", help="WAV separado do Bugui (Puck)")
    ap.add_argument("--script", help="JSON opcional com turnos para intercalar --narr/--bugui")
    ap.add_argument("--lang", default="pt")
    ap.add_argument("--model", default="small")
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--gap", type=float, default=0.38, help="Limiar de pausa (s) para alternar falante no modo single WAV")
    ap.add_argument("--max-pause", type=float, default=0.0, help="Comprime pausas internas > X segundos (ex: 0.20) para dar ritmo mais rápido")
    ap.add_argument("--keep-pause", type=float, default=0.11, help="Pausa alvo preservada ao comprimir silêncios (s)")
    ap.add_argument("--turn-pause", type=float, default=0.18, help="Pausa entre falantes diferentes na montagem dual-WAV (s)")
    ap.add_argument("--overlap-ms", type=float, default=0.0, help="Sobreposição padrão entre turnos em ms (negativo ex: -140 interrompe o falante anterior)")
    ap.add_argument("--no-trim-silence", action="store_true", help="Desativa remoção automática de silêncios mortos nas pontas de cada fala")
    ap.add_argument("--out", default=".")
    args = ap.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    voice_wav = out_dir / "voice.wav"
    sr = 48000

    speaker_turns = []

    if args.narr and args.bugui and args.script:
        # Modo 2 WAVs separados -> padroniza e monta timeline concatenando silêncios reais
        n_tmp = out_dir / "_narr_48k.wav"
        b_tmp = out_dir / "_bugui_48k.wav"
        ensure_pcm16_wav(Path(args.narr), n_tmp, sr)
        ensure_pcm16_wav(Path(args.bugui), b_tmp, sr)
        n_samp, _ = read_wav_mono(n_tmp)
        b_samp, _ = read_wav_mono(b_tmp)
        n_words = transcribe_words(n_tmp, args.lang, args.model)
        b_words = transcribe_words(b_tmp, args.lang, args.model)
        script_data = json.loads(Path(args.script).read_text(encoding="utf-8"))
        turns = script_data.get("turns", [])

        n_turns = [t for t in turns if t["speaker"] in ("narrador", "narrator")]
        b_turns = [t for t in turns if t["speaker"] in ("bugi", "bugui")]

        def _toks(txt: str):
            return re.findall(r"[a-z0-9à-ÿ]+", txt.lower())

        def slice_by_silences_and_anchors(all_w, t_list, audio_arr):
            res = []
            if not t_list:
                return res
            if len(t_list) == 1:
                st = max(0.0, all_w[0]["start"] - 0.04) if all_w else 0.0
                et = min(len(audio_arr) / sr, all_w[-1]["end"] + 0.06) if all_w else len(audio_arr) / sr
                seg = audio_arr[int(st * sr):int(et * sr)].copy()
                rel_w = [{**w, "start": round(w["start"] - st, 3), "end": round(w["end"] - st, 3)} for w in all_w]
                return [(seg, rel_w)]

            cur = 0
            total_script_chars = [max(1, len(" ".join(_toks(t["text"])))) for t in t_list]
            for k, t_obj in enumerate(t_list):
                if k == len(t_list) - 1:
                    chunk_w = all_w[cur:]
                else:
                    rem_chars = sum(total_script_chars[k:])
                    rem_words = len(all_w) - cur
                    exp_len = max(2, int(round(rem_words * (total_script_chars[k] / max(1, rem_chars)))))
                    exp_j = min(len(all_w) - 2, cur + exp_len - 1)
                    lo = max(cur + 1, exp_j - max(8, int(0.35 * exp_len)))
                    hi = min(len(all_w) - 2, exp_j + max(8, int(0.35 * exp_len)))

                    cur_toks = _toks(t_obj["text"])
                    nxt_toks = _toks(t_list[k + 1]["text"])
                    last_tok = cur_toks[-1] if cur_toks else ""
                    next_first = nxt_toks[0] if nxt_toks else ""

                    best_j = exp_j
                    best_score = -1e9
                    for j in range(lo, hi + 1):
                        gap = all_w[j + 1]["start"] - all_w[j]["end"]
                        sc = min(max(gap, 0.0), 1.4) * 5.0
                        w_end = all_w[j]["w"]
                        w_nxt = all_w[j + 1]["w"]
                        if last_tok and (w_end == last_tok or (len(w_end) >= 4 and last_tok.startswith(w_end[:4]))):
                            sc += 4.5
                        if next_first and (w_nxt == next_first or (len(w_nxt) >= 4 and next_first.startswith(w_nxt[:4]))):
                            sc += 3.0
                        if all_w[j]["raw"][-1:] in ".?!":
                            sc += 1.5
                        sc -= 0.18 * abs(j - exp_j)
                        if sc > best_score:
                            best_score = sc
                            best_j = j

                    chunk_w = all_w[cur:best_j + 1]
                    cur = best_j + 1

                st = max(0.0, chunk_w[0]["start"] - 0.04) if chunk_w else 0.0
                et = min(len(audio_arr) / sr, chunk_w[-1]["end"] + 0.06) if chunk_w else 0.5
                s_i, e_i = int(st * sr), int(et * sr)
                seg = audio_arr[s_i:e_i].copy()
                rel_w = [
                    {**w, "start": round(w["start"] - st, 3), "end": round(w["end"] - st, 3)}
                    for w in chunk_w
                ]
                res.append((seg, rel_w))
            return res

        n_slices = slice_by_silences_and_anchors(n_words, n_turns, n_samp)
        b_slices = slice_by_silences_and_anchors(b_words, b_turns, b_samp)

        import os as _os, sys as _sys, json as _json
        _tools_dir = _os.path.dirname(_os.path.abspath(__file__))
        if _tools_dir not in _sys.path:
            _sys.path.insert(0, _tools_dir)
        from voice import trim_silence_edges, apply_speed_atempo
        from phonetic_dictionary import preprocess_script_obj, format_tts_prompt

        _out_dir = _os.path.dirname(_os.path.abspath(voice_wav))
        if getattr(args, "script", None) and _os.path.exists(args.script):
            try:
                _raw_script = _json.load(open(args.script, encoding="utf-8"))
                if isinstance(_raw_script, dict):
                    _tts_script = preprocess_script_obj(_raw_script)
                    with open(_os.path.join(_out_dir, "script_tts.json"), "w", encoding="utf-8") as _f:
                        _json.dump(_tts_script, _f, ensure_ascii=False, indent=2)
                    with open(_os.path.join(_out_dir, "tts_prompt.txt"), "w", encoding="utf-8") as _f:
                        _f.write(format_tts_prompt(_tts_script))
            except Exception as _exc:
                print(f"[sync_audio] aviso ao salvar script_tts.json: {_exc}")

        placements = []
        cursor_t = 0.08
        prev_seg_end = 0.08
        prev_turn_start = 0.08
        ni, bi = 0, 0
        final_words = []
        for idx, t_obj in enumerate(turns):
            is_n = t_obj["speaker"] in ("narrador", "narrator")
            seg, ws = n_slices[ni] if is_n else b_slices[bi]
            if is_n:
                ni += 1
            else:
                bi += 1

            # 1) Remoção automática de silêncio morto nas pontas
            if not getattr(args, "no_trim_silence", False) and t_obj.get("trimSilence", True) is not False:
                seg, ws = trim_silence_edges(seg, ws, sr)

            # 2) Compressão de pausas internas (mais agressiva em tensão/pânico)
            energy = str(t_obj.get("energy") or "").lower()
            is_panic = energy in ("panic", "tense", "urgent", "high", "frantic")
            eff_max_pause = args.max_pause
            eff_keep_pause = args.keep_pause
            if is_panic:
                eff_max_pause = min(args.max_pause, 0.16) if args.max_pause > 0 else 0.16
                eff_keep_pause = min(args.keep_pause, 0.08)
            if eff_max_pause > 0:
                seg, ws = tighten_segment_silences(seg, ws, sr, max_pause=eff_max_pause, keep_pause=eff_keep_pause)

            # 3) Modificador de ritmo/energia (ex: speed 1.06-1.10 para pânico/tensão)
            turn_speed = t_obj.get("speed")
            if turn_speed is None and is_panic:
                turn_speed = 1.08
            if turn_speed is not None:
                seg, ws = apply_speed_atempo(seg, ws, sr, speed=float(turn_speed))

            dur_s = len(seg) / sr
            ov_val = t_obj.get("overlapMs")
            overlap_ms = float(ov_val) if ov_val is not None else (float(args.overlap_ms) if idx > 0 else 0.0)
            if idx == 0:
                turn_start = 0.08
            elif overlap_ms < 0:
                turn_start = max(prev_turn_start + 0.14, prev_seg_end + overlap_ms / 1000.0)
            else:
                turn_start = cursor_t + (overlap_ms / 1000.0)

            sp_tag = "narrator" if is_n else "bugui"
            if speaker_turns:
                # Se houver sobreposição negativa, o falante anterior encerra a janela exatamente na interrupção
                if turn_start < speaker_turns[-1][1]:
                    speaker_turns[-1][1] = round(turn_start, 3)

            for w in ws:
                _clean_w = w["w"]
                _raw_w = w["raw"]
                if _clean_w in {"bug", "bugs", "boogie", "buggy", "bugi", "buge", "bugui", "bogue", "bogui", "bugue"}:
                    _clean_w = "bugui"
                    _punct_w = re.sub(r"[A-Za-zÀ-ÿ0-9]+", "", _raw_w)
                    _raw_w = "Bugui" + _punct_w
                final_words.append({
                    "w": _clean_w,
                    "raw": _raw_w,
                    "start": round(w["start"] + turn_start, 3),
                    "end": round(w["end"] + turn_start, 3),
                    "sp": sp_tag,
                    "turn": idx,
                    "i": len(final_words),
                })

            base_pause = args.turn_pause
            if is_panic:
                base_pause = min(base_pause, 0.08)
            pause = base_pause if idx < len(turns) - 1 else max(0.32, args.turn_pause * 2.5)
            seg_end = turn_start + dur_s
            speaker_turns.append([round(turn_start, 3), round(seg_end + pause, 3), sp_tag])
            placements.append((turn_start, seg))
            prev_turn_start = turn_start
            prev_seg_end = seg_end
            cursor_t = seg_end + pause

        total_dur_s = max([t0 + (len(sg) / sr) for t0, sg in placements], default=0.5) + max(0.32, args.turn_pause * 2.0)
        full_audio = np.zeros(int(round(total_dur_s * sr)), dtype=np.float32)
        for t0, sg in placements:
            i0 = int(round(t0 * sr))
            i1 = min(len(full_audio), i0 + len(sg))
            if i1 > i0:
                full_audio[i0:i1] += sg[: i1 - i0]
        peak = float(np.max(np.abs(full_audio))) if len(full_audio) else 0.0
        if peak > 0.98:
            full_audio = np.tanh(full_audio * 0.95) * (0.98 / np.tanh(0.95))
        write_wav_mono(voice_wav, full_audio, sr)
        words = final_words
        n_tmp.unlink(missing_ok=True)
        b_tmp.unlink(missing_ok=True)
    else:
        if not args.audio:
            raise SystemExit("[ERRO] Informe o arquivo WAV de entrada ou --narr/--bugui/--script.")
        ensure_pcm16_wav(Path(args.audio), voice_wav, sr)
        full_audio, _ = read_wav_mono(voice_wav)
        words = transcribe_words(voice_wav, args.lang, args.model)
        total_dur = len(full_audio) / sr
        speaker_turns = infer_turns_by_pauses(words, total_dur, min_gap=args.gap)
        for w in words:
            mid = 0.5 * (w["start"] + w["end"])
            sp = "narrator"
            t_idx = 0
            for idx, (a, b, s_tag) in enumerate(speaker_turns):
                if a <= mid < b:
                    sp = s_tag
                    t_idx = idx
                    break
            w["sp"] = sp
            w["turn"] = t_idx

    total_dur = round(len(full_audio) / sr, 3)
    envelope = extract_rms_envelope(full_audio, sr, total_dur, fps=args.fps)

    (out_dir / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "words.js").write_text("window.WORDS = " + json.dumps(words, ensure_ascii=False) + ";\n", encoding="utf-8")
    env_js = (
        f"window.AUDIO_DUR = {total_dur};\n"
        f"window.VOICE_FPS = {args.fps};\n"
        f"window.SPEAKER_TURNS = {json.dumps(speaker_turns)};\n"
        f"window.VOICE_AMP = {json.dumps(envelope)};\n"
    )
    (out_dir / "voice_envelope.js").write_text(env_js, encoding="utf-8")
    (out_dir / "legendas.srt").write_text(build_srt(words), encoding="utf-8")

    print(f"✔ Sincronização concluída em {out_dir}:")
    print(f"  - voice.wav: {total_dur:.2f}s (48kHz mono)")
    print(f"  - words.json/js: {len(words)} palavras | {len(speaker_turns)} turnos")
    print(f"  - voice_envelope.js: {len(envelope)} amostras @ {args.fps} FPS")
    print(f"  - legendas.srt: gerado (blocos V6 de 3-5 palavras)")


if __name__ == "__main__":
    main()
