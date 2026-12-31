"""Environment Engine: 2.5D School Dodgeball Court, reactive crowd, atmospheric depth & ground cracks."""
from __future__ import annotations

import math
from typing import Sequence

import numpy as np
import skia

from facial_animation import draw_line, draw_oval, draw_path, make_paint, mix_rgb
from physics_engine import clamp

INK = 0x131333
WHITE = 0xFFFFFF
CYAN = 0x4DF7FF
GOLD = 0xFFD532


def _box(canvas: skia.Canvas, x: float, y: float, w: float, h: float, col: int, stroke_w: float = 0.0, alpha: int = 255) -> None:
    r = skia.Rect.MakeXYWH(float(x), float(y), float(w), float(h))
    canvas.drawRect(r, make_paint(col, 0.0, alpha))
    if stroke_w > 0:
        canvas.drawRect(r, make_paint(INK, stroke_w, alpha))


def _glow(canvas: skia.Canvas, x: float, y: float, r: float, col: int, alpha: int = 180) -> None:
    shader = skia.GradientShader.MakeRadial(
        (float(x), float(y)),
        float(max(1.0, r)),
        [((alpha & 0xFF) << 24) | (col & 0xFFFFFF), col & 0xFFFFFF],
    )
    canvas.drawCircle(float(x), float(y), float(r), skia.Paint(Shader=shader))


def draw_sky_and_buildings(
    canvas: skia.Canvas,
    w: int,
    h: int,
    horizon_y: float,
    t_s: float,
    dim: float,
    ui_power: float,
    par_x: float,
    par_y: float,
    blast_wind: float = 0.0,
) -> None:
    """Layer 1 & 2: Dynamic sky dome, sun/eclipse light shafts, drifted clouds, school clock tower."""
    top_col = mix_rgb(0x1D73EB, 0x0B0C38, dim)
    mid_col = mix_rgb(0x74C9FF, 0x26286C, dim)
    bot_col = mix_rgb(0xFCE7AA, 0x625CE6, dim)

    sky_paint = skia.Paint(
        Shader=skia.GradientShader.MakeLinear(
            [(0.0, -300.0), (0.0, float(horizon_y + 120))],
            [0xFF000000 | top_col, 0xFF000000 | mid_col, 0xFF000000 | bot_col],
            [0.0, 0.56, 1.0],
        )
    )
    canvas.drawRect(skia.Rect.MakeXYWH(-400, -400, w + 800, horizon_y + 600), sky_paint)

    # Sun / Eclipse halo
    sun_x = 220.0 + par_x * 0.12
    sun_y = 320.0 + par_y * 0.12
    sun_col = mix_rgb(0xFFEBA8, 0x4DF7FF, dim)
    _glow(canvas, sun_x, sun_y, 440.0 + 140.0 * ui_power, sun_col, alpha=int(195 - 30 * dim))
    if dim < 0.75:
        draw_oval(canvas, 0xFFF9D6, sun_x, sun_y, 88.0, 88.0, alpha=int(230 * (1.0 - dim)))

    # Volumetric anime sky light shafts
    for k in range(5):
        lx = 180.0 + k * 210.0 + par_x * 0.18
        alpha_r = int(28 + 26 * ui_power)
        col_r = 0x72FBFF if ui_power > 0.25 else 0xFFF3C4
        draw_path(canvas, col_r, [(lx - 40, -100), (lx + 60, -100), (lx + 240, horizon_y + 40), (lx + 30, horizon_y + 40)], alpha=alpha_r)

    # Drifting layered clouds
    for j in range(6):
        cx = ((j * 280.0 + t_s * (18.0 + 8.0 * (j % 3)) + par_x * 0.18) % (w + 680)) - 340.0
        cy = 180.0 + (j % 3) * 95.0 + par_y * 0.14
        cl_col = mix_rgb(0xFFFFFF, 0x5B67BA, dim)
        cl_sh = mix_rgb(0xBCE3FF, 0x2F357A, dim)
        s = 0.8 + 0.25 * (j % 2)
        draw_oval(canvas, cl_sh, cx + 10, cy + 16, 118 * s, 38 * s, alpha=210)
        draw_oval(canvas, cl_col, cx, cy, 114 * s, 36 * s, alpha=230)
        draw_oval(canvas, cl_col, cx - 44 * s, cy - 18 * s, 58 * s, 32 * s, alpha=230)
        draw_oval(canvas, cl_col, cx + 42 * s, cy - 14 * s, 54 * s, 28 * s, alpha=230)

    # School Campus Architecture + Iconic Clock Tower (mid-far parallax 0.36x)
    canvas.save()
    canvas.translate(par_x * 0.36, par_y * 0.30)

    bldg_base = mix_rgb(0x90A7D8, 0x283276, dim)
    bldg_trim = mix_rgb(0xF6D3C6, 0x5866AE, dim)
    win_col = mix_rgb(0x475A92, 0x161D4D, dim)
    win_glow = mix_rgb(0xCBE7FF, 0x4DF7FF, ui_power)

    # Surrounding school buildings
    for j in range(-2, 11):
        bx = j * 175.0 - 90.0
        bh = 390.0 + 115.0 * math.sin(j * 1.9)
        by = horizon_y - bh + 20.0
        _box(canvas, bx, by, 168.0, bh + 30.0, bldg_base, 3.5)
        _box(canvas, bx, by, 22.0, bh + 30.0, bldg_trim)
        _box(canvas, bx - 6, by - 14, 180.0, 18.0, bldg_trim, 3.0)
        for r in range(4):
            for c in range(3):
                wy = by + 28.0 + r * 54.0
                if wy > horizon_y - 40.0:
                    continue
                wc = win_glow if ((j + r + c) % 5 == 0) else win_col
                _box(canvas, bx + 34 + c * 40, wy, 26, 36, wc, 2.0)

    # Hero Center School Clock Tower (iconic landmark matching tournament quadra!)
    tx = w * 0.5 - 105.0
    ty = horizon_y - 540.0
    _box(canvas, tx, ty, 210.0, 560.0, mix_rgb(0xA6BAE6, 0x343F8C, dim), 4.5)
    _box(canvas, tx, ty, 30.0, 560.0, bldg_trim)
    draw_path(canvas, mix_rgb(0xE85E5A, 0x3F2674, dim), [(tx - 24, ty), (tx + 105, ty - 85), (tx + 234, ty)], 4.5)
    # Circular clock face
    cx_t, cy_t = tx + 105.0, ty + 115.0
    draw_oval(canvas, WHITE, cx_t, cy_t, 58.0, 58.0, 5.0)
    draw_oval(canvas, 0xE6EEFF, cx_t, cy_t, 48.0, 48.0)
    draw_line(canvas, INK, 5.0, (cx_t, cy_t), (cx_t + 26, cy_t - 18))
    draw_line(canvas, INK, 4.0, (cx_t, cy_t), (cx_t - 8, cy_t - 34))

    # Tournament Pennant String fluttering across stadium top!
    rope_y = horizon_y - 255.0
    for j in range(-2, 16):
        fx = j * 82.0
        drop = 22.0 * math.sin(clamp(j / 14.0, 0.0, 1.0) * math.pi)
        flutter = (14.0 + 26.0 * blast_wind) * math.sin(t_s * (7.0 + 10.0 * blast_wind) + j * 0.7)
        col_f = [0xFFD532, 0xF53B4B, 0x4DF7FF, WHITE][j % 4]
        draw_path(canvas, col_f, [(fx, rope_y + drop), (fx + 44, rope_y + drop + 4), (fx + 22 + flutter, rope_y + drop + 52)], 3.0)

    canvas.restore()


def draw_bleachers_and_crowd(
    canvas: skia.Canvas,
    w: int,
    horizon_y: float,
    t_s: float,
    dim: float,
    crowd_mood: str,
    shock_p: float,
    par_x: float,
    par_y: float,
) -> None:
    """Layer 3: Multi-tier stadium bleachers with distinct, expressive reacting spectators."""
    canvas.save()
    canvas.translate(par_x * 0.62, par_y * 0.55)

    bleacher_top = horizon_y - 165.0
    skins = [0xFFB481, 0xC6734F, 0xFFE3C4, 0x995335]
    shirts = [0xFFD532, 0xF24E6C, 0x3AD7F5, 0xAA88FF, 0x2DC779]
    hairs = [0x1C1B3B, 0x5B2E1E, 0xE69A28, 0x4D2A4E]

    for row in range(3):
        ry = bleacher_top + row * 62.0
        _box(canvas, -420, ry + 18, w + 840, 74, mix_rgb(0x2E244D, 0x161233, dim), 3.0)
        for j in range(-2, 20):
            sx = j * 76.0 + row * 24.0
            bob = 7.0 * math.sin(t_s * 6.5 + j * 1.1 + row)
            if shock_p > 0.1:
                # Spectators leaning backward from radial aura shockwave!
                lean_b = -22.0 * shock_p * (1.0 if sx < w * 0.5 else -1.0)
                bob += 10.0 * shock_p
            else:
                lean_b = 0.0
            sy = ry + 12.0 + bob

            sk = skins[(row + j) % len(skins)]
            sh = shirts[(row * 2 + j) % len(shirts)]
            hr = hairs[(row + j * 3) % len(hairs)]

            # Torso & waving/shocked arms
            draw_line(canvas, sh, 34.0, (sx, sy + 20), (sx + lean_b * 0.4, sy + 64))
            for d in (-1, 1):
                if shock_p > 0.25:
                    # Arms shielding eyes
                    ax1, ay1 = sx + d * 12, sy - 6
                elif crowd_mood == "laugh":
                    ax1, ay1 = sx + d * 24, sy + 18 + 8 * math.sin(t_s * 14 + j)
                else:
                    ax1, ay1 = sx + d * 28, sy - 4 + 14 * math.sin(t_s * 8 + j * 1.7 + d)
                draw_line(canvas, sk, 9.5, (sx + d * 15, sy + 32), (ax1, ay1))

            # Head & Hair silhouette variety
            hx, hy = sx + lean_b * 0.5, sy
            draw_oval(canvas, INK, hx, hy, 25, 26)
            draw_oval(canvas, sk, hx, hy + 4, 21, 19)
            draw_path(canvas, hr, [(hx - 23, hy), (hx - 14, hy - 24), (hx + 16, hy - 22), (hx + 23, hy), (hx + 4, hy - 8), (hx - 10, hy - 7)])
            if j % 4 == 0:  # Cap
                draw_path(canvas, sh, [(hx - 22, hy - 10), (hx + 22, hy - 10), (hx + 30, hy - 15), (hx - 16, hy - 22)], 2.5)
            # Facial reaction synced to beat
            if crowd_mood == "shock" or shock_p > 0.2:
                for d in (-1, 1):
                    draw_oval(canvas, WHITE, hx + d * 8, hy + 2, 5, 6)
                    draw_oval(canvas, INK, hx + d * 8, hy + 2, 2.5, 3)
                draw_oval(canvas, INK, hx, hy + 14, 5, 6)
            elif crowd_mood == "cheer":
                for d in (-1, 1):
                    draw_line(canvas, INK, 2.8, (hx + d * 5, hy + 1), (hx + d * 10, hy + 5))
                draw_oval(canvas, 0xE63B5A, hx, hy + 13, 7, 5)
            else:
                for d in (-1, 1):
                    draw_oval(canvas, INK, hx + d * 8, hy + 2, 2.8, 3.8)
                draw_line(canvas, INK, 2.5, (hx - 5, hy + 13), (hx + 5, hy + 12))

    # Vibrant Dodgeball Tournament Perimeter Wall with Star Banner
    wall_y = horizon_y + 18.0
    _box(canvas, -450, wall_y, w + 900, 96, mix_rgb(0x16224F, 0x0C102B, dim), 5.0)
    # Red & white tournament star medallions along divider wall (like @SuaVida_em3D court)
    for j in range(-2, 10):
        bx = j * 220.0 + 40.0
        _box(canvas, bx, wall_y + 10, 180, 74, mix_rgb(0xD82947, 0x7A173B, dim), 3.0)
        draw_oval(canvas, WHITE, bx + 90, wall_y + 47, 26, 26, 3.0)
        draw_oval(canvas, 0xD82947, bx + 90, wall_y + 47, 13, 13)

    canvas.restore()


def draw_perspective_court(
    canvas: skia.Canvas,
    w: int,
    h: int,
    horizon_y: float,
    ground_y: float,
    dim: float,
    ui_power: float,
    crack_p: float,
    par_x: float,
    par_y: float,
    impact_origin_x: float = 540.0,
) -> None:
    """Layer 4: 2.5D Perspective Dodgeball Court with converging planks, aura glow & fracture craters."""
    canvas.save()
    canvas.translate(par_x, par_y)

    floor_top_y = horizon_y + 112.0
    c_top = mix_rgb(0xAC4F76, 0x261E5C, dim)
    c_bot = mix_rgb(0xC46585, 0x392C85, dim)
    floor_paint = skia.Paint(
        Shader=skia.GradientShader.MakeLinear(
            [(0.0, floor_top_y), (0.0, float(h + 450))],
            [0xFF000000 | c_top, 0xFF000000 | c_bot],
        )
    )
    canvas.drawRect(skia.Rect.MakeXYWH(-600, floor_top_y, w + 1200, h - floor_top_y + 700), floor_paint)

    # Perspective horizontal planking lines accelerating exponentially toward camera
    plank_col = mix_rgb(0xDF8894, 0x5246AC, dim)
    for i in range(14):
        u = i / 13.0
        py = floor_top_y + (u ** 1.85) * (h + 320 - floor_top_y)
        draw_line(canvas, plank_col, 2.5 + u * 2.5, (-600, py), (w + 600, py), alpha=int(150 + 60 * u))

    # Converging court sideline vectors radiating from vanishing point above court center
    vp_x, vp_y = w * 0.5, floor_top_y - 380.0
    for k in range(-4, 5):
        bot_x = w * 0.5 + k * 420.0
        top_x = vp_x + (bot_x - vp_x) * ((floor_top_y - vp_y) / (h - vp_y))
        is_main = abs(k) in (1, 2)
        draw_line(
            canvas,
            WHITE if is_main else plank_col,
            12.0 if is_main else 3.2,
            (top_x, floor_top_y),
            (bot_x, h + 380),
            alpha=215 if is_main else 105,
        )

    # Perspective Dodgeball Center Ellipse
    cy_ring = ground_y - 25.0
    canvas.drawOval(skia.Rect.MakeXYWH(-40, cy_ring - 135, w + 80, 270), make_paint(0xFFD49A if dim < 0.6 else 0x5992FF, 11.0, 210))

    # UI Aura ground reflection bloom directly beneath Nico
    if ui_power > 0.05:
        _glow(canvas, impact_origin_x, ground_y + 10.0, 560.0, 0x0088FF, alpha=int(185 * ui_power))
        _glow(canvas, impact_origin_x, ground_y + 10.0, 280.0, CYAN, alpha=int(155 * ui_power))

    # Progressive Fracture Crater Cracks radiating in 2.5D perspective!
    if crack_p > 0.02:
        ox, oy = impact_origin_x, ground_y + 14.0
        rng_ang = [0.0, 0.42, 0.96, 1.52, 2.08, 2.55, 3.12, 3.65, 4.18, 4.78, 5.25, 5.78]
        for idx, ang in enumerate(rng_ang):
            length = (240.0 + (idx % 3) * 145.0) * crack_p
            p1 = (ox + math.cos(ang) * length * 0.42, oy + math.sin(ang) * length * 0.14)
            p2 = (ox + math.cos(ang + 0.12) * length * 0.72, oy + math.sin(ang + 0.12) * length * 0.22)
            p3 = (ox + math.cos(ang - 0.05) * length, oy + math.sin(ang - 0.05) * length * 0.30)
            draw_line(canvas, INK, 7.0, (ox, oy), p1, p2, p3)
            draw_line(canvas, CYAN if ui_power > 0.2 else 0x99AACC, 2.6, (ox, oy - 2), p1, p2, alpha=int(160 * ui_power))

    canvas.restore()


def draw_foreground_parallax(
    canvas: skia.Canvas,
    w: int,
    h: int,
    t_s: float,
    cam_vx: float,
    ui_power: float,
    par_x: float,
) -> None:
    """Layer 5: Fast foreground blurred dust motes & wind streaks selling 2.5D camera motion."""
    for i in range(18):
        p = (t_s * (1.2 + (i % 4) * 0.45) + i * 0.23) % 1.0
        px = ((i * 197.0 + par_x * 1.55 - t_s * cam_vx * 4.0) % (w + 200)) - 100
        py = (h + 100) - p * (h + 250)
        col = CYAN if (ui_power > 0.3 and i % 2 == 0) else (0xFFF2C2 if i % 3 else WHITE)
        rad = 6.0 + (i % 4) * 4.5
        alpha = int(55 + 65 * math.sin(p * math.pi))
        draw_oval(canvas, col, px, py, rad, rad * (1.8 if ui_power > 0.3 else 1.0), alpha=alpha)
