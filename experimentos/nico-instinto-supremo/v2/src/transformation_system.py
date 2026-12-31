"""Transformation System: Progressive UI awakening state machine & atmosphere curves."""
from __future__ import annotations

import math
from dataclasses import dataclass

from physics_engine import clamp, ease_out_back, smoothstep


@dataclass
class TransformationState:
    frame: int
    t_s: float
    time_scale: float          # 1.0 normal, ~0.12 time suspension in 4..5.8s
    ambient_dim: float         # 0..1 darkening sky/court under tension
    levitate: float            # 0..1 pebble levitation
    eye_reflect: float         # 0..1 dodgeballs reflected inside iris
    is_bnw_impact: bool        # true during sakuga B&W impact frames
    bnw_invert: bool           # alternating black/white impact toggle
    burst_flash: float         # 0..1 white/cyan initial blast overlay
    aura_power: float          # 0..1 volumetric energy aura intensity
    hair_ui: float             # 0..1 progressive silver-cyan hair morph
    eye_ui: float              # 0..1 eye glow shift
    rim_strength: float        # 0..1 blue rim light along silhouette
    spectral_alpha: float      # 0..1 looming spectral UI aura silhouette
    ground_crack: float        # 0..1 progressive floor fracture radius
    blast_age: float           # seconds since main blast (f=355)
    crowd_shock: float         # 0..1 wind shock hitting spectators
    air_distort: float         # 0..1 GLSL refraction strength
    updraft: float             # vertical wind driving Verlet hair/ribbons


def evaluate_transformation(frame: int, fps: float = 60.0) -> TransformationState:
    """Evaluates continuous progressive Ultra Instinct state at 60 Hz frame index."""
    t_s = frame / fps

    # Time slow right as eyes close & focus locks (frames 215..351)
    slow_in = smoothstep(frame, 210, 260)
    slow_out = 1.0 - smoothstep(frame, 350, 360)
    time_scale = 1.0 - 0.85 * (slow_in * slow_out)

    # Ambient sky/court mood transition: cools into eclipse -> electric indigo UI realm
    dim_in = smoothstep(frame, 210, 290)
    dim_out = 1.0 - smoothstep(frame, 610, 675) * 0.45
    ambient_dim = clamp(dim_in * dim_out, 0.0, 0.92)

    # Levitating court pebbles before & at ignition
    lev_up = smoothstep(frame, 245, 345)
    lev_drop = 1.0 - smoothstep(frame, 354, 368)
    levitate = clamp(lev_up * lev_drop, 0.0, 1.0)

    # Iris dodgeball reflection during macro eye (295..351)
    eye_reflect = smoothstep(frame, 305, 346) if 286 <= frame < 352 else 0.0

    # Pure Black & White anime Sakuga Impact Frames (352..354, plus brief frame 464/522 micro-flash)
    is_bnw = frame in (352, 353, 354)
    bnw_inv = (frame == 353)

    # Main explosion flash & blast age (starts at f=355 = 5.917s)
    blast_age = max(0.0, (frame - 355) / fps) if frame >= 355 else -1.0
    burst_flash = max(0.0, 1.0 - (frame - 355) / 14.0) if 355 <= frame < 370 else 0.0

    # Progressive Ultra Instinct power morph (smooth eruption across 355..405)
    aura_in = smoothstep(frame, 355, 378)
    aura_tail = 1.0 - 0.32 * smoothstep(frame, 635, 710)
    aura_power = clamp(aura_in * aura_tail, 0.0, 1.0)

    # Hair starts flickering silver at 355 and locks fully silver-white by 405
    hair_ui = smoothstep(frame, 355, 405)
    eye_ui = smoothstep(frame, 318, 365)
    rim_strength = clamp(smoothstep(frame, 285, 365) * aura_tail, 0.0, 1.0)

    # Towering spectral UI silhouette appearing behind Nico right after blast (362..442)
    spec_in = smoothstep(frame, 360, 380)
    spec_out = 1.0 - smoothstep(frame, 420, 446)
    spectral_alpha = clamp(spec_in * spec_out, 0.0, 1.0)

    # Floor fractures radiate outward explosively at 355..385
    ground_crack = clamp(ease_out_back(clamp((frame - 355) / 26.0, 0.0, 1.0), 1.1) if frame >= 355 else 0.0, 0.0, 1.0)

    # Crowd blasted by radial energy shockwave at 356..430
    crowd_shock = smoothstep(frame, 356, 372) * (1.0 - smoothstep(frame, 425, 470))

    # GLSL air distortion highest during focus-ignition and energy eruption
    air_distort = clamp(
        0.35 * smoothstep(frame, 250, 345) * (1.0 - smoothstep(frame, 352, 365))
        + 0.95 * smoothstep(frame, 355, 370) * (1.0 - smoothstep(frame, 425, 470))
        + 0.28 * aura_power,
        0.0,
        1.0,
    )

    # Verlet updraft force lifting hair & headband tails
    updraft = (
        0.45 * smoothstep(frame, 255, 345)
        + 2.4 * smoothstep(frame, 355, 374) * (1.0 - 0.55 * smoothstep(frame, 415, 460))
        + 0.55 * smoothstep(frame, 445, 600)
    )

    return TransformationState(
        frame=frame,
        t_s=t_s,
        time_scale=time_scale,
        ambient_dim=ambient_dim,
        levitate=levitate,
        eye_reflect=eye_reflect,
        is_bnw_impact=is_bnw,
        bnw_invert=bnw_inv,
        burst_flash=burst_flash,
        aura_power=aura_power,
        hair_ui=hair_ui,
        eye_ui=eye_ui,
        rim_strength=rim_strength,
        spectral_alpha=spectral_alpha,
        ground_crack=ground_crack,
        blast_age=blast_age,
        crowd_shock=crowd_shock,
        air_distort=air_distort,
        updraft=updraft,
    )
