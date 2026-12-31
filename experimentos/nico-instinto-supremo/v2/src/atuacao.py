"""Controles de atuação reutilizáveis. Tempos em segundos, distâncias no espaço do rig."""

import numpy as np
from math import exp
from scipy.ndimage import gaussian_filter1d


def envelope(voz, sr, fps=60):
    x = np.asarray(voz, dtype=float)
    if x.ndim > 1:
        x = x.mean(axis=1)
    n = round(sr / fps)
    x = np.pad(x, (0, (-len(x)) % n))
    rms = np.sqrt(np.mean(x.reshape(-1, n) ** 2, axis=1))
    return np.clip(
        gaussian_filter1d(rms, 1.2) / max(1e-9, np.percentile(rms, 92)), 0, 1
    )


def pulso(t, centro, largura):
    return exp(-(((t - centro) / largura) ** 2))


def piscar(t, marcas):
    return 1 - max((pulso(t, m, 0.047) for m in marcas), default=0)


def gesto(p, t, inicio, pico, fim, lado=1, forca=1):
    """Antecipação, acento e retorno com atraso da cabeça e da mão."""
    if not inicio < t < fim:
        return

    def peso(atraso):
        u = (t - inicio) / (fim - inicio)
        centro = (pico - inicio) / (fim - inicio) + atraso
        return (
            forca
            * min(1, u * 10, (1 - u) * 10)
            * (
                pulso(u, centro, 0.17)
                - 0.32 * pulso(u, centro - 0.25, 0.105)
                - 0.12 * pulso(u, centro + 0.31, 0.1)
            )
        )

    p["hip_x"] += lado * 16 * peso(-0.07)
    p["hip_y"] += 9 * peso(-0.09)
    p["spine_lean"] += lado * 8 * peso(0)
    p["chest_yaw"] += lado * 12 * peso(0)
    p["head_pitch"] += 8 * peso(0.055)
    p["head_yaw"] -= lado * 13 * peso(0.035)
    hand = "rh_" if lado > 0 else "lh_"
    p[hand + "y"] -= 78 * peso(0.085)
    p[hand + "x"] += lado * 22 * peso(0.05)
