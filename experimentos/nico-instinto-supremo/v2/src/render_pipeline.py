"""Render Pipeline: Native 1080x1920 @ 60fps Skia + ModernGL GPU GLSL Shader -> FFmpeg H.264 MP4."""
from __future__ import annotations

import argparse
import subprocess
import sys
import time
from pathlib import Path

from anime_effects import GLShaderCompositor
from story_director import FPS, H, TOTAL_FRAMES, W, InstintoSupremoV2Director


def render_video(base_dir: Path, out_mp4: Path, preview_only: bool = False) -> None:
    audio_dir = base_dir / "assets" / "audio"
    mix_wav = audio_dir / "mix_v2.wav"
    if not mix_wav.exists():
        from sound_director import build_audio_mix
        build_audio_mix(audio_dir, mix_wav)

    director = InstintoSupremoV2Director(audio_dir)
    gl = GLShaderCompositor(W, H)

    if preview_only:
        import cv2
        import numpy as np
        # Quick 16-panel director preview sheet
        sample_frames = [8, 32, 56, 98, 140, 185, 255, 336, 353, 378, 465, 492, 523, 557, 591, 665]
        tiles = []
        for f in sample_frames:
            rgba = director.render_skia_frame(f)
            tr = director.trans_states[f]
            cm = director.cam_states[f]
            bgr = gl.process(
                rgba, tr.t_s,
                bloom_amt=0.30 + 0.28 * tr.aura_power,
                bloom_thresh=0.80,
                distort=tr.air_distort,
                blur_vec=(cm.blur_dx, cm.blur_dy),
                radial_blur=cm.radial_blur,
                chroma=cm.chroma_ab,
                bnw=tr.is_bnw_impact,
                bnw_inv=tr.bnw_invert,
                flash=tr.burst_flash,
                ui_grade=tr.ambient_dim,
            )
            thumb = cv2.resize(bgr, (270, 480), interpolation=cv2.INTER_AREA)
            cv2.putText(thumb, f"f={f} {cm.shot_id}", (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (255, 255, 0), 2)
            tiles.append(thumb)
        gl.release()
        grid = np.vstack([np.hstack(tiles[i : i + 4]) for i in range(0, 16, 4)])
        ok, buf = cv2.imencode(".jpg", grid, [cv2.IMWRITE_JPEG_QUALITY, 93])
        assert ok
        prev_jpg = base_dir / "out" / "previa-v2.jpg"
        buf.tofile(str(prev_jpg))
        print(f"PREVIEW_OK -> {prev_jpg}")
        return

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-s", f"{W}x{H}", "-pix_fmt", "bgr24", "-r", str(int(FPS)), "-i", "-",
        "-i", str(mix_wav),
        "-c:v", "libx264", "-profile:v", "high", "-level:v", "4.2",
        "-crf", "13", "-preset", "medium", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart",
        str(out_mp4),
    ]

    t_start = time.perf_counter()
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        assert proc.stdin is not None
        for f in range(TOTAL_FRAMES):
            rgba = director.render_skia_frame(f)
            tr = director.trans_states[f]
            cm = director.cam_states[f]
            bgr = gl.process(
                rgba, tr.t_s,
                bloom_amt=0.30 + 0.28 * tr.aura_power,
                bloom_thresh=0.80,
                distort=tr.air_distort,
                blur_vec=(cm.blur_dx, cm.blur_dy),
                radial_blur=cm.radial_blur,
                chroma=cm.chroma_ab,
                bnw=tr.is_bnw_impact,
                bnw_inv=tr.bnw_invert,
                flash=tr.burst_flash,
                ui_grade=tr.ambient_dim,
            )
            proc.stdin.write(bgr.tobytes())
        proc.stdin.close()
        proc.wait()
        assert proc.returncode == 0, f"FFmpeg failed with {proc.returncode}"

    gl.release()
    dt = time.perf_counter() - t_start
    print(f"RENDER_OK -> {out_mp4} ({TOTAL_FRAMES} frames in {dt:.1f}s, {TOTAL_FRAMES/dt:.1f} fps)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    base = Path(__file__).resolve().parents[1]
    render_video(base, base / "out" / "Instinto-Supremo-V2.mp4", preview_only=args.preview)
