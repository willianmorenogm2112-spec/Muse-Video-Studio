"""Core math utilities: 2D/3D transforms, Dual-Quaternion-inspired 2D blending, curves, and execution profiling."""
from __future__ import annotations

import math
import time
from collections import defaultdict
from typing import Dict, Sequence, Tuple

import numpy as np


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(x: float, edge0: float = 0.0, edge1: float = 1.0) -> float:
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    u = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def smootherstep(x: float, edge0: float = 0.0, edge1: float = 1.0) -> float:
    """C2-continuous quintic interpolation preserving velocity and acceleration continuity."""
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    u = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return u * u * u * (u * (u * 6.0 - 15.0) + 10.0)


def ease_out_back(u: float, overshoot: float = 1.35) -> float:
    u = clamp(u, 0.0, 1.0)
    c3 = overshoot + 1.0
    return 1.0 + c3 * ((u - 1.0) ** 3) + overshoot * ((u - 1.0) ** 2)


def pulse(t: float, center: float, half_width: float) -> float:
    """C2-smooth bell pulse centered at `center` with support `2 * half_width`."""
    if half_width <= 1e-6:
        return 0.0
    u = abs(t - center) / half_width
    if u >= 1.0:
        return 0.0
    v = 1.0 - u
    return v * v * (3.0 - 2.0 * v)


def rot2(deg: float) -> np.ndarray:
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    return np.array([[c, -s], [s, c]], dtype=float)


def unit2(v: np.ndarray, fallback: Tuple[float, float] = (1.0, 0.0)) -> np.ndarray:
    n = float(np.linalg.norm(v))
    if n < 1e-6:
        return np.array(fallback, dtype=float)
    return v / n


def perp2(v: np.ndarray) -> np.ndarray:
    return np.array([-float(v[1]), float(v[0])], dtype=float)


def proj3(x: float, y: float, z: float, yaw_deg: float, pitch_deg: float = 0.0) -> Tuple[np.ndarray, float]:
    """Rotate 3D character local point (x=right, y=down, z=toward viewer) by yaw & pitch."""
    ry = math.radians(yaw_deg)
    cy, sy = math.cos(ry), math.sin(ry)
    x1 = x * cy + z * sy
    z1 = -x * sy + z * cy

    rx = math.radians(pitch_deg)
    cx, sx = math.cos(rx), math.sin(rx)
    y2 = y * cx - z1 * sx
    z2 = y * sx + z1 * cx
    return np.array([x1, y2], dtype=float), float(z2)


def squash_stretch_volume(scale_y: float) -> Tuple[float, float]:
    """Volume-preserving squash and stretch: sx**2 * sy = 1."""
    sy = clamp(scale_y, 0.68, 1.38)
    sx = 1.0 / math.sqrt(sy)
    return sx, sy


def slerp_angle_deg(a0: float, a1: float, w: float) -> float:
    """Shortest-arc angular interpolation (2D Dual-Quaternion rotation component)."""
    diff = ((a1 - a0 + 180.0) % 360.0) - 180.0
    return a0 + diff * clamp(w, 0.0, 1.0)


def blend_rigid_2d(
    p_local: np.ndarray,
    t0: np.ndarray,
    a0_deg: float,
    t1: np.ndarray,
    a1_deg: float,
    w1: float,
) -> np.ndarray:
    """Volume-preserving 2D rigid-transform blend (2D analog of Dual Quaternion Skinning).

    Unlike Linear Blend Skinning, interpolating rotation angle via shortest arc
    preserves rigid scale and prevents candy-wrapper pinching at high flex angles.
    """
    w1 = clamp(w1, 0.0, 1.0)
    w0 = 1.0 - w1
    a = slerp_angle_deg(a0_deg, a1_deg, w1)
    t = t0 * w0 + t1 * w1
    return t + rot2(a) @ p_local


class ModuleProfiler:
    """Lightweight instrumentation proving every V5 module executes during render."""

    def __init__(self) -> None:
        self.counts: Dict[str, int] = defaultdict(int)
        self.times_ms: Dict[str, float] = defaultdict(float)

    def hit(self, name: str, elapsed_ms: float = 0.0) -> None:
        self.counts[name] += 1
        self.times_ms[name] += elapsed_ms

    def track(self, name: str):
        return _ProfileScope(self, name)

    def summary(self) -> Dict[str, Dict[str, float]]:
        return {
            k: {"calls": self.counts[k], "total_ms": round(self.times_ms[k], 2)}
            for k in sorted(self.counts)
        }

    def reset(self) -> None:
        self.counts.clear()
        self.times_ms.clear()


class _ProfileScope:
    def __init__(self, profiler: ModuleProfiler, name: str) -> None:
        self.profiler = profiler
        self.name = name
        self.t0 = 0.0

    def __enter__(self):
        self.t0 = time.perf_counter()
        return self

    def __exit__(self, exc_type, exc, tb):
        self.profiler.hit(self.name, (time.perf_counter() - self.t0) * 1000.0)


PROFILER = ModuleProfiler()
