"""Rivals V5: Redesigned anime dodgeball rivals (#5 Cinco, #8 Oito, #1) with deformable limbs, sculpted hair & expressions."""
from __future__ import annotations

import math
from typing import Tuple

import numpy as np
import skia

from engine_v5.core.colors import INK_DEEP, WHITE, apply_aura_bounce, shade_tier
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, make_paint
from engine_v5.core.math_utils import PROFILER, clamp, perp2, rot2, smootherstep, unit2
from engine_v5.hands.hand_library import draw_hand_v5
from engine_v5.inverse_kinematics.ik_solver import solve_leg_2d
from engine_v5.mesh_deformation.deformer import (
    draw_deformable_limb,
    draw_deformable_neck,
    draw_deformable_torso_mesh,
)
from engine_v5.character.nico_v5 import draw_sneaker_v5

_RIVAL_FONT = skia.Font(skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf"), 78)

RIVAL_STYLES = {
    1: {
        "skin": 0xFFCC9E, "shade1": 0xD88862, "shade2": 0xA65A42,
        "hair": 0xF5D245, "hair_hi": 0xFFF4A8, "hair_sh": 0xC48F18,
        "jersey": 0x22B466, "num": "1", "kind": "tall_spike", "eye_col": 0x2862A8,
    },
    8: {
        "skin": 0xFFE2C4, "shade1": 0xD69478, "shade2": 0xA86250,
        "hair": 0xF2772E, "hair_hi": 0xFFB878, "hair_sh": 0xB84612,
        "jersey": 0x18A89A, "num": "8", "kind": "twin_tail", "eye_col": 0x1B7D74,
    },
    5: {
        "skin": 0xBC744C, "shade1": 0x88472C, "shade2": 0x5E2C1B,
        "hair": 0x221A2E, "hair_hi": 0x564674, "hair_sh": 0x120D1A,
        "jersey": 0x1E9C6E, "num": "5", "kind": "curly_band", "eye_col": 0x3A2418,
    },
}


def _rival_arm_joints(shoulder: np.ndarray, side: int, throw_p: float, laugh_p: float, t_s: float) -> Tuple[np.ndarray, np.ndarray, float]:
    """Computes smooth throwing/mocking arm pose with shoulder lead -> elbow whip -> wrist follow-through."""
    windup = smootherstep(throw_p, 0.48, 0.70)
    release = smootherstep(throw_p, 0.68, 1.0)
    if side == 1:
        upper_deg = 16.0 + 22.0 * windup + 28.0 * release
        lower_deg = -90.0 + 22.0 * windup + 92.0 * smootherstep(throw_p, 0.73, 1.0)
        laugh_u = 42.0 + 7.0 * math.sin(t_s * 9.0)
        laugh_l = -56.0 + 5.0 * math.sin(t_s * 9.0)
    else:
        upper_deg = 46.0 + 20.0 * windup - 42.0 * release
        lower_deg = 8.0 + 18.0 * windup - 44.0 * release
        laugh_u = 68.0
        laugh_l = -6.0

    r = smootherstep(laugh_p, 0.0, 1.0)
    upper_deg += (laugh_u - upper_deg) * r
    lower_deg += (laugh_l - lower_deg) * r

    axis = np.array([float(side), 1.0])
    d0 = np.array([math.cos(math.radians(upper_deg)), math.sin(math.radians(upper_deg))])
    d1 = np.array([math.cos(math.radians(lower_deg)), math.sin(math.radians(lower_deg))])
    elbow = shoulder + axis * d0 * 74.0
    wrist = elbow + axis * d1 * 70.0

    v1 = unit2(shoulder - elbow)
    v2 = unit2(wrist - elbow)
    flex = clamp(180.0 - math.degrees(math.acos(clamp(float(np.dot(v1, v2)), -1.0, 1.0))), 0.0, 150.0)
    return elbow, wrist, flex


def draw_rival_player_v5(
    canvas: skia.Canvas,
    x: float,
    y: float,
    scale: float,
    rival_id: int,
    throw_p: float,
    laugh_p: float = 0.0,
    t_s: float = 0.0,
    speech: float | None = None,
    aura_bounce: float = 0.0,
) -> Tuple[float, float]:
    """Draws redesigned V5 anime rival player with deformable limbs, sculpted hair, and expressive face."""
    with PROFILER.track("character.rival_draw_v5"):
        st = RIVAL_STYLES.get(rival_id, RIVAL_STYLES[1])
        skin = apply_aura_bounce(st["skin"], aura_bounce, 0x72FAFF, 0.16)
        sh1 = apply_aura_bounce(st["shade1"], aura_bounce, 0x4698D8, 0.22)
        sh2 = st["shade2"]
        j_base = apply_aura_bounce(st["jersey"], aura_bounce, 0x62F4FF, 0.18)
        j_sh1 = shade_tier(j_base, 0.28, 0.18)
        j_sh2 = shade_tier(j_base, 0.48, 0.22)
        j_hi = shade_tier(j_base, -0.18, 0.0)

        canvas.save()
        canvas.translate(float(x), float(y))
        canvas.scale(float(scale), float(scale))

        # Ground contact shadow
        draw_oval(canvas, 0x151330, 0, 12, 120, 18, alpha=132)

        twist = (1.0 - laugh_p) * (-28.0 + 56.0 * throw_p) + laugh_p * 4.0 * math.sin(t_s * 16.0)
        lean = (1.0 - laugh_p) * (-15.0 + 34.0 * throw_p) + laugh_p * (-4.0 + 5.5 * abs(math.sin(t_s * 12.0)))
        hip = np.array([0.0, -186.0 + 16.0 * math.sin(throw_p * math.pi)])

        # 1. Deformable legs (shorts + calves + sneakers)
        for d in (-1, 1):
            foot = np.array([d * 80.0 - 10.0, 0.0])
            h_pt = hip + np.array([d * 28.0, 0.0])
            knee, ankle, flex_l = solve_leg_2d(h_pt, d, foot, twist * 0.45, 96.0, 94.0)
            # Athletic shorts (thigh) + bare calf
            draw_deformable_limb(
                canvas, h_pt, knee, ankle,
                (27.0, 25.0, 21.5, 18.5), (18.0, 19.2, 15.0, 12.2),
                base_col=skin, shade1_col=sh1, shade2_col=sh2,
                flex_deg=flex_l, depth=d * 4.0,
            )
            # Overlay athletic shorts over thigh
            u_t = unit2(knee - h_pt)
            n_t = perp2(u_t)
            shorts_end = h_pt * 0.25 + knee * 0.75
            draw_path(
                canvas, 0x222550,
                [h_pt + n_t * 29.0, shorts_end + n_t * 25.0, shorts_end - n_t * 25.0, h_pt - n_t * 29.0],
                3.6,
            )
            draw_path(
                canvas, 0x141536,
                [h_pt - n_t * 6.0, shorts_end - n_t * 5.0, shorts_end - n_t * 24.0, h_pt - n_t * 28.0],
                alpha=190,
            )
            draw_sneaker_v5(canvas, ankle, d * 28.0, 0.0, 0.0, col_main=0x2B48C4, col_shade=0x16256E)

        # 2. Deformable jersey torso + neck
        sh = hip + rot2(lean) @ np.array([0.0, -134.0])
        head_base = sh + rot2(lean * 0.7) @ np.array([0.0, -98.0])
        draw_deformable_neck(canvas, sh, head_base, skin, sh1, sh2)

        p_bl = np.array([-54.0, hip[1] + 10.0])
        p_br = np.array([54.0, hip[1] + 10.0])
        p_tl = sh + rot2(lean) @ np.array([-56.0, -10.0])
        p_tr = sh + rot2(lean) @ np.array([56.0, -10.0])
        draw_deformable_torso_mesh(
            canvas, p_tl, p_tr, p_bl, p_br,
            fill_col=j_base, shade1_col=j_sh1, shade2_col=j_sh2, hi_col=j_hi,
            lean=lean, chest_yaw=twist, t_s=t_s,
        )
        draw_line(canvas, WHITE, 5.5, p_tl * 0.85 + sh * 0.15, p_tr * 0.85 + sh * 0.15)
        tw = _RIVAL_FONT.measureText(st["num"])
        canvas.drawString(
            st["num"],
            float(sh[0] * 0.5 + twist * 0.35 - tw * 0.5),
            float(hip[1] - 40.0),
            _RIVAL_FONT,
            make_paint(WHITE),
        )

        # 3. Deformable arms + sleeves + V5 hands
        wr_r = np.zeros(2)
        for side in (-1, 1):
            shoulder = sh + np.array([side * 50.0, 6.0])
            elbow, hand, flex_a = _rival_arm_joints(shoulder, side, throw_p, laugh_p, t_s)
            draw_deformable_limb(
                canvas, shoulder, elbow, hand,
                (17.0, 16.0, 14.5, 13.0), (13.2, 13.8, 11.8, 10.0),
                base_col=skin, shade1_col=sh1, shade2_col=sh2,
                flex_deg=flex_a, depth=side * 5.0,
            )
            # Jersey sleeve
            slv_end = shoulder * 0.56 + elbow * 0.44
            s_dir = unit2(slv_end - shoulder)
            s_n = perp2(s_dir)
            draw_path(
                canvas, j_base,
                [shoulder + s_n * 21, slv_end + s_n * 22, slv_end - s_n * 22, shoulder - s_n * 21],
                3.6,
            )
            draw_oval(canvas, j_base, shoulder[0], shoulder[1], 19, 19)
            draw_line(canvas, WHITE, 3.8, slv_end + s_n * 20, slv_end - s_n * 20)

            h_pose = ("throw" if throw_p > 0.72 else "grab") if side == 1 else "fist"
            draw_hand_v5(canvas, hand, hand - elbow, h_pose, float(side), skin, sh1)
            if side == 1:
                wr_r = hand + (hand - elbow) * 0.22

        # 4. Expressive anime head (sculpted jawline + proper anime eyes + styled hair)
        hx, hy = sh[0] + lean * 0.38, sh[1] - 98.0
        canvas.save()
        canvas.translate(float(hx), float(hy))
        canvas.rotate(lean * 0.35)

        if st["kind"] == "twin_tail":
            for d in (-1, 1):
                sway = 14.0 * math.sin(t_s * 10.0 + d)
                draw_path(
                    canvas, st["hair"],
                    [(d * 70, -44), (d * 118, -24, d * 126 + sway, 48), (d * 94 + sway * 0.6, 56, d * 76, -6)],
                    4.0,
                )
                draw_tapered_stroke(canvas, [(d * 84, -22), (d * 104 + sway * 0.4, 20)], 1.5, 4.0, 1.2, st["hair_hi"], alpha=190)

        # Ears
        for d in (-1, 1):
            draw_oval(canvas, skin, d * 88, 12, 14, 19, 3.4)

        # Sculpted anime face contour (no more plain oval!)
        face_pts = [
            (-86, -42),
            (-90, 18, -72, 54, -42, 74),
            (-16, 90, 12, 92, 38, 76),
            (72, 56, 88, 20, 86, -42),
            (54, -98, -54, -98, -86, -42),
        ]
        draw_path(canvas, skin, face_pts, 4.0)
        draw_path(canvas, sh1, [(-82, 26), (-56, 74, 22, 86), (62, 62, 42, 78), (-42, 80, -82, 26)])

        # Expressive anime eyes
        if laugh_p > 0.2:
            for d in (-1, 1):
                draw_tapered_stroke(canvas, [(d * 16, 8), (d * 44, -6), (d * 18, 22)], 2.8, 6.2, 2.8, INK_DEEP)
            draw_oval(canvas, 0x841A34, 6, 52 + 3.5 * math.sin(t_s * 18.0), 30, 20, 3.4)
            draw_path(canvas, WHITE, [(-18, 38), (28, 38), (22, 48), (-12, 48)])
        else:
            for d in (-1, 1):
                ex = d * 34.0 + 8.0
                ep = skia.Path()
                ep.moveTo(ex - 23, 0)
                ep.cubicTo(ex - 10, -20, ex + 14, -20, ex + 24, 0)
                ep.cubicTo(ex + 22, 20, ex - 18, 22, ex - 23, 6)
                ep.close()
                canvas.drawPath(ep, make_paint(WHITE))
                canvas.save()
                canvas.clipPath(ep)
                draw_oval(canvas, st["eye_col"], ex + 3, 4, 13.5, 16.5)
                draw_oval(canvas, INK_DEEP, ex + 4, 4, 7.0, 9.5)
                draw_oval(canvas, WHITE, ex - 3, -3, 4.5, 5.2)
                draw_oval(canvas, WHITE, ex + 9, 9, 2.2, 2.5)
                canvas.restore()
                canvas.drawPath(ep, make_paint(INK_DEEP, 2.4))
                draw_tapered_stroke(canvas, [(ex - 24, -1), (ex, -16), (ex + 25, -2)], 2.6, 6.2, 2.2, INK_DEEP)
                # Intense/smug rival brow
                draw_tapered_stroke(
                    canvas,
                    [(ex - d * 24, -22 + d * 7), (ex, -25), (ex + d * 22, -28 - d * 5)],
                    5.8, 4.6, 2.2, INK_DEEP,
                )
            # Nose & mouth
            draw_line(canvas, sh1, 2.6, (10, 26), (7, 33), (12, 34))
            opening = 14.0 if speech is None else 2.2 + 15.0 * speech
            if opening > 4.2:
                draw_oval(canvas, 0x841A34, 8, 55, 22, opening, 3.2)
                draw_path(canvas, WHITE, [(-10, 44), (26, 44), (22, 51), (-8, 51)])
                draw_oval(canvas, 0xFF7B76, 8, 55 + opening * 0.45, 12, opening * 0.32)
            else:
                # Smug anime smirk when silent
                draw_tapered_stroke(canvas, [(-10, 54), (6, 57), (24, 49)], 2.2, 4.0, 2.0, INK_DEEP)

        # Sculpted anime hair per rival
        if st["kind"] == "tall_spike":
            draw_path(canvas, st["hair"], [
                (-90, -14), (-96, -86), (-54, -66), (-30, -140), (4, -82), (36, -136),
                (66, -76), (96, -92), (90, -12), (46, -34), (12, -14), (-22, -36), (-56, -16),
            ], 4.2)
            draw_tapered_stroke(canvas, [(-48, -86), (-6, -106), (38, -84)], 2.0, 5.5, 2.0, st["hair_hi"])
            draw_path(canvas, 0xE6F7FF, [(-90, -34), (90, -34), (86, -16), (-86, -16)], 3.6)
        elif st["kind"] == "twin_tail":
            draw_path(canvas, st["hair"], [
                (-92, -4), (-88, -94, 0, -102), (90, -90, 92, -4),
                (62, -24), (32, 10), (12, -24), (-8, 12), (-32, -26), (-62, 6),
            ], 4.2)
            draw_tapered_stroke(canvas, [(-60, -64), (0, -84), (60, -64)], 2.0, 5.8, 2.0, st["hair_hi"])
        else:
            # #5 Cinco: sculpted athletic curly locs/fade (replaces V4's 7 basic circles!)
            draw_path(canvas, st["hair"], [
                (-88, -28), (-96, -58, -74, -76), (-62, -98, -32, -96),
                (-16, -112, 18, -108), (44, -106, 68, -84), (94, -70, 90, -28),
                (70, -40), (35, -36), (0, -42), (-38, -36), (-70, -40),
            ], 4.2)
            draw_tapered_stroke(canvas, [(-54, -78), (-8, -94), (44, -80)], 2.2, 5.5, 2.2, st["hair_hi"], alpha=210)
            draw_path(canvas, 0xF53B3B, [(-88, -42), (88, -42), (86, -24), (-86, -24)], 3.6)
            draw_line(canvas, 0xFF8A8A, 2.8, (-76, -36), (76, -36))

        canvas.restore()
        world_hand_x = x + (wr_r[0] + 14.0) * scale
        world_hand_y = y + (wr_r[1] - 16.0) * scale
        canvas.restore()
        return float(world_hand_x), float(world_hand_y)
