"""Inverse Kinematics V5: 2D/3D FABRIK + analytical 2-bone IK with soft anatomical limits, pole vectors, and foot locking."""
from __future__ import annotations

import math
from typing import Tuple

import numpy as np

from engine_v5.core.math_utils import PROFILER, clamp, smootherstep, unit2


def solve_fabrik_2d(
    joints: np.ndarray,
    lengths: Sequence[float] | np.ndarray,
    target: np.ndarray,
    pole_dir: np.ndarray | None = None,
    pole_strength: float = 0.25,
    iters: int = 6,
    tol: float = 0.25,
) -> np.ndarray:
    """Iterative 2D FABRIK solver supporting arbitrary chain lengths and smooth pole vector bias."""
    with PROFILER.track("ik.fabrik_2d"):
        pts = np.asarray(joints, dtype=float).copy()
        lens = np.asarray(lengths, dtype=float)
        n = len(pts)
        root = pts[0].copy()
        tgt = np.asarray(target, dtype=float)
        total_len = float(np.sum(lens))

        dist_root = float(np.linalg.norm(tgt - root))
        if dist_root >= total_len - 1e-4:
            # Soft stretch prevention: align cleanly along direction without exceeding bone length
            d = unit2(tgt - root, (0.0, 1.0))
            for i in range(n - 1):
                pts[i + 1] = pts[i] + d * lens[i]
            return pts

        for _ in range(iters):
            # Optional gentle pole vector nudge on internal joints before backward pass
            if pole_dir is not None and n >= 3:
                p_n = unit2(pole_dir)
                for i in range(1, n - 1):
                    pts[i] = pts[i] + p_n * (pole_strength * 4.0)

            # Backward reaching (end-effector -> root)
            pts[-1] = tgt.copy()
            for i in range(n - 2, -1, -1):
                d = unit2(pts[i] - pts[i + 1], (0.0, -1.0))
                pts[i] = pts[i + 1] + d * lens[i]

            # Forward reaching (root -> end-effector)
            pts[0] = root.copy()
            for i in range(n - 1):
                d = unit2(pts[i + 1] - pts[i], (0.0, 1.0))
                pts[i + 1] = pts[i] + d * lens[i]

            if float(np.linalg.norm(pts[-1] - tgt)) <= tol:
                break

        return pts


def solve_arm_3d(
    side: int,
    shoulder_3d: np.ndarray,
    target_3d: np.ndarray,
    upper_len: float = 82.0,
    fore_len: float = 76.0,
    prev_elbow_3d: np.ndarray | None = None,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, float]:
    """Solves 3D arm IK in chest local space with soft hyperextension limit and temporal elbow continuity.

    Returns (shoulder, elbow, wrist, bend_angle_deg).
    Coordinates: x right, y down, z toward viewer.
    """
    with PROFILER.track("ik.arm_3d"):
        sh = np.asarray(shoulder_3d, dtype=float)
        tgt = np.asarray(target_3d, dtype=float)
        delta = tgt - sh
        dist = float(np.linalg.norm(delta))
        axis = delta / dist if dist > 1e-6 else np.array([0.0, 1.0, 0.0])

        # Soft anatomical reach clamping (prevents ugly straight lock or self-collapse)
        min_reach = max(abs(upper_len - fore_len) + 28.0, 48.0)
        max_reach = (upper_len + fore_len) * 0.985
        reach = clamp(dist, min_reach, max_reach)
        wrist = sh + axis * reach

        # Anatomical pole vector: elbows bend slightly outward, down, and backward (-z)
        pole = np.array([side * 0.36, 0.95, -0.92], dtype=float)
        normal = pole - axis * float(np.dot(axis, pole))
        n_norm = float(np.linalg.norm(normal))
        if n_norm < 0.15:
            # Blend smoothly with secondary reference normal to avoid gimbal flip near pole singularity
            alt = np.array([side * 0.85, 0.15, -0.50], dtype=float)
            alt_n = alt - axis * float(np.dot(axis, alt))
            alt_len = float(np.linalg.norm(alt_n))
            if alt_len > 1e-5:
                alt_n = alt_n / alt_len
            w_alt = clamp((0.15 - n_norm) / 0.15, 0.0, 1.0)
            base_n = (normal / n_norm) if n_norm > 1e-5 else alt_n
            normal = base_n * (1.0 - w_alt) + alt_n * w_alt
            n_norm = float(np.linalg.norm(normal))
        normal = normal / max(1e-6, n_norm)

        # Temporal pole continuity: limit angular change of elbow plane normal to <= 16 deg/step
        if prev_elbow_3d is not None:
            prev_rel = prev_elbow_3d - sh
            prev_perp = prev_rel - axis * float(np.dot(prev_rel, axis))
            p_len = float(np.linalg.norm(prev_perp))
            if p_len > 1e-4:
                prev_n = prev_perp / p_len
                cos_ang = clamp(float(np.dot(prev_n, normal)), -1.0, 1.0)
                ang = math.acos(cos_ang)
                max_step = math.radians(16.0)
                if ang > max_step:
                    # Spherical linear interpolation (slerp) in plane perpendicular to axis
                    t_slerp = max_step / ang
                    sin_ang = math.sin(ang)
                    if sin_ang > 1e-5:
                        normal = (math.sin((1.0 - t_slerp) * ang) * prev_n + math.sin(t_slerp * ang) * normal) / sin_ang
                    else:
                        # 180 deg flip: pick consistent tangent perpendicular to axis & prev_n
                        tan = np.cross(axis, prev_n)
                        tan = tan / max(1e-6, float(np.linalg.norm(tan)))
                        normal = math.cos(max_step) * prev_n + math.sin(max_step) * tan
                    normal = normal / max(1e-6, float(np.linalg.norm(normal)))

        parallel = (upper_len * upper_len - fore_len * fore_len + reach * reach) / (2.0 * reach)
        height = math.sqrt(max(0.0, upper_len * upper_len - parallel * parallel))
        elbow = sh + axis * parallel + normal * height

        # Compute flexion angle (0 = straight, 145 = tightly bent)
        v1 = unit2_3d(sh - elbow)
        v2 = unit2_3d(wrist - elbow)
        cos_a = clamp(float(np.dot(v1, v2)), -1.0, 1.0)
        interior_deg = math.degrees(math.acos(cos_a))
        flex_deg = clamp(180.0 - interior_deg, 0.0, 155.0)
        return sh, elbow, wrist, flex_deg


def unit2_3d(v: np.ndarray) -> np.ndarray:
    n = float(np.linalg.norm(v))
    return v / n if n > 1e-6 else np.array([0.0, 1.0, 0.0])


def solve_leg_2d(
    hip: np.ndarray,
    side: int,
    ankle_target: np.ndarray,
    pelvis_yaw_deg: float,
    thigh_len: float = 114.0,
    shin_len: float = 110.0,
    prev_knee: np.ndarray | None = None,
) -> Tuple[np.ndarray, np.ndarray, float]:
    """Solves 2D leg IK with smooth yaw-driven pole vector, exact foot locking, and soft knee limit.

    Returns (knee, ankle, flex_deg).
    """
    with PROFILER.track("ik.leg_2d"):
        h = np.asarray(hip, dtype=float)
        tgt = np.asarray(ankle_target, dtype=float)
        delta = tgt - h
        d = max(1e-6, float(np.linalg.norm(delta)))
        axis = delta / d

        max_len = thigh_len + shin_len
        min_len = abs(thigh_len - shin_len) + 12.0
        reach = clamp(d, min_len, max_len)

        parallel = (thigh_len * thigh_len - shin_len * shin_len + reach * reach) / (2.0 * reach)
        height = math.sqrt(max(0.0, thigh_len * thigh_len - parallel * parallel))

        # Smooth pole direction from pelvis yaw + anatomical outward bias
        front = math.sin(math.radians(pelvis_yaw_deg))
        pole = math.tanh(side * 0.50 + front * 1.28)
        perp = np.array([axis[1], -axis[0]], dtype=float)
        knee = h + delta * (parallel / reach) + perp * (height * pole)

        if prev_knee is not None:
            dk = knee - prev_knee
            if float(np.linalg.norm(dk)) < 42.0:
                knee = prev_knee + dk * 0.80

        # Exact foot contact preserved (ankle stays locked at target)
        ankle = tgt.copy()
        v1 = unit2(h - knee)
        v2 = unit2(ankle - knee)
        cos_a = clamp(float(np.dot(v1, v2)), -1.0, 1.0)
        flex_deg = clamp(180.0 - math.degrees(math.acos(cos_a)), 0.0, 155.0)
        return knee, ankle, flex_deg


def compute_foot_target(
    pose: dict,
    side: int,
    sx: float,
    sy: float,
) -> Tuple[np.ndarray, float]:
    """Computes local ankle target preserving ground lock on planted feet and smooth transition to air."""
    prefix = "lf_" if side < 0 else "rf_"
    fx = float(pose[prefix + "x"])
    fy = float(pose[prefix + "y"])
    roll = ((float(pose["body_roll"]) + 180.0) % 360.0) - 180.0
    jump_y = float(pose["jump_y"])
    air = smootherstep(jump_y, 0.0, 95.0)

    dx = fx - float(pose["hip_x"])
    dy = fy - float(pose["hip_y"])
    a = math.radians(roll)
    ca, sa = math.cos(a), math.sin(a)
    locked = np.array([(dx * ca + dy * sa) / sx, (dy * ca - dx * sa) / sy], dtype=float)
    free = np.array([dx, 194.0 + fy], dtype=float)
    foot_roll = float(pose[prefix + "roll"]) * max(air, smootherstep(-fy, 0.0, 55.0)) - (1.0 - air) * roll
    return locked + (free - locked) * air, foot_roll


def compensate_hip_for_feet(pose: dict, sx: float, sy: float, max_leg_reach: float = 221.0) -> float:
    """Lowers hip_y when planted feet would otherwise overstretch the legs, preserving weight & contact."""
    if float(pose["jump_y"]) >= 1.0:
        return float(pose["hip_y"])
    hip_y = float(pose["hip_y"])
    pelvis_yaw = float(pose["pelvis_yaw"])
    ry = math.radians(pelvis_yaw)
    cy = math.cos(ry)
    extra = 0.0
    for side in (-1, 1):
        hx = side * 34.0 * cy
        hy = 6.0
        dest, _ = compute_foot_target(pose, side, sx, sy)
        dx = float(dest[0]) - hx
        dy = float(dest[1]) - hy
        max_dy = math.sqrt(max(0.0, max_leg_reach * max_leg_reach - dx * dx))
        extra = max(extra, max(0.0, dy - max_dy) * sy)
    return hip_y + extra
