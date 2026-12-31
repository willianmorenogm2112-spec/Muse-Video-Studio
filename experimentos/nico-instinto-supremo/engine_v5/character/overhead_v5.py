"""Overhead Camera V5: Rebuilt high-detail top-down perspective replacing V4's schematic oval character."""
from __future__ import annotations

import math

import numpy as np
import skia

from engine_v5.core.colors import GOLD_ACCENT, INK_DEEP, WHITE, get_nico_palette
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, make_paint
from engine_v5.core.math_utils import PROFILER, smootherstep
from engine_v5.hands.hand_library import draw_hand_v5
from engine_v5.mesh_deformation.deformer import draw_deformable_limb


def draw_overhead_shot_v5(canvas: skia.Canvas, t: float, draw_ball_fn) -> None:
    """Renders detailed top-down anime court & articulated Nico from above (17.18s, 26.2s, 46.2s)."""
    with PROFILER.track("camera.overhead_v5"):
        curva = t < 20.0
        mira = t > 40.0
        inicio, fim = (17.18, 19.0) if curva else ((46.2, 48.13) if mira else (26.2, 27.25))
        u = smootherstep((t - inicio) / (fim - inicio), 0.0, 1.0)
        ui_mode = mira
        pal = get_nico_palette(0.95 if ui_mode else 0.0)

        canvas.save()
        canvas.translate(540.0, 910.0)
        canvas.rotate((-14.0 + 22.0 * u) if curva else (7.0 - 10.0 * u))
        z = (0.92 + 0.16 * u) if (not curva and not mira) else (1.02 + 0.24 * u)
        canvas.scale(z, z)
        canvas.translate(-540.0, -940.0)

        # Textured polished hardwood dodgeball court planks
        canvas.drawColor(0xFF28183A if ui_mode else 0xFF422341)
        plank_cols = (0x443578, 0x4A3A82, 0x3E2F70) if ui_mode else (0xAC4B68, 0xB2506D, 0xA64762)
        for j in range(-20, 52):
            canvas.drawRect(
                skia.Rect.MakeXYWH(-900, j * 56, 3100, 54),
                make_paint(plank_cols[j % 3]),
            )
            draw_line(canvas, 0x1A1028, 1.5, (-900, j * 56), (2200, j * 56), alpha=45)

        # Court boundary lines + out-of-bounds danger zone
        for lx in (36, 1044):
            draw_line(canvas, WHITE, 12, (lx, -800), (lx, 1470))
        draw_line(canvas, WHITE, 14, (-800, 1470), (1800, 1470))
        draw_line(canvas, WHITE, 12, (-800, 194), (1800, 194))
        canvas.drawCircle(540, 194, 254, make_paint(WHITE, 9))
        canvas.drawRect(skia.Rect.MakeXYWH(-800, 1478, 2700, 1200), make_paint(0xEC3057, 0, 185))
        for j in range(-6, 15):
            draw_line(canvas, 0xFF8790, 22, (j * 130, 1490), (j * 130 - 128, 1690), alpha=88)

        nx = 540.0 + (104.0 * smootherstep((u - 0.41) * 3.0) if curva else 0.0)
        ny = 974.0 + (172.0 * smootherstep((u - 0.54) * 3.0) if mira else 0.0)

        # Ground aura bloom beneath Nico in UI mode
        if ui_mode:
            sh = skia.GradientShader.MakeRadial((nx, ny), 320.0, [0x9938C8FF, 0x0038C8FF])
            canvas.drawCircle(nx, ny, 320.0, skia.Paint(Shader=sh))

        def ball_path(q: float):
            if curva:
                a = math.pi * (0.22 + 1.38 * q)
                return 540.0 + 301.0 * math.sin(a), 927.0 - 271.0 * math.cos(a)
            return 540.0, 84.0 + 853.0 * q

        if curva or mira:
            # Luminous tapered trajectory ribbon behind ball
            for j in range(38):
                q = u - j * 0.013
                if q > 0.013:
                    draw_line(
                        canvas, 0xFFE698 if curva else 0x8CF8FF,
                        max(2.0, 20.0 - j * 0.45),
                        ball_path(q - 0.013), ball_path(q),
                        alpha=max(10, 240 - j * 6),
                    )
        else:
            # 5 converging threat vectors
            for j in range(5):
                a = j * 2.0 * math.pi / 5.0 + 0.85 * u
                dx, dy = math.cos(a), math.sin(a)
                draw_line(
                    canvas, 0xFFDEA1, 5.5,
                    (nx + dx * 170, ny + dy * 170),
                    (nx + dx * 468, ny + dy * 468),
                    alpha=200,
                )
                draw_ball_fn(
                    canvas,
                    nx + dx * (440.0 - 86.0 * u),
                    ny + dy * (440.0 - 86.0 * u),
                    52.0, t, 0.0, 0.0,
                )

        # --- REBUILT HIGH-DETAIL TOP-DOWN NICO ---
        canvas.save()
        canvas.translate(nx, ny)
        body_rot = 16.0 * math.sin(4.0 * u) if curva else (-6.0 + 4.0 * math.sin(t * 5.0))
        canvas.rotate(body_rot)

        # Directional ground cast shadow
        draw_oval(canvas, 0x1A102E, 26, 46, 152, 112, alpha=132)

        # 1. Sneakers & calves peeking out in athletic stance
        for d in (-1, 1):
            fx = d * 78.0
            fy = 64.0 + (18.0 * d if mira else 0.0)
            draw_oval(canvas, pal.pants_shade1, d * 56, 40, 28, 36, 3.5)
            # Top-down sculpted red sneaker with white toe & laces
            draw_oval(canvas, pal.shoe_base, fx, fy, 26, 52, 4.2)
            draw_oval(canvas, WHITE, fx, fy - 32, 19, 14, 2.5)
            draw_line(canvas, WHITE, 3.2, (fx - 10, fy - 12), (fx + 10, fy - 12))
            draw_line(canvas, WHITE, 3.2, (fx - 10, fy - 2), (fx + 10, fy - 2))

        # 2. Deformable arms + jersey sleeves + V5 hands from overhead perspective
        for d in (-1, 1):
            sh_pt = np.array([d * 88.0, 12.0])
            el_pt = np.array([d * 144.0, 24.0 - 12.0 * math.sin(4.0 * u + d)])
            wr_pt = np.array([d * (166.0 + 14.0 * math.sin(5.0 * u + d)), -48.0 + 20.0 * math.cos(4.0 * u + d)])
            draw_deformable_limb(
                canvas, sh_pt, el_pt, wr_pt,
                (21.0, 19.0, 17.0, 15.0), (15.0, 15.5, 13.5, 11.5),
                base_col=pal.skin, shade1_col=pal.skin_shade1, shade2_col=pal.skin_shade2,
                rim_col=pal.rim_col, rim_amt=0.9 if ui_mode else 0.0,
            )
            # Sleeve shoulder cap
            draw_oval(canvas, pal.shirt_base, sh_pt[0], sh_pt[1], 28, 25, 3.8)
            draw_hand_v5(canvas, wr_pt, wr_pt - el_pt, "energy" if ui_mode else "guard", float(d), pal.skin, pal.skin_shade1)

        # 3. Sculpted athletic shoulders & torso from top-down view (with cel shade & folds)
        torso_pts = [
            (-126, 12), (-96, -34, 0, -40), (96, -34, 126, 12),
            (108, 56, 0, 68), (-108, 56, -126, 12),
        ]
        draw_path(canvas, pal.shirt_base, torso_pts, 4.8)
        draw_path(canvas, pal.shirt_shade1, [(22, -36), (118, 12), (96, 56), (12, 64), (36, 12)], alpha=185)
        # Cyan scarf collar + flowing tails trailing behind shoulders
        draw_line(canvas, INK_DEEP, 20.0, (-92, 6), (0, 56, 92, 6))
        draw_line(canvas, pal.scarf_base, 12.0, (-90, 6), (0, 56, 90, 6))
        tail_sway = 18.0 * math.sin(t * 10.0)
        draw_tapered_stroke(canvas, [(-18, 54), (-38 + tail_sway * 0.5, 118), (-22 + tail_sway, 182)], 18.0, 15.0, 7.0, INK_DEEP)
        draw_tapered_stroke(canvas, [(-18, 54), (-38 + tail_sway * 0.5, 118), (-22 + tail_sway, 182)], 12.0, 10.0, 4.5, pal.scarf_base)

        # 4. Multi-layered anime spiky hair crown from above (organic uneven locks, specular halo, gold clip)
        lock_angles = [i * (math.tau / 11.0) - 0.2 for i in range(11)]
        for idx, ang in enumerate(lock_angles):
            r_base = 82.0
            r_tip = 128.0 + 16.0 * (idx % 3 == 0) + 7.0 * math.sin(t * 7.0 + idx)
            p_l = (math.cos(ang - 0.24) * r_base, math.sin(ang - 0.24) * r_base - 14.0)
            p_r = (math.cos(ang + 0.24) * r_base, math.sin(ang + 0.24) * r_base - 14.0)
            p_tip = (math.cos(ang) * r_tip, math.sin(ang) * r_tip - 14.0)
            draw_path(canvas, pal.hair_base, [p_l, p_tip, p_r], 4.2)
            draw_path(canvas, pal.hair_mid, [
                (p_l[0] * 0.65, p_l[1] * 0.65 - 5),
                (p_tip[0] * 0.85, p_tip[1] * 0.85 - 2),
                (p_r[0] * 0.65, p_r[1] * 0.65 - 5),
            ])
        draw_oval(canvas, pal.hair_base, 0, -14, 86, 80, 4.0)
        draw_oval(canvas, pal.hair_mid, -8, -22, 62, 54)
        # Crown specular ring + iconic gold clip
        draw_tapered_stroke(canvas, [(-54, -44), (-12, -62), (38, -46)], 2.2, 6.4, 2.2, pal.hair_top, alpha=230)
        draw_path(canvas, GOLD_ACCENT, [(46, -54), (82, -70), (88, -58), (52, -42)], 3.0)
        canvas.restore()

        # Tactical retreat chevrons when Oito discovers Nico's automatic step-back
        if mira and u > 0.54:
            a_ch = int(225 * smootherstep((u - 0.54) / 0.24))
            for j in range(3):
                yy = ny + 144.0 + j * 44.0
                draw_line(canvas, 0xFFF495, 10, (nx - 42, yy), (nx, yy + 20), (nx + 42, yy), alpha=a_ch)

        if curva or mira:
            bx, by = ball_path(u)
            draw_oval(canvas, INK_DEEP, bx + 36, by + 72, 66, 46, alpha=92)
            draw_ball_fn(canvas, bx, by, 79.0 + 11.0 * u, t, 0.0, 0.0)

        canvas.restore()
