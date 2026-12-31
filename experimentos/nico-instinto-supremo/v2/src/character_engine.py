"""Character Engine: Full 2.5D articulated chibi anime rig with Verlet hair/cloth, IK, squash & smear."""
from __future__ import annotations

import math
from typing import Dict, Sequence

import numpy as np
import skia

from facial_animation import draw_line, draw_nico_head, draw_oval, draw_path, make_paint, mix_rgb
from physics_engine import VerletRibbon, clamp, solve_ik_2d, squash_stretch

INK = 0x131333
SKIN = 0xFFB481
SKIN_SHADE = 0xD26D56
SKIN_LIGHT = 0xFFE6BA
GOLD_SHIRT = 0xFFD532
ORANGE_SHADE = 0xEA842A
PANTS_BASE = 0x2F2D60
PANTS_SHADE = 0x1C1D42
PANTS_STRIPE = 0xFFD532
CYAN = 0x4DF7FF
CYAN_DARK = 0x0688A8
SHOE_RED = 0xF53B3B
SHOE_DARK = 0xA81D2B
WHITE = 0xFFFFFF


def _rot2(deg: float) -> np.ndarray:
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    return np.array([[c, -s], [s, c]], dtype=float)


def _dir(deg: float) -> np.ndarray:
    r = math.radians(deg)
    return np.array([math.cos(r), math.sin(r)], dtype=float)


def _proj3(x: float, y: float, z: float, yaw_deg: float, pitch_deg: float = 0.0) -> tuple[np.ndarray, float]:
    """Rotate 3D character local point (x=right, y=down, z=toward viewer) by yaw/pitch."""
    ry = math.radians(yaw_deg)
    cy, sy = math.cos(ry), math.sin(ry)
    x1 = x * cy + z * sy
    z1 = -x * sy + z * cy

    rx = math.radians(pitch_deg)
    cx, sx = math.cos(rx), math.sin(rx)
    y2 = y * cx - z1 * sx
    z2 = y * sx + z1 * cx
    return np.array([x1, y2], dtype=float), float(z2)


def _draw_tapered_limb(
    canvas: skia.Canvas,
    p0: np.ndarray,
    p1: np.ndarray,
    r0: float,
    r1: float,
    base_col: int,
    shade_col: int,
    rim_col: int = CYAN,
    rim_amt: float = 0.0,
) -> None:
    d = p1 - p0
    dist = float(np.linalg.norm(d))
    if dist < 1e-4:
        return
    u = d / dist
    n = np.array([-u[1], u[0]], dtype=float)
    w_out = 4.6

    # Main inked silhouette
    pts_ink = [
        p0 + n * (r0 + w_out),
        p1 + n * (r1 + w_out),
        p1 - n * (r1 + w_out),
        p0 - n * (r0 + w_out),
    ]
    draw_path(canvas, INK, pts_ink)
    draw_oval(canvas, INK, p0[0], p0[1], r0 + w_out, r0 + w_out)
    draw_oval(canvas, INK, p1[0], p1[1], r1 + w_out, r1 + w_out)

    # Fill base limb
    pts_fill = [p0 + n * r0, p1 + n * r1, p1 - n * r1, p0 - n * r0]
    draw_path(canvas, base_col, pts_fill)
    draw_oval(canvas, base_col, p0[0], p0[1], r0, r0)
    draw_oval(canvas, base_col, p1[0], p1[1], r1, r1)

    # Cel shade ribbon along right/lower limb edge
    pts_sh = [p0 - n * (r0 * 0.2), p1 - n * (r1 * 0.15), p1 - n * r1, p0 - n * r0]
    draw_path(canvas, shade_col, pts_sh)

    if rim_amt > 0.08:
        draw_line(
            canvas, rim_col, 3.6,
            p0 + n * (r0 * 0.96), p1 + n * (r1 * 0.96),
            alpha=int(225 * rim_amt),
        )


def _draw_articulated_hand(
    canvas: skia.Canvas,
    wrist: np.ndarray,
    forearm_dir: np.ndarray,
    hand_pose: str,
    side_sign: float,
    col: int,
    shade_col: int,
) -> None:
    ang = math.degrees(math.atan2(forearm_dir[1], forearm_dir[0]))
    canvas.save()
    canvas.translate(float(wrist[0]), float(wrist[1]))
    canvas.rotate(ang)
    if side_sign < 0:
        canvas.scale(1.0, -1.0)

    if hand_pose == "fist":
        draw_oval(canvas, col, 13, 0, 16, 15, 4.2)
        draw_line(canvas, shade_col, 3.0, (8, -9), (20, -7))
        draw_line(canvas, shade_col, 3.0, (8, 0), (22, 1))
        draw_line(canvas, shade_col, 3.0, (8, 8), (19, 8))
    elif hand_pose == "blade":
        # Crisp martial chop / parry blade hand
        draw_path(
            canvas, col,
            [(0, -11), (18, -14), (40, -6), (40, 4), (20, 11), (2, 12)],
            4.0,
        )
        draw_path(canvas, col, [(4, -10), (14, -22), (24, -16), (14, -6)], 3.4)
        draw_line(canvas, shade_col, 2.5, (14, -2), (34, 0))
    elif hand_pose == "open":
        # Tense wide defensive spread fingers
        draw_oval(canvas, col, 12, 0, 15, 13, 3.8)
        draw_line(canvas, INK, 7.5, (8, -9), (22, -23))
        draw_line(canvas, col, 4.5, (8, -9), (22, -23))
        for fy, fa in [(-10, -24), (-3, -8), (4, 8), (11, 22)]:
            dx = 26 * math.cos(math.radians(fa))
            dy = 26 * math.sin(math.radians(fa))
            draw_line(canvas, INK, 7.2, (16, fy), (16 + dx, fy + dy))
            draw_line(canvas, col, 4.2, (16, fy), (16 + dx, fy + dy))
    else:  # relaxed
        draw_path(
            canvas, col,
            [(0, -10), (18, -13), (30, -5), (27, 10), (12, 13), (0, 10)],
            3.8,
        )
        draw_line(canvas, shade_col, 2.5, (15, -4), (24, -2))
        draw_line(canvas, shade_col, 2.5, (15, 4), (24, 5))

    canvas.restore()


def _draw_shoe(
    canvas: skia.Canvas,
    ankle: np.ndarray,
    foot_yaw: float,
    roll_deg: float,
    toe_bend: float,
    col_main: int = SHOE_RED,
    col_shade: int = SHOE_DARK,
) -> None:
    facing = 1.0 if foot_yaw >= -10.0 else -1.0
    width_scale = max(0.58, abs(math.cos(math.radians(foot_yaw * 0.55))))
    canvas.save()
    canvas.translate(float(ankle[0]), float(ankle[1]))
    canvas.rotate(float(roll_deg))
    canvas.scale(facing * width_scale, 1.0)

    # Red upper sneaker + white toe / thick rubber sole
    toe_lift = max(-10.0, min(14.0, toe_bend))
    draw_path(
        canvas, col_main,
        [
            (-24, -18), (18, -22), (34, -4), (66, 8 - toe_lift * 0.6),
            (64, 24 - toe_lift * 0.4), (-26, 24),
        ],
        4.6,
    )
    draw_path(canvas, col_shade, [(-24, 4), (16, 4), (58, 12 - toe_lift * 0.4), (58, 22), (-24, 22)])
    # Crisp white rubber sole + toe tip
    draw_path(
        canvas, WHITE,
        [(-27, 16), (65, 16 - toe_lift * 0.4), (64, 28 - toe_lift * 0.3), (-27, 28)],
        3.6,
    )
    draw_line(canvas, WHITE, 3.8, (14, -4), (29, 6))
    draw_line(canvas, WHITE, 3.8, (6, 2), (20, 10))
    canvas.restore()


class NicoRig:
    """Full stateful 2.5D Nico character with Verlet hair/bandana chains & ghost trail buffer."""

    def __init__(self, scale: float = 1.0) -> None:
        self.scale = scale
        self.headband_a = VerletRibbon(n_nodes=8, seg_len=24.0, damping=0.87, gravity=0.32, stiffness_iters=5)
        self.headband_b = VerletRibbon(n_nodes=7, seg_len=21.0, damping=0.85, gravity=0.38, stiffness_iters=5)
        self.hair_springs = np.zeros(8, dtype=float)
        self.hair_vels = np.zeros(8, dtype=float)
        self.prev_hip_world: np.ndarray | None = None
        self.prev_l_hand: np.ndarray | None = None
        self.prev_r_hand: np.ndarray | None = None
        self.history: list[dict] = []

    def step_physics(self, root_xy: Sequence[float], pose: Dict[str, object], t_s: float, updraft: float, wind_x: float) -> dict:
        rx, ry = float(root_xy[0]), float(root_xy[1])
        hip = np.array([
            rx + float(pose["hip_x"]) * self.scale,
            ry + (float(pose["hip_y"]) - float(pose["jump_y"])) * self.scale,
        ], dtype=float)
        sh_off, _ = _proj3(0.0, -148.0 * self.scale, 0.0, float(pose["chest_yaw"]), 0.0)
        lean_r = _rot2(float(pose["spine_lean"]) * 0.65)
        sh = hip + lean_r @ sh_off

        # Anchor collar tail behind neck according to head yaw
        tail_anchor_off, _ = _proj3(-36.0 * self.scale, -12.0 * self.scale, -24.0 * self.scale, float(pose["head_yaw"]), float(pose["head_pitch"]))
        anchor_a = sh + tail_anchor_off
        anchor_b = anchor_a + np.array([0.0, 10.0 * self.scale], dtype=float)

        wind_vec = np.array([wind_x - (hip[0] - (self.prev_hip_world[0] if self.prev_hip_world is not None else hip[0])) * 0.85, 0.0])
        pts_a = self.headband_a.step(anchor_a, wind_vec, updraft=updraft, flutter_amp=1.2 + updraft * 2.2, time_s=t_s, seed=0.0)
        pts_b = self.headband_b.step(anchor_b, wind_vec * 0.9, updraft=updraft * 1.15, flutter_amp=1.4 + updraft * 2.4, time_s=t_s, seed=1.9)

        # Hair lock Verlet/spring oscillations
        d_hip = (hip - self.prev_hip_world) if self.prev_hip_world is not None else np.zeros(2)
        for i in range(len(self.hair_springs)):
            target = -d_hip[0] * 0.9 + wind_x * 1.6 + math.sin(t_s * 13.0 + i * 0.9) * (3.5 + updraft * 7.5)
            self.hair_vels[i] = self.hair_vels[i] * 0.76 + (target - self.hair_springs[i]) * 0.24
            self.hair_springs[i] = clamp(self.hair_springs[i] + self.hair_vels[i], -32.0, 32.0)

        self.prev_hip_world = hip.copy()
        return {
            "ribbon_a": pts_a.copy(),
            "ribbon_b": pts_b.copy(),
            "hair_offsets": self.hair_springs.copy(),
        }

    def draw(
        self,
        canvas: skia.Canvas,
        root_xy: Sequence[float],
        pose: Dict[str, object],
        phys: dict,
        ui_power: float = 0.0,
        hair_ui: float = 0.0,
        eye_open: float = 1.0,
        mouth_code: str = "X",
        mouth_open: float = 0.0,
        sweat: float = 0.0,
        reflect_balls: float = 0.0,
        rim_strength: float | None = None,
        t_s: float = 0.0,
        ghost_mode: bool = False,
        ghost_alpha: int = 110,
        font_fn=None,
    ) -> dict:
        """Draws full articulated 2.5D Nico; returns computed world neck/hip/hand coords."""
        rx, ry = float(root_xy[0]), float(root_xy[1])
        sy = float(pose["squash_y"])
        sx, sy = squash_stretch(1.0 / sy)  # stretch on Y -> thin X, squash on Y -> wide X

        hip_local = np.array([float(pose["hip_x"]), float(pose["hip_y"]) - float(pose["jump_y"])], dtype=float)
        roll = float(pose["body_roll"])
        lean = float(pose["spine_lean"])
        arch = float(pose["spine_arch"])
        pelvis_yaw = float(pose["pelvis_yaw"])
        chest_yaw = float(pose["chest_yaw"])
        head_yaw = float(pose["head_yaw"])
        head_pitch = float(pose["head_pitch"])

        # Contact ground shadow scales inversely with jump_y
        if not ghost_mode:
            sh_rx = clamp(150.0 - float(pose["jump_y"]) * 0.34, 48.0, 175.0) * self.scale
            sh_alpha = int(clamp(155.0 - float(pose["jump_y"]) * 0.32, 35.0, 155.0))
            draw_oval(canvas, 0x161433, rx + hip_local[0] * 0.65 * self.scale, ry + 26.0 * self.scale, sh_rx, 20.0 * self.scale, alpha=sh_alpha)

        canvas.save()
        if ghost_mode:
            canvas.saveLayerAlpha(None, int(ghost_alpha))

        # Apply full-body rotation & squash-stretch around pelvis center (properly scaled!)
        world_hip = np.array([rx + hip_local[0] * self.scale, ry + hip_local[1] * self.scale], dtype=float)
        canvas.translate(float(world_hip[0]), float(world_hip[1]))
        canvas.rotate(roll)
        canvas.scale(self.scale * sx, self.scale * sy)

        rim_amt = clamp((rim_strength if rim_strength is not None else ui_power * 1.1), 0.0, 1.0)
        rim_col = 0x76FCFF if ui_power > 0.2 else 0xFFD99A

        # Pelvis anchor is (0, 0) in local character coords; floor sits cleanly at ry (adjusted by sy)!
        local_floor_y = (-float(pose["hip_y"]) + float(pose["jump_y"])) / sy
        if abs(roll) % 360.0 > 20.0 or float(pose["jump_y"]) > 20.0:
            local_floor_y = 200.0

        # Compute spine & shoulders in local pelvis-centered frame
        spine_len = 148.0 * math.cos(math.radians(arch * 0.6))
        sh_local = _rot2(lean) @ np.array([0.0, -spine_len], dtype=float)
        head_base = sh_local + _rot2(lean * 0.72) @ np.array([0.0, -108.0], dtype=float)

        # Compute 3D limb attachments & z-depths for true painter z-sorting!
        parts = []

        # --- LEGS (l=-1, r=+1) ---
        for idx_leg, d in enumerate((-1, 1)):
            hip_joint_off, z_hip = _proj3(d * 34.0, 6.0, 0.0, pelvis_yaw)
            ankle_target = np.array([
                (float(pose["lf_x"]) if d == -1 else float(pose["rf_x"])) - float(pose["hip_x"]),
                local_floor_y + (float(pose["lf_y"]) if d == -1 else float(pose["rf_y"])),
            ], dtype=float)
            # Knee naturally points forward along pelvis_yaw direction
            bend_sign = -1.0 if (pelvis_yaw >= -10.0) else 1.0
            if abs(pelvis_yaw) < 28.0:
                bend_sign = -float(d)
            knee, ankle = solve_ik_2d(hip_joint_off, ankle_target, 114.0, 110.0, bend_sign=bend_sign, soft_margin=0.04)
            foot_roll = float(pose["lf_roll"] if d == -1 else pose["rf_roll"])
            parts.append((z_hip - 15.0 + d * 0.1, "leg", (d, hip_joint_off, knee, ankle, foot_roll)))

        # --- ARMS (l=-1, r=+1) ---
        for idx_arm, d in enumerate((-1, 1)):
            sh_off, z_sh = _proj3(d * 50.0, 8.0, 0.0, chest_yaw)
            sh_joint = sh_local + sh_off
            hx = float(pose["lh_x"] if d == -1 else pose["rh_x"])
            hy = float(pose["lh_y"] if d == -1 else pose["rh_y"])
            hz = float(pose["lh_z"] if d == -1 else pose["rh_z"])
            hand_off, z_hand = _proj3(hx, hy, hz, chest_yaw * 0.72)
            hand_target = sh_local + _rot2(lean * 0.8) @ hand_off
            elbow_bend = float(d) if abs(chest_yaw) < 35.0 else (1.0 if chest_yaw >= 0 else -1.0)
            elbow, wrist = solve_ik_2d(sh_joint, hand_target, 82.0, 76.0, bend_sign=elbow_bend, soft_margin=0.04)
            hand_pose = str(pose["lh_pose"] if d == -1 else pose["rh_pose"])
            parts.append((0.5 * (z_sh + z_hand) + 2.0, "arm", (d, sh_joint, elbow, wrist, hand_pose, sh_off)))

        # --- TORSO (z = 0) ---
        parts.append((0.0, "torso", None))
        # --- SCARF / RIBBONS behind/front depending on chest yaw ---
        z_scarf = -18.0 if abs(chest_yaw) < 95.0 else 36.0
        parts.append((z_scarf, "ribbons", None))
        # --- HEAD (slightly forward when looking straight, slightly back when turned away) ---
        parts.append((12.0 if abs(head_yaw) <= 105.0 else 8.0, "head", None))

        parts.sort(key=lambda item: item[0])

        for _, kind, payload in parts:
            if kind == "leg":
                d, hj, knee, ankle, f_roll = payload
                far = (d * math.sin(math.radians(pelvis_yaw)) < -0.25)
                col_top = PANTS_SHADE if (far or ghost_mode) else PANTS_BASE
                col_bot = PANTS_SHADE
                _draw_tapered_limb(canvas, hj, knee, 33.0, 22.0, col_top, PANTS_SHADE, rim_col, rim_amt)
                _draw_tapered_limb(canvas, knee, ankle, 21.0, 14.5, col_bot, PANTS_SHADE, rim_col, rim_amt)
                # Yellow athletic stripe along outer thigh
                draw_line(canvas, PANTS_STRIPE, 5.2, hj + np.array([d * 17.0, 0.0]), knee + np.array([d * 11.0, 0.0]))
                _draw_shoe(
                    canvas, ankle,
                    foot_yaw=pelvis_yaw + d * 12.0,
                    roll_deg=f_roll,
                    toe_bend=max(0.0, -float(pose["jump_y"]) * 0.04 + abs(f_roll) * 0.2),
                    col_main=SHOE_DARK if far else SHOE_RED,
                )

            elif kind == "torso":
                w_cos = max(0.62, abs(math.cos(math.radians(chest_yaw * 0.65))))
                back_view = abs(((chest_yaw + 180.0) % 360.0) - 180.0) > 95.0
                # Tapered curved anime dodgeball jersey following spine lean
                hip_w = 60.0 * max(0.75, abs(math.cos(math.radians(pelvis_yaw * 0.5))))
                sh_w = 66.0 * w_cos
                p_bl = np.array([-hip_w, 12.0])
                p_br = np.array([hip_w, 12.0])
                p_tl = sh_local + _rot2(lean) @ np.array([-sh_w, -14.0])
                p_tr = sh_local + _rot2(lean) @ np.array([sh_w, -14.0])
                mid_top = (p_tl + p_tr) * 0.5 + _rot2(lean) @ np.array([0.0, -14.0])
                mid_bot = (p_bl + p_br) * 0.5 + np.array([0.0, 14.0])

                j_col = CYAN if ghost_mode else GOLD_SHIRT
                j_sh = 0x117A99 if ghost_mode else ORANGE_SHADE
                draw_path(canvas, j_col, [p_bl, p_tl, mid_top, p_tr, p_br, mid_bot], 5.2)

                # Cel shadow on far side of torso
                s_side = 1.0 if math.sin(math.radians(chest_yaw)) >= 0 else 1.0
                draw_path(canvas, j_sh, [
                    p_tr * 0.85 + p_tl * 0.15, p_tr, p_br, mid_bot,
                    (p_bl + p_br) * 0.5 + np.array([18.0 * s_side, -22.0]),
                ])
                # White jersey side highlight
                draw_line(canvas, WHITE, 4.5, p_bl * 0.8 + p_tl * 0.2, p_tl * 0.78 + p_bl * 0.22)

                # Curved '#7' emblem horizontally projected along chest cylinder!
                if not ghost_mode and GOLD_SHIRT == 0xFFD532:
                    num_offset_x = math.sin(math.radians(chest_yaw)) * 34.0 * (-1.0 if not back_view else 1.0)
                    num_scale_x = max(0.35, abs(math.cos(math.radians(chest_yaw))))
                    num_pos = (p_tl + p_br) * 0.5 + np.array([num_offset_x, 8.0])
                    canvas.save()
                    canvas.translate(float(num_pos[0]), float(num_pos[1]))
                    canvas.rotate(lean * 0.85)
                    canvas.scale(num_scale_x, 1.0)
                    fn = font_fn(76) if font_fn else skia.Font(skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf"), 76)
                    txt = "7"
                    tw = fn.measureText(txt)
                    canvas.drawString(txt, -tw * 0.5, 22.0, fn, make_paint(INK))
                    canvas.restore()

                # Cyan athletic scarf collar around shoulders
                draw_line(canvas, CYAN_DARK, 38.0, p_tl * 0.88 + sh_local * 0.12, p_tr * 0.88 + sh_local * 0.12)
                draw_line(canvas, CYAN, 24.0, p_tl * 0.86 + sh_local * 0.14 - np.array([0, 4]), p_tr * 0.86 + sh_local * 0.14 - np.array([0, 4]))

            elif kind == "arm":
                d, sj, elbow, wrist, hand_pose, _ = payload
                far_arm = (d * math.sin(math.radians(chest_yaw)) < -0.25)
                arm_c = 0x2299C9 if ghost_mode else (SKIN_SHADE if far_arm else SKIN)
                arm_s = 0x0B5675 if ghost_mode else SKIN_SHADE
                slv_c = 0x2E9CD6 if ghost_mode else (ORANGE_SHADE if far_arm else GOLD_SHIRT)

                # Smear arc ONLY on genuine fast frame-to-frame motion (capped streak length, never across non-adjacent preview frames!)
                hand_world = world_hip + wrist * self.scale
                prev_h = self.prev_l_hand if d == -1 else self.prev_r_hand
                if not ghost_mode and prev_h is not None:
                    dv = hand_world - prev_h
                    spd = float(np.linalg.norm(dv))
                    if 22.0 < spd < 150.0:
                        dv_n = dv / max(1e-4, spd)
                        p_perp = np.array([-dv_n[1], dv_n[0]])
                        trail_p = wrist - dv_n * min(85.0, spd * 1.15)
                        draw_path(
                            canvas, WHITE if ui_power > 0.35 else SKIN_LIGHT,
                            [elbow + p_perp * 13, wrist + p_perp * 11, trail_p, wrist - p_perp * 11, elbow - p_perp * 13],
                            alpha=int(min(130, spd * 1.8)),
                        )
                if not ghost_mode:
                    if d == -1:
                        self.prev_l_hand = hand_world.copy()
                    else:
                        self.prev_r_hand = hand_world.copy()

                _draw_tapered_limb(canvas, sj, elbow, 18.0, 14.0, arm_c, arm_s, rim_col, rim_amt)
                _draw_tapered_limb(canvas, elbow, wrist, 14.5, 11.0, arm_c, arm_s, rim_col, rim_amt)
                # Sleek tapered short jersey sleeve emerging smoothly from shoulder
                slv_end = sj * 0.64 + elbow * 0.36
                slv_dir = slv_end - sj
                slv_n = np.array([-slv_dir[1], slv_dir[0]]) / max(1e-4, float(np.linalg.norm(slv_dir)))
                draw_path(
                    canvas, slv_c,
                    [sj + slv_n * 21, slv_end + slv_n * 23, slv_end - slv_n * 23, sj - slv_n * 21],
                    4.2,
                )
                draw_line(canvas, WHITE, 4.5, slv_end + slv_n * 21, slv_end - slv_n * 21)
                # Glowing cyan wristband
                wb0 = elbow * 0.25 + wrist * 0.75
                wb1 = elbow * 0.12 + wrist * 0.88
                draw_line(canvas, INK, 16.0, wb0, wb1)
                draw_line(canvas, CYAN, 11.0, wb0, wb1)

                f_dir = wrist - elbow
                f_dir = f_dir / max(1e-4, float(np.linalg.norm(f_dir)))
                _draw_articulated_hand(canvas, wrist, f_dir, hand_pose, float(d), arm_c, arm_s)

            elif kind == "ribbons":
                if not ghost_mode:
                    # Transform world Verlet points back into hip-relative canvas space cleanly
                    canvas.save()
                    canvas.scale(1.0 / (self.scale * sx), 1.0 / (self.scale * sy))
                    canvas.rotate(-roll)
                    canvas.translate(-float(world_hip[0]), -float(world_hip[1]))
                    for pts, w_th, col in ((phys["ribbon_a"], 16.0, CYAN), (phys["ribbon_b"], 12.0, 0x20D6FF)):
                        p = skia.Path()
                        p.moveTo(float(pts[0, 0]), float(pts[0, 1]))
                        for k in range(1, len(pts)):
                            p.lineTo(float(pts[k, 0]), float(pts[k, 1]))
                        canvas.drawPath(p, make_paint(INK, w_th + 7.0))
                        canvas.drawPath(p, make_paint(col, w_th))
                    canvas.restore()

            elif kind == "head":
                canvas.save()
                canvas.translate(float(head_base[0]), float(head_base[1]))
                canvas.rotate(lean * 0.36)
                canvas.scale(1.08, 1.08)
                draw_nico_head(
                    canvas=canvas,
                    head_yaw=head_yaw,
                    head_pitch=head_pitch,
                    ui_power=ui_power if not ghost_mode else 1.0,
                    hair_ui=hair_ui if not ghost_mode else 1.0,
                    eye_open=eye_open,
                    mood=str(pose["mood"]),
                    mouth_code=mouth_code,
                    mouth_open=mouth_open,
                    look_xy=pose["gaze"],
                    hair_offsets=phys["hair_offsets"],
                    ribbon_tip_wind=float(phys["ribbon_a"][-1, 0] - phys["ribbon_a"][0, 0]) * 0.12,
                    sweat=sweat if not ghost_mode else 0.0,
                    rim_color=rim_col,
                    rim_strength=rim_amt,
                    reflect_balls=reflect_balls,
                    ghost_mode=ghost_mode,
                    t_s=t_s,
                )
                canvas.restore()

        if ghost_mode:
            canvas.restore()
        canvas.restore()

        head_world = world_hip + _rot2(roll) @ (head_base * np.array([sx, sy]) * self.scale)
        return {
            "hip_world": world_hip,
            "head_world": head_world,
            "chest_world": world_hip + _rot2(roll) @ (sh_local * np.array([sx, sy]) * self.scale),
        }


_rival_font = skia.Font(skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf"), 82)


def draw_rival_player(
    canvas: skia.Canvas,
    x: float,
    y: float,
    scale: float,
    rival_id: int,
    throw_p: float,
    laugh_p: float = 0.0,
    t_s: float = 0.0,
) -> tuple[float, float]:
    """Draws expressive anime rival players (#1, #8, #5) throwing/mocking in 3/4 view. Returns ball hand xy."""
    # Rival color/hair identities matching sports dodgeball anime rivals
    styles = {
        1: {"skin": 0xFFCB9B, "shade": 0xD98762, "hair": 0xF5D245, "hair_s": 0xC9981B, "jersey": 0x22B466, "num": "1", "kind": "tall_spike"},
        8: {"skin": 0xFFE0C2, "shade": 0xD8967A, "hair": 0xF2772E, "hair_s": 0xB84612, "jersey": 0x18A89A, "num": "8", "kind": "twin_tail"},
        5: {"skin": 0xBA724A, "shade": 0x854328, "hair": 0x241B2F, "hair_s": 0x45355C, "jersey": 0x1E9C6E, "num": "5", "kind": "curly_band"},
    }
    st = styles.get(rival_id, styles[1])
    fn = _rival_font

    canvas.save()
    canvas.translate(float(x), float(y))
    canvas.scale(float(scale), float(scale))

    # Foot shadow
    draw_oval(canvas, 0x161433, 0, 12, 118, 18, alpha=130)

    # Dynamic throw twist vs laughing bounce
    twist = -28.0 + 56.0 * throw_p if laugh_p < 0.1 else 4.0 * math.sin(t_s * 16.0)
    lean = -16.0 + 36.0 * throw_p if laugh_p < 0.1 else -4.0 + 6.0 * abs(math.sin(t_s * 12.0))
    hip = np.array([0.0, -185.0 + 18.0 * math.sin(throw_p * math.pi)])

    # Legs planted dynamically
    for d in (-1, 1):
        foot = np.array([d * 78.0 - 20 * throw_p, 0.0])
        knee, ankle = solve_ik_2d(hip + np.array([d * 28.0, 0.0]), foot, 96.0, 94.0, bend_sign=-1.0)
        _draw_tapered_limb(canvas, hip + np.array([d * 28.0, 0.0]), knee, 28, 19, 0x21244D, 0x131333)
        _draw_tapered_limb(canvas, knee, ankle, 19, 13, st["skin"], st["shade"])
        _draw_shoe(canvas, ankle, 18.0, 0.0, 0.0, col_main=0x2B48C4, col_shade=0x16256E)

    # Torso rotating with twist
    sh = hip + _rot2(lean) @ np.array([0.0, -134.0])
    draw_path(
        canvas, st["jersey"],
        [(-56, hip[1] + 10), (sh[0] - 58, sh[1] - 10), (sh[0] + 58, sh[1] - 10), (56, hip[1] + 10)],
        5.0,
    )
    draw_line(canvas, WHITE, 6.0, (sh[0] - 48, sh[1] - 6), (sh[0] + 48, sh[1] - 6))
    tw = fn.measureText(st["num"])
    canvas.drawString(st["num"], float(sh[0] * 0.5 + twist * 0.35 - tw * 0.5), float(hip[1] - 42), fn, make_paint(WHITE))

    # Throwing arm / Pointing arm
    arm_ang = -155.0 + 185.0 * throw_p if laugh_p < 0.1 else -45.0 + 18.0 * math.sin(t_s * 18.0)
    sh_r = sh + np.array([46.0, 6.0])
    hand_target = sh_r + _dir(arm_ang) * (126.0 if laugh_p < 0.1 else 110.0)
    el_r, wr_r = solve_ik_2d(sh_r, hand_target, 74.0, 70.0, bend_sign=1.0)
    _draw_tapered_limb(canvas, sh_r, el_r, 18, 13, st["skin"], st["shade"])
    _draw_tapered_limb(canvas, el_r, wr_r, 14, 11, st["skin"], st["shade"])
    _draw_tapered_limb(canvas, sh_r, sh_r * 0.5 + el_r * 0.5, 24, 22, st["jersey"], 0x115E48)
    draw_oval(canvas, st["skin"], wr_r[0], wr_r[1], 16, 15, 3.8)

    # Off arm for counterbalance or laughing stomach-hold
    sh_l = sh + np.array([-46.0, 6.0])
    target_l = sh_l + (_dir(165.0 - 70.0 * throw_p) * 116.0 if laugh_p < 0.1 else np.array([28.0, 88.0]))
    el_l, wr_l = solve_ik_2d(sh_l, target_l, 74.0, 68.0, bend_sign=-1.0)
    _draw_tapered_limb(canvas, sh_l, el_l, 18, 13, st["shade"], st["shade"])
    _draw_tapered_limb(canvas, el_l, wr_l, 14, 11, st["shade"], st["shade"])
    draw_oval(canvas, st["shade"], wr_l[0], wr_l[1], 15, 14, 3.6)

    # Head with anime face & mocking '> <' or intense glare
    hx, hy = sh[0] + lean * 0.4, sh[1] - 102.0
    canvas.save()
    canvas.translate(float(hx), float(hy))
    canvas.rotate(lean * 0.4)
    if st["kind"] == "twin_tail":
        for d in (-1, 1):
            sway = 14.0 * math.sin(t_s * 10.0 + d)
            draw_path(canvas, st["hair"], [(d * 74, -44), (d * 116, -26, d * 124 + sway, 46), (d * 94 + sway * 0.6, 54, d * 78, -6)], 4.5)
    draw_oval(canvas, st["skin"], 0, 8, 92, 86, 5.2)
    draw_path(canvas, st["shade"], [(-80, 42), (0, 108, 80, 32), (82, 54, 48, 82), (-54, 82, -80, 42)])

    # Eyes
    if laugh_p > 0.2:
        for d in (-1, 1):
            draw_line(canvas, INK, 6.2, (d * 18, 8), (d * 46, -6), (d * 18, 22))
        # Open laughing mouth
        draw_oval(canvas, 0x8F1D37, 6, 54 + 4 * math.sin(t_s * 18), 32, 22, 4.0)
        draw_path(canvas, WHITE, [(-20, 40), (30, 40), (22, 50), (-14, 50)])
    else:
        for d in (-1, 1):
            ex = d * 36 + 10
            draw_oval(canvas, WHITE, ex, 8, 24, 24, 3.5)
            draw_oval(canvas, INK, ex + 4, 8, 12, 15)
            draw_oval(canvas, WHITE, ex, 1, 5, 6)
            draw_line(canvas, INK, 6.5, (ex - d * 24, -22 + d * 8), (ex + d * 22, -26 - d * 6))
        draw_oval(canvas, 0x8F1D37, 10, 56, 24, 16, 3.8)
        draw_path(canvas, WHITE, [(-8, 46), (28, 46), (24, 53), (-6, 53)])

    # Hair & sweatband per rival (crisp sculpted anime hair, never plain spikes/circles)
    if st["kind"] == "tall_spike":
        draw_path(canvas, st["hair"], [
            (-92, -16), (-98, -88), (-56, -68), (-32, -142), (4, -84), (36, -138),
            (66, -78), (98, -94), (92, -14), (48, -36), (12, -16), (-22, -38), (-58, -18),
        ], 4.8)
        draw_line(canvas, 0xFFF39C, 5.0, (-48, -88), (-8, -108), (38, -86))
        draw_path(canvas, 0xE6F7FF, [(-92, -36), (92, -36), (88, -16), (-88, -16)], 4.2)
    elif st["kind"] == "twin_tail":
        draw_path(canvas, st["hair"], [
            (-96, -4), (-92, -96, 0, -104), (94, -92, 96, -4),
            (64, -26), (34, 8), (12, -26), (-8, 10), (-34, -28), (-64, 4),
        ], 4.6)
        draw_line(canvas, 0xFFB066, 5.0, (-62, -66), (0, -86, 62, -66))
    else:
        for k in range(7):
            cx_k = -72 + k * 24
            draw_oval(canvas, st["hair"], cx_k, -66 + (k % 2) * 12, 26, 26, 4.0)
        draw_path(canvas, 0xF53B3B, [(-88, -42), (88, -42), (86, -24), (-86, -24)], 4.0)

    canvas.restore()
    world_hand_x = x + wr_r[0] * scale
    world_hand_y = y + wr_r[1] * scale
    canvas.restore()
    return world_hand_x, world_hand_y
