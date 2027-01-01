"""Hierarchical Skeleton V5: Multi-segment spine, independent clavicles/shoulders, CoM, weight shift, and secondary cloth/hair."""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Tuple

import numpy as np

from engine_v5.core.math_utils import PROFILER, clamp, proj3, rot2, squash_stretch_volume
from engine_v5.inverse_kinematics.ik_solver import (
    compensate_hip_for_feet,
    compute_foot_target,
    solve_arm_3d,
    solve_leg_2d,
)


class InextensibleRibbon:
    """Verlet + root-to-tip distance constraint chain for headband/cloth that never stretches during flips."""

    def __init__(self, n_nodes: int = 8, seg_len: float = 24.0, damping: float = 0.86, gravity: float = 0.34) -> None:
        self.n = n_nodes
        self.seg_len = float(seg_len)
        self.damping = float(damping)
        self.gravity = float(gravity)
        self.pos = np.zeros((n_nodes, 2), dtype=float)
        self.prev = np.zeros((n_nodes, 2), dtype=float)
        self.initialized = False

    def reset(self, anchor: np.ndarray) -> None:
        a = np.asarray(anchor, dtype=float)
        cur = a.copy()
        self.pos[0] = cur
        for i in range(1, self.n):
            ang = math.radians(150.0 + 18.0 * math.sin(i * 0.65))
            cur = cur + np.array([math.cos(ang), math.sin(ang)]) * self.seg_len
            self.pos[i] = cur
        self.prev[:] = self.pos
        self.initialized = True

    def step(
        self,
        anchor: np.ndarray,
        wind: np.ndarray,
        updraft: float,
        flutter: float,
        t_s: float,
        seed: float = 0.0,
    ) -> np.ndarray:
        a = np.asarray(anchor, dtype=float)
        if not self.initialized:
            self.reset(a)

        vel = (self.pos - self.prev) * self.damping
        self.prev[:] = self.pos
        self.pos[0] = a

        for i in range(1, self.n):
            u = i / (self.n - 1)
            wave = math.sin(t_s * 14.0 - i * 1.15 + seed) * flutter * (0.4 + 0.8 * u)
            acc = np.array([
                wind[0] * (0.45 + 0.55 * u),
                self.gravity * 2.2 - updraft * (0.65 + 0.85 * u) + wave,
            ], dtype=float)
            self.pos[i] = self.pos[i] + vel[i] + acc

        # Iterative distance projection + final strict root-to-tip pass
        for _ in range(5):
            self.pos[0] = a
            for i in range(1, self.n):
                diff = self.pos[i] - self.pos[i - 1]
                d = float(np.linalg.norm(diff))
                if d > 1e-6:
                    corr = diff * ((d - self.seg_len) / d)
                    if i == 1:
                        self.pos[i] -= corr
                    else:
                        self.pos[i - 1] += corr * 0.35
                        self.pos[i] -= corr * 0.65

        self.pos[0] = a
        for i in range(1, self.n):
            diff = self.pos[i] - self.pos[i - 1]
            d = float(np.linalg.norm(diff))
            dir_v = diff / d if d > 1e-6 else np.array([-0.85, 0.52])
            self.pos[i] = self.pos[i - 1] + dir_v * self.seg_len

        return self.pos.copy()


@dataclass
class SkeletonState:
    pelvis: np.ndarray
    spine_lumbar: np.ndarray
    spine_thoracic: np.ndarray
    chest: np.ndarray
    neck: np.ndarray
    head_base: np.ndarray
    clavicles: Dict[int, np.ndarray]
    shoulders: Dict[int, np.ndarray]
    arms: Dict[int, dict]
    legs: Dict[int, dict]
    com_local: np.ndarray
    resolved_pose: dict


class HierarchicalRigV5:
    """Full hierarchical 2.5D skeleton with 3-segment spine, clavicles, IK pole vectors, CoM & temporal continuity."""

    def __init__(self, scale: float = 1.0) -> None:
        self.scale = float(scale)
        self.prev_pose: dict | None = None
        self.prev_frame: int | None = None
        self.prev_elbows_3d: Dict[int, np.ndarray] = {}
        self.prev_knees_2d: Dict[int, np.ndarray] = {}
        self.prev_hip_world: np.ndarray | None = None

        self.ribbon_a = InextensibleRibbon(n_nodes=8, seg_len=24.0, damping=0.87, gravity=0.34)
        self.ribbon_b = InextensibleRibbon(n_nodes=7, seg_len=21.0, damping=0.85, gravity=0.38)
        self.hair_springs = np.zeros(9, dtype=float)
        self.hair_vels = np.zeros(9, dtype=float)

    def reset_temporal(self) -> None:
        self.prev_pose = None
        self.prev_frame = None
        self.prev_elbows_3d.clear()
        self.prev_knees_2d.clear()
        self.prev_hip_world = None
        self.hair_springs.fill(0.0)
        self.hair_vels.fill(0.0)

    def solve_skeleton(self, source_pose: dict, frame_idx: int) -> Tuple[SkeletonState, bool]:
        """Resolves hierarchical joints, anatomical limits, foot locking, and follow-through delays."""
        with PROFILER.track("skeleton.solve_v5"):
            p = dict(source_pose)
            continuous = self.prev_frame is not None and (self.prev_frame + 1 == frame_idx)
            if not continuous:
                self.prev_elbows_3d.clear()
                self.prev_knees_2d.clear()

            # Translate squash cues into joint motion, never scale the silhouette.
            load = clamp(1. - float(p["squash_y"]), -.17, .25)
            p["squash_y"] = 1.
            p["hip_y"] += 80. * load
            p["spine_lean"] += load * 9.
            p["head_pitch"] -= load * 12.
            # Natural hierarchical follow-through delays (pelvis leads -> spine -> shoulders -> head -> hands)
            if continuous and self.prev_pose is not None:
                for key, lag in (
                    ("hip_y", .32),
                    ("hip_x", .28),
                    ("spine_lean", 0.24),
                    ("chest_yaw", 0.14),
                    ("head_yaw", 0.22),
                    ("head_pitch", 0.28),
                    ("lh_x", 0.24),
                    ("lh_y", 0.28),
                    ("rh_x", 0.26),
                    ("rh_y", 0.25),
                ):
                    delta = float(self.prev_pose[key]) - float(p[key])
                    if abs(delta) < 55.0:
                        p[key] = float(p[key]) + delta * lag

            # Soft anatomical clamps
            p["head_pitch"] = clamp(float(p["head_pitch"]), -34.0, 34.0)
            p["spine_lean"] = clamp(float(p["spine_lean"]), -54.0, 54.0)

            sx, sy = squash_stretch_volume(float(p["squash_y"]))
            p["hip_y"] = compensate_hip_for_feet(p, sx, sy, max_leg_reach=221.0)

            lean = float(p["spine_lean"])
            arch = float(p["spine_arch"])
            pelvis_yaw = float(p["pelvis_yaw"])
            chest_yaw = float(p["chest_yaw"])

            # 3-segment curved spine: pelvis -> lumbar -> thoracic -> chest -> neck -> head
            spine_len = 148.0
            pelvis = np.array([0.0, 0.0], dtype=float)
            lumbar = rot2(lean * 0.45 - arch * .25) @ np.array([0.0, -spine_len * 0.34])
            thoracic = lumbar + rot2(lean * 0.85) @ np.array([0.0, -spine_len * 0.34])
            chest = thoracic + rot2(lean * 1.12 + arch * .25) @ np.array([0.0, -spine_len * 0.32])
            neck = chest + rot2(lean * 0.82) @ np.array([0.0, -34.0])
            head_base = chest + rot2(lean * 0.72) @ np.array([0.0, -106.0])

            # Solve legs with exact foot locking & pole vector continuity
            legs: Dict[int, dict] = {}
            for side in (-1, 1):
                hip_off, z_hip = proj3(side * 33.0, 6.0, 0.0, pelvis_yaw)
                target, foot_roll = compute_foot_target(p, side, sx, sy)
                knee, ankle, flex_deg = solve_leg_2d(
                    hip_off, side, target, pelvis_yaw,
                    thigh_len=114.0, shin_len=110.0,
                    prev_knee=self.prev_knees_2d.get(side),
                )
                self.prev_knees_2d[side] = knee.copy()
                legs[side] = {
                    "hip": hip_off,
                    "knee": knee,
                    "ankle": ankle,
                    "foot_roll": foot_roll,
                    "flex_deg": flex_deg,
                    "depth": z_hip - 15.0 + side * 0.1,
                }

            # Independent clavicles + scapulae elevation based on hand height
            clavicles: Dict[int, np.ndarray] = {}
            shoulders: Dict[int, np.ndarray] = {}
            arms: Dict[int, dict] = {}
            rad_yaw = math.radians(chest_yaw)
            rad_lean = math.radians(lean)
            cy, sy_y = math.cos(rad_yaw), math.sin(rad_yaw)
            cl, sl = math.cos(rad_lean), math.sin(rad_lean)

            for side, prefix in ((-1, "lh_"), (1, "rh_")):
                tx, ty, tz = float(p[prefix + "x"]), float(p[prefix + "y"]), float(p[prefix + "z"])
                # Clavicle elevates naturally when arm reaches upward (ty < 20)
                shrug = clamp((35.0 - ty) * 0.12, -5.0, 14.0)
                clav_3d = np.array([side * 22.0, -2.0 - shrug * 0.35, 0.0])
                sh_3d = np.array([side * 54.0, 6.0 - shrug, 0.0])
                sh_s, el_s, wr_s, flex_deg = solve_arm_3d(
                    side, sh_3d, np.array([tx, ty, tz]),
                    upper_len=82.0, fore_len=76.0,
                    prev_elbow_3d=self.prev_elbows_3d.get(side),
                )
                self.prev_elbows_3d[side] = el_s.copy()

                pts_3d = np.stack([clav_3d, sh_s, el_s, wr_s])
                x3, y3, z3 = pts_3d.T
                u = x3 * cy + z3 * sy_y
                depths = z3 * cy - x3 * sy_y
                screen = np.column_stack([u * cl - y3 * sl, u * sl + y3 * cl]) + chest

                clavicles[side] = screen[0]
                shoulders[side] = screen[1]
                depth = float(0.68 * depths[1] + 0.32 * depths[3])
                arms[side] = {
                    "clavicle": screen[0],
                    "shoulder": screen[1],
                    "elbow": screen[2],
                    "wrist": screen[3],
                    "flex_deg": flex_deg,
                    "depth": depth,
                    "hand_pose": str(p[prefix + "pose"]),
                }

            # Weighted anatomical Center of Mass (pelvis 28%, torso 32%, head 16%, legs 16%, arms 8%)
            com_local = (
                pelvis * 0.28
                + thoracic * 0.32
                + head_base * 0.16
                + (legs[-1]["knee"] + legs[1]["knee"]) * 0.08
                + (arms[-1]["elbow"] + arms[1]["elbow"]) * 0.04
            )

            self.prev_pose = p
            self.prev_frame = frame_idx

            state = SkeletonState(
                pelvis=pelvis,
                spine_lumbar=lumbar,
                spine_thoracic=thoracic,
                chest=chest,
                neck=neck,
                head_base=head_base,
                clavicles=clavicles,
                shoulders=shoulders,
                arms=arms,
                legs=legs,
                com_local=com_local,
                resolved_pose=p,
            )
            return state, continuous

    def step_physics(
        self,
        root_xy: Tuple[float, float],
        pose: dict,
        t_s: float,
        updraft: float,
        wind_x: float,
    ) -> dict:
        """Advances skeleton, inextensible headband ribbons, and hair springs in world space."""
        with PROFILER.track("skeleton.step_physics_v5"):
            frame_idx = round(t_s * 60.0)
            # Discontinuous travel must not drag hair, ribbons or IK history.
            if self.prev_hip_world is not None:
                hip = np.asarray(root_xy) + self.scale * np.array([
                    pose["hip_x"], pose["hip_y"] - pose["jump_y"]])
                if np.linalg.norm(hip - self.prev_hip_world) > 170 * self.scale:
                    self.reset_temporal()
            skel, continuous = self.solve_skeleton(pose, frame_idx)
            p = skel.resolved_pose

            hip_world = np.array([
                float(root_xy[0]) + self.scale * float(p["hip_x"]),
                float(root_xy[1]) + self.scale * (float(p["hip_y"]) - float(p["jump_y"])),
            ], dtype=float)
            sx, sy = squash_stretch_volume(float(p["squash_y"]))
            basis = rot2(float(p["body_roll"])) @ np.diag([sx, sy]) * self.scale

            anchor_off, _ = proj3(-34.0, -10.0, -24.0, float(p["head_yaw"]), float(p["head_pitch"]))
            anchor = hip_world + basis @ (skel.chest + anchor_off)

            if not continuous:
                self.prev_hip_world = None
                self.hair_springs.fill(0.0)
                self.hair_vels.fill(0.0)

            delta = (hip_world - self.prev_hip_world) if self.prev_hip_world is not None else np.zeros(2)
            wind = np.array([clamp(wind_x - 0.85 * float(delta[0]), -28.0, 28.0), 0.0])

            pts_out = {}
            for k, ribbon in enumerate((self.ribbon_a, self.ribbon_b)):
                origin = anchor + basis @ np.array([0.0, 10.0 * k])
                if not continuous:
                    ribbon.reset(origin)
                pts = ribbon.step(
                    origin,
                    wind * (1.0 - 0.1 * k),
                    updraft=updraft * (1.0 + 0.15 * k),
                    flutter=1.25 + 0.25 * k + updraft * 2.1,
                    t_s=t_s,
                    seed=k * 1.9,
                )
                pts_out["ribbon_b" if k else "ribbon_a"] = pts

            if not continuous:
                self.hem, self.hem_speed = 0., 0.
            force = np.clip(-delta[0] * .65 + wind_x + 2 * math.sin(7*t_s), -13., 13.)
            self.hem_speed = .76 * self.hem_speed + .14 * (force - self.hem)
            self.hem = float(np.clip(self.hem + self.hem_speed, -14., 14.))
            self.prev_hip_world = hip_world.copy()
            target_h = (
                -float(delta[0]) * 0.72
                + wind_x
                + np.sin(t_s * 12.5 + np.arange(len(self.hair_vels)) * 0.88) * (2.8 + updraft * 2.4)
            )
            self.hair_vels[:] = self.hair_vels * 0.70 + (target_h - self.hair_springs) * 0.22
            self.hair_springs[:] = np.clip(self.hair_springs + self.hair_vels, -24.0, 24.0)

            return {
                "skeleton": skel,
                "resolved_pose": p,
                "ribbon_a": pts_out["ribbon_a"],
                "ribbon_b": pts_out["ribbon_b"],
                "hair_offsets": self.hair_springs.copy(),
                "hem": self.hem,
                "continuous": continuous,
            }
