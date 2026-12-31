"""Mixagem em estéreo. Execute depois de filme.py."""

import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io.wavfile import write
import subprocess as sp

R = 48000
N = 60 * R
rng = np.random.default_rng(8)


def load(path):
    raw = sp.check_output(
        f"ffmpeg -v error -i {path} -ar 48000 -ac 2 -f f32le -".split()
    )
    x = np.frombuffer(raw, "<f4").reshape(-1, 2)
    return np.pad(x[:N], ((0, max(0, N - len(x))), (0, 0)))


def env(points):
    a, b = zip(*points)
    return np.interp(np.arange(N) / R, a, b)[:, None]


voice = load("voz.wav")
voice = np.tanh(voice * 1.72) * 0.68
music = load("trilha.mp3")
music *= 0.86 * env(
    [
        (0, 0.32),
        (10, 0.24),
        (19, 0.32),
        (24, 0.43),
        (25, 0.16),
        (28, 0.12),
        (29, 0),
        (31, 0),
        (34, 0.26),
        (35.42, 0.08),
        (35.55, 0.43),
        (39, 0.36),
        (42.6, 0.42),
        (44, 0.17),
        (50, 0.21),
        (52.41, 0.04),
        (54.38, 0),
        (56, 0.13),
        (58.26, 0),
        (59.09, 0.34),
        (59.84, 0.27),
        (60, 0),
    ]
)
mix = voice + music


def add(at, x, pan=0):
    i = round(at * R)
    y = x[: N - i]
    mix[i : i + len(y)] += y[:, None] * np.sqrt([1 - pan, 1 + pan])


def thump(at, A=0.35, p=1):
    t = np.arange(int(0.47 * R)) / R
    add(
        at,
        A
        * np.sin(6.283 * p * (52 * t + 2.6 * (1 - np.exp(-55 * t))))
        * np.exp(-12 * t),
    )


def rush(hit, d=0.36, pan=0.5, level=0.21, band=(280, 4600)):
    t = np.arange(round(R * d)) / R
    n = sosfilt(
        butter(2, band, btype="band", fs=R, output="sos"), rng.normal(size=len(t))
    )
    add(hit - 0.58 * d, n * np.sin(np.pi * t / d) ** 3 * level, pan)


for j, at in enumerate(
    [
        3.11,
        5.25,
        8.46,
        11.48,
        13.36,
        13.84,
        15.93,
        16.76,
        17.29,
        19,
        21.62,
        21.85,
        22.08,
        22.31,
        24.96,
        26.18,
        31.22,
        34.12,
        35.56,
        36.61,
        39.83,
        40.48,
        41.26,
        41.97,
        42.54,
        44.2,
        48.12,
        50.76,
        54.23,
    ]
):
    rush(
        at,
        0.47 if at >= 35 else 0.32,
        (-1) ** j * 0.56,
        0.165 if 39 < at < 43 else 0.125,
    )
for at in [0, 9.73, 13.35, 20.62, 21.63, 25, 26.2, 34.12, 35.55, 36.62, 42.57, 54.49]:
    thump(at, 0.42, 1.65 if at == 20.62 else 1)
for at in [29.04, 30.19, 31.21]:
    thump(at, 0.34, 0.84)
    thump(at + 0.16, 0.21, 0.98)
for corte, pan in [
    (12.17, 0.37),
    (17.18, 0.64),
    (26.2, -0.55),
    (38.94, 0.38),
    (46.2, -0.33),
    (57.24, 0.5),
]:
    rush(corte, 0.27, pan, 0.075, (520, 3750))
thump(33.96, 0.27, 1.18)
rush(0.34, 0.43, 0.55, 0.065)
rush(1.06, 0.38, -0.58, 0.075)
thump(1.32, 0.32)
rush(34.54, 2.95, 0, 0.22, (120, 1600))
rush(36.52, 1.75, 0, 0.10, (250, 6800))
for at in [8.48, 54.52]:
    t = np.arange(int(0.32 * R)) / R
    add(
        at,
        0.12
        * np.sin(6.283 * (2210 * t + 0.65 * np.sin(105 * t)))
        * np.sin(np.pi * t / 0.32) ** 0.6,
    )
for delay, amp in [(0.135, 0.19), (0.27, 0.09)]:
    a, b = int(35.43 * R), int(37.25 * R)
    add(35.43 + delay, voice[a:b, 0] * amp, 0.36 if delay < 0.2 else -0.36)
write("mix.wav", R, (np.tanh(mix) * 31800).astype("int16"))
if __name__ == "__main__":
    from pathlib import Path

    if Path("cena.mp4").exists() and "--mix" not in __import__("sys").argv:
        sp.run(
            "ffmpeg -v error -y -i cena.mp4 -i mix.wav -c:v copy -af loudnorm=I=-15:TP=-1.5:LRA=8 -ar 48000 -c:a aac -b:a 192k -movflags +faststart Nico-01.mp4".split(),
            check=True,
        )
