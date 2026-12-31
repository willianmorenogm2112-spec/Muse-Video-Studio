"""Anime VFX V5: Multi-layer energy aura, branching lightning, turbulent particles, debris, shockwaves & speedlines."""
from __future__ import annotations

import math
from typing import Sequence

import numpy as np
import skia

from engine_v5.core.colors import CYAN_CORE, CYAN_ENERGY, INK_DEEP, WHITE
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, make_paint
from engine_v5.core.math_utils import PROFILER, clamp


class DebrisFieldV5:
    """Deterministic court pebbles & glowing energy shards that levitate before blast and erupt outward."""

    def __init__(self, count: int = 48, seed: int = 29) -> None:
        rng = np.random.default_rng(seed)
        self.count = count
        self.base_x = rng.uniform(-380.0, 380.0, count)
        self.base_y = rng.uniform(-30.0, 80.0, count)
        self.radii = rng.uniform(5.0, 15.0, count)
        self.speeds = rng.uniform(0.7, 1.5, count)
        self.angles = rng.uniform(-math.pi * 0.92, -math.pi * 0.08, count)
        self.phases = rng.uniform(0.0, math.tau, count)
        self.color_idx = rng.integers(0, 3, count)

    def draw(
        self,
        canvas: skia.Canvas,
        origin_x: float,
        ground_y: float,
        t_s: float,
        levitate: float,
        blast: float,
        blast_age: float,
    ) -> None:
        if levitate <= 0.02 and blast <= 0.02:
            return
        with PROFILER.track("vfx.debris_v5"):
            cols = (0x443D6E, 0x7686C6, CYAN_ENERGY)
            for i in range(self.count):
                if blast > 0.05 and blast_age >= 0.0:
                    spd = (280.0 + 360.0 * self.speeds[i])
                    px = origin_x + self.base_x[i] * 0.55 + math.cos(self.angles[i]) * spd * blast_age
                    py = ground_y + self.base_y[i] * 0.4 + math.sin(self.angles[i]) * spd * blast_age + 420.0 * (blast_age ** 2)
                    alp = int(clamp((1.0 - blast_age / 1.45) * 235.0, 0.0, 235.0))
                else:
                    lift = levitate * (45.0 + 185.0 * ((i % 7) / 6.0))
                    tremble = math.sin(t_s * 24.0 + self.phases[i]) * 4.5 * levitate
                    px = origin_x + self.base_x[i] + tremble
                    py = ground_y + self.base_y[i] - lift - 18.0 * math.sin(t_s * 4.0 + self.phases[i]) * levitate
                    alp = int(225 * clamp(levitate * 1.4, 0.0, 1.0))
                if alp < 8:
                    continue
                r = float(self.radii[i])
                col = cols[int(self.color_idx[i])]
                # Angular rock shard polygon instead of plain circle
                rot = t_s * (3.5 + i % 4) + self.phases[i]
                ca, sa = math.cos(rot), math.sin(rot)
                pts = [
                    (px + ca * r, py + sa * r * 0.7),
                    (px - sa * r * 0.8, py + ca * r * 0.65),
                    (px - ca * r * 0.9, py - sa * r * 0.75),
                    (px + sa * r * 0.6, py - ca * r * 0.8),
                ]
                draw_path(canvas, col, pts, 2.0, INK_DEEP, alpha=alp)


def draw_aura_v5(
    canvas: skia.Canvas,
    cx: float,
    floor_y: float,
    power: float,
    spectral_alpha: float,
    t_s: float,
    compress: float = 0.0,
    seed_aura: float = 0.0,
) -> None:
    """Multi-layered Ultra Instinct volumetric aura: plasma pillar, turbulent flames, branching bolts & core."""
    eff_p = max(power, seed_aura * 0.45)
    if eff_p <= 0.02:
        return
    with PROFILER.track("vfx.aura_v5"):
        scale_c = 1.0 - 0.34 * compress

        # 1. Outer atmospheric radial pillar
        r_out = 540.0 * scale_c
        sh_outer = skia.GradientShader.MakeRadial(
            (float(cx), float(floor_y - 255.0)), r_out,
            [(int(185 * eff_p) << 24) | 0x0B5EFF, (int(70 * eff_p) << 24) | 0x26A8FF, 0x000B5EFF],
            [0.0, 0.55, 1.0],
        )
        canvas.drawCircle(float(cx), float(floor_y - 255.0), r_out, skia.Paint(Shader=sh_outer))

        # 2. Looming spectral Ultra Instinct silhouette at reveal climax
        if spectral_alpha > 0.04:
            a = int(140 * spectral_alpha)
            canvas.save()
            canvas.translate(float(cx), float(floor_y - 360.0))
            sc = 1.62 + 0.14 * math.sin(t_s * 16.0)
            canvas.scale(sc, sc)
            draw_path(canvas, 0x99F3FF, [(-112, 120), (-82, -30), (0, -56), (82, -30), (112, 120)], alpha=a)
            draw_oval(canvas, 0xC6FAFF, 0, -108, 66, 68, alpha=a)
            draw_path(canvas, WHITE, [(-68, -126), (-98, -196), (-36, -158), (0, -218), (40, -158), (98, -192), (68, -124)], alpha=a)
            canvas.restore()

        # 3. Rising turbulent energy flame tongues (3 color tiers: deep blue -> cyan -> hot white)
        for i in range(30):
            side = -1 if i % 2 == 0 else 1
            cycle = (i * 0.23 + t_s * 3.1) % 1.0
            turb = 34.0 * math.sin(t_s * 12.0 + i * 1.4) + 16.0 * math.cos(t_s * 19.0 + i * 0.7)
            fx = cx + side * ((110.0 + 96.0 * (1.0 - cycle)) * scale_c + turb * 0.65)
            fy = floor_y + 28.0 - cycle * 580.0
            fw = (66.0 - cycle * 36.0) * eff_p * scale_c
            fh = (185.0 + 82.0 * math.sin(i * 1.3)) * eff_p
            col = WHITE if i % 5 == 0 else (CYAN_ENERGY if i % 2 == 0 else 0x1678FF)
            alp = int((1.0 - cycle) * 205 * eff_p)
            draw_path(
                canvas, col,
                [
                    (fx, fy),
                    (fx + side * fw * 0.85, fy - fh * 0.45, fx + side * fw * 0.20, fy - fh),
                    (fx - side * fw * 0.34, fy - fh * 0.36),
                ],
                alpha=alp,
            )

        # 4. Inner hot silver-white core halo
        sh_core = skia.GradientShader.MakeRadial(
            (float(cx), float(floor_y - 235.0)), 280.0 * scale_c,
            [(int(180 * eff_p) << 24) | CYAN_CORE, (int(90 * eff_p) << 24) | CYAN_ENERGY, 0x004DF7FF],
            [0.0, 0.52, 1.0],
        )
        canvas.drawCircle(float(cx), float(floor_y - 235.0), 280.0 * scale_c, skia.Paint(Shader=sh_core))

        # 5. Branching procedural electric lightning arcs with forked sub-bolts
        if power > 0.15:
            for k in range(10):
                phase = t_s * 24.0 + k * 2.13
                ang = k * (math.tau / 10.0) + math.sin(t_s * 4.2 + k) * 0.42
                rx = (155.0 + 75.0 * math.sin(phase)) * scale_c
                ry = (265.0 + 58.0 * math.cos(phase * 0.7)) * scale_c
                x0 = cx + math.cos(ang) * rx
                y0 = floor_y - 245.0 + math.sin(ang) * ry
                pts = [(x0, y0)]
                for seg in range(1, 5):
                    jx = x0 + math.cos(ang + 0.38 * seg) * (34.0 * seg) + math.sin(phase * 2.1 + seg * 3.7) * 40.0
                    jy = y0 - seg * 44.0 + math.cos(phase * 1.9 + seg * 2.3) * 30.0
                    pts.append((jx, jy))
                draw_line(canvas, CYAN_ENERGY, 7.0, *pts, alpha=int(210 * power))
                draw_line(canvas, WHITE, 2.6, *pts, alpha=int(240 * power))
                # Forked sub-branch from segment 2
                if k % 2 == 0:
                    bx, by = pts[2]
                    fork = [(bx, by), (bx + math.cos(ang + 1.1) * 46.0, by - 28.0), (bx + math.cos(ang + 1.4) * 78.0, by - 58.0)]
                    draw_line(canvas, CYAN_ENERGY, 3.6, *fork, alpha=int(170 * power))
                    draw_line(canvas, WHITE, 1.5, *fork, alpha=int(210 * power))

        # 6. Rising luminescent energy particles with curl drift
        for j in range(22):
            cyc = (t_s * (0.9 + 0.25 * (j % 4)) + j * 0.17) % 1.0
            px = cx + math.sin(j * 2.4 + t_s * 3.5) * (160.0 + 130.0 * cyc) * scale_c
            py = floor_y + 10.0 - cyc * 640.0
            pr = (3.5 + (j % 3) * 2.2) * (1.0 - cyc * 0.5)
            draw_oval(canvas, WHITE if j % 3 == 0 else CYAN_ENERGY, px, py, pr, pr * 1.7, alpha=int(225 * (1.0 - cyc) * eff_p))


def draw_ground_shockwave_v5(
    canvas: skia.Canvas,
    cx: float,
    ground_y: float,
    t_s: float,
    trigger_t: float,
    color: int = CYAN_ENERGY,
    duration: float = 0.72,
    max_radius: float = 760.0,
) -> None:
    """Expanding perspective ground shockwave ring + radial dust burst on awakening/impact."""
    dt = t_s - trigger_t
    if dt < 0.0 or dt > duration:
        return
    with PROFILER.track("vfx.shockwave_v5"):
        u = dt / duration
        ease_u = 1.0 - (1.0 - u) ** 3
        r = 55.0 + ease_u * max_radius
        alp = int(245 * (1.0 - u) ** 1.4)
        canvas.drawOval(
            skia.Rect.MakeXYWH(cx - r, ground_y - r * 0.26, r * 2.0, r * 0.52),
            make_paint(color, 16.0 * (1.0 - u * 0.6), alp),
        )
        canvas.drawOval(
            skia.Rect.MakeXYWH(cx - r * 0.86, ground_y - r * 0.22, r * 1.72, r * 0.44),
            make_paint(WHITE, 8.0 * (1.0 - u * 0.5), alp),
        )


def draw_speedlines_v5(
    canvas: skia.Canvas,
    cx: float,
    cy: float,
    t_s: float,
    count: int = 48,
    spread: float = 0.85,
    color: int = CYAN_ENERGY,
    alpha: int = 165,
) -> None:
    with PROFILER.track("vfx.speedlines_v5"):
        for j in range(count):
            ang = j * 2.39996 + t_s * 0.28
            u = np.array([math.cos(ang), math.sin(ang)])
            v = np.array([-u[1], u[0]])
            r_in = 300.0 + ((j * 137 + int(t_s * 420)) % 420)
            r_out = 1520.0
            hw = (3.8 + (j % 4) * 3.2) * spread
            p0 = np.array([cx, cy]) + u * r_in
            p1 = np.array([cx, cy]) + u * r_out + v * hw
            p2 = np.array([cx, cy]) + u * r_out - v * hw
            draw_path(canvas, WHITE if j % 3 == 0 else color, [p0, p1, p2], alpha=alpha)
