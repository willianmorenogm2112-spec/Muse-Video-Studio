"""Nico Character V5: Full deformable-mesh anime protagonist integrating skeleton, IK, 3-tier cel shading & hands."""
from __future__ import annotations

import math
from typing import Dict, Sequence

import numpy as np
import skia

from engine_v5.animation.motion_library import apply_action_accents
from engine_v5.core.colors import CYAN_ENERGY, INK_DEEP, WHITE, get_nico_palette, mix_rgb
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, draw_tapered_stroke, line_weight, make_paint
from engine_v5.core.math_utils import PROFILER, clamp, perp2, rot2, squash_stretch_volume, unit2
from engine_v5.facial_animation.face_v5 import draw_nico_head_v5
from engine_v5.hands.hand_library import draw_hand_v5
from engine_v5.mesh_deformation.deformer import (
    draw_deformable_limb,
    draw_deformable_neck,
    draw_deformable_torso_mesh,
)
from engine_v5.skeleton.rig_v5 import HierarchicalRigV5, SkeletonState

# Anatomical limb radius profiles (root -> mid -> joint -> mid -> tip)
ARM_UPPER_RADII = (17.5, 16.8, 15.2, 13.6)
ARM_LOWER_RADII = (13.8, 14.2, 12.2, 10.2)
LEG_THIGH_RADII = (31.5, 29.0, 25.0, 21.0)
LEG_SHIN_RADII = (20.8, 22.0, 17.5, 13.5)


def draw_sneaker_v5(
    canvas: skia.Canvas,
    ankle: np.ndarray,
    foot_yaw: float,
    roll_deg: float,
    toe_bend: float,
    col_main: int = 0xF03842,
    col_shade: int = 0x9E1B2D,
    rim_col: int = 0x76FCFF,
    rim_amt: float = 0.0,
) -> None:
    """Redesigned athletic anime sneaker with heel counter, sculpted toe box, and crisp midsole."""
    facing = 1.0 if foot_yaw >= -10.0 else -1.0
    width_scale = max(0.60, abs(math.cos(math.radians(foot_yaw * 0.55))))
    toe_lift = clamp(toe_bend, -10.0, 16.0)

    canvas.save()
    canvas.translate(float(ankle[0]), float(ankle[1]))
    canvas.rotate(float(roll_deg))
    canvas.scale(facing * width_scale, 1.0)

    # Main upper shoe silhouette
    upper = [
        (-25, -18), (15, -22), (34, -5),
        (56, 3 - toe_lift * 0.45), (68, 10 - toe_lift * 0.6),
        (65, 23 - toe_lift * 0.4), (-27, 23),
    ]
    draw_path(canvas, col_main, upper, 3.8)
    # Cel shadow along lower heel & arch
    draw_path(
        canvas, col_shade,
        [(-25, 4), (18, 5), (60, 13 - toe_lift * 0.4), (60, 21), (-25, 21)],
    )
    # Athletic side speed stripe
    draw_path(canvas, WHITE, [(-10, -2), (24, 3), (44, 11 - toe_lift * 0.2), (16, 11), (-14, 5)])
    # Thick rubber midsole + toe cap
    draw_path(
        canvas, WHITE,
        [(-28, 16), (66, 16 - toe_lift * 0.4), (65, 28 - toe_lift * 0.3), (-28, 28)],
        3.2,
    )
    draw_line(canvas, INK_DEEP, 2.2, (-26, 23), (62, 22 - toe_lift * 0.3))
    # Laces
    draw_line(canvas, WHITE, 3.4, (13, -7), (27, 3))
    draw_line(canvas, WHITE, 3.4, (5, -1), (19, 8))
    if rim_amt > 0.1:
        draw_line(canvas, rim_col, 2.6 * rim_amt, (-22, -17), (14, -21), (34, -5), alpha=int(210 * rim_amt))

    canvas.restore()


class NicoCharacterV5:
    """Complete V5 Nico rig + deformable mesh renderer + ghost echo afterimages + QA diagnostics."""

    def __init__(self, scale: float = 1.42) -> None:
        self.scale = float(scale)
        self.rig = HierarchicalRigV5(scale=self.scale)
        self.prev_l_hand_world: np.ndarray | None = None
        self.prev_r_hand_world: np.ndarray | None = None
        self.last_mesh_data: tuple | None = None
        self.last_hand_info: Dict[int, dict] = {}
        self.tf = skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf")

    def _font(self, size: float) -> skia.Font:
        return skia.Font(self.tf, float(size))

    def step_physics(
        self,
        root_xy: Sequence[float],
        pose: Dict[str, object],
        t_s: float,
        updraft: float,
        wind_x: float,
    ) -> dict:
        p = dict(pose)
        af = float(p.get("action_frame", -1.0))
        if af >= 0.0:
            apply_action_accents(p, af)
        state = self.rig.step_physics((float(root_xy[0]), float(root_xy[1])), p, t_s, updraft, wind_x)
        if not state["continuous"]:
            self.prev_l_hand_world = None
            self.prev_r_hand_world = None
        return state

    def draw(
        self,
        canvas: skia.Canvas,
        root_xy: Sequence[float],
        pose: Dict[str, object],
        phys: dict,
        ui_power: float = 0.0,
        hair_ui: float | None = None,
        eye_open: float = 1.0,
        mouth_open: float = 0.0,
        sweat: float = 0.0,
        reflect_balls: float = 0.0,
        rim_strength: float | None = None,
        t_s: float = 0.0,
        ghost_mode: bool = False,
        ghost_alpha: int = 95,
        font_fn=None,
        viseme: str = "A",
        sun_rim: float = 0.0,
        cast_shadow_dx: float = -75.0,
    ) -> dict:
        with PROFILER.track("character.nico_draw_v5"):
            skel: SkeletonState = phys["skeleton"]
            p = phys["resolved_pose"]
            hp = ui_power if hair_ui is None else hair_ui
            pal = get_nico_palette(ui_power, hp)

            rx, ry = float(root_xy[0]), float(root_xy[1])
            sx, sy = squash_stretch_volume(float(p["squash_y"]))
            hip_local = np.array([float(p["hip_x"]), float(p["hip_y"]) - float(p["jump_y"])], dtype=float)
            roll = float(p["body_roll"])
            lean = float(p["spine_lean"])
            pelvis_yaw = float(p["pelvis_yaw"])
            chest_yaw = float(p["chest_yaw"])
            head_yaw = float(p["head_yaw"])
            head_pitch = float(p["head_pitch"])

            rim_amt = clamp((rim_strength if rim_strength is not None else max(ui_power * 1.15, sun_rim)), 0.0, 1.0)

            # Ground contact shadow + directional golden-hour cast shadow
            if not ghost_mode:
                jump_y = float(p["jump_y"])
                sh_rx = clamp(152.0 - jump_y * 0.34, 46.0, 178.0) * self.scale
                sh_alpha = int(clamp(145.0 - jump_y * 0.30, 32.0, 145.0))
                if abs(cast_shadow_dx) > 5.0:
                    draw_oval(
                        canvas, 0x16102A,
                        rx + (hip_local[0] * 0.65 + cast_shadow_dx) * self.scale,
                        ry + 32.0 * self.scale,
                        sh_rx * 1.25, 24.0 * self.scale,
                        alpha=int(sh_alpha * 0.55),
                    )
                draw_oval(
                    canvas, 0x14122E,
                    rx + hip_local[0] * 0.65 * self.scale,
                    ry + 24.0 * self.scale,
                    sh_rx, 19.0 * self.scale,
                    alpha=sh_alpha,
                )

            canvas.save()
            if ghost_mode:
                canvas.saveLayerAlpha(None, int(ghost_alpha))

            world_hip = np.array([rx + hip_local[0] * self.scale, ry + hip_local[1] * self.scale], dtype=float)
            canvas.translate(float(world_hip[0]), float(world_hip[1]))
            canvas.rotate(roll)
            canvas.scale(self.scale * sx, self.scale * sy)

            # True painter z-sorting of all anatomical parts
            parts = []
            for side in (-1, 1):
                leg = skel.legs[side]
                parts.append((leg["depth"], "leg", side))
                arm = skel.arms[side]
                parts.append((min(8.5, arm["depth"] + 5.0), "arm", side))

            parts.append((0.0, "torso", None))
            parts.append((-18.0 if abs(chest_yaw) < 95.0 else 36.0, "ribbons", None))
            parts.append((12.0 if abs(head_yaw) <= 105.0 else 8.0, "head", None))
            parts.sort(key=lambda item: item[0])

            for z_val, kind, side in parts:
                if kind == "leg":
                    leg = skel.legs[side]
                    far_t = clamp((-z_val - 15.0) / 38.0, 0.0, 1.0)
                    p_base = 0x1E8EC8 if ghost_mode else mix_rgb(pal.pants_base, pal.pants_shade1, far_t * 0.85)
                    p_sh1 = 0x0C5278 if ghost_mode else pal.pants_shade1
                    p_sh2 = None if ghost_mode else pal.pants_shade2
                    draw_deformable_limb(
                        canvas,
                        leg["hip"], leg["knee"], leg["ankle"],
                        LEG_THIGH_RADII, LEG_SHIN_RADII,
                        base_col=p_base,
                        shade1_col=p_sh1,
                        shade2_col=p_sh2,
                        rim_col=pal.rim_col,
                        rim_amt=0.0 if ghost_mode else rim_amt,
                        flex_deg=leg["flex_deg"],
                        depth=z_val,
                        stripe_col=None if ghost_mode else pal.pants_stripe,
                        stripe_side=side,
                    )
                    draw_sneaker_v5(
                        canvas, leg["ankle"],
                        foot_yaw=side * 28.0,
                        roll_deg=leg["foot_roll"],
                        toe_bend=max(0.0, -float(p["jump_y"]) * 0.04 + abs(leg["foot_roll"]) * 0.2),
                        col_main=0x1D8FD1 if ghost_mode else mix_rgb(pal.shoe_base, pal.shoe_shade, far_t * 0.7),
                        col_shade=0x0B5478 if ghost_mode else pal.shoe_shade,
                        rim_col=pal.rim_col,
                        rim_amt=0.0 if ghost_mode else rim_amt * 0.8,
                    )

                elif kind == "torso":
                    w_cos = max(0.62, abs(math.cos(math.radians(chest_yaw * 0.65))))
                    back_view = abs(((chest_yaw + 180.0) % 360.0) - 180.0) > 95.0
                    hip_w = 57.0 * max(0.76, abs(math.cos(math.radians(pelvis_yaw * 0.5))))
                    sh_w = 64.0 * w_cos

                    hem = phys.get("hem", 0.)
                    p_bl = np.array([-hip_w + hem, 12. + hem * .45])
                    p_br = np.array([hip_w + hem, 12. - hem * .45])
                    p_tl = skel.chest + rot2(lean) @ np.array([-sh_w, -14.0])
                    p_tr = skel.chest + rot2(lean) @ np.array([sh_w, -14.0])

                    # Neck drawn cleanly behind collar
                    if not ghost_mode:
                        draw_deformable_neck(
                            canvas, skel.chest, skel.head_base,
                            pal.skin, pal.skin_shade1, pal.skin_shade2,
                        )

                    j_col = CYAN_ENERGY if ghost_mode else pal.shirt_base
                    j_s1 = 0x117A99 if ghost_mode else pal.shirt_shade1
                    j_s2 = 0x094C68 if ghost_mode else pal.shirt_shade2
                    self.last_mesh_data = draw_deformable_torso_mesh(
                        canvas, p_tl, p_tr, p_bl, p_br,
                        fill_col=j_col, shade1_col=j_s1, shade2_col=j_s2, hi_col=pal.shirt_hi,
                        lean=lean, chest_yaw=chest_yaw, t_s=t_s,
                        rim_col=pal.rim_col, rim_amt=0.0 if ghost_mode else rim_amt,
                        ghost_mode=ghost_mode,
                    )

                    # '#7' jersey emblem (fades smoothly into UI blue battle gi)
                    if not ghost_mode and ui_power < 0.45:
                        emblem_alpha = int(255 * clamp(1.0 - ui_power / 0.45, 0.0, 1.0))
                        num_off_x = math.sin(math.radians(chest_yaw)) * 32.0 * (-1.0 if not back_view else 1.0)
                        num_sc_x = max(0.35, abs(math.cos(math.radians(chest_yaw))))
                        num_pos = (p_tl + p_br) * 0.5 + np.array([num_off_x, 8.0])
                        canvas.save()
                        canvas.translate(float(num_pos[0]), float(num_pos[1]))
                        canvas.rotate(lean * 0.85)
                        canvas.scale(num_sc_x, 1.0)
                        fn = font_fn(74) if font_fn else self._font(74)
                        tw = fn.measureText("7")
                        canvas.drawString("7", -tw * 0.5, 22.0, fn, make_paint(INK_DEEP, 0.0, emblem_alpha))
                        canvas.restore()

                    # Sculpted cyan athletic collar scarf
                    c_l = p_tl * 0.86 + skel.chest * 0.14
                    c_r = p_tr * 0.86 + skel.chest * 0.14
                    draw_line(canvas, INK_DEEP, 36.0, c_l, c_r)
                    draw_line(canvas, pal.scarf_shade, 28.0, c_l, c_r)
                    draw_line(canvas, pal.scarf_base, 19.0, c_l - np.array([0, 3.5]), c_r - np.array([0, 3.5]))

                elif kind == "arm":
                    arm = skel.arms[side]
                    sj, el, wr = arm["shoulder"], arm["elbow"], arm["wrist"]
                    far_arm = arm["depth"] < -8.0
                    a_base = 0x2299C9 if ghost_mode else (pal.skin_shade1 if far_arm else pal.skin)
                    a_sh1 = 0x0B5675 if ghost_mode else (pal.skin_shade2 if far_arm else pal.skin_shade1)
                    a_sh2 = None if ghost_mode else pal.skin_shade2
                    slv_col = 0x2E9CD6 if ghost_mode else (pal.shirt_shade1 if far_arm else pal.shirt_base)
                    slv_sh = 0x115C78 if ghost_mode else pal.shirt_shade2

                    # True velocity-based sakuga smear arc on fast hand swings
                    hand_world = world_hip + rot2(roll) @ (wr * [sx, sy] * self.scale)
                    prev_h = self.prev_l_hand_world if side == -1 else self.prev_r_hand_world
                    hand_pose = arm["hand_pose"]
                    if not ghost_mode and prev_h is not None:
                        dv = hand_world - prev_h
                        spd = float(np.linalg.norm(dv))
                        if 20.0 < spd < 165.0:
                            dv_n = unit2((rot2(-roll) @ dv) / [sx, sy])
                            p_perp = perp2(dv_n)
                            trail_p = wr - dv_n * min(96.0, spd * 1.25 / self.scale)
                            smear_col = WHITE if ui_power > 0.35 else pal.skin_light
                            draw_path(
                                canvas, smear_col,
                                [el + p_perp * 13, wr + p_perp * 11, trail_p, wr - p_perp * 11, el - p_perp * 13],
                                alpha=int(min(155, spd * 2.1)),
                            )
                            if spd > 65.0:
                                hand_pose = "smear"
                    if not ghost_mode:
                        if side == -1:
                            self.prev_l_hand_world = hand_world.copy()
                        else:
                            self.prev_r_hand_world = hand_world.copy()

                    # Continuous deformable arm mesh (deltoid -> bicep -> elbow -> forearm -> wrist)
                    draw_deformable_limb(
                        canvas,
                        sj, el, wr,
                        ARM_UPPER_RADII, ARM_LOWER_RADII,
                        base_col=a_base, shade1_col=a_sh1, shade2_col=a_sh2,
                        rim_col=pal.rim_col, rim_amt=0.0 if ghost_mode else rim_amt,
                        flex_deg=arm["flex_deg"], depth=arm["depth"],
                    )

                    # Contoured athletic short sleeve hugging deltoid & clavicle
                    slv_end = sj * 0.56 + el * 0.44
                    slv_dir = unit2(slv_end - sj)
                    slv_n = perp2(slv_dir)
                    slv_poly = [
                        sj + slv_n * 21.0,
                        slv_end + slv_n * 23.0,
                        slv_end - slv_n * 23.0,
                        sj - slv_n * 21.0,
                    ]
                    draw_path(canvas, slv_col, slv_poly, 3.6)
                    draw_path(
                        canvas, slv_sh,
                        [sj - slv_n * 4.0, slv_end - slv_n * 5.0, slv_end - slv_n * 22.0, sj - slv_n * 20.0],
                        alpha=185,
                    )
                    draw_oval(canvas, slv_col, sj[0], sj[1], 19.5, 19.5)
                    draw_line(canvas, WHITE, 4.0, slv_end + slv_n * 21.0, slv_end - slv_n * 21.0)

                    # Luminous athletic wristband
                    wb0 = el * 0.24 + wr * 0.76
                    wb1 = el * 0.11 + wr * 0.89
                    draw_line(canvas, INK_DEEP, 15.5, wb0, wb1)
                    draw_line(canvas, pal.scarf_base, 10.5, wb0, wb1)

                    # Articulated V5 hand
                    self.last_hand_info[side] = draw_hand_v5(
                        canvas, wr, wr - el, hand_pose, float(side),
                        a_base, a_sh1, depth=arm["depth"],
                        rim_col=pal.rim_col, rim_amt=0.0 if ghost_mode else rim_amt,
                    )

                elif kind == "ribbons":
                    if not ghost_mode:
                        canvas.save()
                        canvas.scale(1.0 / (self.scale * sx), 1.0 / (self.scale * sy))
                        canvas.rotate(-roll)
                        canvas.translate(-float(world_hip[0]), -float(world_hip[1]))
                        for pts, w_th, col in (
                            (phys["ribbon_a"], 15.0, pal.scarf_base),
                            (phys["ribbon_b"], 11.5, pal.scarf_shade),
                        ):
                            draw_tapered_stroke(canvas, pts, w_th + 6.0, w_th + 4.5, w_th * 0.55 + 4.0, INK_DEEP)
                            draw_tapered_stroke(canvas, pts, w_th, w_th * 0.9, w_th * 0.45, col)
                        canvas.restore()

                elif kind == "head":
                    canvas.save()
                    canvas.translate(float(skel.head_base[0]), float(skel.head_base[1]))
                    # Preserve facial proportions around the animated neck pivot.
                    canvas.scale(1.0 / sx, 1.0 / sy)
                    canvas.rotate(lean * 0.36)
                    draw_nico_head_v5(
                        canvas=canvas,
                        head_yaw=head_yaw,
                        head_pitch=head_pitch,
                        ui_power=ui_power if not ghost_mode else 1.0,
                        hair_ui=hp if not ghost_mode else 1.0,
                        eye_open=eye_open,
                        mood=str(p["mood"]),
                        mouth_open=mouth_open,
                        look_xy=p["gaze"],
                        hair_offsets=phys["hair_offsets"],
                        ribbon_tip_wind=float(phys["ribbon_a"][-1, 0] - phys["ribbon_a"][0, 0]) * 0.12,
                        sweat=sweat if not ghost_mode else 0.0,
                        rim_strength=0.0 if ghost_mode else rim_amt,
                        reflect_balls=reflect_balls,
                        ghost_mode=ghost_mode,
                        t_s=t_s,
                        palette=pal,
                        viseme=viseme,
                    )
                    canvas.restore()

            if ghost_mode:
                canvas.restore()
            canvas.restore()

            head_world = world_hip + rot2(roll) @ (skel.head_base * np.array([sx, sy]) * self.scale)
            return {
                "near_shoulder": min(
                    (world_hip + rot2(roll) @ (a["shoulder"] * np.array([sx, sy]) * self.scale)
                     for a in skel.arms.values()), key=lambda pt: pt[0]),
                "hip_world": world_hip,
                "head_world": head_world,
                "chest_world": world_hip + rot2(roll) @ (skel.chest * np.array([sx, sy]) * self.scale),
                "com_world": world_hip + rot2(roll) @ (skel.com_local * np.array([sx, sy]) * self.scale),
            }
