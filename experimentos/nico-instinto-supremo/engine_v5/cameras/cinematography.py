"""Cinematography V5: Reusable anime shot library, camera inertia, impact-driven shake & 10-stage transformation arc."""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, Tuple

from engine_v5.core.math_utils import PROFILER, clamp, pulse, smootherstep

SHOT_PRESETS: Dict[str, Dict[str, float]] = {
    "extreme_close_up": {"zoom": 3.10, "y": 810.0, "roll": 0.0,  "dof": 0.35},
    "close_up":         {"zoom": 2.45, "y": 825.0, "roll": 0.0,  "dof": 0.25},
    "medium":           {"zoom": 1.65, "y": 885.0, "roll": 0.0,  "dof": 0.12},
    "american":         {"zoom": 1.38, "y": 935.0, "roll": 0.0,  "dof": 0.08},
    "wide":             {"zoom": 1.12, "y": 970.0, "roll": 0.0,  "dof": 0.00},
    "low_angle":        {"zoom": 1.48, "y": 1030.0,"roll": -2.5, "dof": 0.14},
    "high_angle":       {"zoom": 1.32, "y": 860.0, "roll": 2.0,  "dof": 0.10},
    "dutch":            {"zoom": 1.55, "y": 910.0, "roll": -9.5, "dof": 0.15},
    "overhead":         {"zoom": 1.00, "y": 940.0, "roll": 0.0,  "dof": 0.05},
    "pov":              {"zoom": 1.75, "y": 920.0, "roll": 0.0,  "dof": 0.20},
    "over_the_shoulder":{"zoom": 1.30, "y": 965.0, "roll": 0.0,  "dof": 0.18},
    "tracking":         {"zoom": 1.42, "y": 940.0, "roll": 0.0,  "dof": 0.10},
    "dolly_in":         {"zoom": 1.80, "y": 880.0, "roll": 0.0,  "dof": 0.16},
    "dolly_out":        {"zoom": 1.18, "y": 960.0, "roll": 0.0,  "dof": 0.05},
    "dolly_zoom":       {"zoom": 2.10, "y": 850.0, "roll": -3.0, "dof": 0.22},
    "whip_pan":         {"zoom": 1.50, "y": 920.0, "roll": 5.0,  "dof": 0.12},
    "crash_zoom":       {"zoom": 2.65, "y": 830.0, "roll": -4.5, "dof": 0.28},
    "orbit":            {"zoom": 1.52, "y": 910.0, "roll": 0.0,  "dof": 0.14},
    "ball_follow":      {"zoom": 1.45, "y": 940.0, "roll": 4.0,  "dof": 0.15},
    "ground_skim":      {"zoom": 2.85, "y": 1350.0,"roll": -2.0, "dof": 0.30},
    "high_speed_side":  {"zoom": 1.40, "y": 930.0, "roll": -6.0, "dof": 0.18},
}


@dataclass
class TransformationStageV5:
    """10-stage anime transformation progression (29.0s -> 38.0s)."""
    t_s: float
    atmosphere_dim: float     # Stage 1: sky & court darken dramatically
    sound_hush: float         # Stage 2: ambient drop / silence anticipation
    wind_updraft: float       # Stage 3: hair & scarf lift
    debris_levitate: float    # Stage 4: pebbles tremble and lift off court
    eye_silver: float         # Stage 5: iris shifts to silver Ultra Instinct
    aura_seed: float          # Stage 6: initial inner energy wisps
    energy_compress: float    # Stage 7: brief implosion before blast
    blast_burst: float        # Stage 8: controlled shockwave & impact frames
    aura_power: float         # Stage 9-10: full stabilized multi-layer UI aura
    ground_crack: float       # Progressive court fracture crater
    spectral_alpha: float     # Towering UI silhouette at reveal climax
    impact_bnw: bool          # Sakuga high-contrast B&W impact frame
    impact_bnw_inv: bool      # Inverted sakuga impact frame


def evaluate_transformation_v5(t_s: float) -> TransformationStageV5:
    """Evaluates the 10-stage cinematic Ultra Instinct transformation for episode 01."""
    with PROFILER.track("cinema.transformation_v5"):
        # Opening hook (0..1.32s) already starts in stabilized UI mode
        if t_s < 1.32:
            return TransformationStageV5(
                t_s=t_s, atmosphere_dim=0.88, sound_hush=0.0, wind_updraft=0.85,
                debris_levitate=0.0, eye_silver=1.0, aura_seed=1.0, energy_compress=0.0,
                blast_burst=0.0, aura_power=0.95, ground_crack=0.45, spectral_alpha=0.0,
                impact_bnw=False, impact_bnw_inv=False,
            )

        # Stage 1: Atmosphere dims as five balls surround Nico (25.0 -> 30.5s)
        atmo = smootherstep(t_s, 25.2, 30.2) * (1.0 - 0.14 * smootherstep(t_s, 44.2, 46.5))
        if t_s < 25.0:
            atmo = 0.0
        elif t_s > 44.5:
            atmo = 0.28 * (1.0 - smootherstep(t_s, 44.5, 50.0))

        # Stage 2: Sound hush / heartbeat tension (28.8 -> 34.0s)
        hush = smootherstep(t_s, 28.8, 30.0) * (1.0 - smootherstep(t_s, 33.8, 35.4))

        # Stage 3: Hair & cloth updraft starts building (30.5 -> 36.8s)
        updraft = 0.35 * smootherstep(t_s, 30.2, 34.5) + 0.85 * smootherstep(t_s, 35.4, 36.6)
        if t_s > 44.2:
            updraft *= (1.0 - 0.65 * smootherstep(t_s, 44.2, 47.0))

        # Stage 4: Small court pebbles levitate (28.0 -> 35.6s)
        debris_lev = smootherstep(t_s, 27.8, 30.5) * (1.0 - smootherstep(t_s, 35.5, 36.2))

        # Stage 5: Eyes shift silver in macro shot (33.8 -> 35.0s)
        eye_silver = smootherstep(t_s, 33.6, 34.8)

        # Stage 6: Initial aura wisp formation (34.8 -> 35.6s)
        aura_seed = smootherstep(t_s, 34.8, 35.65)

        # Stage 7: Brief energy compression right before detonation (35.35 -> 35.68s)
        compress = pulse(t_s, 35.50, 0.20)

        # Stage 8: Controlled explosion / shockwave burst (35.58 -> 36.95s)
        blast = pulse(t_s, 36.15, 0.68)

        # Stage 9-10: Reveal & stabilized UI aura (35.55 -> 44.2s, soft trail afterwards)
        aura = smootherstep(t_s, 35.52, 36.62)
        if t_s >= 44.2:
            aura *= (1.0 - 0.62 * smootherstep(t_s, 44.2, 45.8))

        # Progressive ground fracture crater at awakening blast
        crack = smootherstep(t_s, 35.62, 36.45) * (1.0 - smootherstep(t_s, 44.2, 46.0))

        # Looming spectral UI silhouette right at reveal peak (35.75 -> 37.15s)
        spectral = pulse(t_s, 36.45, 0.72)

        # Sakuga B&W Impact Frames (2 frames at 60fps = 0.033s each on peak hits!)
        f_idx = round(t_s * 60.0)
        # Peak explosion frames around 35.58s (frame 2135) & 36.55s (frame 2193)
        impact_bnw = f_idx in (2135, 2136, 2193, 2194)
        impact_bnw_inv = f_idx in (2136, 2194)

        return TransformationStageV5(
            t_s=t_s,
            atmosphere_dim=atmo,
            sound_hush=hush,
            wind_updraft=updraft,
            debris_levitate=debris_lev,
            eye_silver=eye_silver,
            aura_seed=aura_seed,
            energy_compress=compress,
            blast_burst=blast,
            aura_power=aura,
            ground_crack=crack,
            spectral_alpha=spectral,
            impact_bnw=impact_bnw,
            impact_bnw_inv=impact_bnw_inv,
        )


@dataclass
class CameraRigState:
    zoom: float
    x: float
    y: float
    roll: float
    shake_x: float
    shake_y: float
    blur_vec: Tuple[float, float]
    radial_blur: float
    chroma: float
    dof_amt: float


class CameraRigV5:
    """Stateful cinematographic camera with inertia damping, impact-based shake, and velocity motion blur."""

    IMPACT_EVENTS = (
        (0.34, 10.0), (1.06, 11.0), (13.35, 13.0), (20.62, 16.0), (21.63, 12.0),
        (34.14, 9.0), (35.58, 22.0), (36.55, 20.0),
        (39.83, 12.0), (40.48, 13.0), (41.26, 15.0), (41.97, 13.0), (42.54, 14.0),
        (54.50, 14.0),
    )

    def __init__(self) -> None:
        self.prev_x: float | None = None
        self.prev_y: float | None = None
        self.prev_z: float | None = None
        self.prev_frame: int | None = None

    def reset(self) -> None:
        self.prev_x = self.prev_y = self.prev_z = None
        self.prev_frame = None

    def evaluate(
        self,
        t_s: float,
        zoom: float,
        x: float = 540.0,
        y: float = 960.0,
        roll: float = 0.0,
        is_cut: bool = False,
        dof_hint: float = 0.0,
    ) -> CameraRigState:
        with PROFILER.track("cinema.camera_v5"):
            frame = round(t_s * 60.0)
            continuous = (not is_cut) and (self.prev_frame is not None) and (self.prev_frame + 1 == frame)

            # Subtle damped inertia on camera pans/zooms (prevents robotic linear velocity)
            if continuous and self.prev_x is not None and abs(x - self.prev_x) < 180.0 and abs(zoom - self.prev_z) < 0.55:
                x = self.prev_x + (x - self.prev_x) * 0.82
                y = self.prev_y + (y - self.prev_y) * 0.82
                zoom = self.prev_z + (zoom - self.prev_z) * 0.84

            vx = (x - self.prev_x) if (continuous and self.prev_x is not None) else 0.0
            vy = (y - self.prev_y) if (continuous and self.prev_y is not None) else 0.0
            vz = (zoom - self.prev_z) if (continuous and self.prev_z is not None) else 0.0

            # Impact-driven spring camera shake + chromatic aberration kick
            sx_tot = 0.0
            sy_tot = 0.0
            chroma_tot = 0.0
            for hit_t, amp in self.IMPACT_EVENTS:
                dt = t_s - hit_t
                if 0.0 <= dt < 0.28:
                    decay = math.exp(-dt * 14.5)
                    sx_tot += amp * decay * math.sin(dt * 115.0 + hit_t * 7.0)
                    sy_tot += amp * decay * math.cos(dt * 98.0 + hit_t * 5.0)
                    chroma_tot = max(chroma_tot, (amp / 22.0) * 0.0065 * math.exp(-dt * 18.0))

            # Velocity-proportional directional & radial motion blur (clamped so character stays crisp)
            blur_x = clamp(vx / 1080.0 * 0.35, -0.016, 0.016)
            blur_y = clamp(vy / 1920.0 * 0.35, -0.016, 0.016)
            radial_b = clamp(abs(vz) * 0.12, 0.0, 0.022)

            self.prev_x, self.prev_y, self.prev_z = x, y, zoom
            self.prev_frame = frame

            return CameraRigState(
                zoom=zoom, x=x, y=y, roll=roll,
                shake_x=sx_tot, shake_y=sy_tot,
                blur_vec=(blur_x, blur_y),
                radial_blur=radial_b,
                chroma=chroma_tot,
                dof_amt=clamp(dof_hint, 0.0, 0.45),
            )
