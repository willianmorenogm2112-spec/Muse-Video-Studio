"""Compara ações idênticas a 1x, sem repetir o áudio."""

import sys
import subprocess as sp
from pathlib import Path

anterior = Path(sys.argv[1])
atual = Path("Nico-01.mp4")
if anterior.resolve() == atual.resolve():
    raise ValueError("Selecione outro arquivo para comparar")
# Trechos de fala, lançamento, surpresa, virada e salto.
trechos = [(190, 304), (722, 848), (1400, 1490), (2358, 2574), (3340, 3490)]
selecao = "+".join(f"between(n,{a},{b})" for a, b in trechos)
filtros = []
for i, (nome, cor) in enumerate([("ANTES", "white"), ("AGORA", "0x7AF9FB")]):
    filtros.append(
        f"[{i}:v]select='{selecao}',setpts=N/(60*TB),scale=540:960,pad=540:1040:0:80:0x101326,drawtext=fontfile='C\\:/Windows/Fonts/ariblk.ttf':text={nome}:fontsize=30:fontcolor={cor}:x=(w-tw)/2:y=24[v{i}]"
    )
filtros.append("[v0][v1]hstack=inputs=2[out]")
sp.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        str(anterior),
        "-i",
        str(atual),
        "-filter_complex",
        ";".join(filtros),
        "-map",
        "[out]",
        "-an",
        "-c:v",
        "libx264",
        "-crf",
        "17",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "Comparativo.mp4",
    ],
    check=True,
)
