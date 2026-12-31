"""Motion Library V5: 15 reusable anime body motion primitives + hybrid action accent & anticipation/recovery curves.

Replaces repetitive sinusoidal floating with weighted, C2-smooth anticipation -> execution -> impact -> recovery arcs.
"""
from __future__ import annotations

import math
from typing import Dict

from scipy.interpolate import PchipInterpolator

from engine_v5.core.math_utils import PROFILER, clamp, pulse, smootherstep

# Action accents in pose-library time (improved from V4 with sharper anticipation, squash, and landing recovery)
ACTION_ACCENTS = {
    352: (0,   0,  0,   0,   0,   0,   0,   0,   0,  0.00),
    361: (-7, 11, 18,  26,  24, -22,  28,   0,   0, -0.07),  # deep anticipation crouch
    374: (6, -10, -4, -22, -32,  20, -18,  -6,  -6,  0.09),  # explosive UI burst stretch
    403: (0,   0,  4,  12,  42,  -8,  34,   0,   0, -0.03),  # settle into stance
    436: (0,   0,  0,   0,   0,   0,   0,   0,   0,  0.00),
    452: (9,   6, 14,  16,   8, -20, -30,   0,   0, -0.05),  # dodge 1 antic
    465: (-7, -6,  0,  24, -26,  28,  18,   0,   0,  0.06),  # dodge 1 slip
    479: (-4,  4,  8,  -6,  16, -12,  -8,   0,   0, -0.04),  # dodge 2 prep
    492: (9,  -5, 10,   6, -26, -10,  20,   0,   0, -0.08),  # dodge 2 low duck squash
    505: (-6, 10, 24,  24,  48, -18,  42,   0,   0, -0.10),  # dodge 3 jump coil
    513: (-4, -9,  0,  15, -50, -10, -40, -22,  -6,  0.11),  # dodge 3 launch stretch
    523: (7,  10,  0,  38,  22, -22, -20, -12, -30,  0.05),  # dodge 3 apex flip
    533: (-5, -7,  0,   5, -10,  18,  12, -10,   0,  0.02),  # dodge 3 descent
    540: (-8, 14, 26, -18,  28,   4, -18,   0,   0, -0.11),  # dodge 3 heavy landing compression
    547: (4,  -4,  8,  12,  10, -14,  22,   0,   0,  0.02),  # recovery rebound
    557: (5,  -4,  0, -16,  12,  -4, -22,   0,   0, -0.04),  # dodge 4 slide
    575: (-7,  3, 12, -18, -40,  10,  14,   0,   0, -0.03),  # dodge 5 turn
    591: (-4,  2,  0,  10,   8,  -6, -25,   0,   0,  0.04),  # dodge 5 ghost step
    605: (5,   7, 14, -16,   8, -10,  32,   0,   0, -0.05),  # final landing settle
    621: (0,   0,  0,   0,   0,   0,   0,   0,   0,  0.00),
}

_ACCENT_CURVE = PchipInterpolator(list(ACTION_ACCENTS), list(ACTION_ACCENTS.values()), axis=0)
_ACCENT_CHANNELS = ("spine_lean", "head_pitch", "hip_y", "lh_x", "lh_y", "rh_x", "rh_y", "lf_y", "rf_y", "squash_y")

MOTION_PRIMITIVES = (
    "breathing",
    "walk",
    "run",
    "sprint_start",
    "brake",
    "dodge_side",
    "dodge_low",
    "jump",
    "spin",
    "land",
    "throw",
    "transform",
    "surprise_react",
    "comic_react",
    "balance_recover",
)


def apply_action_accents(pose: Dict[str, object], action_frame: float) -> None:
    """Applies PCHIP-interpolated sakuga anticipation/impact/recovery accents in pose-library time."""
    if 352.0 <= action_frame <= 621.0:
        with PROFILER.track("motion.action_accents"):
            vals = _ACCENT_CURVE(action_frame)
            for key, off in zip(_ACCENT_CHANNELS, vals):
                pose[key] = float(pose[key]) + float(off)


def apply_motion_primitive(pose: Dict[str, object], name: str, phase: float, intensity: float = 1.0, side: int = 1) -> None:
    """Applies one of 15 reusable weighted body motion primitives (phase in [0..1])."""
    with PROFILER.track("motion.primitive"):
        u = clamp(phase, 0.0, 1.0)
        k = float(intensity)
        s = 1 if side >= 0 else -1

        if name == "breathing":
            # Organic asymmetrical chest inhale / slower exhale (not robotic sine wave)
            cyc = (u % 1.0)
            inhale = smootherstep(cyc, 0.0, 0.38) * (1.0 - smootherstep(cyc, 0.38, 1.0))
            pose["hip_y"] = float(pose["hip_y"]) - 3.5 * inhale * k
            pose["spine_arch"] = float(pose["spine_arch"]) - 2.2 * inhale * k
            pose["lh_y"] = float(pose["lh_y"]) - 2.8 * inhale * k
            pose["rh_y"] = float(pose["rh_y"]) - 2.8 * inhale * k

        elif name == "walk":
            c = math.sin(u * math.tau)
            c2 = math.cos(u * math.tau * 2.0)
            pose["hip_y"] = float(pose["hip_y"]) + 8.0 * c2 * k
            pose["pelvis_yaw"] = float(pose["pelvis_yaw"]) + 10.0 * c * k
            pose["chest_yaw"] = float(pose["chest_yaw"]) - 8.0 * c * k
            pose["lf_x"] = float(pose["lf_x"]) + 36.0 * c * k
            pose["rf_x"] = float(pose["rf_x"]) - 36.0 * c * k
            pose["lf_y"] = float(pose["lf_y"]) - max(0.0, c) * 28.0 * k
            pose["rf_y"] = float(pose["rf_y"]) - max(0.0, -c) * 28.0 * k

        elif name == "run":
            c = math.sin(u * math.tau)
            pose["spine_lean"] = float(pose["spine_lean"]) + 16.0 * s * k
            pose["hip_y"] = float(pose["hip_y"]) - abs(c) * 22.0 * k
            pose["lf_x"] = float(pose["lf_x"]) + 62.0 * c * k
            pose["rf_x"] = float(pose["rf_x"]) - 62.0 * c * k
            pose["lh_x"] = float(pose["lh_x"]) - 38.0 * c * k
            pose["rh_x"] = float(pose["rh_x"]) + 38.0 * c * k

        elif name == "sprint_start":
            antic = pulse(u, 0.22, 0.22)
            burst = smootherstep(u, 0.35, 0.85)
            pose["hip_y"] = float(pose["hip_y"]) + (28.0 * antic - 14.0 * burst) * k
            pose["spine_lean"] = float(pose["spine_lean"]) + (24.0 * burst - 10.0 * antic) * s * k
            pose["squash_y"] = float(pose["squash_y"]) + (-0.12 * antic + 0.10 * burst) * k

        elif name == "brake":
            slide = pulse(u, 0.45, 0.42)
            pose["spine_lean"] = float(pose["spine_lean"]) - 22.0 * s * slide * k
            pose["hip_y"] = float(pose["hip_y"]) + 24.0 * slide * k
            pose["squash_y"] = float(pose["squash_y"]) - 0.08 * slide * k

        elif name == "dodge_side":
            antic = pulse(u, 0.18, 0.18)
            slip = pulse(u, 0.55, 0.35)
            pose["hip_x"] = float(pose["hip_x"]) + (-18.0 * antic + 78.0 * slip) * s * k
            pose["spine_lean"] = float(pose["spine_lean"]) + (-10.0 * antic + 28.0 * slip) * s * k
            pose["chest_yaw"] = float(pose["chest_yaw"]) + 32.0 * slip * s * k

        elif name == "dodge_low":
            duck = pulse(u, 0.50, 0.42)
            pose["hip_y"] = float(pose["hip_y"]) + 68.0 * duck * k
            pose["spine_arch"] = float(pose["spine_arch"]) + 36.0 * duck * k
            pose["squash_y"] = float(pose["squash_y"]) - 0.16 * duck * k

        elif name == "jump":
            coil = pulse(u, 0.16, 0.16)
            air = pulse(u, 0.55, 0.35)
            land = pulse(u, 0.90, 0.12)
            pose["hip_y"] = float(pose["hip_y"]) + (28.0 * coil + 24.0 * land) * k
            pose["jump_y"] = float(pose["jump_y"]) + 280.0 * air * k
            pose["squash_y"] = float(pose["squash_y"]) + (-0.12 * coil + 0.12 * air - 0.10 * land) * k

        elif name == "spin":
            pose["body_roll"] = float(pose["body_roll"]) - 360.0 * smootherstep(u, 0.0, 1.0) * s * k

        elif name == "land":
            comp = pulse(u, 0.28, 0.28)
            pose["hip_y"] = float(pose["hip_y"]) + 32.0 * comp * k
            pose["squash_y"] = float(pose["squash_y"]) - 0.14 * comp * k
            pose["head_pitch"] = float(pose["head_pitch"]) + 10.0 * comp * k

        elif name == "throw":
            windup = pulse(u, 0.28, 0.25)
            release = smootherstep(u, 0.48, 0.78)
            pose["chest_yaw"] = float(pose["chest_yaw"]) + (-38.0 * windup + 46.0 * release) * s * k
            pose["spine_lean"] = float(pose["spine_lean"]) + (-14.0 * windup + 22.0 * release) * s * k

        elif name == "transform":
            coil = pulse(u, 0.25, 0.24)
            surge = smootherstep(u, 0.42, 0.72)
            settle = smootherstep(u, 0.72, 1.0)
            pose["hip_y"] = float(pose["hip_y"]) + (26.0 * coil - 18.0 * surge + 14.0 * settle) * k
            pose["spine_arch"] = float(pose["spine_arch"]) + (16.0 * coil - 20.0 * surge + 10.0 * settle) * k
            pose["squash_y"] = float(pose["squash_y"]) + (-0.10 * coil + 0.11 * surge - 0.08 * settle) * k

        elif name == "surprise_react":
            jolt = pulse(u, 0.26, 0.25)
            pose["hip_y"] = float(pose["hip_y"]) - 14.0 * jolt * k
            pose["spine_lean"] = float(pose["spine_lean"]) - 12.0 * jolt * s * k
            pose["lh_y"] = float(pose["lh_y"]) - 36.0 * jolt * k
            pose["rh_y"] = float(pose["rh_y"]) - 36.0 * jolt * k
            pose["squash_y"] = float(pose["squash_y"]) + 0.08 * jolt * k

        elif name == "comic_react":
            drop = pulse(u, 0.35, 0.35)
            pose["hip_y"] = float(pose["hip_y"]) + 24.0 * drop * k
            pose["head_pitch"] = float(pose["head_pitch"]) + 16.0 * drop * k
            pose["squash_y"] = float(pose["squash_y"]) - 0.12 * drop * k

        elif name == "balance_recover":
            sway = math.sin(u * math.pi * 2.0) * (1.0 - u)
            pose["spine_lean"] = float(pose["spine_lean"]) + 12.0 * sway * s * k
            pose["lh_x"] = float(pose["lh_x"]) - 18.0 * sway * k
            pose["rh_x"] = float(pose["rh_x"]) + 18.0 * sway * k


def sakuga_snap(u: float, hold_in: float = 0.18, overshoot: float = 1.18) -> float:
    """Anime 'hold -> explosive snap -> elastic settle' timing curve for crisp sakuga weight."""
    u = clamp(u, 0.0, 1.0)
    if u < hold_in:
        # Subtle anticipation dip during hold
        return -0.06 * math.sin((u / max(1e-4, hold_in)) * math.pi)
    v = (u - hold_in) / max(1e-4, 1.0 - hold_in)
    if v < 0.35:
        # Explosive snap forward past 1.0
        s = smootherstep(v, 0.0, 0.35)
        return s * overshoot
    # Elastic settle back to 1.0
    s2 = smootherstep(v, 0.35, 1.0)
    return overshoot + (1.0 - overshoot) * s2

