"""Facial Animation: Multi-angle 2.5D chibi anime head, eye reflections, micro-expressions & lip sync."""
from __future__ import annotations

import math
from functools import lru_cache
from typing import Sequence

import numpy as np
import skia

INK = 0x131333
SKIN = 0xFFB481
SKIN_SHADE = 0xD26D56
SKIN_LIGHT = 0xFFE6BA
SILVER_EYES = False
HAIR_BASE = 0x232145
HAIR_MID = 0x45417A
HAIR_TOP = 0x8984BC
HAIR_UI_BASE = 0xBDE8FF
HAIR_UI_MID = 0xEFFBFF
HAIR_UI_TOP = 0xFFFFFF
CYAN_BAND = 0x4BF7FF
CYAN_DARK = 0x0786A8
GOLD_CLIP = 0xFFD532
WHITE = 0xFFFFFF


def mix_rgb(c0: int, c1: int, t: float) -> int:
    t = max(0.0, min(1.0, float(t)))
    r0, g0, b0 = (c0 >> 16) & 0xFF, (c0 >> 8) & 0xFF, c0 & 0xFF
    r1, g1, b1 = (c1 >> 16) & 0xFF, (c1 >> 8) & 0xFF, c1 & 0xFF
    r = int(round(r0 + (r1 - r0) * t))
    g = int(round(g0 + (g1 - g0) * t))
    b = int(round(b0 + (b1 - b0) * t))
    return (r << 16) | (g << 8) | b


def make_paint(color: int, w: float = 0.0, alpha: int = 255) -> skia.Paint:
    return skia.Paint(
        Color=((alpha & 0xFF) << 24) | (color & 0xFFFFFF),
        AntiAlias=True,
        Style=skia.Paint.kStroke_Style if w > 0 else skia.Paint.kFill_Style,
        StrokeWidth=float(w),
        StrokeCap=skia.Paint.kRound_Cap,
        StrokeJoin=skia.Paint.kRound_Join,
    )


def draw_path(canvas: skia.Canvas, col: int | None, pts: list, stroke_w: float = 0.0, stroke_col: int = INK, alpha: int = 255) -> None:
    p = skia.Path()
    p.moveTo(float(pts[0][0]), float(pts[0][1]))
    for q in pts[1:]:
        if len(q) == 2:
            p.lineTo(float(q[0]), float(q[1]))
        elif len(q) == 4:
            p.quadTo(float(q[0]), float(q[1]), float(q[2]), float(q[3]))
        else:
            p.cubicTo(float(q[0]), float(q[1]), float(q[2]), float(q[3]), float(q[4]), float(q[5]))
    if col is not None:
        p.close()
        canvas.drawPath(p, make_paint(col, 0.0, alpha))
    if stroke_w > 0:
        canvas.drawPath(p, make_paint(stroke_col, stroke_w, alpha))


def draw_line(canvas: skia.Canvas, col: int, w: float, *pts: Sequence[float], alpha: int = 255) -> None:
    p = skia.Path()
    p.moveTo(float(pts[0][0]), float(pts[0][1]))
    for q in pts[1:]:
        if len(q) == 2:
            p.lineTo(float(q[0]), float(q[1]))
        elif len(q) == 4:
            p.quadTo(float(q[0]), float(q[1]), float(q[2]), float(q[3]))
        else:
            p.cubicTo(float(q[0]), float(q[1]), float(q[2]), float(q[3]), float(q[4]), float(q[5]))
    canvas.drawPath(p, make_paint(col, w, alpha))


def draw_oval(canvas: skia.Canvas, col: int, x: float, y: float, rx: float, ry: float, stroke_w: float = 0.0, stroke_col: int = INK, alpha: int = 255) -> None:
    rect = skia.Rect.MakeXYWH(float(x - rx), float(y - ry), float(rx * 2), float(ry * 2))
    canvas.drawOval(rect, make_paint(col, 0.0, alpha))
    if stroke_w > 0:
        canvas.drawOval(rect, make_paint(stroke_col, stroke_w, alpha))


def _ball_reflection(canvas: skia.Canvas, x: float, y: float, r: float, rot: float) -> None:
    canvas.save()
    canvas.translate(float(x), float(y))
    canvas.rotate(float(rot))
    draw_oval(canvas, 0x9F163D, 0, 0, r, r, 1.5, INK)
    draw_oval(canvas, 0xF5354A, -r * 0.06, -r * 0.08, r * 0.88, r * 0.84)
    draw_path(canvas, 0xFFFFFF, [
        (-r * 0.45, -r * 0.15), (-r * 0.10, -r * 0.42), (-r * 0.22, -r * 0.12),
        (r * 0.12, -r * 0.18), (-r * 0.25, r * 0.14),
    ])
    canvas.restore()


def draw_anime_eye(
    canvas: skia.Canvas,
    ui_power: float,
    openness: float,
    side: int,
    brow_tilt: float,
    look_x: float,
    look_y: float,
    yaw_scale: float = 1.0,
    reflect_balls: float = 0.0,
    macro_mode: bool = False,
    t_s: float = 0.0,
    impact_pulse: float = 0.0,
) -> None:
    """High-detail anime eye with upper crease, graded iris, dual glints, and optional dodgeball reflection."""
    canvas.save()
    canvas.scale(max(0.18, yaw_scale), 1.0)

    # Upper double-eyelid crease line even when shut
    if openness < 0.12:
        # Expressive curved closed lid with thick corner lash
        quiver = math.sin(t_s * 38.0) * (1.1 if macro_mode else 0.3)
        draw_line(canvas, INK, 6.8, (-36, 4 + quiver), (0, 22 + quiver, 37, 2))
        draw_line(canvas, INK, 3.6, (28, 3), (42, -3))
        draw_line(canvas, SKIN_SHADE, 2.6, (-22, -14), (2, -20, 24, -12))
        canvas.restore()
        return

    canvas.save()
    canvas.scale(1.0, max(0.08, openness))

    # Clip sclera cleanly for anime eye contour
    eye_path = skia.Path()
    eye_path.moveTo(-36, -12)
    eye_path.cubicTo(-16, -34, 22, -34, 37, -8)
    eye_path.cubicTo(36, 28, -28, 34, -36, 6)
    eye_path.close()
    canvas.drawPath(eye_path, make_paint(WHITE))

    canvas.save()
    canvas.clipPath(eye_path)

    # Upper sclera shadow cast by thick top eyelash
    draw_path(canvas, 0xC6D5EC, [(-42, -36), (42, -36), (42, -14), (0, -20, -42, -12)])

    # Iris + pupil tracking + dynamic dilation under Ultra Instinct
    lx = max(-9.0, min(9.0, look_x))
    ly = max(-7.0, min(7.0, look_y))
    iris_r_x = 22.5 * (1.0 - 0.10 * ui_power + 0.08 * impact_pulse)
    iris_r_y = 27.0 * (1.0 - 0.06 * ui_power + 0.08 * impact_pulse)

    outer_iris = mix_rgb(0x13275E, 0x164D8C, ui_power)
    mid_iris = mix_rgb(0x18689E, 0x4CEAFF, ui_power)
    lower_glow = mix_rgb(0x3DB9DF, 0xDDFEFF, ui_power)

    if SILVER_EYES:
        outer_iris = mix_rgb(0x361822, 0x364261, ui_power)
        mid_iris = mix_rgb(0x904B22, 0xB5C9E2, ui_power)
        lower_glow = mix_rgb(0xFFC556, WHITE, ui_power)
    draw_oval(canvas, outer_iris, lx, 2.0 + ly, iris_r_x, iris_r_y)
    draw_oval(canvas, mid_iris, lx, 6.0 + ly, iris_r_x * 0.84, iris_r_y * 0.80)
    draw_oval(canvas, lower_glow, lx, 12.0 + ly, iris_r_x * 0.68, iris_r_y * 0.45)

    # Fine anime iris radial filaments in UI mode or macro closeup
    if ui_power > 0.25 or macro_mode:
        for k in range(12):
            ang = k * (math.tau / 12.0) + t_s * 0.6
            r0 = iris_r_x * 0.42
            r1 = iris_r_x * 0.90
            draw_line(
                canvas,
                0xEFFFFF if k % 2 == 0 else 0x52E7FF,
                1.6,
                (lx + math.cos(ang) * r0, 2 + ly + math.sin(ang) * r0 * 1.15),
                (lx + math.cos(ang) * r1, 2 + ly + math.sin(ang) * r1 * 1.15),
                alpha=int(95 + 115 * ui_power),
            )

    # Pupil
    p_scale = 1.0 - 0.24 * ui_power + 0.12 * impact_pulse
    draw_oval(canvas, INK, lx, 2.0 + ly, 11.5 * p_scale, 16.5 * p_scale)

    # Reflected 5 incoming dodgeballs inside the UI iris
    if reflect_balls > 0.05:
        for j in range(5):
            ang = j * (math.tau / 5.0) + t_s * 1.65
            rad_orbit = 14.5 * (1.0 - 0.12 * reflect_balls)
            bx = lx + math.cos(ang) * rad_orbit
            by = 3.0 + ly + math.sin(ang) * rad_orbit * 1.12
            _ball_reflection(canvas, bx, by, 2.4 + 2.8 * reflect_balls, j * 36.0 + t_s * 240.0)

    # Dual anime specular catches (never buried behind balls)
    draw_oval(canvas, WHITE, lx - 9.0, -10.5 + ly * 0.6, 6.8, 7.6)
    draw_oval(canvas, WHITE, lx + 10.5, 9.5 + ly * 0.6, 3.0, 3.3)
    draw_line(canvas, WHITE, 2.4, (lx - 10, 17 + ly), (lx, 24 + ly, lx + 10, 17 + ly))

    canvas.restore()  # unclip sclera

    # Thick upper lash tapering to outer corner + subtle lower lid stroke
    canvas.drawPath(eye_path, make_paint(INK, 3.6))
    draw_line(canvas, INK, 7.6, (-38, -10), (-6, -34, 38, -10), (44, -18))
    draw_line(canvas, SKIN_SHADE, 2.4, (-24, -34), (0, -40, 26, -33))
    canvas.restore()

    # Eyebrow arc responsive to mood tilt & yaw
    by0 = -43 + brow_tilt * 0.55
    by1 = -47 - brow_tilt * 0.75
    draw_line(canvas, INK, 7.2, (-33 * side, by0), (29 * side, by1))
    canvas.restore()


def draw_mouth(
    canvas: skia.Canvas,
    mood: str,
    mouth_code: str,
    open_amt: float,
    yaw: float,
    t_s: float,
) -> None:
    """Expressive anime mouth supporting phonetic visemes + emotional overrides."""
    w_scale = max(0.35, math.cos(math.radians(min(78.0, abs(yaw)))))
    canvas.save()
    canvas.scale(w_scale, 1.0)

    if open_amt > 0.075:
        height = 1.8 + 12 * open_amt
        width = 13 + 4 * math.sin(open_amt * math.pi)
        draw_oval(canvas, 0x70152B, 0, 1, width, height, 3, INK)
        if height > 5:
            draw_oval(
                canvas, 0xFF807A, 0, 1 + height * 0.47, width * 0.61, height * 0.29
            )
            draw_line(
                canvas,
                WHITE,
                2.5,
                (-width * 0.54, -height * 0.38),
                (width * 0.54, -height * 0.38),
            )
    elif mood == "shocked":
        # Wavy startled gasp or gritted tension
        open_h = 4.8 + 1.3 * math.sin(t_s * 6.0)
        draw_oval(canvas, 0x7A172D, 0, 0, 15.0, open_h, 3.4, INK)
        draw_path(canvas, WHITE, [(-11, -open_h * 0.45), (11, -open_h * 0.45), (8, -open_h * 0.12), (-8, -open_h * 0.12)])
        draw_oval(canvas, 0xFF7B73, 0, open_h * 0.45, 9.0, max(2.5, open_h * 0.34))
    elif mood == "calm_shut" or mood == "ui_serene":
        # Tight determined line or micro breath when speaking
        if open_amt > 0.18:
            draw_oval(canvas, 0x6F1A2C, 0, 1, 13.0, 4.0 + 7.5 * open_amt, 3.0, INK)
        else:
            draw_line(canvas, INK, 3.8, (-16, 2), (0, 0, 16, 1))
    elif mood == "focused":
        draw_line(canvas, INK, 4.0, (-14, 4), (-2, 1, 15, 2))
    elif mood == "smirk_ui":
        # Confident half-smirk loop pose
        draw_line(canvas, INK, 4.2, (-14, 3), (3, 7, 21, -5))
        draw_line(canvas, SKIN_SHADE, 2.2, (-5, 11), (6, 10))
    else:
        # Phonetic map fallback
        m_w, m_h = {
            "A": (11, 2.0), "B": (14, 4.5), "C": (15, 9.0), "D": (16, 14.0),
            "E": (12, 10.0), "F": (9, 6.5), "G": (13, 6.0), "H": (14, 11.0),
        }.get(mouth_code, (13, 2.5 + 9.0 * open_amt))
        if m_h < 3.5:
            draw_line(canvas, INK, 3.8, (-m_w, 1), (0, 4, m_w, 0))
        else:
            draw_oval(canvas, 0x7A172D, 0, 1, m_w, m_h, 3.2, INK)
            draw_path(canvas, WHITE, [(-m_w * 0.72, -m_h * 0.48), (m_w * 0.72, -m_h * 0.48), (m_w * 0.55, -m_h * 0.15), (-m_w * 0.55, -m_h * 0.15)])
            draw_oval(canvas, 0xFF7B73, 0, m_h * 0.48, m_w * 0.52, m_h * 0.32)

    canvas.restore()


def draw_nico_head(
    canvas: skia.Canvas,
    head_yaw: float,
    head_pitch: float,
    ui_power: float,
    hair_ui: float,
    eye_open: float,
    mood: str,
    mouth_code: str,
    mouth_open: float,
    look_xy: Sequence[float],
    hair_offsets: Sequence[float],
    ribbon_tip_wind: float = 0.0,
    sweat: float = 0.0,
    rim_color: int = 0x72FAFF,
    rim_strength: float = 0.0,
    reflect_balls: float = 0.0,
    ghost_mode: bool = False,
    t_s: float = 0.0,
) -> None:
    """Renders Nico's full 2.5D chibi anime head cleanly across yaw [-180..180] & pitch."""
    # Wrap yaw cleanly to [-180, 180]
    yaw = ((head_yaw + 180.0) % 360.0) - 180.0
    ayaw = abs(yaw)
    sgn = 1.0 if yaw >= 0.0 else -1.0  # +1 facing screen-right, -1 facing screen-left
    pitch_y = float(head_pitch) * 1.15

    if hair_ui < 0.5:
        u = hair_ui * 2.0
        hair_b = mix_rgb(HAIR_BASE, 0x35B2FF, u)
        hair_m = mix_rgb(HAIR_MID, 0x8CE8FF, u)
        hair_h = mix_rgb(HAIR_TOP, 0xFFFFFF, u)
    else:
        u = (hair_ui - 0.5) * 2.0
        hair_b = mix_rgb(0x35B2FF, HAIR_UI_BASE, u)
        hair_m = mix_rgb(0x8CE8FF, HAIR_UI_MID, u)
        hair_h = mix_rgb(0xFFFFFF, HAIR_UI_TOP, u)

    # Back hair silhouette behind skull (lifts dynamically with UI power + Verlet tip wind)
    crown_lift = hair_ui * 24.0 + ui_power * 10.0
    back_hair_dx = -sgn * min(38.0, ayaw * 0.45)

    canvas.save()
    canvas.translate(0.0, pitch_y * 0.12)

    # 1. Unified sculpted back-crown spikes + overlapping dome (zero gaps between locks)
    draw_oval(canvas, hair_b, back_hair_dx * 0.35, -36.0, 114.0, 82.0, 4.8)
    for i in range(9):
        u = -1.0 + 2.0 * (i / 8.0)
        ang = -math.pi * 0.90 + (i / 8.0) * math.pi * 0.80
        bx = math.cos(ang) * 90.0 + back_hair_dx * 0.35
        by = math.sin(ang) * 76.0 - 24.0
        wiggle = hair_offsets[i % len(hair_offsets)]
        spike_len = 54.0 + 26.0 * hair_ui + 20.0 * (1.0 - abs(u) * 0.5)
        tip_x = bx + math.cos(ang) * spike_len + back_hair_dx * 0.55 + wiggle * 0.55
        tip_y = by + math.sin(ang) * spike_len - crown_lift * 0.42 + abs(wiggle) * 0.16
        nx_p, ny_p = -math.sin(ang) * 33.0, math.cos(ang) * 33.0
        draw_path(
            canvas,
            hair_b,
            [(bx - nx_p, by - ny_p), (bx * 0.4 + tip_x * 0.6 - nx_p * 0.35, by * 0.4 + tip_y * 0.6 - ny_p * 0.35, tip_x, tip_y), (bx + nx_p, by + ny_p)],
            4.5,
        )
        draw_path(
            canvas,
            hair_m,
            [(bx - nx_p * 0.45, by - ny_p * 0.45), (tip_x * 0.88 + bx * 0.12, tip_y * 0.88 + by * 0.12), (bx + nx_p * 0.45, by + ny_p * 0.45)],
        )

    # 2. If facing mostly back (|yaw| > 105), draw back-head crown & neck nape cleanly
    if ayaw > 105.0:
        # Back-side cheek edge peeking on turning side (105..145 deg)
        cheek_peek = max(0.0, 1.0 - (ayaw - 105.0) / 36.0)
        if cheek_peek > 0.08:
            ex = sgn * (68.0 * cheek_peek)
            draw_oval(canvas, SKIN, ex, 18.0, 26.0 * cheek_peek, 42.0, 4.5)
            draw_oval(canvas, SKIN, ex * 0.75, 22.0, 16.0, 22.0, 4.0)

        # Full back skull mass in spiky layers (no inner seam stroke inside hair!)
        draw_oval(canvas, hair_b, 0.0, -14.0, 114.0, 108.0, 0.0)
        draw_path(
            canvas,
            hair_b,
            [
                (-108, 12), (-92, 62), (-52, 54), (-44, 86), (-8, 60),
                (14, 90), (42, 56), (78, 80), (92, 46), (112, 16),
                (92, -64), (0, -96), (-98, -64),
            ],
            5.0,
        )
        draw_path(
            canvas,
            hair_m,
            [(-74, -46), (-22, -96, 48, -64), (82, -24), (24, -48), (-16, -24), (-52, -42)],
        )
        # Headband wrap & back tie knot visible on nape/back of head
        draw_line(canvas, INK, 16.0, (-104, 16), (0, 28, 104, 16))
        draw_line(canvas, CYAN_BAND, 10.0, (-102, 16), (0, 28, 102, 16))
        knot_x = -sgn * min(38.0, max(0.0, (180.0 - ayaw) * 0.45))
        draw_oval(canvas, CYAN_DARK, knot_x, 26.0, 16.0, 13.0, 4.0)
        draw_oval(canvas, CYAN_BAND, knot_x, 25.0, 13.0, 10.0)

        if rim_strength > 0.08:
            draw_line(canvas, rim_color, 4.2, (-102, -32), (-56, -98, 0, -106), (62, -96, 102, -30), alpha=int(180 * rim_strength))

        # Back ear peeking on side
        ear_x = -sgn * 96.0 * min(1.0, (180.0 - ayaw) / 48.0 + 0.35)
        draw_oval(canvas, SKIN, ear_x, 20.0, 20.0, 24.0, 4.5)
        draw_line(canvas, SKIN_SHADE, 3.2, (ear_x - sgn * 4, 14), (ear_x + sgn * 4, 24))

        canvas.restore()
        return

    # 3. FRONT -> 3/4 -> TRUE PROFILE (|yaw| <= 105 deg)
    # Smoothly morph jaw silhouette between round front chibi and sculpted 3/4/profile nose+chin!
    prof_t = max(0.0, min(1.0, (ayaw - 28.0) / 68.0))  # 0 at front, 1 at profile (~96 deg)

    # Continuous curved jaw. Mirror the same geometry for either turn.
    p = prof_t * prof_t * (3 - 2 * prof_t)
    q = math.sin(math.radians(min(90, ayaw)))
    canvas.save()
    canvas.scale(sgn, 1)
    for side in (-1, 1):
        if side == 1 and ayaw > 48:
            continue
        ex = side * (107 - (33 if side == 1 else 8) * q)
        draw_oval(canvas, SKIN, ex, 18, 18, 23, 4)
        draw_line(
            canvas,
            SKIN_SHADE,
            3,
            (ex + side * 6, 12),
            (ex - side * 4, 15, ex + side * 2, 26),
        )
    chin = 9 * q + 47 * p
    head_pts = [
        (-110 + 14 * p, -49),
        (-118 + 17 * p, 28, -93 + 12 * p, 62, -65 + 32 * p, 79),
        (-38 + 42 * p, 96, chin - 16, 102, chin, 102 - 7 * p),
        (chin + 16, 102 - 7 * p, 82 + 16 * p, 83 - 10 * p, 98 + 2 * p, 49),
        (105, 34, 108, 24, 109 + 8 * p, 18),
        (110 + 10 * p, 14, 108 - 3 * p, 9, 110 - 8 * p, 1),
        (112 - 9 * p, -21, 110 - 12 * p, -49),
        (68, -120, -68, -120, -110 + 14 * p, -49),
    ]
    draw_path(canvas, 0x1D8FD1 if ghost_mode else SKIN, head_pts, 5.1)
    if not ghost_mode:
        draw_path(
            canvas,
            SKIN_SHADE,
            [
                (-105 + 14 * p, 10),
                (-84 + 12 * p, 68, chin - 28, 88, chin + 8, 92 - 6 * p),
                (chin + 18, 93 - 6 * p, chin + 8, 98 - 7 * p, chin, 98 - 7 * p),
                (chin - 16, 98 - 7 * p, -38 + 42 * p, 92, -63 + 32 * p, 75),
                (-87 + 12 * p, 59, -101 + 14 * p, 39, -105 + 14 * p, 10),
            ],
        )
        draw_line(canvas, SKIN_LIGHT, 3, (90, 45), (86, 52, 80, 56))
    canvas.restore()
    if ghost_mode:
        canvas.restore()
        return

    # Project facial plane smoothly along spherical surface
    face_cx = sgn * math.sin(math.radians(min(86.0, ayaw))) * (49.0 + 19 * p)
    face_scale_x = math.cos(math.radians(min(74.0, ayaw)))

    brow_t = (
        14.0
        if mood in ("ui_serene", "focused")
        else (-12.0 if mood == "shocked" else 4.0)
    )
    lx_eye, ly_eye = look_xy[0] + sgn * min(4.0, ayaw * 0.08), look_xy[1]

    # Far eye (hides past ~68 deg cleanly)
    if ayaw < 68.0:
        far_x = face_cx + sgn * 46.0 * face_scale_x
        canvas.save()
        canvas.translate(far_x, 11.0 + pitch_y * 0.32)
        canvas.rotate(sgn * (-7.0 if ui_power > 0.3 else 0.0))
        draw_anime_eye(
            canvas,
            ui_power,
            eye_open,
            int(sgn),
            brow_t,
            lx_eye,
            ly_eye,
            yaw_scale=max(0.02, face_scale_x * 0.93 * min(1.0, (68 - ayaw) / 18)),
            reflect_balls=reflect_balls,
            t_s=t_s,
            impact_pulse=ui_power * 0.5,
        )
        canvas.restore()

    # Near eye
    near_x = face_cx - sgn * 46.0 * face_scale_x
    canvas.save()
    canvas.translate(near_x, 11.0 + pitch_y * 0.32)
    canvas.rotate(-sgn * (-7.0 if ui_power > 0.3 else 0.0))
    draw_anime_eye(
        canvas,
        ui_power,
        eye_open,
        int(-sgn),
        brow_t,
        lx_eye,
        ly_eye,
        yaw_scale=max(0.62, face_scale_x * 0.93),
        reflect_balls=reflect_balls,
        t_s=t_s,
        impact_pulse=ui_power * 0.5,
    )
    canvas.restore()

    # Anime cheek blush marks
    if ayaw < 72.0:
        for side_b in (-1, 1):
            if ayaw > 45.0 and side_b == sgn:
                continue
            bx_s = face_cx + side_b * 52.0 * face_scale_x
            for j in range(3):
                draw_line(
                    canvas, 0xEA796C, 2.6,
                    (bx_s + side_b * (4 + j * 7), 44 + pitch_y * 0.25),
                    (bx_s + side_b * (8 + j * 7), 38 + pitch_y * 0.25),
                )

    # Small anime nose shadow line (when not already forming full profile silhouette)
    if prof_t < 0.72:
        nx = face_cx + sgn * 10.0 * (1.0 - prof_t * 0.4)
        draw_line(canvas, SKIN_SHADE, 3.2, (nx, 31 + pitch_y * 0.3), (nx - sgn * 4, 39 + pitch_y * 0.3), (nx + sgn * 2, 41 + pitch_y * 0.3))

    # Mouth positioned along lower face contour
    mx = face_cx * 0.96 + sgn * (6.0 * prof_t)
    my = 62.0 + pitch_y * 0.24
    canvas.save()
    canvas.translate(mx, my)
    draw_mouth(canvas, mood, mouth_code, mouth_open, yaw, t_s)
    canvas.restore()

    # Sweat drop in panic act (1.5s..3.5s)
    if sweat > 0.05:
        sx_w = face_cx - sgn * 68.0 * face_scale_x
        sy_w = -16.0 + (t_s * 36.0) % 24.0
        draw_path(canvas, 0x9AF3FF, [(sx_w, sy_w - 14), (sx_w + 9, sy_w + 4), (sx_w, sy_w + 13), (sx_w - 9, sy_w + 4)], 2.6, INK, alpha=int(235 * sweat))

    # 4. Sculpted Foreground Anime Hair + Signature Long Asymmetrical Bang + Yellow Clip!
    hb_shift = face_cx * 0.32
    draw_oval(canvas, hair_b, hb_shift * 0.2, -78.0, 122.0, 56.0, 4.8)

    # Crown spiky volume (each lock individually shaped & reacting to hair_ui & wind)
    spike_defs = [
        (-112, -16, -152, -78, -90, -76),
        (-92, -48, -108, -148, -46, -104),
        (-48, -76, -12, -172, 24, -104),
        (16, -78, 72, -164, 78, -92),
        (68, -56, 138, -124, 114, -44),
        (98, -20, 150, -34, 110, 12),
    ]
    for idx, (x0, y0, tx, ty, x1, y1) in enumerate(spike_defs):
        w_off = hair_offsets[idx % len(hair_offsets)]
        u_l = tx + hb_shift * 0.55 + w_off * 0.85
        v_l = ty - crown_lift * (0.7 + 0.35 * (idx in (1, 2, 3))) + abs(w_off) * 0.2
        draw_path(canvas, hair_b, [(x0 + hb_shift * 0.2, y0), (u_l, v_l), (x1 + hb_shift * 0.2, y1)], 4.8)
        draw_path(canvas, hair_m, [(x0 + hb_shift * 0.2 + 8, y0 - 4), (u_l * 0.90, v_l * 0.92), (x1 + hb_shift * 0.2 - 6, y1 - 8)])

    # Signature jagged bangs across forehead
    draw_path(
        canvas,
        hair_b,
        [
            (-116, 10), (-124, -56, -68, -88), (0, -106, 76, -86),
            (116, -42, 112, 12), (82, -26), (56, -10), (36, -44),
            (14, -6), (-8, -44), (-32, -8), (-58, -46), (-90, -12),
        ],
        4.8,
    )
    # Two-tone shiny anime highlight crescent on hair bangs
    draw_line(canvas, hair_h, 6.0, (-82, -66), (-32, -92, 18, -78), (62, -68))

    # Signature asymmetrical long sweep lock on Nico's left brow (canonical silhouette) + gold clip!
    if yaw > -98.0:
        sweep_x = 126.0 + hb_shift * 0.45 + ribbon_tip_wind * 0.45
        sweep_y = 42.0 + crown_lift * 0.12
        draw_path(
            canvas,
            hair_b,
            [(34, -74), (96, -32, sweep_x + 12, sweep_y), (82, -6, 36, -32)],
            4.5,
        )
        draw_line(canvas, hair_h, 3.6, (48, -54), (92, -16, sweep_x, sweep_y - 6))
        # Iconic yellow bar hairclip
        draw_path(canvas, GOLD_CLIP, [(58, -58), (98, -76), (104, -64), (64, -46)], 3.2)

    # Subtle curved rim-light highlight hugging scalp instead of floating ring
    if rim_strength > 0.08:
        draw_line(
            canvas, rim_color, 3.8,
            (-112, 8), (-106, -58, -32, -88), (34, -90, 96, -52), (112, 4),
            alpha=int(180 * rim_strength),
        )

    canvas.restore()
