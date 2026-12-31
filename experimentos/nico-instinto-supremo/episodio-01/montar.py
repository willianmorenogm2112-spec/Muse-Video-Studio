"""Renderiza em paralelo. Os limites são cortes sem continuidade de pose."""

import sys, subprocess as sp, os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

os.environ["OPENBLAS_NUM_THREADS"] = "1"
cuts = [0, 315, 689, 1140, 1500, 1872, 2130, 2654, 3212, 3600]


def render(pair):
    a, b = pair
    sp.run(
        [sys.executable, "filme.py", "parte", str(a), str(b), *sys.argv[1:]], check=True
    )
    print("pronto", a, b, flush=True)


if "--juntar" not in sys.argv:
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(render, zip(cuts, cuts[1:])))
Path("partes.txt").write_text(
    "".join(
        f"file 'parte-{a}.mp4'\nduration {(b - a) / 60:.8f}\n"
        for a, b in zip(cuts, cuts[1:])
    )
)
sp.run(
    "ffmpeg -v error -y -f concat -safe 0 -i partes.txt -c copy cena.mp4".split(),
    check=True,
)
for script in ["som.py", "verificar.py"]:
    sp.run([sys.executable, script], check=True)
