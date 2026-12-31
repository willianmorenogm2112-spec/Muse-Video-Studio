"""Subtitle Engine: Kinetic word-timed captions locked to Mako TTS & Shorts safe zones."""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List

import skia

from facial_animation import make_paint
from physics_engine import ease_out_back

INK = 0x101028
WHITE = 0xFFFFFF
GOLD = 0xFFD532
CYAN = 0x4DF7FF
RED_HOT = 0xFF4757


@dataclass
class CaptionBlock:
    t0: float
    t1: float
    words: List[tuple[str, int, float]]  # (word_text, color_hex, scale_mult)
    tilt_deg: float = 0.0
    whisper: bool = False
    shake_amp: float = 0.0


def get_instinto_captions() -> List[CaptionBlock]:
    """Curated kinetic phrase blocks strictly calibrated to Mako's actual spoken timing."""
    return [
        CaptionBlock(0.00, 0.86, [("CINCO", GOLD, 1.15), ("BOLAS", RED_HOT, 1.15)], tilt_deg=-2.0),
        CaptionBlock(0.86, 1.66, [("NA", WHITE, 1.0), ("SUA", WHITE, 1.0), ("DIREÇÃO!", GOLD, 1.15)]),
        CaptionBlock(1.94, 2.86, [("E", WHITE, 1.0), ("SÓ", WHITE, 1.0), ("SOBROU", CYAN, 1.08), ("VOCÊ", GOLD, 1.14)]),
        CaptionBlock(2.86, 3.82, [("NA", WHITE, 1.0), ("QUEIMADA!", GOLD, 1.18)], tilt_deg=2.0),
        CaptionBlock(3.98, 5.15, [("FECHA", 0xB8F5FF, 0.95), ("OS", 0xB8F5FF, 0.95), ("OLHOS...", CYAN, 1.05)], whisper=True),
        CaptionBlock(5.76, 6.42, [("INSTINTO", CYAN, 1.24)], tilt_deg=-3.0, shake_amp=4.0),
        CaptionBlock(6.42, 7.45, [("SUPREMO!", WHITE, 1.32)], tilt_deg=-4.0, shake_amp=7.0),
        CaptionBlock(9.96, 10.74, [("ELE", WHITE, 1.05), ("DESVIOU", CYAN, 1.14)]),
        CaptionBlock(10.74, 11.58, [("DE", WHITE, 1.05), ("TODAS!", GOLD, 1.26)], tilt_deg=2.5),
    ]


def draw_captions(
    canvas: skia.Canvas,
    blocks: List[CaptionBlock],
    t_s: float,
    w: int = 1080,
    h: int = 1920,
    y_center: float = 1435.0,
) -> None:
    """Draws high-legibility kinetic captions in safe lower-middle Shorts band (above bottom 22%)."""
    active: CaptionBlock | None = None
    for b in blocks:
        if b.t0 <= t_s < b.t1:
            active = b
            break
    if active is None:
        return

    age = max(0.0, t_s - active.t0)
    pop = ease_out_back(min(1.0, age / 0.16), overshoot=1.45) if not active.whisper else min(1.0, age / 0.25)
    alpha = 255
    if active.whisper:
        alpha = int(225 * min(1.0, age / 0.22) * min(1.0, max(0.0, (active.t1 - t_s) / 0.20)))

    tf = skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf")
    base_sz = 72.0 if not active.whisper else 62.0

    # Measure line & auto-fit cleanly inside 860 px mobile safe margin (avoiding right 15% edge)
    items = []
    total_w = 0.0
    gap = 20.0
    for txt, col, sc in active.words:
        fn = skia.Font(tf, base_sz * sc)
        tw = fn.measureText(txt)
        items.append((txt, col, fn, tw))
        total_w += tw
    total_w += gap * max(0, len(items) - 1)
    fit_scale = min(1.0, 820.0 / max(1.0, total_w))

    sx_shake = active.shake_amp * math.sin(t_s * 54.0) if active.shake_amp > 0 else 0.0
    sy_shake = active.shake_amp * math.cos(t_s * 67.0) * 0.7 if active.shake_amp > 0 else 0.0

    canvas.save()
    canvas.translate(w * 0.5 + sx_shake, y_center + sy_shake)
    canvas.rotate(active.tilt_deg * (1.0 - 0.35 * min(1.0, age / 0.3)))
    canvas.scale(pop * fit_scale, pop * fit_scale)

    cur_x = -total_w * 0.5
    for txt, col, fn, tw in items:
        # Crisp offset drop shadow + heavy outline + punch color
        canvas.drawString(txt, float(cur_x + 5), 7.0, fn, make_paint(0x000000, 0.0, int(alpha * 0.75)))
        canvas.drawString(txt, float(cur_x), 0.0, fn, make_paint(INK, 18.0, alpha))
        canvas.drawString(txt, float(cur_x), 0.0, fn, make_paint(col, 0.0, alpha))
        cur_x += tw + gap

    canvas.restore()
