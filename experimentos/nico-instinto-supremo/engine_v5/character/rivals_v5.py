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
    run_phase: float | None = None,
    facing_x: float = 1.0,
    back_view: bool = False,
    reach_back: float = 0.0,
    eye_open: float = 1.0,
    viseme: str = "A",
    sun_rim: float = 0.45,
    deferred_arm=None,
) -> Tuple[float, float]:
    """Draws redesigned V5.5 anime rival with real sprint locomotion, 360° back-view, visemes & solar rim light."""
    with PROFILER.track("character.rival_draw_v5"):
        st = RIVAL_STYLES.get(rival_id, RIVAL_STYLES[1])
        skin = apply_aura_bounce(st["skin"], aura_bounce, 0x72FAFF, 0.16)
        sh1 = apply_aura_bounce(st["shade1"], aura_bounce, 0x4698D8, 0.22)
        sh2 = st["shade2"]
        j_base = apply_aura_bounce(st["jersey"], aura_bounce, 0x62F4FF, 0.18)
        j_sh1 = shade_tier(j_base, 0.28, 0.18)
        j_sh2 = shade_tier(j_base, 0.48, 0.22)
        j_hi = shade_tier(j_base, -0.18, 0.0)
        rim_col = 0xFFE6A8 if aura_bounce < 0.2 else 0x76FCFF
        rim_amt = max(sun_rim, aura_bounce)

        canvas.save()
        canvas.translate(float(x), float(y))
        canvas.scale(float(scale) * (1.0 if facing_x >= 0 else -1.0), float(scale))

        # Directional golden-hour cast shadow + contact shadow
        draw_oval(canvas, 0x16102A, -58, 18, 142, 22, alpha=78)
        draw_oval(canvas, 0x151330, 0, 12, 120, 18, alpha=132)

        is_running = run_phase is not None
        if is_running:
            rp = float(run_phase)
            twist = 28.0 * math.sin(rp)
            lean = 26.0 + 5.0 * math.sin(rp * 2.0)
            hip = np.array([0.0, -164.0 - 8.0 * math.cos(2 * rp)])
        else:
            twist = (1.0 - laugh_p) * (-28.0 + 56.0 * throw_p) + laugh_p * 4.0 * math.sin(t_s * 16.0)
            lean = (1.0 - laugh_p) * (-15.0 + 34.0 * throw_p) + laugh_p * (-4.0 + 5.5 * abs(math.sin(t_s * 12.0)))
            if back_view:
                lean = -4.0 + 12.0 * reach_back
                twist = 22.0 * reach_back
            hip = np.array([0.0, -186.0 + 16.0 * math.sin(throw_p * math.pi)])

        if not is_running:
            breath = math.sin(t_s * 4.6 + rival_id)
            hip[1] += 2.7 * breath
            lean += 1.35 * math.sin(t_s * 4.6 + rival_id - .55)
            twist += 2.5 * breath
        # 1. Deformable legs (real sprint cycle + foot smear when running!)
        for d in (-1, 1):
            h_pt = hip + np.array([d * 28.0, 0.0])
            if is_running:
                ph_leg = float(run_phase) + (0.0 if d == 1 else math.pi)
                foot, f_roll = sprint_foot(ph_leg)
                foot[0] += d * 14.
            else:
                foot = np.array([d * 80.0 - 10.0, 0.0])
                f_roll = 0.0
            knee, ankle, flex_l = solve_leg_2d(h_pt, d, foot, twist * 0.45 + (38.0 if is_running else 0.0), 96.0, 94.0)
            draw_deformable_limb(
                canvas, h_pt, knee, ankle,
                (27.0, 25.0, 21.5, 18.5), (18.0, 19.2, 15.0, 12.2),
                base_col=skin, shade1_col=sh1, shade2_col=sh2,
                rim_col=rim_col, rim_amt=rim_amt * 0.7,
                flex_deg=flex_l, depth=d * 4.0,
            )
            u_t = unit2(knee - h_pt)
            n_t = perp2(u_t)
            shorts_end = h_pt * 0.25 + knee * 0.75
            draw_path(canvas, 0x222550, [h_pt + n_t * 29.0, shorts_end + n_t * 25.0, shorts_end - n_t * 25.0, h_pt - n_t * 29.0], 3.6)
            draw_path(canvas, 0x141536, [h_pt - n_t * 6.0, shorts_end - n_t * 5.0, shorts_end - n_t * 24.0, h_pt - n_t * 28.0], alpha=190)
            draw_sneaker_v5(canvas, ankle, (35.0 if is_running else d * 28.0), f_roll, 10.0 if is_running else 0.0, col_main=0x2B48C4, col_shade=0x16256E, rim_col=rim_col, rim_amt=rim_amt * 0.6)
            if is_running:
                # Speed-blur arc behind sprinting sneakers
                draw_line(canvas, 0x38FF9C, 7.0, (ankle[0] - 85, ankle[1] + 6), (ankle[0] - 10, ankle[1] + 6), alpha=165)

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
            rim_col=rim_col, rim_amt=rim_amt,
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

        # 3. Deformable arms + sleeves + V5 hands (supports sprint swing & blind reach-back tap!)
        wr_r = np.zeros(2)
        for side in (-1, 1):
            shoulder = sh + np.array([side * 50.0, 6.0])
            if is_running:
                ph_arm = float(run_phase) + (math.pi if side == 1 else 0.0)
                ang_u = math.radians(78.0 + 52.0 * math.sin(ph_arm))
                ang_l = ang_u - math.radians(72.0)
                elbow = shoulder + np.array([math.cos(ang_u), math.sin(ang_u)]) * 72.0
                hand = elbow + np.array([math.cos(ang_l), math.sin(ang_l)]) * 68.0
                flex_a = 72.0
                h_pose = "fist"
            elif back_view and side == 1 and reach_back > 0.02:
                # Casual blind reach-back straight onto Nico's shoulder ("PEGO!")
                elbow = shoulder + np.array([62.0 * reach_back + 20.0, 28.0 * (1.0 - reach_back) - 6.0])
                hand = elbow + np.array([78.0 * reach_back + 10.0, 12.0 * (1.0 - reach_back) - 8.0])
                flex_a = 18.0
                h_pose = "open"
            else:
                elbow, hand, flex_a = _rival_arm_joints(shoulder, side, throw_p, laugh_p, t_s)
                h_pose = ("throw" if throw_p > 0.72 else "grab") if side == 1 else "fist"

            def paint_arm(elbow, hand, flex_a, h_pose, shoulder=shoulder, side=side):
                draw_deformable_limb(
                    canvas, shoulder, elbow, hand,
                    (17.0, 16.0, 14.5, 13.0), (13.2, 13.8, 11.8, 10.0),
                    base_col=skin, shade1_col=sh1, shade2_col=sh2,
                    rim_col=rim_col, rim_amt=rim_amt * 0.7,
                    flex_deg=flex_a, depth=side * 5.0,
                )
                slv_end = shoulder * 0.56 + elbow * 0.44
                s_dir = unit2(slv_end - shoulder)
                s_n = perp2(s_dir)
                draw_path(canvas, j_base, [shoulder + s_n * 21, slv_end + s_n * 22, slv_end - s_n * 22, shoulder - s_n * 21], 3.6)
                draw_oval(canvas, j_base, shoulder[0], shoulder[1], 19, 19)
                draw_line(canvas, WHITE, 3.8, slv_end + s_n * 20, slv_end - s_n * 20)
                draw_hand_v5(canvas, hand, hand - elbow, h_pose, float(side), skin, sh1, rim_col=rim_col, rim_amt=rim_amt * 0.7)

            if deferred_arm is not None and side == 1:
                def finish(target, shoulder=shoulder, paint=paint_arm):
                    # Aim at the visible sleeve below the shoulder pivot.
                    local = (np.asarray(target) - [x, y]) / scale + np.array([-6., 19.])
                    rest = shoulder + np.array([36., 120.])
                    e, w = contact_arm(shoulder, local, rest, reach_back)
                    canvas.save()
                    canvas.translate(float(x), float(y))
                    canvas.scale(scale, scale)
                    paint(e, w, 45., "open")
                    canvas.restore()
                deferred_arm.append(finish)
            else:
                paint_arm(elbow, hand, flex_a, h_pose)
            if side == 1:
                wr_r = hand + (hand - elbow) * 0.22

        # 4. Head: Full back-view support (for blind tap twist!) OR sculpted expressive front/3/4 face
        hx, hy = head_base
        canvas.save()
        canvas.translate(float(hx), float(hy))
        canvas.rotate(lean * 0.35)

        if back_view:
            # Clean anime back-of-head crown + ears + sweatband tie knot
            for d in (-1, 1):
                draw_oval(canvas, skin, d * 84, 14, 15, 20, 3.4)
            draw_oval(canvas, st["hair"], 0, -6, 94, 92, 4.2)
            draw_path(canvas, st["hair"], [
                (-92, 12), (-96, -86), (-54, -66), (-30, -140), (4, -82),
                (36, -136), (66, -76), (96, -92), (92, 14),
                (68, 62), (24, 78), (-24, 78), (-68, 62),
            ], 4.2)
            draw_tapered_stroke(canvas, [(-54, -82), (0, -104), (54, -82)], 2.2, 6.0, 2.2, st["hair_hi"])
            # Back of sweatband + knot
            draw_line(canvas, INK_DEEP, 16.0, (-88, 12), (0, 22, 88, 12))
            draw_line(canvas, 0xE6F7FF, 10.0, (-86, 12), (0, 22, 86, 12))
            draw_oval(canvas, 0xE6F7FF, 0, 22, 14, 11, 3.2)
            canvas.restore()
            world_hand_x = x + (wr_r[0] + 14.0) * scale * (1.0 if facing_x >= 0 else -1.0)
            world_hand_y = y + (wr_r[1] - 16.0) * scale
            canvas.restore()
            return float(world_hand_x), float(world_hand_y)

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

        # Expressive anime eyes (supports closed calm eyes for the trap!)
        if laugh_p > 0.2:
            for d in (-1, 1):
                draw_tapered_stroke(canvas, [(d * 16, 8), (d * 44, -6), (d * 18, 22)], 2.8, 6.2, 2.8, INK_DEEP)
            draw_oval(canvas, 0x841A34, 6, 52 + 3.5 * math.sin(t_s * 18.0), 30, 20, 3.4)
            draw_path(canvas, WHITE, [(-18, 38), (28, 38), (22, 48), (-12, 48)])
        elif eye_open < 0.2:
            for d in (-1, 1):
                ex = d * 34.0 + 8.0
                draw_tapered_stroke(canvas, [(ex - 22, 4), (ex, 12), (ex + 22, 3)], 2.4, 5.2, 2.2, INK_DEEP)
                draw_tapered_stroke(canvas, [(ex - d * 24, -22 + d * 5), (ex, -25), (ex + d * 22, -26 - d * 4)], 5.4, 4.4, 2.0, INK_DEEP)
            draw_line(canvas, sh1, 2.6, (10, 26), (7, 33), (12, 34))
            draw_tapered_stroke(canvas, [(-10, 54), (6, 57), (24, 49)], 2.2, 4.0, 2.0, INK_DEEP)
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

def tap_arm(root, target):
    """Bounded reach with projected elbow foreshortening."""
    delta = target - root
    d = float(np.linalg.norm(delta))
    axis = delta / d if d > 1e-6 else np.array([1., 0.])
    half = min(d * .5, 75.95)
    bend = np.array([-axis[1], axis[0]]) * math.sqrt(76.**2 - half**2)
    return root + half * axis + bend * (.48 + .52 * half / 76.), root + 2 * half * axis

def sprint_foot(phase):
    """Local units per radian match the distance-driven cycle at scale 1.48."""
    a = .78
    speed = 131. / 1.48
    angle = phase % math.tau - math.pi
    if abs(angle) <= a:
        return np.array([-speed * angle, 0.]), 0.
    # Cubic swing matches the planted foot velocity at both endpoints.
    duration = math.tau - 2 * a
    u = ((angle - a) % math.tau) / duration
    x = speed * (-a - duration * u + math.tau * u**2 * (3 - 2*u))
    lift = math.sin(math.pi * u)**2
    return np.array([x, -lift * (86 + 23 * math.sin(math.tau*u))]), 38 * lift * math.cos(math.pi*u)

def contact_arm(shoulder, sleeve, rest, weight):
    """Solve for the centre of the palm, including forearm rotation."""
    goal = sleeve - unit2(sleeve - shoulder) * 18.
    for _ in range(6):
        elbow, wrist = tap_arm(shoulder, goal)
        goal = sleeve - unit2(wrist - elbow) * 18.
    return tap_arm(shoulder, rest + weight * (goal - rest))
