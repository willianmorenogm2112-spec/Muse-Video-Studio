"""Parallel Full Episode Renderer for NICO ENGINE V5 (4 workers on shot boundaries)."""
from __future__ import annotations

import os
import subprocess as sp
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
EP_DIR = Path(__file__).resolve().parent
V5_OUT = EP_DIR / "v5_out"
V5_OUT.mkdir(exist_ok=True)

# Exact shot cuts without cross-cut pose continuity dependency
CUTS = [0, 315, 689, 1140, 1500, 1872, 2130, 2654, 3212, 3600]


def render_part(pair):
    a, b = pair
    sp.run(
        [sys.executable, str(EP_DIR / "filme_v5.py"), "parte", str(a), str(b), *sys.argv[1:]],
        check=True,
    )
    print(f"V5 parte {a}-{b} pronta", flush=True)


if __name__ == "__main__":
    t0 = time.perf_counter()
    if "--juntar" not in sys.argv:
        # Use 2 workers to respect RTX 4060 consumer NVENC concurrent session limits cleanly
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(render_part, zip(CUTS, CUTS[1:])))

    partes_txt = V5_OUT / "partes_v5.txt"
    partes_txt.write_text(
        "".join(
            f"file 'parte-v5-{a}.mp4'\nduration {(b - a) / 60:.8f}\n"
            for a, b in zip(CUTS, CUTS[1:])
        ),
        encoding="utf-8",
    )
    cena_mp4 = V5_OUT / "cena-v5.mp4"
    sp.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(partes_txt), "-c", "copy", str(cena_mp4)],
        check=True,
    )

    sys.path.insert(0, str(EP_DIR.parent))
    from engine_v5.sound_design.mixer_v5 import build_mix_v5, mux_and_master_audio

    mix_wav = V5_OUT / "mix_v5.wav"
    build_mix_v5(EP_DIR / "voz.wav", EP_DIR / "trilha.mp3", mix_wav, 60.0)
    final_mp4 = V5_OUT / "Nico-01-V5.mp4"
    mux_and_master_audio(cena_mp4, mix_wav, final_mp4)
    dt = time.perf_counter() - t0
    print(f"EPISODIO COMPLETO V5 PRONTO em {dt:.2f}s -> {final_mp4}", flush=True)
