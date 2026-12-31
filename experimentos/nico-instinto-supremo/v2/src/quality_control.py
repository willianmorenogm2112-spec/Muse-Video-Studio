"""Quality Control: Automated anatomy/dodge/video/audio verification, pose sheet & V1-vs-V2 comparisons."""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import skia

from pose_library import PoseEvaluator, get_instinto_keyframes
from character_engine import NicoRig


def _save_jpg(path: Path, img_bgr: np.ndarray, quality: int = 93) -> None:
    ok, buf = cv2.imencode(".jpg", img_bgr, [cv2.IMWRITE_JPEG_QUALITY, quality])
    assert ok, f"Failed encoding {path}"
    path.parent.mkdir(parents=True, exist_ok=True)
    buf.tofile(str(path))


def generate_pose_sheet(out_jpg: Path) -> None:
    """Exports labeled 12-pose anatomical verification sheet (base, OTS, macro eye, UI, all 5 dodges, recovery)."""
    ev = PoseEvaluator(get_instinto_keyframes(), 720)
    rig = NicoRig(scale=0.66)
    targets = [
        (0, "1. Ganchos / Guarda"),
        (104, "2. Recuo Panico"),
        (156, "3. Costas 3/4 (OTS)"),
        (288, "4. Foco / Olho Fechado"),
        (382, "5. Explosao UI (Transicao)"),
        (436, "6. Base Instinto Sup."),
        (465, "7. Esquiva 1: Giro 3/4"),
        (492, "8. Esquiva 2: Matrix Duck"),
        (523, "9. Esquiva 3: Flip Aereo"),
        (557, "10. Esquiva 4: Slide Perfil"),
        (591, "11. Esquiva 5: Passo Fantasma"),
        (652, "12. Pos-Queda Confiante"),
    ]
    tmap = {f: lbl for f, lbl in targets}
    tiles = []
    for f in range(720):
        p = ev.sample(f)
        up = 1.6 if f >= 355 else 0.0
        wx = -2.2 + 3.8 * np.sin(f * 0.09)
        phys = rig.step_physics((230, 480), p, f / 60.0, up, wx)
        if f in tmap:
            surf = skia.Surface(460, 560)
            can = surf.getCanvas()
            can.clear(0xffeaf2ff if f < 355 else 0xff141946)
            ui = 1.0 if f >= 355 else 0.0
            hui = max(0.0, min(1.0, (f - 355) / 50.0))
            eo = 0.0 if 228 <= f <= 316 else 1.0
            y_draw = 540 if f == 523 else 480
            rig.draw(can, (230, y_draw), p, phys, ui_power=ui, hair_ui=hui, eye_open=eo, t_s=f / 60.0)
            im = surf.makeImageSnapshot().toarray(colorType=skia.ColorType.kBGRA_8888_ColorType)[:, :, :3].copy()
            col_txt = (255, 250, 90) if f >= 355 else (20, 20, 55)
            cv2.putText(im, tmap[f], (14, 34), cv2.FONT_HERSHEY_SIMPLEX, 0.64, col_txt, 2, cv2.LINE_AA)
            cv2.putText(im, f"f={f} | yaw={p['head_yaw']:.0f}deg", (14, 62), cv2.FONT_HERSHEY_SIMPLEX, 0.50, col_txt, 1, cv2.LINE_AA)
            tiles.append(im)
        else:
            surf_d = skia.Surface(16, 16)
            rig.draw(surf_d.getCanvas(), (230, 480), p, phys, t_s=f / 60.0)

    grid = np.vstack([np.hstack(tiles[i : i + 4]) for i in range(0, 12, 4)])
    _save_jpg(out_jpg, grid, quality=93)


def inspect_mp4_and_create_comparisons(v1_mp4: Path, v2_mp4: Path, ref_mp4: Path, qa_dir: Path, out_dir: Path) -> dict:
    """Decodes V2 stream, measures motion/audio, extracts dodge strip & generates V1-vs-V2 comparisons."""
    probe = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(v2_mp4)]
        )
    )
    streams = probe["streams"]
    v_st = next(s for s in streams if s["codec_type"] == "video")
    a_st = next(s for s in streams if s["codec_type"] == "audio")
    assert v_st["width"] == 1080 and v_st["height"] == 1920, f"Bad resolution: {v_st['width']}x{v_st['height']}"
    assert v_st["r_frame_rate"] == "60/1", f"Bad fps: {v_st['r_frame_rate']}"
    assert int(a_st["sample_rate"]) == 48000 and int(a_st["channels"]) == 2, f"Bad audio: {a_st}"
    assert abs(float(probe["format"]["duration"]) - 12.0) < 0.05

    # Read 720 frames via ffmpeg pipe (safe against Windows accented paths!)
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(v2_mp4), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    )
    frames = np.frombuffer(raw, dtype=np.uint8).reshape((-1, 1920, 1080, 3))
    n_frames = len(frames)
    assert n_frames == 720, f"Expected 720 frames, got {n_frames}"

    # Static/hold detection across full native 60fps stream
    small = frames[:, ::8, ::8, 1].astype(np.int16)
    diffs = np.abs(np.diff(small, axis=0)).mean(axis=(1, 2))
    static_frames = int(np.sum(diffs < 0.25))
    max_hold = 0
    run = 0
    for d in diffs:
        run = run + 1 if d < 0.25 else 0
        max_hold = max(max_hold, run)

    # Planos-V2 contact sheet (16 narrative highlights)
    plan_idx = [10, 34, 58, 96, 138, 185, 250, 336, 353, 382, 465, 492, 523, 557, 591, 665]
    ptiles = [cv2.resize(frames[i], (270, 480), interpolation=cv2.INTER_AREA) for i in plan_idx]
    _save_jpg(out_dir / "planos-v2.jpg", np.vstack([np.hstack(ptiles[i : i + 4]) for i in range(0, 16, 4)]))

    # Contato 60fps-style 6x6 strip (every 20 frames across 12s)
    c_idx = [min(719, i * 20) for i in range(36)]
    ctiles = [cv2.resize(frames[i], (216, 384), interpolation=cv2.INTER_AREA) for i in c_idx]
    _save_jpg(qa_dir / "contato-36-v2.jpg", np.vstack([np.hstack(ctiles[i : i + 6]) for i in range(0, 36, 6)]))

    # Dodge Trajectory & Miss Margin Verification Grid (frames around all 5 dodges!)
    dodge_rows = []
    for pf, lbl in [(465, "Esquiva 1"), (492, "Esquiva 2"), (523, "Esquiva 3"), (557, "Esquiva 4"), (591, "Esquiva 5")]:
        row_imgs = []
        for off in (-6, -2, 0, 2, 6):
            fi = int(np.clip(pf + off, 0, 719))
            im = cv2.resize(frames[fi], (270, 480), interpolation=cv2.INTER_AREA)
            cv2.putText(im, f"{lbl} f={fi}", (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.56, (255, 255, 0), 2)
            row_imgs.append(im)
        dodge_rows.append(np.hstack(row_imgs))
    _save_jpg(qa_dir / "esquivas-trajetoria-v2.jpg", np.vstack(dodge_rows))

    # Loudness audit on V2 audio
    ln = subprocess.run(
        ["ffmpeg", "-i", str(v2_mp4), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    ).stderr
    m_ln = re.search(r"\{.*?\}", ln, re.S)
    audio_stats = json.loads(m_ln.group(0)) if m_ln else {}

    # Side-by-side Comparison Image & Synchronized Side-by-Side Comparison Video (V1 vs V2 at 1080p!)
    comp_mp4 = out_dir / "comparativo-v1-v2.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(v1_mp4), "-i", str(v2_mp4),
            "-filter_complex",
            "[0:v]scale=1080:1920:flags=lanczos,drawbox=x=20:y=20:w=220:h=68:color=black@0.65:t=fill,"
            "drawtext=fontfile='C\\:/Windows/Fonts/ariblk.ttf':text='V1 (Original 720p)':x=38:y=42:fontsize=26:fontcolor=white[v1];"
            "[1:v]drawbox=x=20:y=20:w=250:h=68:color=black@0.65:t=fill,"
            "drawtext=fontfile='C\\:/Windows/Fonts/ariblk.ttf':text='V2 (Motor 2.5D + GPU)':x=38:y=42:fontsize=26:fontcolor=cyan[v2];"
            "[v1][v2]hstack=inputs=2,scale=1920:1706[outv]",
            "-map", "[outv]", "-map", "1:a",
            "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k",
            str(comp_mp4),
        ],
        check=True,
    )

    # Side-by-side Contact Sheet Image (`comparativo-v1-v2.jpg`) from exact aligned timestamps
    raw_c = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(comp_mp4), "-vf", "fps=1,scale=720:640,tile=4x3", "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]
    )
    (out_dir / "comparativo-v1-v2.jpg").write_bytes(raw_c)

    # Run medir_referencia.py on V1, V2, and Ref
    med_script = v2_mp4.resolve().parents[4] / "engine" / "medir_referencia.py"
    med_results = {}
    if med_script.exists():
        env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUTF8="1")
        for lbl, p in [("v1", v1_mp4), ("v2", v2_mp4), ("ref", ref_mp4)]:
            if p.exists():
                res = subprocess.run([sys.executable, str(med_script), str(p)], capture_output=True, text=True, encoding="utf-8", env=env, check=True)
                med_results[lbl] = json.loads(res.stdout)

    report = {
        "video": str(v2_mp4),
        "width": int(v_st["width"]),
        "height": int(v_st["height"]),
        "fps": 60,
        "frames": n_frames,
        "duration_s": round(float(probe["format"]["duration"]), 3),
        "audio_sample_rate": int(a_st["sample_rate"]),
        "audio_channels": int(a_st["channels"]),
        "audio_loudness": audio_stats,
        "static_frames_diff_lt_0_25": static_frames,
        "max_hold_frames": max_hold,
        "mean_frame_diff": round(float(diffs.mean()), 3),
        "min_frame_diff": round(float(diffs.min()), 3),
        "medir_referencia_raw": med_results,
    }
    (qa_dir / "qa-report-v2.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    base = Path(__file__).resolve().parents[1]
    generate_pose_sheet(base / "out" / "folha-poses-v2.jpg")
    v1 = base.parent / "queimada" / "Instinto-Supremo.mp4"
    v2 = base / "out" / "Instinto-Supremo-V2.mp4"
    ref = Path(r"C:\Users\willi\Downloads\você prefere qual transformação 🥶 #anime #dragonball #goku (720p) (1).mp4")
    if v2.exists():
        rep = inspect_mp4_and_create_comparisons(v1, v2, ref, base / "qa", base / "out")
        print(json.dumps({k: rep[k] for k in ["width", "height", "fps", "frames", "static_frames_diff_lt_0_25", "max_hold_frames", "mean_frame_diff"]}, indent=2))
