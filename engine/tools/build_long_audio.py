#!/usr/bin/env python3
"""build_long_audio.py — Montador modular de áudio para vídeos longos 16:9 (4–8+ min) por partes/camadas.

Uso:
  python engine/tools/build_long_audio.py projects/meu-video-longo
  python engine/tools/build_long_audio.py projects/meu-video-longo --parts p1.wav p2.wav p3.wav --reuse-whisper
"""
import argparse
import json
import re
import sys
from pathlib import Path
import numpy as np

TOOLS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS_DIR))
import sync_audio  # noqa: E402

SR = 48000


def tokenize(txt: str):
    return re.findall(r"[a-z0-9à-ÿ]+", txt.lower())


def normalize_turn(seg: np.ndarray, target_rms: float = 0.165) -> np.ndarray:
    nz = seg[np.abs(seg) > 0.010]
    if len(nz) < 100:
        return seg
    cur_rms = float(np.sqrt(np.mean(nz ** 2)))
    if cur_rms < 1e-4:
        return seg
    gain = float(np.clip(target_rms / cur_rms, 0.78, 1.55))
    out = seg * gain
    peak = float(np.max(np.abs(out)))
    if peak > 0.92:
        out = np.tanh(out / 0.92) * 0.92
    return out.astype(np.float32)


def fade_edges(seg: np.ndarray, fade_in_s: float = 0.012, fade_out_s: float = 0.016) -> np.ndarray:
    out = seg.copy()
    fi = min(len(out) // 3, int(fade_in_s * SR))
    fo = min(len(out) // 3, int(fade_out_s * SR))
    if fi > 1:
        out[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    if fo > 1:
        out[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    return out


def find_quietest_valley(samples: np.ndarray, t_a: float, t_b: float) -> float:
    lo = max(0.0, t_a + 0.02)
    hi = min(len(samples) / SR, t_b - 0.02)
    if hi <= lo + 0.03:
        return 0.5 * (t_a + t_b)
    win = int(0.03 * SR)
    step = int(0.015 * SR)
    best_t = 0.5 * (lo + hi)
    best_rms = 1e9
    pos = int(lo * SR)
    end = int(hi * SR) - win
    while pos <= end:
        seg = samples[pos:pos + win]
        rms = float(np.sqrt(np.mean(seg ** 2)))
        if rms < best_rms:
            best_rms = rms
            best_t = (pos + win * 0.5) / SR
        pos += step
    return best_t


def align_turns_to_words(turns, raw_words, samples):
    """Mapeia cada turno do script.json para [i0, i1, t_start_valley, t_end_valley]."""
    n_w = len(raw_words)
    if not turns or not n_w:
        return []
    char_weights = [max(1, len(" ".join(tokenize(t["text"])))) for t in turns]
    cur = 0
    word_ranges = []
    for k, t_obj in enumerate(turns):
        if k == len(turns) - 1:
            word_ranges.append((cur, n_w - 1))
            break
        rem_chars = sum(char_weights[k:])
        rem_words = n_w - cur
        exp_len = max(2, int(round(rem_words * (char_weights[k] / max(1, rem_chars)))))
        exp_j = min(n_w - 2, cur + exp_len - 1)
        lo = max(cur + 1, exp_j - max(8, int(0.35 * exp_len)))
        hi = min(n_w - 2, exp_j + max(8, int(0.35 * exp_len)))

        toks_cur = tokenize(t_obj["text"])
        toks_nxt = tokenize(turns[k + 1]["text"])
        last_tok = toks_cur[-1] if toks_cur else ""
        next_tok = toks_nxt[0] if toks_nxt else ""

        best_j = exp_j
        best_score = -1e9
        for j in range(lo, hi + 1):
            gap = raw_words[j + 1]["start"] - raw_words[j]["end"]
            sc = min(max(gap, 0.0), 1.4) * 5.0
            w_end = sync_audio.norm(raw_words[j]["raw"])
            w_nxt = sync_audio.norm(raw_words[j + 1]["raw"])
            last_n = sync_audio.norm(last_tok)
            next_n = sync_audio.norm(next_tok)
            if last_n and (w_end == last_n or (len(w_end) >= 4 and last_n.startswith(w_end[:4]))):
                sc += 4.5
            if next_n and (w_nxt == next_n or (len(w_nxt) >= 4 and next_n.startswith(w_nxt[:4]))):
                sc += 3.0
            if str(raw_words[j]["raw"])[-1:] in ".?!":
                sc += 1.5
            sc -= 0.18 * abs(j - exp_j)
            if sc > best_score:
                best_score = sc
                best_j = j
        word_ranges.append((cur, best_j))
        cur = best_j + 1

    raw_dur = len(samples) / SR
    valleys = [0.0]
    for k in range(len(word_ranges) - 1):
        i_end = word_ranges[k][1]
        i_nxt = word_ranges[k + 1][0]
        valleys.append(find_quietest_valley(samples, raw_words[i_end]["end"], raw_words[i_nxt]["start"]))
    valleys.append(raw_dur)

    specs = []
    for k, (i0, i1) in enumerate(word_ranges):
        sp_raw = str(turns[k].get("speaker", "narrator")).lower()
        sp = "narrator" if sp_raw in ("narrator", "narrador", "lua") else "bugui"
        specs.append((k, sp, i0, i1, valleys[k], valleys[k + 1], turns[k]))
    return specs


def fmt_chapter_ts(sec: float) -> str:
    tot = max(0, int(round(sec)))
    return f"{tot // 60:02d}:{tot % 60:02d}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project", help="Pasta do projeto (ex: projects/meu-video-longo)")
    ap.add_argument("--parts", nargs="*", help="Lista ordenada de WAVs brutos (default: voice_part*_raw.wav)")
    ap.add_argument("--lang", default="pt")
    ap.add_argument("--model", default="small")
    ap.add_argument("--fps", type=int, default=60)
    ap.add_argument("--turn-pause", type=float, default=0.14)
    ap.add_argument("--max-pause", type=float, default=0.0, help="Comprime pausas internas > X s")
    ap.add_argument("--keep-pause", type=float, default=0.11)
    ap.add_argument("--overlap-ms", type=float, default=0.0, help="Sobreposição padrão entre turnos (negativo ex: -140)")
    ap.add_argument("--no-trim-silence", action="store_true", help="Desativa remoção de silêncios nas pontas")
    ap.add_argument("--reuse-whisper", action="store_true", help="Reutiliza words_raw.json existente")
    ap.add_argument("--v4", action="store_true", help="Ativa pause-tightener V4 (comprime buracos >0.24s e ajusta turn_pause <=0.09s)")
    args = ap.parse_args()
    if args.v4:
        if args.max_pause <= 0:
            args.max_pause = 0.24
        if args.keep_pause > 0.09:
            args.keep_pause = 0.085
        if args.turn_pause > 0.10:
            args.turn_pause = 0.09

    import re as _re
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import voice as _voice
    from phonetic_dictionary import preprocess_script_obj, format_tts_prompt

    proj = Path(args.project).resolve()
    script_path = proj / "script.json"
    if not script_path.exists():
        raise SystemExit(f"[ERRO] Ausente: {script_path}")
    script = json.loads(script_path.read_text(encoding="utf-8"))
    turns = script.get("turns", [])
    try:
        script_tts = preprocess_script_obj(script)
        (proj / "script_tts.json").write_text(json.dumps(script_tts, ensure_ascii=False, indent=2), encoding="utf-8")
        (proj / "tts_prompt.txt").write_text(format_tts_prompt(script_tts), encoding="utf-8")
    except Exception as _exc:
        print(f"[build_long_audio] aviso ao salvar script_tts.json: {_exc}")

    if args.parts:
        part_paths = [Path(p) if Path(p).is_absolute() else (proj / p) for p in args.parts]
    else:
        part_paths = sorted(proj.glob("voice_part*_raw.wav"))
        if not part_paths and (proj / "voice_raw.wav").exists():
            part_paths = [proj / "voice_raw.wav"]
    if not part_paths:
        raise SystemExit(f"[ERRO] Nenhum WAV encontrado em {proj} (use voice_part*_raw.wav ou --parts).")

    raw_wav = proj / "voice_raw.wav"
    if len(part_paths) > 1 or part_paths[0].resolve() != raw_wav.resolve():
        chunks = []
        gap = np.zeros(int(0.16 * SR), dtype=np.float32)
        for idx, p in enumerate(part_paths):
            tmp = proj / f"_tmp_part_{idx}.wav"
            sync_audio.ensure_pcm16_wav(p, tmp, SR)
            arr, _ = sync_audio.read_wav_mono(tmp)
            tmp.unlink(missing_ok=True)
            chunks.append(arr)
            if idx < len(part_paths) - 1:
                chunks.append(gap)
        sync_audio.write_wav_mono(raw_wav, np.concatenate(chunks), SR)

    tmp48 = proj / "_voice_long_48k.wav"
    sync_audio.ensure_pcm16_wav(raw_wav, tmp48, SR)
    samples, _ = sync_audio.read_wav_mono(tmp48)
    tmp48.unlink(missing_ok=True)

    words_raw_path = proj / "words_raw.json"
    if args.reuse_whisper and words_raw_path.exists():
        raw_words = json.loads(words_raw_path.read_text(encoding="utf-8"))
    else:
        raw_words = sync_audio.transcribe_words(raw_wav, args.lang, args.model)
        words_raw_path.write_text(json.dumps(raw_words, ensure_ascii=False, indent=2), encoding="utf-8")

    specs = align_turns_to_words(turns, raw_words, samples)

    lead_in = 0.08
    tail_pad = 0.45
    placements = []
    cursor = lead_in
    prev_turn_start = lead_in
    prev_seg_end = lead_in
    final_words = []
    speaker_turns = []
    chapter_marks = []
    seen_chapters = set()

    for tidx, sp, i0, i1, a_sec, b_sec, t_obj in specs:
        chap_label = t_obj.get("chapter") or t_obj.get("layer")
        if chap_label and chap_label not in seen_chapters:
            seen_chapters.add(chap_label)
            chapter_marks.append((0.0 if not chapter_marks else cursor, chap_label))

        s_i = int(round(a_sec * SR))
        e_i = min(len(samples), int(round(b_sec * SR)))
        seg = fade_edges(normalize_turn(samples[s_i:e_i].copy(), target_rms=0.165), 0.012, 0.016)

        ws = []
        for j in range(i0, i1 + 1):
            wobj = raw_words[j]
            raw_txt = wobj["raw"]
            clean = sync_audio.norm(raw_txt)
            if clean in {"bug", "bugs", "boogie", "buggy", "bugi", "buge", "bugui", "búgui"}:
                clean = "bugui"
                punct = _re.sub(r"[A-Za-zÀ-ÿ0-9]+", "", raw_txt)
                raw_txt = "Bugui" + punct
            st = max(0.0, wobj["start"] - a_sec)
            en = max(st + 0.04, wobj["end"] - a_sec)
            ws.append({"w": clean, "raw": raw_txt, "start": st, "end": en})

        if not args.no_trim_silence and t_obj.get("trimSilence", True) is not False:
            seg, ws = _voice.trim_silence_edges(seg, ws, SR)

        energy = str(t_obj.get("energy") or "").lower()
        is_panic = energy in ("panic", "tense", "urgent", "high", "frantic")
        eff_max_pause = args.max_pause
        eff_keep_pause = args.keep_pause
        if is_panic:
            eff_max_pause = min(args.max_pause, 0.16) if args.max_pause > 0 else 0.16
            eff_keep_pause = min(args.keep_pause, 0.08)
        if eff_max_pause > 0:
            seg, ws = sync_audio.tighten_segment_silences(seg, ws, SR, max_pause=eff_max_pause, keep_pause=eff_keep_pause)

        turn_speed = t_obj.get("speed")
        if turn_speed is None and is_panic:
            turn_speed = 1.08
        if turn_speed is not None:
            seg, ws = _voice.apply_speed_atempo(seg, ws, SR, speed=float(turn_speed))

        dur_s = len(seg) / SR
        ov_val = t_obj.get("overlapMs")
        overlap_ms = float(ov_val) if ov_val is not None else (float(args.overlap_ms) if tidx > 0 else 0.0)
        if tidx == 0 or not placements:
            turn_start = lead_in
        elif overlap_ms < 0:
            turn_start = max(prev_turn_start + 0.14, prev_seg_end + overlap_ms / 1000.0)
        else:
            turn_start = cursor + (overlap_ms / 1000.0)

        if speaker_turns and turn_start < speaker_turns[-1][1]:
            speaker_turns[-1][1] = round(turn_start, 3)

        for w in ws:
            final_words.append({
                "w": w["w"],
                "raw": w["raw"],
                "start": round(turn_start + w["start"], 3),
                "end": round(turn_start + w["end"], 3),
                "sp": sp,
                "turn": tidx,
                "i": len(final_words),
            })

        base_pause = min(args.turn_pause, 0.08) if is_panic else args.turn_pause
        gap_after = base_pause if tidx < len(specs) - 1 else tail_pad
        seg_end = turn_start + dur_s
        speaker_turns.append([round(turn_start, 3), round(seg_end + gap_after, 3), sp])
        placements.append((turn_start, seg))
        prev_turn_start = turn_start
        prev_seg_end = seg_end
        cursor = seg_end + gap_after

    total_s = max([t0 + (len(sg) / SR) for t0, sg in placements], default=0.5) + tail_pad
    full = np.zeros(int(round(total_s * SR)), dtype=np.float32)
    for t0, sg in placements:
        s0 = int(round(t0 * SR))
        s1 = min(len(full), s0 + len(sg))
        if s1 > s0:
            full[s0:s1] += sg[: s1 - s0]
    pk = float(np.max(np.abs(full))) if len(full) else 0.0
    if pk > 0.98:
        full = (np.tanh(full * 0.95) * (0.98 / np.tanh(0.95))).astype(np.float32)
    voice_wav = proj / "voice.wav"
    sync_audio.write_wav_mono(voice_wav, full, SR)
    total_dur = round(len(full) / SR, 3)
    for w in final_words:
        w["start"] = min(round(total_dur - 0.04, 3), w["start"])
        w["end"] = min(round(total_dur - 0.01, 3), w["end"])
    envelope = sync_audio.extract_rms_envelope(full, SR, total_dur, fps=args.fps)

    (proj / "words.json").write_text(json.dumps(final_words, ensure_ascii=False, indent=2), encoding="utf-8")
    (proj / "words.js").write_text("window.WORDS = " + json.dumps(final_words, ensure_ascii=False) + ";\n", encoding="utf-8")
    env_js = (
        f"window.AUDIO_DUR = {total_dur};\n"
        f"window.VOICE_FPS = {args.fps};\n"
        f"window.SPEAKER_TURNS = {json.dumps(speaker_turns)};\n"
        f"window.VOICE_AMP = {json.dumps(envelope)};\n"
    )
    (proj / "voice_envelope.js").write_text(env_js, encoding="utf-8")
    (proj / "legendas.srt").write_text(sync_audio.build_srt(final_words, block_max_words=5), encoding="utf-8")

    if chapter_marks:
        ch_lines = [f"{fmt_chapter_ts(ts)} {lbl}" for ts, lbl in chapter_marks]
        (proj / "youtube_chapters.txt").write_text("\n".join(ch_lines) + "\n", encoding="utf-8")

    print(f"✔ Áudio longo montado em {proj}: {total_dur:.3f}s ({len(final_words)} palavras, {len(specs)} turnos, {len(chapter_marks)} capítulos)")


if __name__ == "__main__":
    main()
