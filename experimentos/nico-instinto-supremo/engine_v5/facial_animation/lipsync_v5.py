"""Phonetic Viseme Lip-Sync V5.5: Real-time formant/spectral band analysis mapping audio frames to anime mouth shapes.

Distinguishes closed (M), rounded (O/U), wide (E/I), open (A), and fricative (F/S) mouth visemes
directly from WAV audio without heavy external ML dependencies.
"""
from __future__ import annotations

from typing import List, Tuple

import numpy as np


def compute_viseme_track(samples: np.ndarray, sr: int, fps: int = 60) -> Tuple[np.ndarray, List[str]]:
    """Computes per-frame (openness [0..1], viseme_code ['X','M','A','E','O','F']) from mono/stereo PCM."""
    x = np.asarray(samples, dtype=np.float32)
    if x.ndim > 1:
        x = x.mean(axis=1)
    peak_raw = max(1e-5, float(np.max(np.abs(x))))
    x = x / peak_raw

    step = max(1, sr // fps)
    win = max(step * 2, 1024)
    n_frames = max(1, len(x) // step)

    freqs = np.fft.rfftfreq(win, d=1.0 / sr)
    m_low = (freqs >= 120) & (freqs < 650)     # F1 low / O, U
    m_mid = (freqs >= 650) & (freqs < 2100)    # F1-F2 open / A, E
    m_hi = (freqs >= 2100) & (freqs < 5500)    # F2-F3 wide / I, E, F, S
    m_fric = (freqs >= 4000) & (freqs < 9000)  # Sibilants / F, S, T

    rms_arr = np.zeros(n_frames, dtype=np.float32)
    visemes: List[str] = ["X"] * n_frames
    hann = np.hanning(win).astype(np.float32)

    for i in range(n_frames):
        s0 = i * step
        seg = x[s0 : s0 + win]
        if len(seg) < win:
            seg = np.pad(seg, (0, win - len(seg)))
        rms = float(np.sqrt(np.mean(seg * seg)))
        rms_arr[i] = rms
        if rms < 0.025:
            visemes[i] = "X"
            continue

        spec = np.abs(np.fft.rfft(seg * hann))
        e_low = float(np.mean(spec[m_low])) + 1e-6
        e_mid = float(np.mean(spec[m_mid])) + 1e-6
        e_hi = float(np.mean(spec[m_hi])) + 1e-6
        e_fr = float(np.mean(spec[m_fric])) + 1e-6
        tot = e_low + e_mid + e_hi

        r_low = e_low / tot
        r_mid = e_mid / tot
        r_hi = e_hi / tot

        if e_fr / (e_low + e_mid) > 0.65:
            visemes[i] = "F"  # F/S/T narrow teeth
        elif r_low > 0.56:
            visemes[i] = "O"  # O/U rounded narrow
        elif r_mid > 0.36:
            visemes[i] = "A"  # A wide open
        elif r_hi > 0.28:
            visemes[i] = "E"  # E/I horizontal smile
        else:
            visemes[i] = "A"

    p98 = max(1e-4, float(np.percentile(rms_arr, 98)))
    openness = np.clip(rms_arr / p98, 0.0, 1.0)
    # Smooth openness gently while preserving sharp consonant closures
    for i in range(1, n_frames):
        openness[i] = 0.65 * openness[i] + 0.35 * openness[i - 1]
        if openness[i] < 0.08:
            visemes[i] = "X"
    return openness, visemes
