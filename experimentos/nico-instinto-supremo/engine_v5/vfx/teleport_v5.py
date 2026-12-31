"""Teleport & Super-Speed VFX V5: Golden Hiraishin flash, spatial warp rings, lightning arcs & overhead pattern."""
from __future__ import annotations

import math

import numpy as np
import skia

from engine_v5.core.colors import GOLD_ACCENT, INK_DEEP, WHITE
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, make_paint
from engine_v5.core.math_utils import PROFILER, clamp, smootherstep


def draw_teleport_flash_v5(
    canvas: skia.Canvas,
    cx: float,
    cy: float,
    t_s: float,
    trigger_t: float,
    color: int = GOLD_ACCENT,
    duration: float = 0.34,
) -> float:
    """Renders an explosive golden anime teleport flash (spatial rings + vertical thunderbolt + cross flare).

    Returns flash intensity in [0..1] for GPU shader integration.
    """
    dt = t_s - trigger_t
    if dt < 0.0 or dt > duration:
        return 0.0
    with PROFILER.track("vfx.teleport_flash_v5"):
        u = dt / duration
        inv = 1.0 - u

        # 1. Vertical golden thunderbolt pillar
        w_bolt = 135.0 * (inv ** 1.4)
        sh = skia.GradientShader.MakeLinear(
            [(cx - w_bolt, cy), (cx + w_bolt, cy)],
            [0x00FFD83B, (int(220 * inv) << 24) | color, (int(245 * inv) << 24) | WHITE, (int(220 * inv) << 24) | color, 0x00FFD83B],
            [0.0, 0.3, 0.5, 0.7, 1.0],
        )
        canvas.drawRect(skia.Rect.MakeXYWH(cx - w_bolt, cy - 1100, w_bolt * 2.0, 2200), skia.Paint(Shader=sh))

        # 2. Expanding spatial warp shock rings
        r = 60.0 + (1.0 - (1.0 - u) ** 3) * 440.0
        canvas.drawCircle(cx, cy, r, make_paint(color, 14.0 * inv, int(230 * inv)))
        canvas.drawCircle(cx, cy, r * 0.72, make_paint(WHITE, 6.0 * inv, int(245 * inv)))

        # 3. Four-point sakuga star flare
        star_l = 320.0 * (inv ** 0.7)
        star_w = 24.0 * inv
        draw_path(
            canvas, WHITE,
            [
                (cx, cy - star_l), (cx + star_w, cy - star_w),
                (cx + star_l * 0.85, cy), (cx + star_w, cy + star_w),
                (cx, cy + star_l), (cx - star_w, cy + star_w),
                (cx - star_l * 0.85, cy), (cx - star_w, cy - star_w),
            ],
            alpha=int(240 * inv),
        )

        # 4. Crackling golden lightning bolts radiating out
        for k in range(8):
            ang = k * (math.tau / 8.0) + trigger_t * 5.0
            pts = [(cx, cy)]
            for seg in range(1, 5):
                rr = seg * (68.0 + 38.0 * u)
                jit = math.sin(trigger_t * 31.0 + k * 2.7 + seg * 4.1) * 32.0
                pts.append((cx + math.cos(ang) * rr - math.sin(ang) * jit, cy + math.sin(ang) * rr + math.cos(ang) * jit))
            draw_line(canvas, color, 6.5 * inv, *pts, alpha=int(225 * inv))
            draw_line(canvas, WHITE, 2.4 * inv, *pts, alpha=int(245 * inv))

        return float(clamp((inv ** 2.2) * 0.55, 0.0, 0.55))


def draw_golden_aura_v5(
    canvas: skia.Canvas,
    cx: float,
    floor_y: float,
    power: float,
    t_s: float,
) -> None:
    """Golden Lightning-Flash cloak aura around Nico during Episode 02 teleports."""
    if power <= 0.02:
        return
    with PROFILER.track("vfx.golden_aura_v5"):
        sh = skia.GradientShader.MakeRadial(
            (cx, floor_y - 250.0), 460.0,
            [(int(175 * power) << 24) | GOLD_ACCENT, (int(65 * power) << 24) | 0xFF9E1C, 0x00FF9E1C],
            [0.0, 0.55, 1.0],
        )
        canvas.drawCircle(cx, floor_y - 250.0, 460.0, skia.Paint(Shader=sh))

        # Jagged golden sparks & speed wisps
        for k in range(9):
            phase = t_s * 26.0 + k * 1.9
            ang = k * (math.tau / 9.0) + math.sin(t_s * 5.0 + k) * 0.35
            x0 = cx + math.cos(ang) * (135.0 + 55.0 * math.sin(phase))
            y0 = floor_y - 240.0 + math.sin(ang) * (240.0 + 45.0 * math.cos(phase * 0.8))
            pts = [(x0, y0)]
            for seg in range(1, 4):
                pts.append((
                    x0 + math.cos(ang + 0.3 * seg) * (32.0 * seg) + math.sin(phase * 2.2 + seg * 3.1) * 34.0,
                    y0 - seg * 42.0 + math.cos(phase * 1.7 + seg * 2.4) * 24.0,
                ))
            draw_line(canvas, GOLD_ACCENT, 6.2, *pts, alpha=int(215 * power))
            draw_line(canvas, WHITE, 2.3, *pts, alpha=int(245 * power))


def draw_superspeed_trails_v5(
    canvas: skia.Canvas,
    x: float,
    y: float,
    vx: float,
    t_s: float,
    color: int = 0x38FF9C,
    intensity: float = 1.0,
) -> None:
    """Horizontal emerald-gold lightning slipstream behind Rival #1's super speed."""
    if intensity <= 0.04:
        return
    with PROFILER.track("vfx.superspeed_v5"):
        sgn = -1.0 if vx >= 0 else 1.0
        for row in range(7):
            ry = y - 420.0 + row * 68.0 + 12.0 * math.sin(t_s * 28.0 + row)
            length = 280.0 + (row % 3) * 140.0
            pts = [(x, ry)]
            for seg in range(1, 5):
                jx = x + sgn * (length * seg / 4.0)
                jy = ry + math.sin(t_s * 42.0 + row * 1.7 + seg * 2.9) * 22.0
                pts.append((jx, jy))
            draw_line(canvas, color, 8.0 * intensity, *pts, alpha=int(185 * intensity))
            draw_line(canvas, WHITE, 2.8 * intensity, *pts, alpha=int(225 * intensity))


def draw_overhead_teleport_pattern_v5(canvas: skia.Canvas, t_s: float, local_u: float) -> None:
    """Top-down tactical view revealing Nico's golden zigzag jumps always ending behind Rival #1."""
    with PROFILER.track("camera.overhead_teleport_v5"):
        u = clamp(local_u, 0.0, 1.0)
        canvas.save()
        canvas.translate(540.0, 960.0)
        canvas.rotate(-5.0 + 8.0 * u)
        sc = 0.96 + 0.16 * u
        canvas.scale(sc, sc)
        canvas.translate(-540.0, -960.0)

        # Court hardwood
        canvas.drawColor(0xFF281A3D)
        for j in range(-16, 48):
            canvas.drawRect(skia.Rect.MakeXYWH(-800, j * 56, 2800, 54), make_paint((0x78395B, 0x7E3E60, 0x723556)[j % 3]))
        for lx in (42, 1038):
            draw_line(canvas, WHITE, 12, (lx, -700), (lx, 1800))
        draw_line(canvas, WHITE, 12, (-700, 960), (1800, 960))
        canvas.drawCircle(540, 960, 220, make_paint(WHITE, 9))

        # Rival #1 in center facing UP (-Y)
        r_x, r_y = 540.0, 920.0
        draw_oval(canvas, 0x18102A, r_x + 18, r_y + 24, 95, 72, alpha=130)
        draw_oval(canvas, 0x22B466, r_x, r_y + 12, 88, 48, 4.5)
        draw_oval(canvas, 0xF5D245, r_x, r_y - 12, 58, 54, 4.5)
        draw_line(canvas, WHITE, 6.0, (r_x - 40, r_y - 54), (r_x, r_y - 90), (r_x + 40, r_y - 54))

        # Zigzag golden teleport nodes converging onto the exact spot BEHIND Rival #1!
        nodes = [
            (220.0, 420.0),
            (860.0, 560.0),
            (240.0, 1260.0),
            (840.0, 1340.0),
            (540.0, 1140.0),  # Always behind Rival #1's back!
        ]
        prog = u * (len(nodes) - 1)
        for i in range(len(nodes) - 1):
            seg_u = clamp(prog - i, 0.0, 1.0)
            if seg_u <= 0.0:
                continue
            p0 = np.asarray(nodes[i])
            p1 = np.asarray(nodes[i + 1])
            pm = p0 + (p1 - p0) * seg_u
            draw_line(canvas, GOLD_ACCENT, 16.0, p0, pm, alpha=210)
            draw_line(canvas, WHITE, 6.0, p0, pm, alpha=245)
            draw_oval(canvas, GOLD_ACCENT, p0[0], p0[1], 24, 24, 3.5)

        # Highlight target circle behind Rival #1's back when u > 0.72
        if u > 0.72:
            pulse_r = 72.0 + 18.0 * math.sin(t_s * 18.0)
            a_t = int(235 * smootherstep(u, 0.72, 0.90))
            canvas.drawCircle(540.0, 1140.0, pulse_r, make_paint(0xFF4258, 9.0, a_t))
            canvas.drawCircle(540.0, 1140.0, pulse_r * 1.32, make_paint(GOLD_ACCENT, 5.0, int(a_t * 0.75)))

        # Nico's top-down position at active node
        idx_cur = min(len(nodes) - 1, int(prog))
        nx, ny = nodes[idx_cur]
        draw_oval(canvas, 0xFFD538, nx, ny + 8, 82, 44, 4.5)
        draw_oval(canvas, 0x161632, nx, ny - 10, 56, 52, 4.5)
        draw_line(canvas, 0x4DF7FF, 10.0, (nx - 52, ny + 8), (nx, ny + 40, nx + 52, ny + 8))
        draw_line(canvas, GOLD_ACCENT, 7.0, (nx + 28, ny - 32), (nx + 52, ny - 44))

        canvas.restore()
