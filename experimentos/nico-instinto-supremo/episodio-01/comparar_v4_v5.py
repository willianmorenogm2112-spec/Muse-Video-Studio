"""Generates V4 vs V5 side-by-side comparison videos (1x and 0.5x slow motion) using exact story intervals."""
from __future__ import annotations

import subprocess as sp
from pathlib import Path

EP_DIR = Path(__file__).resolve().parent
V5_OUT = EP_DIR / "v5_out"


def build_comparisons(
    v4_mp4: Path,
    v5_15s_mp4: Path,
    out_1x: Path,
    out_slow: Path,
    start_s: float = 29.0,
    dur_s: float = 15.0,
) -> None:
    # 1. Side-by-side 1x comparison (29.0s -> 44.0s, 1440x1280 @ 60fps)
    filter_1x = (
        f"[0:v]trim=start={start_s}:duration={dur_s},setpts=PTS-STARTPTS,"
        f"drawbox=x=16:y=16:w=270:h=52:color=black@0.70:t=fill,"
        f"drawtext=text='V4 (dc62458)':x=30:y=28:fontsize=30:fontcolor=0xFFCC66[v4];"
        f"[1:v]setpts=PTS-STARTPTS,"
        f"drawbox=x=16:y=16:w=315:h=52:color=black@0.70:t=fill,"
        f"drawtext=text='NICO ENGINE V5':x=30:y=28:fontsize=30:fontcolor=0x72FAFF[v5];"
        f"[v4][v5]hstack=inputs=2[v]"
    )
    sp.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(v4_mp4),
            "-i", str(v5_15s_mp4),
            "-filter_complex", filter_1x,
            "-map", "[v]", "-map", "1:a?",
            "-c:v", "h264_nvenc", "-preset", "p4", "-b:v", "12M",
            "-c:a", "aac", "-b:a", "192k",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out_1x),
        ],
        check=True,
    )

    # 2. Side-by-side 0.5x slow-motion comparison of Transformation + 5 Dodges (35.0s -> 43.2s -> 16.4s slowmo)
    rel_start = 35.0 - start_s  # 6.0s inside the 15s clip
    rel_dur = 8.2
    filter_slow = (
        f"[0:v]trim=start=35.0:duration={rel_dur},setpts=2.0*(PTS-STARTPTS),"
        f"drawbox=x=16:y=16:w=340:h=52:color=black@0.72:t=fill,"
        f"drawtext=text='V4 (0.5x SLOW-MO)':x=30:y=28:fontsize=28:fontcolor=0xFFCC66[v4];"
        f"[1:v]trim=start={rel_start}:duration={rel_dur},setpts=2.0*(PTS-STARTPTS),"
        f"drawbox=x=16:y=16:w=360:h=52:color=black@0.72:t=fill,"
        f"drawtext=text='V5 (0.5x SLOW-MO)':x=30:y=28:fontsize=28:fontcolor=0x72FAFF[v5];"
        f"[v4][v5]hstack=inputs=2[v]"
    )
    sp.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(v4_mp4),
            "-i", str(v5_15s_mp4),
            "-filter_complex", filter_slow,
            "-map", "[v]", "-an",
            "-r", "60",
            "-c:v", "h264_nvenc", "-preset", "p4", "-b:v", "12M",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out_slow),
        ],
        check=True,
    )
    print("Comparisons built:", out_1x, out_slow)


if __name__ == "__main__":
    build_comparisons(
        v4_mp4=EP_DIR / "Nico-01.mp4",
        v5_15s_mp4=V5_OUT / "Teste-15s-V5.mp4",
        out_1x=V5_OUT / "Comparativo-V4-vs-V5-15s.mp4",
        out_slow=V5_OUT / "Comparativo-V4-vs-V5-SlowMo-0.5x.mp4",
    )
