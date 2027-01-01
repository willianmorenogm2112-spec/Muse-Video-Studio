"""Parallel 2-Worker Full Episode 02 Renderer (48s, 2880 frames @ 60 fps, NVENC-safe)."""
from __future__ import annotations

import os
import subprocess as sp
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
EP2_DIR = Path(__file__).resolve().parent
EP1_DIR = EP2_DIR.parent / "episodio-01"
V5_OUT = EP2_DIR / "v57_final"
V5_OUT.mkdir(exist_ok=True)

# Exact shot cuts (frames at 60 fps)
CUTS = [0, 195, 561, 825, 1347, 1875, 2283, 2880]


def run_part(pair):
    a, b = pair
    sp.run([sys.executable, str(EP2_DIR / "filme_ep02_full.py"), "parte", str(a), str(b)], check=True)


if __name__ == "__main__":
    t0 = time.perf_counter()
    if "--juntar" not in sys.argv:
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(run_part, zip(CUTS, CUTS[1:])))

    partes_txt = V5_OUT / "partes_ep02.txt"
    partes_txt.write_text(
        "".join(f"file 'parte-ep02-{a}.mp4'\nduration {(b - a) / 60:.8f}\n" for a, b in zip(CUTS, CUTS[1:])),
        encoding="utf-8",
    )
    cena_mp4 = V5_OUT / "cena-ep02-v5.mp4"
    sp.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(partes_txt), "-c", "copy", str(cena_mp4)],
        check=True,
    )

    sys.path.insert(0, str(EP2_DIR.parent))
    from engine_v5.sound_design.mixer_v5 import mux_and_master_audio
    from engine_v5.sound_design.sfx_ep02 import build_ep02_full_mix

    mix_wav = V5_OUT / "mix_ep02_full.wav"
    build_ep02_full_mix(EP2_DIR / "voz.wav", EP2_DIR / "trilha57.flac", mix_wav, 48.0)

    final_mp4 = V5_OUT / "Nico-02-V5.7.mp4"
    mux_and_master_audio(cena_mp4, mix_wav, final_mp4)

    sp.run([sys.executable, str(EP2_DIR / "filme_ep02_full.py"), "board"], check=True)
    dt = time.perf_counter() - t0
    print(f"EPISODIO 02 COMPLETO PRONTO em {dt:.2f}s -> {final_mp4}", flush=True)
