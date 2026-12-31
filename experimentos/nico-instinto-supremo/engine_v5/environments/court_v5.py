"""Environment V5: Brand-new Anime Golden-Hour Schoolyard & Multisport Court (built from scratch for V5).

Replaces the legacy V2/V4 purple court and boxy buildings with:
- 4-stop golden-hour sunset sky transitioning to electric storm twilight under power activation
- Multi-layer painted volumetric clouds with solar rim-light & diagonal god rays
- Distant hills/city atmospheric silhouette
- Detailed anime school wing (sloped tiled roof, shaded walkways, sunset-reflecting windows, leafy trees, stadium floodlights)
- Metallic chain-link fence & backlit reactive students
- Modern slate-blue & terracotta multisport court with perspective markings, sunset specular sheen & teleport scorch rings
"""
from __future__ import annotations

import math
from typing import Sequence, Tuple

import skia

from engine_v5.core.colors import GOLD_ACCENT, INK_DEEP, WHITE, mix_rgb
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, make_paint
from engine_v5.core.math_utils import PROFILER, clamp


def _glow(canvas: skia.Canvas, x: float, y: float, r: float, col: int, alpha: int = 180) -> None:
    sh = skia.GradientShader.MakeRadial(
        (float(x), float(y)),
        float(max(1.0, r)),
        [((int(clamp(alpha, 0, 255)) & 0xFF) << 24) | (col & 0xFFFFFF), col & 0xFFFFFF],
    )
    canvas.drawCircle(float(x), float(y), float(r), skia.Paint(Shader=sh))


def draw_anime_sunset_sky_v5(
    canvas: skia.Canvas,
    w: int,
    h: int,
    horizon_y: float,
    t_s: float,
    dim: float,
    power_col: int = GOLD_ACCENT,
    par_x: float = 0.0,
    par_y: float = 0.0,
    wind: float = 0.0,
) -> None:
    """Layer 1 & 2: Golden-hour anime sky, volumetric rim-lit clouds, distant hills, school wing, trees & floodlights."""
    with PROFILER.track("env.sunset_sky_v5"):
        # 1. Rich 4-stop golden-hour sky -> storm twilight when power activates
        c_top = mix_rgb(0x1D2866, 0x090C29, dim)
        c_up = mix_rgb(0x693E8A, 0x1D1E58, dim)
        c_mid = mix_rgb(0xE86F68, 0x3E3484, dim)
        c_hor = mix_rgb(0xFFCF78, 0x8A6638, dim)

        sky_p = skia.Paint(
            Shader=skia.GradientShader.MakeLinear(
                [(0.0, -350.0), (0.0, float(horizon_y + 110.0))],
                [0xFF000000 | c_top, 0xFF000000 | c_up, 0xFF000000 | c_mid, 0xFF000000 | c_hor],
                [0.0, 0.36, 0.72, 1.0],
            )
        )
        canvas.drawRect(skia.Rect.MakeXYWH(-500, -450, w + 1000, horizon_y + 620), sky_p)

        # Low setting sun + wide warm anamorphic atmospheric glow
        sun_x = 820.0 + par_x * 0.08
        sun_y = horizon_y - 210.0 + par_y * 0.08
        sun_c = mix_rgb(0xFFE18E, power_col, dim * 0.65)
        _glow(canvas, sun_x, sun_y, 560.0, sun_c, alpha=int(185 - 35 * dim))
        _glow(canvas, sun_x, sun_y, 240.0, 0xFFF8D2, alpha=int(210 * (1.0 - dim * 0.45)))
        if dim < 0.8:
            draw_oval(canvas, 0xFFFDF0, sun_x, sun_y, 76.0, 76.0, alpha=int(235 * (1.0 - dim * 0.6)))

        # Diagonal crepuscular god rays slicing across the sky
        for k in range(5):
            rx0 = 620.0 + k * 145.0 + par_x * 0.12
            draw_path(
                canvas,
                mix_rgb(0xFFE4A8, power_col, dim * 0.5),
                [(rx0 - 30, -250), (rx0 + 75, -250), (rx0 - 280, horizon_y + 60), (rx0 - 440, horizon_y + 60)],
                alpha=int(28 + 18 * (1.0 - dim * 0.4)),
            )

        # 2. Multi-tier painted anime sunset clouds (shadow belly + warm rose mid + golden rim top)
        for j in range(6):
            cx = ((j * 290.0 + t_s * (14.0 + 6.0 * (j % 3)) + par_x * 0.14) % (w + 760)) - 380.0
            cy = 155.0 + (j % 3) * 98.0 + par_y * 0.10
            sc = 0.88 + 0.24 * (j % 2)
            c_sh = mix_rgb(0x6D457C, 0x1E2154, dim)
            c_md = mix_rgb(0xF59684, 0x4A4A8C, dim)
            c_hi = mix_rgb(0xFFE8B0, 0x9AD8FF, dim)
            draw_oval(canvas, c_sh, cx + 8, cy + 18, 134 * sc, 36 * sc, alpha=210)
            draw_oval(canvas, c_md, cx, cy, 128 * sc, 34 * sc, alpha=230)
            draw_oval(canvas, c_md, cx - 50 * sc, cy - 16 * sc, 66 * sc, 32 * sc, alpha=230)
            draw_oval(canvas, c_md, cx + 46 * sc, cy - 14 * sc, 58 * sc, 28 * sc, alpha=230)
            # Solar golden rim highlight on top edge of cloud
            draw_tapered_stroke(
                canvas,
                [(cx - 90 * sc, cy - 18 * sc), (cx - 25 * sc, cy - 38 * sc), (cx + 45 * sc, cy - 34 * sc), (cx + 96 * sc, cy - 14 * sc)],
                2.0, 7.5, 2.0, c_hi, alpha=205,
            )

        # 3. Distant city/hills silhouette in warm atmospheric haze (parallax 0.22x)
        canvas.save()
        canvas.translate(par_x * 0.22, par_y * 0.18)
        hill_col = mix_rgb(0x523E73, 0x161942, dim)
        draw_path(
            canvas, hill_col,
            [
                (-480, horizon_y + 40), (-480, horizon_y - 160), (-220, horizon_y - 235),
                (60, horizon_y - 185), (360, horizon_y - 255), (690, horizon_y - 195),
                (1020, horizon_y - 245), (1460, horizon_y - 175), (1460, horizon_y + 40),
            ],
            alpha=210,
        )
        canvas.restore()

        # 4. Redesigned Anime School Campus Wing + Trees + Stadium Floodlights (parallax 0.38x)
        canvas.save()
        canvas.translate(par_x * 0.38, par_y * 0.30)

        wall_lit = mix_rgb(0xEED5C8, 0x3D467C, dim)
        wall_shd = mix_rgb(0xA689A8, 0x222854, dim)
        roof_col = mix_rgb(0x5D3558, 0x1B1840, dim)
        trim_col = mix_rgb(0xFFF0DC, 0x6272B0, dim)
        win_dark = mix_rgb(0x363A66, 0x12183E, dim)
        win_sun = mix_rgb(0xFFB478, power_col, dim * 0.7)

        # Left Gymnasium Hall with arched roof
        gx, gy = -240.0, horizon_y - 310.0
        draw_path(canvas, wall_shd, [(gx, gy + 55), (gx + 430, gy + 55), (gx + 430, horizon_y + 20), (gx, horizon_y + 20)], 3.8)
        draw_path(canvas, roof_col, [(gx - 22, gy + 62), (gx + 215, gy - 32, gx + 452, gy + 62)], 4.0)
        draw_tapered_stroke(canvas, [(gx + 30, gy + 44), (gx + 215, gy + 6), (gx + 410, gy + 44)], 2.0, 5.5, 2.0, trim_col, alpha=165)
        for j in range(5):
            wx = gx + 36 + j * 74
            canvas.drawRect(skia.Rect.MakeXYWH(wx, gy + 95, 50, 74), make_paint(win_sun if j >= 3 else win_dark))
            canvas.drawRect(skia.Rect.MakeXYWH(wx, gy + 95, 50, 74), make_paint(INK_DEEP, 2.5))

        # Main 3-Story School Building (right-center with sunset reflection windows & external balcony rails)
        bx, by, bw, bh = 310.0, horizon_y - 430.0, 790.0, 450.0
        canvas.drawRect(skia.Rect.MakeXYWH(bx, by, bw, bh), make_paint(wall_lit))
        canvas.drawRect(skia.Rect.MakeXYWH(bx, by, bw, bh), make_paint(INK_DEEP, 4.0))
        # Cast vertical shadow on left facade
        canvas.drawRect(skia.Rect.MakeXYWH(bx, by, 145, bh), make_paint(wall_shd))
        # Sloped roof parapet + penthouse
        draw_path(canvas, roof_col, [(bx - 24, by + 4), (bx + 28, by - 46), (bx + bw + 24, by - 46), (bx + bw + 24, by + 4)], 4.0)
        canvas.drawRect(skia.Rect.MakeXYWH(bx + 260, by - 110, 175, 68), make_paint(wall_lit))
        canvas.drawRect(skia.Rect.MakeXYWH(bx + 260, by - 110, 175, 68), make_paint(INK_DEEP, 3.6))
        # Modern school clock embedded in penthouse
        draw_oval(canvas, WHITE, bx + 348, by - 76, 26, 26, 3.5)
        draw_line(canvas, INK_DEEP, 3.2, (bx + 348, by - 76), (bx + 362, by - 84))
        draw_line(canvas, INK_DEEP, 2.6, (bx + 348, by - 76), (bx + 344, by - 94))

        # 3 floors of wide classroom windows + horizontal balcony ledges
        for fl in range(3):
            fy = by + 34.0 + fl * 124.0
            canvas.drawRect(skia.Rect.MakeXYWH(bx - 6, fy + 82, bw + 12, 16), make_paint(trim_col))
            canvas.drawRect(skia.Rect.MakeXYWH(bx - 6, fy + 82, bw + 12, 16), make_paint(INK_DEEP, 2.6))
            for col_i in range(6):
                wx = bx + 34 + col_i * 122
                w_col = win_sun if (col_i >= 3 or (fl == 0 and col_i == 2)) else win_dark
                canvas.drawRect(skia.Rect.MakeXYWH(wx, fy, 92, 76), make_paint(w_col))
                # Diagonal window sunset glass glare
                draw_path(canvas, 0xFFF7D6, [(wx + 12, fy + 4), (wx + 38, fy + 4), (wx + 14, fy + 72), (wx + 4, fy + 72)], alpha=110)
                canvas.drawRect(skia.Rect.MakeXYWH(wx, fy, 92, 76), make_paint(INK_DEEP, 2.5))
                draw_line(canvas, INK_DEEP, 2.0, (wx + 46, fy), (wx + 46, fy + 76))

        # Lush swaying campus trees framing left and right edges (3-tone anime foliage)
        tree_sh = mix_rgb(0x23424E, 0x0F1C34, dim)
        tree_md = mix_rgb(0x3B7462, 0x1A384D, dim)
        tree_hi = mix_rgb(0x88BA66, 0x3A6E7A, dim)
        sway = (10.0 + 22.0 * wind) * math.sin(t_s * (3.2 + 5.0 * wind))
        for tx, ty, sc in ((-110.0, horizon_y - 40, 1.15), (210.0, horizon_y - 30, 0.92), (1160.0, horizon_y - 45, 1.18)):
            draw_path(canvas, 0x3A242D, [(tx - 18 * sc, ty + 60), (tx - 10 * sc, ty - 70 * sc), (tx + 12 * sc, ty - 70 * sc), (tx + 20 * sc, ty + 60)], 3.2)
            draw_oval(canvas, tree_sh, tx + sway * 0.4, ty - 92 * sc, 96 * sc, 74 * sc, 3.6)
            draw_oval(canvas, tree_md, tx - 28 * sc + sway * 0.6, ty - 118 * sc, 74 * sc, 58 * sc)
            draw_oval(canvas, tree_md, tx + 34 * sc + sway * 0.7, ty - 106 * sc, 66 * sc, 54 * sc)
            draw_oval(canvas, tree_hi, tx + 24 * sc + sway * 0.9, ty - 142 * sc, 48 * sc, 34 * sc, alpha=220)

        # Tall Stadium Floodlight Towers with glowing sunset/twilight lamps!
        for px in (165.0, 955.0):
            draw_line(canvas, 0x26294A, 14.0, (px, horizon_y + 10), (px, horizon_y - 470))
            draw_line(canvas, 0x565D88, 4.0, (px - 3, horizon_y + 10), (px - 3, horizon_y - 470))
            canvas.drawRect(skia.Rect.MakeXYWH(px - 44, horizon_y - 505, 88, 38), make_paint(0x1E2140))
            canvas.drawRect(skia.Rect.MakeXYWH(px - 44, horizon_y - 505, 88, 38), make_paint(INK_DEEP, 3.0))
            for lx in (-26, 0, 26):
                _glow(canvas, px + lx, horizon_y - 486, 56.0 + 30.0 * dim, 0xFFF2B6, alpha=int(135 + 85 * dim))
                draw_oval(canvas, WHITE, px + lx, horizon_y - 486, 9.0, 7.0)

        canvas.restore()


def draw_fence_and_crowd_v5(
    canvas: skia.Canvas,
    w: int,
    horizon_y: float,
    t_s: float,
    dim: float,
    shock_p: float = 0.0,
    par_x: float = 0.0,
    par_y: float = 0.0,
) -> None:
    """Layer 3: Backlit anime students behind a sleek metallic school court chain-link fence & concrete wall."""
    with PROFILER.track("env.fence_crowd_v5"):
        canvas.save()
        canvas.translate(par_x * 0.62, par_y * 0.55)

        wall_y = horizon_y + 10.0
        fence_top = horizon_y - 148.0

        # Concrete perimeter low wall with athletic blue-gold accent stripe
        canvas.drawRect(skia.Rect.MakeXYWH(-460, wall_y, w + 920, 106), make_paint(mix_rgb(0xC2B4BE, 0x2B305E, dim)))
        canvas.drawRect(skia.Rect.MakeXYWH(-460, wall_y, w + 920, 16), make_paint(mix_rgb(0xE8DCD8, 0x4E5A9A, dim)))
        canvas.drawRect(skia.Rect.MakeXYWH(-460, wall_y + 34, w + 920, 18), make_paint(mix_rgb(0x1E56C8, 0x102A68, dim)))
        canvas.drawRect(skia.Rect.MakeXYWH(-460, wall_y + 52, w + 920, 7), make_paint(mix_rgb(0xFFD538, 0x8A7832, dim)))
        draw_line(canvas, INK_DEEP, 4.5, (-460, wall_y), (w + 460, wall_y))

        # Backlit stylized anime students cheering/reacting along the fence
        shirts = (0xF2F4FF, 0x2658B8, 0xE84C5C, 0xFFD538, 0x22A87A)
        hairs = (0x1A1836, 0x4A261E, 0xD8882C, 0x2F2B56)
        skins = (0xFFBE92, 0xC97652, 0xFFE2C4, 0x9C5638)
        for j in range(-2, 16):
            sx = j * 94.0 + 18.0
            bob = 5.5 * math.sin(t_s * 6.0 + j * 1.3)
            lean = -18.0 * shock_p * (1.0 if sx < w * 0.5 else -1.0)
            sy = wall_y - 42.0 + bob
            sh_c = mix_rgb(shirts[j % len(shirts)], 0x1E2656, dim * 0.55)
            sk_c = mix_rgb(skins[j % len(skins)], 0x483E6A, dim * 0.45)
            hr_c = hairs[(j * 3) % len(hairs)]

            # Shoulders & torso silhouette
            draw_path(canvas, sh_c, [(sx - 26, wall_y + 2), (sx - 22 + lean * 0.3, sy + 18), (sx + 22 + lean * 0.3, sy + 18), (sx + 26, wall_y + 2)], 2.8)
            # Cheering raised arm on alternate students
            if j % 2 == 0 or shock_p > 0.2:
                arm_y = sy - 12.0 + 10.0 * math.sin(t_s * 9.0 + j)
                draw_line(canvas, sk_c, 8.0, (sx + 18, sy + 24), (sx + 28 + lean * 0.5, arm_y))
            # Head + anime hair cap
            hx, hy = sx + lean * 0.4, sy
            draw_oval(canvas, sk_c, hx, hy, 18.5, 19.5, 2.8)
            draw_path(canvas, hr_c, [(hx - 20, hy + 2), (hx - 16, hy - 22), (hx + 16, hy - 22), (hx + 20, hy + 2), (hx + 6, hy - 8), (hx - 8, hy - 6)], 2.2)

        # Sleek metallic chain-link fence in front of students (semi-transparent diagonal mesh + top rail)
        fence_col = mix_rgb(0x6E7C9E, 0x3A4A7A, dim)
        draw_line(canvas, INK_DEEP, 7.0, (-460, fence_top), (w + 460, fence_top))
        draw_line(canvas, mix_rgb(0xDCE6FF, 0x7A90C8, dim), 3.5, (-460, fence_top), (w + 460, fence_top))
        for k in range(-12, 34):
            fx = k * 54.0
            draw_line(canvas, fence_col, 1.8, (fx, fence_top), (fx + 145, wall_y), alpha=105)
            draw_line(canvas, fence_col, 1.8, (fx + 145, fence_top), (fx, wall_y), alpha=105)
        for post_x in range(-300, w + 400, 260):
            draw_line(canvas, INK_DEEP, 10.0, (post_x, fence_top - 4), (post_x, wall_y + 10))
            draw_line(canvas, 0x98A8CC, 4.5, (post_x - 1, fence_top - 4), (post_x - 1, wall_y + 10))

        canvas.restore()


def draw_multisport_court_v5(
    canvas: skia.Canvas,
    w: int,
    h: int,
    horizon_y: float,
    ground_y: float,
    dim: float,
    energy_power: float = 0.0,
    energy_col: int = GOLD_ACCENT,
    impact_origin_x: float = 540.0,
    scorch_points: Sequence[Tuple[float, float]] = (),
) -> None:
    """Layer 4: Modern slate-blue & terracotta schoolyard multisport court with sunset reflection & scorch marks."""
    with PROFILER.track("env.court_floor_v5"):
        floor_top = horizon_y + 114.0

        # Outer terracotta asphalt apron
        apron_top = mix_rgb(0x9E4B46, 0x2A1E3E, dim)
        apron_bot = mix_rgb(0xC26250, 0x3A2856, dim)
        apron_p = skia.Paint(
            Shader=skia.GradientShader.MakeLinear(
                [(0.0, floor_top), (0.0, float(h + 450))],
                [0xFF000000 | apron_top, 0xFF000000 | apron_bot],
            )
        )
        canvas.drawRect(skia.Rect.MakeXYWH(-650, floor_top, w + 1300, h - floor_top + 700), apron_p)

        # Inner painted slate-blue/teal court rectangle in true 2.5D perspective
        vp_x, vp_y = w * 0.5, floor_top - 360.0
        bot_half_w = 560.0
        top_ratio = (floor_top - vp_y) / (h - vp_y)
        top_half_w = bot_half_w * top_ratio

        c_in_top = mix_rgb(0x285A7C, 0x152254, dim)
        c_in_bot = mix_rgb(0x357496, 0x1E3170, dim)
        in_p = skia.Paint(
            Shader=skia.GradientShader.MakeLinear(
                [(0.0, floor_top), (0.0, float(h + 380))],
                [0xFF000000 | c_in_top, 0xFF000000 | c_in_bot],
            )
        )
        poly_in = skia.Path()
        poly_in.moveTo(vp_x - top_half_w, floor_top)
        poly_in.lineTo(vp_x + top_half_w, floor_top)
        poly_in.lineTo(vp_x + bot_half_w * 1.15, h + 380)
        poly_in.lineTo(vp_x - bot_half_w * 1.15, h + 380)
        poly_in.close()
        canvas.drawPath(poly_in, in_p)

        # Warm sunset sheen reflection sweeping across painted court surface
        _glow(canvas, w * 0.72, floor_top + 220.0, 520.0, mix_rgb(0xFFBE7A, energy_col, dim * 0.7), alpha=int(72 * (1.0 - dim * 0.3)))

        # Subtle concrete expansion joints in exponential perspective
        joint_c = mix_rgb(0x5292B2, 0x354B8C, dim)
        for i in range(12):
            u = i / 11.0
            py = floor_top + (u ** 1.9) * (h + 320 - floor_top)
            draw_line(canvas, joint_c, 2.0 + u * 1.8, (-600, py), (w + 600, py), alpha=75)

        # Crisp white painted sports boundary lines + center circle
        draw_line(canvas, WHITE, 11.0, (vp_x - top_half_w, floor_top), (vp_x - bot_half_w * 1.15, h + 380), alpha=230)
        draw_line(canvas, WHITE, 11.0, (vp_x + top_half_w, floor_top), (vp_x + bot_half_w * 1.15, h + 380), alpha=230)
        # Center court line & painted jump circle
        cy_ring = ground_y - 24.0
        draw_line(canvas, WHITE, 9.0, (-600, cy_ring), (w + 600, cy_ring), alpha=210)
        canvas.drawOval(skia.Rect.MakeXYWH(540 - 380, cy_ring - 108, 760, 216), make_paint(WHITE, 10.0, 225))
        canvas.drawOval(skia.Rect.MakeXYWH(540 - 110, cy_ring - 32, 220, 64), make_paint(mix_rgb(0xFFD538, energy_col, dim), 6.0, 185))

        # Active energy bounce reflection on court floor beneath Nico
        if energy_power > 0.04:
            _glow(canvas, impact_origin_x, ground_y + 8.0, 480.0, energy_col, alpha=int(160 * energy_power))
            _glow(canvas, impact_origin_x, ground_y + 8.0, 220.0, WHITE, alpha=int(95 * energy_power))

        # Golden lightning scorch rings left on court after teleport landings
        for sx, sy in scorch_points:
            draw_oval(canvas, 0x161228, sx, sy, 88.0, 24.0, alpha=110)
            canvas.drawOval(skia.Rect.MakeXYWH(sx - 96, sy - 27, 192, 54), make_paint(energy_col, 4.0, 150))


def draw_living_environment_v5(
    canvas: skia.Canvas,
    w: int,
    h: int,
    horizon_y: float,
    t_s: float,
    dim: float,
    wind: float = 0.2,
    par_x: float = 0.0,
) -> None:
    """Real-time animated environmental life layer: drifting sunset clouds, swaying foliage & golden wind leaves."""
    with PROFILER.track("env.living_layer_v5"):
        # 1. Drifting live foreground sunset cloud wisps
        for j in range(3):
            cx = ((j * 440.0 + t_s * (26.0 + 10.0 * j) + par_x * 0.16) % (w + 680)) - 340.0
            cy = 210.0 + j * 115.0
            c_wisp = mix_rgb(0xFFDF9E, 0x86C6FF, dim)
            draw_oval(canvas, c_wisp, cx, cy, 135.0, 22.0, alpha=58)

        # 2. Golden-hour drifting leaves & warm sunlight motes crossing the schoolyard
        leaf_cols = (0xFFB85C, 0xE86A4A, 0xFFD86B, 0x5BA870)
        for k in range(14):
            spd = 140.0 + 180.0 * wind + (k % 4) * 45.0
            lx = ((w + 220.0) - ((t_s * spd + k * 173.0) % (w + 440.0)))
            ly = (horizon_y - 260.0) + ((k * 131.0 + t_s * 55.0 + 42.0 * math.sin(t_s * 3.8 + k)) % 1150.0)
            rot = t_s * (4.0 + k % 3) + k
            ca, sa = math.cos(rot), math.sin(rot)
            r = 8.0 + (k % 3) * 3.5
            pts = [
                (lx + ca * r, ly + sa * r),
                (lx - sa * r * 0.45, ly + ca * r * 0.45),
                (lx - ca * r, ly - sa * r),
                (lx + sa * r * 0.45, ly - ca * r * 0.45),
            ]
            draw_path(canvas, leaf_cols[k % 4], pts, 0.0, alpha=int(185 * (1.0 - dim * 0.35)))

