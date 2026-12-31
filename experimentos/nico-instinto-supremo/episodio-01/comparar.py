"""Compara ações idênticas a 1x, sem repetir o áudio."""

import sys

import subprocess as sp

from pathlib import Path


anterior = Path(sys.argv[1])

atual = Path("Nico-01.mp4")

if anterior.resolve() == atual.resolve():
    raise ValueError("Selecione outro arquivo para comparar")

# Diálogo, reação, transformação, esquivas e passo final.

trechos = [(189, 297), (1396, 1498), (2130, 2310), (2352, 2616), (3212, 3306)]

selecao = "+".join(f"between(n,{a},{b})" for a, b in trechos)

filtros = []

for i, (nome, cor) in enumerate([("705cb99", "white"), ("V4", "0x7AF9FB")]):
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
