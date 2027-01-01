"""Facial Animation V5: Redesigned anime head, 12+ reusable expressions, variable-width lashes, and cinematic eye macro."""
from __future__ import annotations

import math
from dataclasses import dataclass, replace
from typing import Dict, Sequence

import numpy as np
import skia

from engine_v5.core.colors import GOLD_ACCENT, INK_DEEP, WHITE, NicoPalette, get_nico_palette, mix_rgb
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, line_weight, make_paint
from engine_v5.core.math_utils import PROFILER, clamp, smootherstep


@dataclass(frozen=True)
class ExpressionSpec:
    name: str
    brow_tilt: float       # + inner down (intense), - inner up (fear/surprise)
    brow_lift: float       # - up, + down
    eye_scale_y: float     # vertical aperture multiplier
    pupil_scale: float     # pupil dilation/constriction
    mouth_style: str       # smirk, open_yell, grit, gasp, tight, flat, grin, wavy, serene, defeat
    sweat: float = 0.0
    blush: float = 0.35
    shadow_brow: float = 0.0  # dramatic anime forehead shadow


# 12 canonical reusable expressions (+ legacy mood aliases below)
EXPRESSIONS: Dict[str, ExpressionSpec] = {
    "confident":    ExpressionSpec("confident",     8.0, -2.0, 0.96, 0.95, "smirk",    0.0, 0.25, 0.0),
    "fear":         ExpressionSpec("fear",        -14.0, -7.0, 1.15, 0.62, "gasp",     0.9, 0.15, 0.35),
    "surprise":     ExpressionSpec("surprise",    -12.0, -9.0, 1.20, 0.72, "gasp",     0.4, 0.25, 0.0),
    "determined":   ExpressionSpec("determined",   15.0,  2.0, 0.90, 0.90, "tight",    0.0, 0.15, 0.20),
    "angry":        ExpressionSpec("angry",        20.0,  4.0, 0.84, 0.78, "grit",     0.0, 0.10, 0.45),
    "smug":         ExpressionSpec("smug",          6.0, -3.0, 0.82, 0.92, "smirk",    0.0, 0.20, 0.0),
    "confused":     ExpressionSpec("confused",     -6.0, -4.0, 1.04, 0.88, "wavy",     0.3, 0.30, 0.0),
    "despair":      ExpressionSpec("despair",     -16.0, -5.0, 1.08, 0.55, "wavy",     1.0, 0.10, 0.65),
    "focused":      ExpressionSpec("focused",      13.0,  1.0, 0.92, 0.92, "tight",    0.0, 0.15, 0.10),
    "serene":       ExpressionSpec("serene",       11.0,  0.0, 0.94, 0.82, "serene",   0.0, 0.12, 0.0),
    "ultra_power":  ExpressionSpec("ultra_power",  16.0,  1.5, 0.96, 0.70, "serene",   0.0, 0.08, 0.18),
    "comic_defeat": ExpressionSpec("comic_defeat", -14.0, -6.0, 0.68, 0.50, "defeat",  1.0, 0.45, 0.30),
}

LEGACY_MOOD_MAP = {
    "calm": "confident",
    "shocked": "surprise",
    "calm_shut": "serene",
    "ui_serene": "ultra_power",
    "smirk_ui": "confident",
    "focused": "focused",
}


def resolve_expression(mood: str) -> ExpressionSpec:
    key = LEGACY_MOOD_MAP.get(mood, mood)
    return EXPRESSIONS.get(key, EXPRESSIONS["focused"])


def _ball_reflection(canvas: skia.Canvas, x: float, y: float, r: float, rot: float) -> None:
    canvas.save()
    canvas.translate(float(x), float(y))
    canvas.rotate(float(rot))
    draw_oval(canvas, 0x9C1438, 0, 0, r, r, 1.2, INK_DEEP)
    draw_oval(canvas, 0xF8364C, -r * 0.06, -r * 0.08, r * 0.88, r * 0.84)
    draw_path(
        canvas, WHITE,
        [(-r * 0.42, -r * 0.15), (-r * 0.10, -r * 0.42), (-r * 0.20, -r * 0.10), (r * 0.14, -r * 0.18), (-r * 0.24, r * 0.15)],
    )
    canvas.restore()


def draw_anime_eye_v5(
    canvas: skia.Canvas,
    ui_power: float,
    openness: float,
    side: int,
    expr: ExpressionSpec,
    look_x: float,
    look_y: float,
    yaw_scale: float = 1.0,
    reflect_balls: float = 0.0,
    macro_mode: bool = False,
    t_s: float = 0.0,
    impact_pulse: float = 0.0,
    skin_shade: int = 0xDA7D62,
) -> None:
    """High-detail V5 anime eye with sculpted variable-weight lash, 3-tier silver/amber iris, and filaments."""
    canvas.save()
    canvas.scale(max(0.16, yaw_scale), 1.0)

    eff_open = clamp(openness * expr.eye_scale_y, 0.0, 1.25)

    # Closed eyelid state (expressive curved lash + upper lid fold + tension quiver)
    if eff_open < 0.14:
        quiver = math.sin(t_s * 34.0) * (1.2 if macro_mode else 0.25)
        draw_tapered_stroke(
            canvas,
            [(-36, 2 + quiver), (-14, 13 + quiver), (10, 14 + quiver), (35, 1 + quiver), (43, -5)],
            3.2, 7.2, 2.4, INK_DEEP,
        )
        # Subtle lower lash ticks
        draw_line(canvas, INK_DEEP, 2.4, (24, 9), (34, 15))
        draw_line(canvas, skin_shade, 2.4, (-22, -13), (0, -21, 24, -12))
        # Eyebrow still drawn cleanly when eyes are closed
        by0 = -43 + expr.brow_lift + expr.brow_tilt * 0.50
        by1 = -47 + expr.brow_lift - expr.brow_tilt * 0.65
        draw_tapered_stroke(
            canvas,
            [(-32 * side, by0), (0, (by0 + by1) * 0.5 - 3.0), (28 * side, by1)],
            6.5, 5.2, 2.4, INK_DEEP,
        )
        canvas.restore()
        return

    canvas.save()
    canvas.scale(1.0, max(0.12, eff_open))

    # Crisp anime almond-hero eye contour (less childishly round than V4, stronger upper angle)
    eye_path = skia.Path()
    eye_path.moveTo(-35, -9)
    eye_path.cubicTo(-15, -33, 21, -33, 36, -7)
    eye_path.cubicTo(34, 24, -24, 30, -35, 6)
    eye_path.close()
    canvas.drawPath(eye_path, make_paint(WHITE))

    canvas.save()
    canvas.clipPath(eye_path)

    # Sclera ambient occlusion shadow beneath upper lash
    draw_path(canvas, 0xC4D3EC, [(-42, -36), (42, -36), (42, -11), (0, -19, -42, -10)])

    lx = clamp(look_x, -9.5, 9.5)
    ly = clamp(look_y, -7.0, 7.0)
    iris_rx = 20.5 * (1.0 - 0.12 * ui_power + 0.06 * impact_pulse)
    iris_ry = 25.5 * (1.0 - 0.08 * ui_power + 0.06 * impact_pulse)

    # Warm amber-brown Nico eyes -> luminous silver-blue Ultra Instinct eyes
    outer_iris = mix_rgb(0x2F1520, 0x2F3F66, ui_power)
    mid_iris = mix_rgb(0x9A4F22, 0xB8CFE8, ui_power)
    lower_glow = mix_rgb(0xFFD060, 0xFFFFFF, ui_power)

    draw_oval(canvas, outer_iris, lx, 2.0 + ly, iris_rx, iris_ry)
    draw_oval(canvas, mid_iris, lx, 5.0 + ly, iris_rx * 0.84, iris_ry * 0.80)
    draw_oval(canvas, lower_glow, lx, 12.0 + ly, iris_rx * 0.68, iris_ry * 0.42)

    # Fine radial iris filaments (signature high-budget anime eye detail)
    filaments = 16 if macro_mode else 10
    if ui_power > 0.18 or macro_mode:
        for k in range(filaments):
            ang = k * (math.tau / filaments) + t_s * 0.45
            r0 = iris_rx * 0.40
            r1 = iris_rx * 0.92
            col_f = 0xFFFFFF if k % 2 == 0 else (0x72FAFF if ui_power > 0.25 else 0xFFE696)
            draw_line(
                canvas, col_f, 1.5 if not macro_mode else 1.8,
                (lx + math.cos(ang) * r0, 2.0 + ly + math.sin(ang) * r0 * 1.18),
                (lx + math.cos(ang) * r1, 2.0 + ly + math.sin(ang) * r1 * 1.18),
                alpha=int(75 + 145 * max(ui_power, 0.4 if macro_mode else 0.0)),
            )

    # Pupil
    p_sc = expr.pupil_scale * (1.0 - 0.18 * ui_power + 0.10 * impact_pulse)
    draw_oval(canvas, INK_DEEP, lx, 2.0 + ly, 10.5 * p_sc, 15.2 * p_sc)

    # 5 reflected incoming dodgeballs inside the UI iris
    if reflect_balls > 0.05:
        for j in range(5):
            ang = j * (math.tau / 5.0) + t_s * 1.6
            rad_orb = 13.8 * (1.0 - 0.14 * reflect_balls)
            bx = lx + math.cos(ang) * rad_orb
            by = 3.0 + ly + math.sin(ang) * rad_orb * 1.12
            _ball_reflection(canvas, bx, by, 2.2 + 2.6 * reflect_balls, j * 36.0 + t_s * 240.0)

    # Crisp dual anime specular highlights + lower crescent reflection
    draw_oval(canvas, WHITE, lx - 8.5, -10.0 + ly * 0.6, 6.2, 7.2)
    draw_oval(canvas, WHITE, lx + 9.5, 9.0 + ly * 0.6, 2.8, 3.0)
    draw_line(canvas, WHITE, 2.2, (lx - 9, 16 + ly), (lx, 22 + ly, lx + 9, 16 + ly), alpha=220)

    canvas.restore()  # unclip sclera

    # Variable-width calligraphic upper eyelash + delicate lower lid
    canvas.drawPath(eye_path, make_paint(INK_DEEP, 2.6))
    draw_tapered_stroke(
        canvas,
        [(-37, -8), (-20, -24), (2, -29), (24, -22), (38, -9), (44, -17)],
        3.0, 8.2, 2.2, INK_DEEP,
    )
    draw_line(canvas, skin_shade, 2.2, (-22, -33), (0, -39, 25, -32))
    canvas.restore()

    # Tapered anime eyebrow responsive to expression
    by0 = -43 + expr.brow_lift + expr.brow_tilt * 0.55
    by1 = -47 + expr.brow_lift - expr.brow_tilt * 0.72
    draw_tapered_stroke(
        canvas,
        [(-32 * side, by0), (0, (by0 + by1) * 0.5 - 3.5), (28 * side, by1)],
        6.8, 5.2, 2.2, INK_DEEP,
    )
    canvas.restore()


def draw_mouth_v5(
    canvas: skia.Canvas,
    expr: ExpressionSpec,
    open_amt: float,
    yaw: float,
    t_s: float,
    skin_shade: int,
    viseme: str = "A",
) -> None:
    w_scale = max(0.35, math.cos(math.radians(min(76.0, abs(yaw)))))
    canvas.save()
    canvas.scale(w_scale, 1.0)

    if open_amt > 0.08 and viseme != "X":
        # Viseme-driven anime mouth shapes (A=open, O=round, E=wide, F=teeth/fricative)
        if viseme == "O":
            w = 8.5 + 3.5 * open_amt
            h = 6.5 + 9.5 * open_amt
            draw_oval(canvas, 0x6D142A, 0, 2, w, h, 2.8, INK_DEEP)
            draw_oval(canvas, 0xFF7B76, 0, 2 + h * 0.42, w * 0.52, h * 0.28)
        elif viseme == "E":
            w = 17.5 + 4.5 * open_amt
            h = 2.8 + 6.5 * open_amt
            draw_path(canvas, 0x6D142A, [(-w, -h * 0.5), (w, -h * 0.5), (w * 0.85, h), (-w * 0.85, h)], 2.6)
            draw_line(canvas, WHITE, 3.0, (-w * 0.72, -h * 0.25), (w * 0.72, -h * 0.25))
        elif viseme == "F":
            w = 14.5 + 2.5 * open_amt
            h = 3.2 + 3.2 * open_amt
            draw_path(canvas, WHITE, [(-w * 0.8, -h * 0.6), (w * 0.8, -h * 0.6), (w * 0.7, h * 0.7), (-w * 0.7, h * 0.7)], 2.5)
            draw_line(canvas, INK_DEEP, 1.6, (-w * 0.75, 0.5), (w * 0.75, 0.5))
        else:  # "A" open expressive anime mouth
            h = 2.8 + 13.0 * open_amt
            w = 13.8 + 4.8 * math.sin(open_amt * math.pi)
            draw_oval(canvas, 0x6D142A, 0, 1, w, h, 2.8, INK_DEEP)
            if h > 4.5:
                draw_oval(canvas, 0xFF7B76, 0, 1 + h * 0.48, w * 0.62, h * 0.30)
                draw_path(
                    canvas, WHITE,
                    [(-w * 0.66, -h * 0.48), (w * 0.66, -h * 0.48), (w * 0.52, -h * 0.12), (-w * 0.52, -h * 0.12)],
                )
    elif expr.mouth_style == "smirk":
        draw_tapered_stroke(canvas, [(-13, 3), (2, 5), (16, -2), (21, -6)], 2.2, 4.0, 1.8, INK_DEEP)
        draw_line(canvas, skin_shade, 2.0, (-4, 11), (6, 10))
    elif expr.mouth_style == "grit":
        draw_path(canvas, WHITE, [(-17, -4), (17, -4), (15, 7), (-15, 7)], 2.8)
        draw_line(canvas, INK_DEEP, 1.8, (-14, 1.5), (14, 1.5))
        for tx in (-8, 0, 8):
            draw_line(canvas, INK_DEEP, 1.4, (tx, -4), (tx, 7))
    elif expr.mouth_style == "gasp":
        oh = 5.5 + 1.4 * math.sin(t_s * 7.0)
        draw_oval(canvas, 0x74162D, 0, 1, 14.0, oh, 3.0, INK_DEEP)
        draw_oval(canvas, 0xFF7D78, 0, 1 + oh * 0.45, 8.5, max(2.2, oh * 0.32))
    elif expr.mouth_style == "wavy":
        draw_line(canvas, INK_DEEP, 3.4, (-15, 2), (-7, -3, 0, 2), (7, 7, 15, 1))
    elif expr.mouth_style == "defeat":
        draw_oval(canvas, 0x74162D, 0, 4, 18.0, 11.0, 3.2, INK_DEEP)
        draw_line(canvas, WHITE, 3.2, (-12, -2), (12, -2))
    elif expr.mouth_style == "serene":
        draw_tapered_stroke(canvas, [(-14, 2), (0, 0.5), (14, 1.5)], 2.0, 3.6, 2.0, INK_DEEP)
    else:  # tight / focused
        draw_tapered_stroke(canvas, [(-14, 3), (-1, 1), (14, 2)], 2.2, 3.8, 2.0, INK_DEEP)

    canvas.restore()


def draw_nico_head_v5(
    canvas: skia.Canvas,
    head_yaw: float,
    head_pitch: float,
    ui_power: float,
    hair_ui: float,
    eye_open: float,
    mood: str,
    mouth_open: float,
    look_xy: Sequence[float],
    hair_offsets: Sequence[float],
    ribbon_tip_wind: float = 0.0,
    sweat: float = 0.0,
    rim_strength: float = 0.0,
    reflect_balls: float = 0.0,
    ghost_mode: bool = False,
    t_s: float = 0.0,
    palette: NicoPalette | None = None,
    viseme: str = "A",
) -> None:
    """Renders redesigned V5 Nico head across yaw [-180..180] with 3-tier cel shading and variable line weight."""
    with PROFILER.track("face.nico_head_v5"):
        pal = palette or get_nico_palette(ui_power, hair_ui)
        expr = resolve_expression(mood)
        accent = {"smug": 7., "confident": 4., "surprise": -4., "comic_defeat": -7.}.get(mood, 1.)
        accent *= .86 + .14 * math.sin(5 * t_s)
        raised = replace(expr, brow_lift=expr.brow_lift - accent)
        relaxed = replace(expr, brow_lift=expr.brow_lift + .45 * accent)

        yaw = ((head_yaw + 180.0) % 360.0) - 180.0
        ayaw = abs(yaw)
        sgn = 1.0 if yaw >= 0.0 else -1.0
        pitch_y = float(head_pitch) * 1.15

        crown_lift = hair_ui * 26.0 + ui_power * 12.0
        back_hair_dx = -sgn * min(38.0, ayaw * 0.44)

        canvas.save()
        canvas.translate(0.0, pitch_y * 0.12)

        # 1. Back-crown hair spikes (more dynamic sculpted anime locks with 2-tone cel highlight)
        draw_oval(canvas, pal.hair_deep, back_hair_dx * 0.35, -36.0, 110.0, 78.0, 4.0)
        for i in range(9):
            u = -1.0 + 2.0 * (i / 8.0)
            ang = -math.pi * 0.90 + (i / 8.0) * math.pi * 0.80
            bx = math.cos(ang) * 86.0 + back_hair_dx * 0.35
            by = math.sin(ang) * 74.0 - 24.0
            wiggle = float(hair_offsets[i % len(hair_offsets)]) if len(hair_offsets) else 0.0
            spike_len = 56.0 + 28.0 * hair_ui + 22.0 * (1.0 - abs(u) * 0.45)
            tip_x = bx + math.cos(ang) * spike_len + back_hair_dx * 0.52 + wiggle * 0.55
            tip_y = by + math.sin(ang) * spike_len - crown_lift * 0.44 + abs(wiggle) * 0.14
            nx_p, ny_p = -math.sin(ang) * 30.0, math.cos(ang) * 30.0
            draw_path(
                canvas, pal.hair_base,
                [
                    (bx - nx_p, by - ny_p),
                    (bx * 0.38 + tip_x * 0.62 - nx_p * 0.32, by * 0.38 + tip_y * 0.62 - ny_p * 0.32, tip_x, tip_y),
                    (bx + nx_p, by + ny_p),
                ],
                line_weight(3.8, importance=0.95),
            )
            draw_path(
                canvas, pal.hair_mid,
                [
                    (bx - nx_p * 0.42, by - ny_p * 0.42),
                    (tip_x * 0.86 + bx * 0.14, tip_y * 0.86 + by * 0.14),
                    (bx + nx_p * 0.42, by + ny_p * 0.42),
                ],
            )

        # 2. Back view (|yaw| > 105)
        if ayaw > 105.0:
            cheek_peek = max(0.0, 1.0 - (ayaw - 105.0) / 36.0)
            if cheek_peek > 0.08:
                ex = sgn * (66.0 * cheek_peek)
                draw_oval(canvas, pal.skin, ex, 18.0, 24.0 * cheek_peek, 40.0, 3.8)
            draw_oval(canvas, pal.hair_base, 0.0, -14.0, 110.0, 104.0, 0.0)
            draw_path(
                canvas, pal.hair_base,
                [
                    (-104, 12), (-88, 60), (-48, 52), (-40, 84), (-8, 58),
                    (14, 88), (40, 54), (74, 78), (88, 44), (108, 14),
                    (90, -64), (0, -96), (-94, -64),
                ],
                4.2,
            )
            draw_path(
                canvas, pal.hair_mid,
                [(-70, -46), (-20, -94, 46, -64), (78, -24), (22, -48), (-16, -24), (-50, -42)],
            )
            draw_line(canvas, INK_DEEP, 15.0, (-100, 16), (0, 28, 100, 16))
            draw_line(canvas, pal.scarf_base, 9.5, (-98, 16), (0, 28, 98, 16))
            knot_x = -sgn * min(36.0, max(0.0, (180.0 - ayaw) * 0.44))
            draw_oval(canvas, pal.scarf_shade, knot_x, 26.0, 15.0, 12.0, 3.6)
            draw_oval(canvas, pal.scarf_base, knot_x, 25.0, 12.0, 9.0)
            if rim_strength > 0.08:
                draw_tapered_stroke(
                    canvas,
                    [(-98, -28), (-56, -92), (0, -104), (58, -92), (98, -26)],
                    1.8, 4.8 * rim_strength, 1.8, pal.rim_col, alpha=int(215 * rim_strength),
                )
            ear_x = -sgn * 92.0 * min(1.0, (180.0 - ayaw) / 48.0 + 0.35)
            draw_oval(canvas, pal.skin, ear_x, 20.0, 18.0, 23.0, 3.8)
            draw_line(canvas, pal.skin_shade1, 2.8, (ear_x - sgn * 4, 14), (ear_x + sgn * 4, 24))
            canvas.restore()
            return

        # 3. Front -> 3/4 -> Profile with sleeker, more defined anime jawline & chin
        prof_t = clamp((ayaw - 26.0) / 68.0, 0.0, 1.0)
        p = prof_t * prof_t * (3.0 - 2.0 * prof_t)
        q = math.sin(math.radians(min(90.0, ayaw)))

        canvas.save()
        canvas.scale(sgn, 1.0)
        for side_e in (-1, 1):
            if side_e == 1 and ayaw > 48.0:
                continue
            ex = side_e * (102.0 - (31.0 if side_e == 1 else 7.0) * q)
            draw_oval(canvas, pal.skin, ex, 18.0, 16.5, 22.0, 3.6)
            draw_line(canvas, pal.skin_shade1, 2.6, (ex + side_e * 5, 11), (ex - side_e * 4, 15, ex + side_e * 2, 26))

        # Sculpted anime chin (slightly sharper V-chin than V4's round ball head, keeping Nico's charm)
        chin = 9.0 * q + 48.0 * p
        head_pts = [
            (-104 + 13 * p, -48),
            (-110 + 15 * p, 24, -86 + 12 * p, 60, -56 + 30 * p, 80),
            (-28 + 38 * p, 98, chin - 11, 106, chin, 106 - 7 * p),
            (chin + 11, 106 - 7 * p, 78 + 15 * p, 84 - 10 * p, 93 + 2 * p, 48),
            (100, 32, 103, 22, 105 + 8 * p, 16),
            (106 + 9 * p, 12, 103 - 3 * p, 7, 105 - 7 * p, 0),
            (106 - 8 * p, -21, 104 - 11 * p, -48),
            (64, -118, -64, -118, -104 + 13 * p, -48),
        ]
        draw_path(canvas, 0x1D8FD1 if ghost_mode else pal.skin, head_pts, line_weight(4.1, importance=1.08))

        if not ghost_mode:
            # Tier-1 jaw/cheek cel shadow
            draw_path(
                canvas, pal.skin_shade1,
                [
                    (-100 + 13 * p, 8),
                    (-80 + 12 * p, 68, chin - 24, 92, chin + 8, 96 - 6 * p),
                    (chin + 15, 97 - 6 * p, chin + 7, 102 - 7 * p, chin, 102 - 7 * p),
                    (chin - 12, 102 - 7 * p, -28 + 38 * p, 94, -55 + 30 * p, 77),
                    (-82 + 12 * p, 58, -96 + 13 * p, 38, -100 + 13 * p, 8),
                ],
            )
            # Subtle warm/cool cheek specular highlight
            draw_line(canvas, pal.skin_light, 3.0, (84, 42), (80, 50, 74, 54), alpha=205)

            # Dramatic forehead shadow for intense/angry/despair expressions
            if expr.shadow_brow > 0.05:
                draw_path(
                    canvas, pal.skin_shade2,
                    [(-102, -52), (102, -52), (98, -2), (0, -14, -98, -2)],
                    alpha=int(130 * expr.shadow_brow),
                )
        canvas.restore()

        if ghost_mode:
            canvas.restore()
            return

        # Facial features projected onto curved face plane
        face_cx = sgn * math.sin(math.radians(min(86.0, ayaw))) * (47.0 + 18.0 * p)
        face_scale_x = math.cos(math.radians(min(74.0, ayaw)))
        lx_eye = float(look_xy[0]) + sgn * min(4.0, ayaw * 0.08)
        ly_eye = float(look_xy[1])

        if ayaw < 68.0:
            far_x = face_cx + sgn * 44.0 * face_scale_x
            canvas.save()
            canvas.translate(far_x, 10.0 + pitch_y * 0.32)
            canvas.rotate(sgn * (-6.5 if ui_power > 0.25 else 0.0))
            draw_anime_eye_v5(
                canvas, ui_power, eye_open, int(sgn), raised, lx_eye, ly_eye,
                yaw_scale=max(0.02, face_scale_x * 0.92 * min(1.0, (68.0 - ayaw) / 18.0)),
                reflect_balls=reflect_balls, t_s=t_s, impact_pulse=ui_power * 0.5,
                skin_shade=pal.skin_shade1,
            )
            canvas.restore()

        near_x = face_cx - sgn * 44.0 * face_scale_x
        canvas.save()
        canvas.translate(near_x, 10.0 + pitch_y * 0.32)
        canvas.rotate(-sgn * (-6.5 if ui_power > 0.25 else 0.0))
        draw_anime_eye_v5(
            canvas, ui_power, eye_open, int(-sgn), relaxed, lx_eye, ly_eye,
            yaw_scale=max(0.62, face_scale_x * 0.92),
            reflect_balls=reflect_balls, t_s=t_s, impact_pulse=ui_power * 0.5,
            skin_shade=pal.skin_shade1,
        )
        canvas.restore()

        # Subtle cheek marks
        if ayaw < 72.0 and expr.blush > 0.05:
            for side_b in (-1, 1):
                if ayaw > 45.0 and side_b == sgn:
                    continue
                bx_s = face_cx + side_b * 50.0 * face_scale_x
                for j in range(3):
                    draw_line(
                        canvas, 0xEA796C, 2.2,
                        (bx_s + side_b * (4 + j * 6.5), 44 + pitch_y * 0.24),
                        (bx_s + side_b * (7 + j * 6.5), 39 + pitch_y * 0.24),
                        alpha=int(220 * expr.blush),
                    )

        # Crisp anime nose shadow wedge
        if prof_t < 0.72:
            nx = face_cx + sgn * 9.0 * (1.0 - prof_t * 0.4)
            ny = 32.0 + pitch_y * 0.30
            draw_path(canvas, pal.skin_shade1, [(nx, ny - 3), (nx - sgn * 4.5, ny + 6), (nx + sgn * 2.0, ny + 7)], 0.0)
            draw_line(canvas, INK_DEEP, 2.0, (nx - sgn * 3.5, ny + 5.5), (nx + sgn * 1.5, ny + 6.5))

        # Mouth
        mx = face_cx * 0.95 + sgn * (6.0 * prof_t)
        my = 64.0 + pitch_y * 0.24
        canvas.save()
        canvas.translate(mx, my)
        draw_mouth_v5(canvas, expr, mouth_open, yaw, t_s, pal.skin_shade1, viseme=viseme)
        canvas.restore()

        # Sweat drop
        eff_sweat = max(sweat, expr.sweat)
        if eff_sweat > 0.05:
            sx_w = face_cx - sgn * 66.0 * face_scale_x
            sy_w = -16.0 + (t_s * 36.0) % 22.0
            draw_path(
                canvas, 0x9AF3FF,
                [(sx_w, sy_w - 14), (sx_w + 8.5, sy_w + 4), (sx_w, sy_w + 13), (sx_w - 8.5, sy_w + 4)],
                2.2, INK_DEEP, alpha=int(235 * eff_sweat),
            )

        # 4. Sculpted Foreground Anime Hair + Signature Asymmetrical Sweep & Gold Clip
        hb_shift = face_cx * 0.30
        draw_oval(canvas, pal.hair_base, hb_shift * 0.2, -78.0, 118.0, 54.0, 4.0)

        spike_defs = [
            (-108, -16, -150, -76, -86, -76),
            (-88, -48, -106, -150, -44, -104),
            (-46, -76, -10, -176, 24, -104),
            (16, -78, 72, -166, 76, -92),
            (66, -56, 138, -124, 110, -44),
            (94, -20, 148, -32, 106, 12),
        ]
        for idx, (x0, y0, tx, ty, x1, y1) in enumerate(spike_defs):
            w_off = float(hair_offsets[idx % len(hair_offsets)]) if len(hair_offsets) else 0.0
            u_l = tx + hb_shift * 0.52 + w_off * 0.85
            v_l = ty - crown_lift * (0.72 + 0.35 * (idx in (1, 2, 3))) + abs(w_off) * 0.18
            draw_path(canvas, pal.hair_base, [(x0 + hb_shift * 0.2, y0), (u_l, v_l), (x1 + hb_shift * 0.2, y1)], 4.0)
            draw_path(canvas, pal.hair_mid, [(x0 + hb_shift * 0.2 + 7, y0 - 4), (u_l * 0.88, v_l * 0.90), (x1 + hb_shift * 0.2 - 5, y1 - 8)])

        # Forehead jagged bangs + cast shadow on forehead skin
        bangs_pts = [
            (-112, 10), (-118, -56, -66, -88), (0, -104, 74, -86),
            (112, -42, 108, 12), (80, -24), (54, -8), (34, -42),
            (14, -4), (-8, -42), (-30, -6), (-56, -44), (-88, -10),
        ]
        # Subtle cast shadow of bangs onto forehead
        canvas.save()
        canvas.translate(0.0, 9.0)
        draw_path(canvas, pal.skin_shade1, bangs_pts, 0.0, alpha=110)
        canvas.restore()
        draw_path(canvas, pal.hair_base, bangs_pts, 4.1)

        # Angel-ring anime hair specular highlight crescent
        draw_tapered_stroke(
            canvas,
            [(-78, -66), (-36, -88), (12, -82), (58, -66)],
            2.2, 6.8, 2.2, pal.hair_top, alpha=235,
        )

        # Signature asymmetrical long sweep lock + yellow bar clip
        if yaw > -98.0:
            sweep_x = 122.0 + hb_shift * 0.44 + ribbon_tip_wind * 0.44
            sweep_y = 44.0 + crown_lift * 0.12
            draw_path(
                canvas, pal.hair_base,
                [(32, -74), (94, -30, sweep_x + 12, sweep_y), (80, -4, 34, -30)],
                4.0,
            )
            draw_tapered_stroke(
                canvas,
                [(48, -54), (88, -20), (sweep_x, sweep_y - 6)],
                1.6, 3.8, 1.2, pal.hair_top, alpha=220,
            )
            draw_path(canvas, GOLD_ACCENT, [(56, -58), (96, -76), (102, -64), (62, -46)], 2.8)

        # Crisp aura rim lighting along hair silhouette
        if rim_strength > 0.06:
            draw_tapered_stroke(
                canvas,
                [(-108, 6), (-98, -54), (-32, -86), (34, -88), (94, -50), (108, 4)],
                1.6, 4.8 * rim_strength, 1.6, pal.rim_col, alpha=int(225 * rim_strength),
            )

        canvas.restore()


def draw_eye_macro_v5(
    canvas: skia.Canvas,
    t_s: float,
    local_u: float,
    ui_power: float,
    eye_open: float,
    reflect_balls: float,
    shake_x: float = 0.0,
    shake_y: float = 0.0,
    zoom: float = 1.0,
    roll: float = 0.0,
) -> None:
    """Cinematic V5 extreme closeup of Nico's eye (31.2..35.5s).

    Fixes V4's empty orange frame by adding facial anatomy framing (nose bridge shadow,
    foreground bangs silhouette, cheekbone highlight, dynamic atmospheric lighting shift
    as Ultra Instinct awakens, and high-detail silver iris filaments).
    """
    with PROFILER.track("face.eye_macro_v5"):
        pal = get_nico_palette(ui_power * 0.85, ui_power)
        canvas.save()
        canvas.translate(540.0 + shake_x, 960.0 + shake_y)
        canvas.rotate(roll)
        canvas.scale(zoom, zoom)

        # Rich skin gradient shifting subtly cooler as UI aura builds
        grad = skia.Paint(
            Shader=skia.GradientShader.MakeRadial(
                (60.0, -40.0), 960.0,
                [0xFF000000 | pal.skin_light, 0xFF000000 | pal.skin, 0xFF000000 | pal.skin_shade1],
                [0.0, 0.55, 1.0],
            )
        )
        canvas.drawRect(skia.Rect.MakeXYWH(-900, -1500, 1800, 3000), grad)

        # Sculpted nose bridge & eye socket shadow (left side)
        draw_path(
            canvas, pal.skin_shade2,
            [(-760, -520), (-340, -240), (-390, 260), (-320, 820), (-760, 900)],
            alpha=115,
        )
        # Subtle under-eye cheekbone warm rim
        draw_tapered_stroke(
            canvas, [(-240, 280), (40, 310), (340, 250)], 4.0, 14.0, 4.0, pal.skin_light, alpha=95
        )

        # Macro Eye
        expr = EXPRESSIONS["ultra_power"] if ui_power > 0.25 else EXPRESSIONS["serene"]
        canvas.save()
        canvas.scale(8.8, 8.8)
        draw_anime_eye_v5(
            canvas,
            ui_power=ui_power,
            openness=eye_open,
            side=1,
            expr=expr,
            look_x=0.0,
            look_y=0.0,
            yaw_scale=1.0,
            reflect_balls=reflect_balls,
            macro_mode=True,
            t_s=t_s,
            impact_pulse=smootherstep(local_u, 0.62, 0.95),
            skin_shade=pal.skin_shade1,
        )
        canvas.restore()

        # Framing foreground hair bangs at top-left & top-right (gives immediate scale & anime cinematography!)
        wind_x = math.sin(t_s * 14.0) * (12.0 + 26.0 * ui_power)
        draw_path(
            canvas, pal.hair_base,
            [(-700, -1100), (-180, -1100), (-260 + wind_x, -420), (-420 + wind_x * 0.6, -540), (-620, -220), (-700, -240)],
            10.0,
        )
        draw_path(
            canvas, pal.hair_base,
            [(220, -1100), (740, -1100), (740, -180), (540 + wind_x * 0.8, -410), (380 + wind_x, -560)],
            10.0,
        )

        # Rising energy motes & focused wind streaks
        for i in range(30):
            ang = i * 2.09 + t_s * 3.2
            rad = 220.0 + (i % 6) * 120.0 - reflect_balls * 65.0
            px = math.cos(ang) * rad
            py = math.sin(ang) * rad * 1.35 + ((t_s * 260.0 + i * 75.0) % 440.0 - 220.0)
            col_p = 0xFFFFFF if i % 4 == 0 else 0x6EFBFF
            draw_oval(canvas, col_p, px, py, 5.5 + (i % 3) * 3.0, 5.5 + (i % 3) * 3.0, alpha=int(120 + 115 * max(ui_power, local_u * 0.5)))

        canvas.restore()
