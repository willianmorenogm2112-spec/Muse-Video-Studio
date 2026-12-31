"""Camera Director: Meaningful narrative 2.5D camera shots, whip pans, orbital reverses & trauma shake."""
from __future__ import annotations

import math
from dataclasses import dataclass

from physics_engine import clamp, ease_out_back, smoothstep


@dataclass
class CameraState:
    frame: int
    shot_id: str
    cam_x: float        # Look target X in 1080x1920 logical world
    cam_y: float        # Look target Y
    zoom: float         # Scale multiplier around center
    roll: float         # Dutch angle tilt (deg)
    parallax_x: float   # Extra horizontal parallax drift
    parallax_y: float
    blur_dx: float      # Directional whip-blur vector X (shader UV units)
    blur_dy: float      # Directional whip-blur vector Y
    radial_blur: float  # Radial zoom-through blur strength
    chroma_ab: float    # Chromatic aberration intensity on impacts
    shake_x: float
    shake_y: float


def _damped_shake(frame: int, event_frame: int, amp: float, decay: float = 0.22) -> tuple[float, float]:
    if frame < event_frame or frame > event_frame + 28:
        return 0.0, 0.0
    dt = frame - event_frame
    env = amp * math.exp(-dt * decay)
    sx = env * math.sin(dt * 2.35)
    sy = env * math.cos(dt * 3.10) * 0.75
    return sx, sy


def evaluate_camera(frame: int, fps: float = 60.0) -> CameraState:
    """Computes continuous 2.5D camera grammar aligned with the 12s narrative cuts."""
    t_s = frame / fps
    cx, cy = 540.0, 960.0
    zoom = 1.0
    roll = 0.0
    px, py = 0.0, 0.0
    bdx, bdy = 0.0, 0.0
    rblur = 0.0
    chroma = 0.0
    shot_id = "default"

    # --- 0.00..1.18s (f=0..70): WHIP-CUT TRIPLE RIVAL BARRAGE ---
    if frame < 24:
        shot_id = "rival1_throw"
        u = frame / 24.0
        zoom = 1.18 + 0.16 * ease_out_back(min(1.0, u * 1.8), 0.9)
        cx, cy = 520.0 + 35.0 * u, 920.0 - 20.0 * u
        roll = -5.5 + 3.5 * u
        px = -40.0 * u
        if frame > 19:
            bdx = 0.032 * ((frame - 19) / 5.0)
    elif frame < 48:
        shot_id = "rival8_throw"
        u = (frame - 24) / 24.0
        zoom = 1.24 + 0.14 * smoothstep(u)
        cx, cy = 560.0 - 45.0 * u, 910.0 + 18.0 * u
        roll = 6.0 - 4.0 * u
        px = 50.0 * u
        if frame < 28:
            bdx = 0.025 * (1.0 - (frame - 24) / 4.0)
        if frame > 43:
            bdx = -0.035 * ((frame - 43) / 5.0)
    elif frame < 72:
        shot_id = "rival5_throw"
        u = (frame - 48) / 24.0
        zoom = 1.22 + 0.22 * smoothstep(u)
        cx, cy = 540.0, 930.0 - 42.0 * u
        roll = -4.5 + 7.0 * u
        px = -35.0 * u
        if frame > 66:
            rblur = 0.035 * ((frame - 66) / 6.0)

    # --- 1.20..2.02s (f=72..121): REVERSE WIDE PERSPECTIVE CONVERGENCE ---
    elif frame < 122:
        shot_id = "wide_converge"
        u = (frame - 72) / 50.0
        zoom = 1.04 + 0.26 * u
        cx, cy = 540.0, 960.0 + 25.0 * u
        roll = -3.0 + 6.0 * math.sin(u * math.pi)
        px = 28.0 * math.sin(u * math.pi)
        if frame > 115:
            rblur = 0.045 * ((frame - 115) / 7.0)
            chroma = 0.005 * ((frame - 115) / 7.0)

    # --- 2.02..2.68s (f=122..160): RIVALS MOCKING + NICO SOLO REALIZATION ---
    elif frame < 160:
        shot_id = "rivals_mock"
        u = (frame - 122) / 38.0
        zoom = 1.12 + 0.24 * smoothstep(u)
        cx, cy = 540.0, 900.0
        roll = 2.0 * math.sin(t_s * 5.0)
        px = -24.0 * u
        if frame > 155:
            bdx = 0.038 * ((frame - 155) / 5.0)

    # --- 2.68..3.58s (f=160..215): OVER-THE-SHOULDER REVERSE 2.5D ---
    elif frame < 215:
        shot_id = "over_shoulder"
        u = (frame - 160) / 55.0
        zoom = 1.08 + 0.14 * smoothstep(u)
        cx, cy = 540.0, 940.0
        roll = -3.5 * math.cos(u * math.pi * 0.5)
        px = -38.0 * u
        if frame < 165:
            bdx = 0.025 * (1.0 - (frame - 160) / 5.0)

    # --- 3.58..4.78s (f=215..287): ORBITAL PUSH-IN -> TIME SUSPENDS ---
    elif frame < 287:
        shot_id = "time_slow_push"
        u = (frame - 215) / 72.0
        zoom = 1.32 + 0.65 * smoothstep(u)
        cx, cy = 540.0, 880.0 - 95.0 * smoothstep(u)
        roll = 4.5 * (1.0 - u)
        px = 18.0 * (1.0 - u)

    # --- 4.78..5.86s (f=287..351): EXTREME EYE MACRO CLOSEUP ---
    elif frame < 352:
        shot_id = "eye_macro"
        u = (frame - 287) / 65.0
        zoom = 1.0 + 0.18 * smoothstep(u)
        cx, cy = 540.0, 960.0
        roll = -6.0 + 4.0 * u
        chroma = 0.004 * smoothstep(frame, 336, 351)

    # --- 5.86..7.38s (f=352..443): B&W IMPACT -> ULTRA INSTINCT AWAKENING ---
    elif frame < 444:
        shot_id = "awakening"
        u = (frame - 352) / 92.0
        if frame < 355:
            zoom = 1.42
            roll = -5.0
            chroma = 0.015
        else:
            # Blast punch out then subtle hero low-angle push in
            punch_out = 1.65 - 0.57 * ease_out_back(clamp((frame - 355) / 26.0, 0.0, 1.0), 0.7)
            zoom = punch_out + 0.12 * smoothstep(frame, 390, 443)
            cy = 960.0 - 40.0 * math.sin(u * math.pi)
            roll = -4.0 * math.exp(-(frame - 355) * 0.09) + 2.2 * math.sin(t_s * 6.0)
            rblur = 0.032 * max(0.0, 1.0 - (frame - 355) / 14.0)
            chroma = 0.012 * max(0.0, 1.0 - (frame - 355) / 16.0)

    # --- 7.38..9.84s (f=444..590): 5 DISTINCT DODGE FRAMINGS ---
    elif frame < 476:
        shot_id = "dodge1_cam"
        u = (frame - 444) / 32.0
        zoom = 1.24 + 0.10 * math.sin(u * math.pi)
        cx, cy = 540.0 - 70.0 * math.sin(u * math.pi), 930.0
        roll = -7.5 * math.sin(u * math.pi)
        bdx = -0.016 * math.sin(u * math.pi)
        chroma = 0.005 * max(0.0, 1.0 - abs(frame - 465) / 5.0)
    elif frame < 505:
        shot_id = "dodge2_cam_low"
        u = (frame - 476) / 29.0
        zoom = 1.32 + 0.14 * smoothstep(u)
        cx, cy = 540.0 + 35.0 * u, 1020.0  # Low ground angle looking up under flying ball!
        roll = 6.5
        chroma = 0.006 * max(0.0, 1.0 - abs(frame - 492) / 5.0)
    elif frame < 543:
        shot_id = "dodge3_cam_aerial"
        u = (frame - 505) / 38.0
        zoom = 1.06 + 0.12 * math.sin(u * math.pi)
        cx, cy = 540.0, 810.0  # Follow upward mid-air flip!
        roll = 12.0 * math.sin(u * math.pi)
        bdy = 0.018 * math.sin(u * math.pi)
        chroma = 0.006 * max(0.0, 1.0 - abs(frame - 523) / 6.0)
    elif frame < 573:
        shot_id = "dodge4_cam_slide"
        u = (frame - 543) / 30.0
        zoom = 1.28
        cx, cy = 570.0 + 40.0 * u, 995.0
        roll = -9.0
        bdx = 0.020 * math.sin(u * math.pi)
        chroma = 0.006 * max(0.0, 1.0 - abs(frame - 557) / 5.0)
    elif frame < 599:
        shot_id = "dodge5_cam_ghost"
        u = (frame - 573) / 26.0
        zoom = 1.42 + 0.18 * math.sin(u * math.pi)
        cx, cy = 510.0, 910.0
        roll = 4.5
        rblur = 0.018 * math.sin(u * math.pi)
        chroma = 0.005 * max(0.0, 1.0 - abs(frame - 592) / 5.0)

    # --- 9.98..12.00s (f=599..719): HERO LANDING & CONFIDENT LOOP PUSH ---
    else:
        shot_id = "hero_recovery"
        u = (frame - 599) / 120.0
        zoom = 1.18 + 0.34 * smoothstep(u)
        cx, cy = 540.0, 920.0 - 55.0 * smoothstep(u)
        roll = 2.0 * (1.0 - u)

    # Accumulate impact shakes cleanly across action hits
    sx = sy = 0.0
    for ev_f, amp in [
        (18, 8.0), (42, 8.0), (66, 9.0),
        (104, 14.0), (355, 34.0),
        (402, 12.0), (465, 13.0), (492, 14.0), (523, 12.0), (557, 15.0), (592, 10.0), (620, 11.0),
    ]:
        dx_s, dy_s = _damped_shake(frame, ev_f, amp)
        sx += dx_s
        sy += dy_s

    # Gentle organic handheld float so camera never goes mathematically dead
    hand_x = 4.0 * math.sin(t_s * 1.9)
    hand_y = 3.5 * math.cos(t_s * 1.4)

    return CameraState(
        frame=frame,
        shot_id=shot_id,
        cam_x=cx + hand_x,
        cam_y=cy + hand_y,
        zoom=zoom,
        roll=roll,
        parallax_x=px + hand_x * 1.4,
        parallax_y=py + hand_y * 1.4,
        blur_dx=bdx,
        blur_dy=bdy,
        radial_blur=rblur,
        chroma_ab=chroma,
        shake_x=sx,
        shake_y=sy,
    )
