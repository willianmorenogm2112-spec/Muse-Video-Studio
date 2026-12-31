"""Physics Engine: Verlet chains (PBD), critically damped springs, soft-clamp IK & debris."""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Sequence

import numpy as np


def smoothstep(x: float, a: float = 0.0, b: float = 1.0) -> float:
    if abs(b - a) < 1e-8:
        return 1.0 if x >= b else 0.0
    u = max(0.0, min(1.0, (x - a) / (b - a)))
    return u * u * (3.0 - 2.0 * u)


def ease_out_back(u: float, overshoot: float = 1.70158) -> float:
    u = max(0.0, min(1.0, u))
    t = u - 1.0
    return 1.0 + t * t * ((overshoot + 1.0) * t + overshoot)


def ease_in_out_cubic(u: float) -> float:
    u = max(0.0, min(1.0, u))
    return 4.0 * u * u * u if u < 0.5 else 1.0 - ((-2.0 * u + 2.0) ** 3) / 2.0


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else hi if v > hi else v


def squash_stretch(axial_scale: float) -> tuple[float, float]:
    """Volume-preserving squash and stretch (scale_perp = 1 / sqrt(scale_axial))."""
    s = max(0.45, min(1.85, float(axial_scale)))
    return s, 1.0 / math.sqrt(s)


def solve_ik_2d(
    root: np.ndarray,
    target: np.ndarray,
    l1: float,
    l2: float,
    bend_sign: float = 1.0,
    soft_margin: float = 0.035,
) -> tuple[np.ndarray, np.ndarray]:
    """Two-bone 2D IK solver with smooth soft-knee damping to prevent straight-line snapping."""
    root = np.asarray(root, dtype=float)
    target = np.asarray(target, dtype=float)
    diff = target - root
    raw_dist = float(np.linalg.norm(diff))
    if raw_dist < 1e-5:
        e = np.array([1.0, 0.0], dtype=float)
        raw_dist = 1e-5
    else:
        e = diff / raw_dist

    min_d = abs(l1 - l2) + 2.0
    max_raw = l1 + l2
    soft_knee = max_raw * (1.0 - soft_margin)

    if raw_dist > soft_knee:
        excess = raw_dist - soft_knee
        soft_cap = max_raw * 0.994 - soft_knee
        d = soft_knee + soft_cap * (1.0 - math.exp(-excess / max(1e-4, soft_cap * 1.4)))
    else:
        d = raw_dist
    d = clamp(d, min_d, max_raw * 0.995)

    cos_a = clamp((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0)
    a_off = cos_a * l1
    h = math.sqrt(max(0.0, l1 * l1 - a_off * a_off))
    perp = np.array([-e[1], e[0]], dtype=float)

    mid = root + e * a_off + perp * (bend_sign * h)
    end = root + e * d
    return mid, end


@dataclass
class VerletRibbon:
    """Position-Based Dynamics (PBD) chain for headband tails, hair locks & cloth."""

    n_nodes: int
    seg_len: float
    damping: float = 0.88
    gravity: float = 0.42
    stiffness_iters: int = 5

    def __post_init__(self) -> None:
        self.pos = np.zeros((self.n_nodes, 2), dtype=float)
        self.prev = np.zeros((self.n_nodes, 2), dtype=float)
        self.initialized = False

    def reset(self, anchor: Sequence[float], init_dir: Sequence[float] = (-1.0, 0.15)) -> None:
        a = np.asarray(anchor, dtype=float)
        d = np.asarray(init_dir, dtype=float)
        norm = float(np.linalg.norm(d))
        if norm > 1e-6:
            d /= norm
        for i in range(self.n_nodes):
            p = a + d * (i * self.seg_len)
            self.pos[i] = p
            self.prev[i] = p
        self.initialized = True

    def step(
        self,
        anchor: Sequence[float],
        wind_vec: Sequence[float],
        updraft: float = 0.0,
        flutter_amp: float = 0.0,
        time_s: float = 0.0,
        seed: float = 0.0,
    ) -> np.ndarray:
        a = np.asarray(anchor, dtype=float)
        if not self.initialized:
            self.reset(a)

        vel = (self.pos - self.prev) * self.damping
        self.prev[:] = self.pos
        w = np.asarray(wind_vec, dtype=float)

        for i in range(1, self.n_nodes):
            wave = math.sin(time_s * 17.5 - i * 0.95 + seed) * flutter_amp
            accel = np.array(
                [
                    w[0] * (0.45 + 0.18 * i) + wave * 0.35,
                    w[1] + self.gravity - updraft * (0.35 + 0.2 * i) + wave,
                ],
                dtype=float,
            )
            self.pos[i] = self.pos[i] + vel[i] + accel

        self.pos[0] = a
        for _ in range(self.stiffness_iters):
            self.pos[0] = a
            for i in range(self.n_nodes - 1):
                p0 = self.pos[i]
                p1 = self.pos[i + 1]
                delta = p1 - p0
                dist = float(np.linalg.norm(delta))
                if dist < 1e-5:
                    continue
                err = (dist - self.seg_len) / dist
                if i == 0:
                    self.pos[i + 1] -= delta * err
                else:
                    self.pos[i] += delta * (0.42 * err)
                    self.pos[i + 1] -= delta * (0.58 * err)
        return self.pos.copy()


def spring_filter_series(target: np.ndarray, stiffness: float = 0.22, damping: float = 0.68) -> np.ndarray:
    """Critically tunable 2nd-order discrete spring lag across a precomputed timeline."""
    out = np.zeros_like(target, dtype=float)
    x = float(target[0])
    v = 0.0
    for idx, g in enumerate(target):
        v = v * damping + stiffness * (float(g) - x)
        x += v
        out[idx] = x
    return out


class DebrisField:
    """Deterministic PBD floating pebbles, energy sparks & ground dust clouds."""

    def __init__(self, count: int = 48, seed: int = 19) -> None:
        rng = np.random.default_rng(seed)
        self.count = count
        self.base_x = rng.uniform(-340.0, 340.0, count)
        self.base_z = rng.uniform(-160.0, 220.0, count)
        self.size = rng.uniform(5.0, 19.0, count)
        self.rot_speed = rng.uniform(-6.5, 6.5, count)
        self.phase = rng.uniform(0.0, math.tau, count)
        self.radial_x = rng.uniform(-1.0, 1.0, count)
        self.radial_y = rng.uniform(-1.1, -0.2, count)
        self.color_idx = rng.integers(0, 3, count)

    def sample(self, t: float, levitate: float, blast: float, burst_age: float) -> list[dict]:
        """Compute particle states at time t given levitation [0..1] and radial burst."""
        items: list[dict] = []
        for i in range(self.count):
            bx = float(self.base_x[i])
            bz = float(self.base_z[i])
            depth_scale = 1.0 / (1.0 + bz * 0.0018)
            sx = bx * depth_scale
            ground_y = 28.0 * depth_scale
            hover_h = (
                42.0 + 185.0 * ((i % 7) / 6.0) + 18.0 * math.sin(t * 4.2 + self.phase[i])
            ) * levitate
            blast_x = self.radial_x[i] * burst_age * 1150.0 * blast
            blast_y = self.radial_y[i] * burst_age * 920.0 * blast + 340.0 * (burst_age ** 2) * blast
            px = sx + blast_x
            py = ground_y - hover_h + blast_y
            vis = levitate > 0.03 or (blast > 0.02 and 0.0 <= burst_age < 1.35)
            if not vis:
                continue
            alpha = min(1.0, levitate * 2.2) if blast < 0.1 else max(0.0, 1.0 - burst_age / 1.25)
            items.append(
                {
                    "x": px,
                    "y": py,
                    "z": bz,
                    "r": float(self.size[i]) * depth_scale,
                    "rot": float(self.phase[i] + t * self.rot_speed[i]),
                    "alpha": float(alpha),
                    "ci": int(self.color_idx[i]),
                }
            )
        items.sort(key=lambda d: -d["z"])
        return items
