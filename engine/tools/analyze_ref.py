#!/usr/bin/env python3
"""
analyze_ref.py — Medidor Técnico de Ritmo e Áudio de Vídeos (Workflow V9 — E Se Bugasse?).

Mede em qualquer MP4 (referência ou episódio renderizado):
  1. Duração, resolução, FPS e bitrate;
  2. Quantidade de cortes visuais (`scene`), taxa de estímulos por 10s e intervalo médio/máximo entre cortes;
  3. Piso sonoro em janelas de 0.1s: identifica "buracos de silêncio" (> 10 dB abaixo da mediana) e loudness integrado.

Uso:
  python engine/tools/analyze_ref.py caminho/video.mp4 [--scene-thresh 0.16] [--json out.json]
"""
import argparse
import json
import math
import re
import statistics
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path


def probe_video(video_path: str) -> dict:
    cmd = [
        "ffprobe", "-v", "error",
        "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration,bit_rate",
        "-of", "json", video_path,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    data = json.loads(res.stdout or "{}")
    st = (data.get("streams") or [{}])[0]
    fmt = data.get("format") or {}
    fr = str(st.get("r_frame_rate") or "30/1")
    num, _, den = fr.partition("/")
    fps = float(num) / max(1.0, float(den or 1))
    dur = float(fmt.get("duration") or 0)
    return {
        "width": int(st.get("width") or 0),
        "height": int(st.get("height") or 0),
        "fps": round(fps, 3),
        "duration": round(dur, 3),
        "bit_rate": int(fmt.get("bit_rate") or 0),
    }


def detect_cuts(video_path: str, thresh: float = 0.16) -> list[float]:
    cmd = [
        "ffmpeg", "-hide_banner", "-i", video_path,
        "-vf", f"scale=320:-1,select='gt(scene,{thresh})',showinfo",
        "-an", "-f", "null", "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, errors="ignore", check=False)
    times = []
    for ln in (res.stderr or "").splitlines():
        if "pts_time:" in ln:
            m = re.search(r"pts_time:([0-9]+(?:\.[0-9]+)?)", ln)
            if m:
                t = round(float(m.group(1)), 3)
                if not times or t - times[-1] >= 0.15:
                    times.append(t)
    return times


def analyze_audio_dips(video_path: str, dur: float) -> dict:
    with tempfile.TemporaryDirectory() as td:
        wav_path = str(Path(td) / "probe.wav")
        p = subprocess.run(
            ["ffmpeg", "-y", "-hide_banner", "-v", "error", "-i", video_path, "-ac", "1", "-ar", "16000", wav_path],
            capture_output=True, text=True, check=False,
        )
        if p.returncode != 0 or not Path(wav_path).exists():
            return {"has_audio": False, "lufs": None, "max_dip_db": None, "dips_over_10db": []}

        with wave.open(wav_path, "rb") as w:
            sr = w.getframerate()
            raw = w.readframes(w.getnframes())
        samples = struct.unpack(f"<{len(raw)//2}h", raw)
        hop = max(1, int(sr * 0.1))  # 100 ms bins
        db_bins = []
        for i in range(0, len(samples), hop):
            chunk = samples[i:i + hop]
            if len(chunk) < hop // 2:
                continue
            rms = math.sqrt(sum(s * s for s in chunk) / len(chunk)) / 32768.0
            db = 20.0 * math.log10(max(rms, 1e-6))
            db_bins.append((round(i / sr, 2), round(db, 2)))

        active_bins = [d for _, d in db_bins if d > -45.0]
        if not active_bins:
            return {"has_audio": True, "median_db": -60.0, "max_dip_db": 0.0, "dips_over_10db": []}
        med_db = round(statistics.median(active_bins), 2)
        p75_db = round(sorted(active_bins)[int(len(active_bins) * 0.75)], 2)

        # Encontra intervalos contínuos >= 0.25s onde o áudio cai > 10 dB abaixo da mediana ativa
        dips = []
        run_start = None
        min_dip = 0.0
        for t, db in db_bins:
            # ignora os primeiros/últimos 0.2s de borda
            if t < 0.2 or (dur > 0 and t > dur - 0.2):
                continue
            drop = med_db - db
            if drop > 10.0:
                if run_start is None:
                    run_start = t
                min_dip = max(min_dip, drop)
            else:
                if run_start is not None:
                    d = round(t - run_start, 2)
                    if d >= 0.25:
                        dips.append({"from": run_start, "to": t, "dur": d, "drop_db": round(min_dip, 1)})
                    run_start = None
                    min_dip = 0.0
        if run_start is not None:
            end_t = db_bins[-1][0]
            d = round(end_t - run_start, 2)
            if d >= 0.25:
                dips.append({"from": run_start, "to": end_t, "dur": d, "drop_db": round(min_dip, 1)})

        eb = subprocess.run(
            ["ffmpeg", "-i", video_path, "-af", "ebur128=peak=true", "-f", "null", "-"],
            capture_output=True, text=True, errors="ignore", check=False,
        )
        m_i = re.search(r"Integrated loudness:[\s\S]*?I:\s+(-?\d+(?:\.\d+)?)\s+LUFS", eb.stderr or "")
        lufs = float(m_i.group(1)) if m_i else None

        return {
            "has_audio": True,
            "lufs": lufs,
            "median_db": med_db,
            "p75_db": p75_db,
            "max_dip_db": round(max((x["drop_db"] for x in dips), default=0.0), 1),
            "dips_over_10db": dips,
        }


def main() -> int:
    ap = argparse.ArgumentParser(description="Medidor técnico de cortes, ritmo e piso sonoro (V9)")
    ap.add_argument("video", help="Caminho para o arquivo MP4")
    ap.add_argument("--scene-thresh", type=float, default=0.16, help="Limiar scene detect ffmpeg (0.05..0.5)")
    ap.add_argument("--json", default="", help="Salvar relatório JSON")
    args = ap.parse_args()

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    vp = Path(args.video)
    if not vp.exists():
        print(f"Arquivo não encontrado: {vp}", file=sys.stderr)
        return 1

    meta = probe_video(str(vp))
    cuts = detect_cuts(str(vp), thresh=args.scene_thresh)
    dur = max(0.1, meta["duration"])
    bounds = [0.0] + [c for c in cuts if 0.05 < c < dur - 0.05] + [dur]
    shot_durs = [round(bounds[i + 1] - bounds[i], 2) for i in range(len(bounds) - 1)]
    cuts_per_10s = round((len(cuts) / dur) * 10.0, 2)
    audio = analyze_audio_dips(str(vp), dur)

    rep = {
        "file": str(vp),
        "meta": meta,
        "cuts_count": len(cuts),
        "cuts_per_10s": cuts_per_10s,
        "avg_shot_s": round(statistics.mean(shot_durs), 2) if shot_durs else dur,
        "max_shot_s": max(shot_durs, default=dur),
        "cut_times": cuts[:60],
        "audio": audio,
    }

    print(f"\n=== Analyze Ref V9: {vp.name} ===")
    print(f"  Formato: {meta['width']}x{meta['height']} @ {meta['fps']}fps | Duração: {dur:.2f}s")
    print(f"  Cortes visuais: {len(cuts)} ({cuts_per_10s}/10s) | Média/plano: {rep['avg_shot_s']}s | Maior plano: {rep['max_shot_s']}s")
    if audio["has_audio"]:
        print(f"  Áudio: {audio['lufs']} LUFS | Mediana ativa: {audio['median_db']} dB | Quedas >10dB: {len(audio['dips_over_10db'])}")
        for d in audio["dips_over_10db"][:6]:
            print(f"    - dip {d['from']}s..{d['to']}s ({d['dur']}s, -{d['drop_db']} dB)")
    if args.json:
        Path(args.json).write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")
        print("  JSON ->", args.json)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
