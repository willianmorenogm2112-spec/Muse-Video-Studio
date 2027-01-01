"""NICO ENGINE V5.7 — Episode 02 Full 48s ('Sempre no Mesmo Lugar') with Visemes, Sprint Locomotion, Back-View Twist,
Living Sunset Environment, Camera Pitch, Rule-of-Thirds, Insert Shots, Whip-Pans & GPU Speedlines.
"""
from __future__ import annotations

import subprocess as sp
import sys
import time
from functools import lru_cache
from math import cos, exp, pi, sin
from pathlib import Path

import numpy as np
import skia
from scipy.io.wavfile import read as wav_read

EP2_DIR = Path(__file__).resolve().parent
EXP_DIR = EP2_DIR.parent
sys.path.insert(0, str(EXP_DIR))
sys.path.insert(0, str(EXP_DIR / "v2" / "src"))

from atuacao import piscar
from cortes import painel
from story_director import InstintoSupremoV2Director, draw_foreground_parallax, make_paint

from engine_v5.animation.acting57 import act
from engine_v5.animation.motion_library import apply_motion_primitive, sakuga_snap
from engine_v5.cameras.cinematography import CameraRigV5
from engine_v5.character.nico_v5 import NicoCharacterV5
from engine_v5.character.rivals_v5 import draw_rival_player_v5
from engine_v5.core.colors import GOLD_ACCENT, WHITE
from engine_v5.core.lineart import draw_oval
from engine_v5.core.math_utils import clamp, smootherstep
from engine_v5.environments.court_v5 import (
    draw_anime_sunset_sky_v5,
    draw_fence_and_crowd_v5,
    draw_living_environment_v5,
    draw_multisport_court_v5,
)
from engine_v5.facial_animation.face_v5 import draw_eye_macro_v5
from engine_v5.facial_animation.lipsync_v5 import compute_viseme_track
from engine_v5.hands.hand_library import draw_hand_v5
from engine_v5.vfx.effects_v5 import draw_ground_shockwave_v5
from engine_v5.vfx.gpu_compositor import GLCompositorV5
from engine_v5.vfx.teleport_v5 import (
    draw_golden_aura_v5,
    draw_overhead_teleport_pattern_v5,
    draw_superspeed_trails_v5,
    draw_teleport_flash_v5,
)

TOTAL_S = 48.0
TOTAL_FRAMES = int(TOTAL_S * 60)

D = InstintoSupremoV2Director(EXP_DIR / "v2" / "assets" / "audio")
NICO = NicoCharacterV5(scale=1.42)
CAM = CameraRigV5()
_GPU: GLCompositorV5 | None = None

sr, v_raw = wav_read(str(EP2_DIR / "voz.wav"))
VOZ_OPEN, VOZ_VISEME = compute_viseme_track(v_raw, sr, fps=60)


def fala(t: float) -> tuple[float, str]:
    idx = min(round(t * 60), len(VOZ_OPEN) - 1)
    return float(VOZ_OPEN[idx]), VOZ_VISEME[idx]


SUBS = [
    (float(a), b.upper())
    for a, b in (
        l.split(" ", 1)
        for l in (EP2_DIR / "falas.txt").read_text(encoding="utf-8-sig").splitlines()
    )
]

CUT_TIMES = {
    0.45, 0.85, 2.05, 3.25, 6.30, 9.35, 11.75, 13.75, 17.30,
    22.45, 24.45, 31.25, 31.72, 33.15, 34.75, 36.20, 38.05, 39.35, 40.20, 44.75,
}


def get_gpu() -> GLCompositorV5:
    global _GPU
    if _GPU is None:
        _GPU = GLCompositorV5(720, 1280)
    return _GPU


@lru_cache(maxsize=8)
def bg_sunset(dim_b: int, wind_b: int, hor_b: int):
    d = dim_b / 4.0
    w = wind_b / 2.0
    hor = 835.0 + hor_b * 75.0
    s = skia.Surface(1440, 1920)
    c = s.getCanvas()
    c.clear(0xFF14122E)
    c.translate(180, 0)
    draw_anime_sunset_sky_v5(c, 1080, 1920, hor, 1.0, d, GOLD_ACCENT, 0.0, 0.0, wind=w)
    return s.makeImageSnapshot()


@lru_cache(maxsize=64)
def bg_fence(dim_b: int, frame: int, shock_b: int):
    d = dim_b / 4.0
    sh = shock_b / 2.0
    s = skia.Surface(1440, 480)
    c = s.getCanvas()
    c.clear(0)
    c.translate(180, -500)
    draw_fence_and_crowd_v5(c, 1080, 835.0, 0.43 - 0.39 * cos(frame * pi / 30), d, sh, 0.0, 0.0)
    return s.makeImageSnapshot()


def draw_court(
    c: skia.Canvas,
    t: float,
    z: float,
    x: float,
    y: float,
    dim: float,
    ep: float = 0.0,
    ix: float = 540.0,
    scorch: tuple = (),
    cam_pitch: float = 0.0,
) -> None:
    """Renders 4-layer parallax sunset schoolyard with true vertical camera pitch & live moving wind/leaves."""
    db = int(round(clamp(dim, 0.0, 1.0) * 4))
    wb = int(round(clamp(ep, 0.0, 1.0) * 2))
    hb = int(round(clamp(cam_pitch, -1.0, 1.0) * 2))  # +pitch = contra-plongee (horizon lowers!)
    hor = 835.0 + hb * 75.0
    c.save()
    c.translate(540 + (x - 540) * 0.45, hor + (y - 960) * 0.09)
    k = 1.0 - 0.19 * (1.0 - 1.0 / max(0.5, z))
    c.scale(k, k)
    c.drawImage(bg_sunset(db, wb, hb), -720, -hor)
    c.restore()
    c.drawImage(bg_fence(db, abs(round(t * 30) % 60 - 30), wb), -180 + (x - 540) * 0.25, 500 + hb * 75)
    draw_multisport_court_v5(c, 1080, 1920, hor, 1405.0, dim, ep, GOLD_ACCENT, ix, scorch)
    draw_living_environment_v5(c, 1080, 1920, hor, t, dim, wind=0.25 + ep * 0.8, par_x=x - 540.0)


def draw_label(c: skia.Canvas, txt: str, y: float, size: float, color: int) -> None:
    fn = D._font(size)
    fn.setSize(min(size, size * 936 / max(1, fn.measureText(txt))))
    x = 540 - fn.measureText(txt) / 2
    for w, col, dy in ((21, 0x0C0A25, 6), (15, 0x0C0A25, 0), (0, color, 0)):
        c.drawString(txt, x, y + dy, fn, make_paint(col, w))


def render_frame(i: int, use_gpu: bool = True) -> bytes:
    t = i / 60.0
    is_cut = any(abs(t - ct) < 0.017 for ct in CUT_TIMES)

    s = skia.Surface(720, 1280)
    c = s.getCanvas()
    c.scale(2.0 / 3.0, 2.0 / 3.0)

    flash_val = 0.0
    bnw = i in (51, 52, 903, 904, 2232, 2361, 2362)
    bnw_inv = i in (52, 904, 2362)
    ui_grade = 0.0
    speedlines_gpu = 0.0
    speed_col_gpu = (1.0, 0.88, 0.35)
    whip_blur = (0.0, 0.0)
    cam_state = None
    eye_blink = piscar(t, [4.2, 7.1, 12.2, 23.1, 33.6, 41.2, 43.8])
    m_open, m_vis = fala(t)

    def set_cam(z: float, x: float = 540.0, y: float = 960.0, r: float = 0.0, dof: float = 0.12, dim: float = 0.0, ep: float = 0.0, ix: float = 540.0, scorch: tuple = (), pitch: float = 0.0):
        nonlocal cam_state
        cam_state = CAM.evaluate(t, z, x, y, r, is_cut=is_cut, dof_hint=dof)
        c.translate(540.0 + cam_state.shake_x, 960.0 + cam_state.shake_y)
        c.rotate(cam_state.roll)
        c.scale(cam_state.zoom, cam_state.zoom)
        c.translate(-cam_state.x, -cam_state.y)
        draw_court(c, t, cam_state.zoom, cam_state.x, cam_state.y, dim, ep, ix, scorch, cam_pitch=pitch)

    c.save()
    c.clear(0xFF14122E)

    # --- ACT 1: EXPLOSIVE HOOK (0.00 -> 3.25s) ---
    if t < 0.45:
        u = sakuga_snap(t / 0.45, hold_in=0.14, overshoot=1.08)
        ui_grade = 0.35
        speedlines_gpu = 0.85
        speed_col_gpu = (0.35, 1.0, 0.68)
        set_cam(2.15 + 0.40 * u, 575, 910, -7.0, dof=0.26, dim=0.35, ep=0.4, pitch=0.4)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "focused"
        ps["head_yaw"] = -28.0
        ph = NICO.step_physics((620.0, 1405.0), ps, t, 3.0, 2.0)
        NICO.draw(c, (620.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, sun_rim=0.85, t_s=t, font_fn=D._font)
        hx, hy = 290.0 + 195.0 * clamp(u, 0.0, 1.0), 985.0 - 14.0 * clamp(u, 0.0, 1.0)
        draw_superspeed_trails_v5(c, hx - 90, hy + 240, 1.0, t, 0x38FF9C, 1.0)
        c.save()
        c.translate(hx, hy)
        c.scale(2.8, 2.8)
        draw_hand_v5(c, np.array([0.0, 0.0]), np.array([62.0, -4.0]), "grab", 1.0, 0xFFCC9E, 0xD88862, rim_col=0x38FF9C, rim_amt=1.0)
        c.restore()

    elif t < 0.85:
        u = (t - 0.45) / 0.40
        ui_grade = 0.55
        speedlines_gpu = 0.90 * u
        cam_state = CAM.evaluate(t, 1.25 + 0.36 * u, 540, 960, -4.0 * u, is_cut=is_cut, dof_hint=0.22)
        draw_eye_macro_v5(c, t, 0.85, 0.25 + 0.65 * u, 1.0, 0.0, cam_state.shake_x, cam_state.shake_y, cam_state.zoom, cam_state.roll)

    elif t < 2.05:
        u = smootherstep(t, 0.85, 2.05)
        ui_grade = 0.50
        speedlines_gpu = 0.78
        if t < 0.96:
            whip_blur = (0.018, 0.0)
        set_cam(1.48 - 0.14 * u, 540, 930, 5.0 - 6.0 * u, dof=0.18, dim=0.50, ep=0.9, ix=630.0, scorch=((630.0, 1405.0),), pitch=0.35)
        draw_rival_player_v5(c, 365.0 + 95.0 * u, 1415.0, 1.56, 1, 0.95, 0.0, t, speech=m_open, viseme=m_vis)
        g_alp = int(175 * (1.0 - u))
        if g_alp > 12:
            ps_g = D.pose_eval.sample(465)
            ph_g = NICO.step_physics((640.0, 1405.0), ps_g, t, 8.0, 5.0)
            NICO.draw(c, (640.0, 1405.0), ps_g, ph_g, ui_power=0.0, eye_open=1.0, t_s=t, ghost_mode=True, ghost_alpha=g_alp, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 640.0, 1130.0, t, 0.85, GOLD_ACCENT, 0.42)
        draw_ground_shockwave_v5(c, 640.0, 1405.0, t, 0.85, GOLD_ACCENT, 0.65, 760.0)

    elif t < 3.25:
        # Over-the-shoulder reveal behind Rival #1's back!
        u = smootherstep(t, 2.05, 3.25)
        ui_grade = 0.35
        set_cam(1.56 + 0.30 * u, 585, 875 - 20 * u, -3.5 + 3.5 * u, dof=0.22, dim=0.30, ep=0.8, ix=655.0, scorch=((655.0, 1405.0),))
        draw_rival_player_v5(c, 345.0, 1465.0, 1.72, 1, 0.40, 0.0, t, back_view=True)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ps["rh_x"], ps["rh_y"], ps["rh_z"] = 135.0, 10.0, 65.0
        ph = NICO.step_physics((665.0, 1385.0), ps, t, 6.0, 3.0)
        draw_golden_aura_v5(c, 665.0, 1385.0, 0.90, t)
        NICO.draw(c, (665.0, 1385.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=m_open, viseme=m_vis, sun_rim=0.95, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 665.0, 1110.0, t, 2.05, GOLD_ACCENT, 0.34)

    # --- ACT 2: RULE & FACE-OFF (3.25 -> 9.35s) ---
    elif t < 6.30:
        u = smootherstep(t, 3.25, 6.30)
        set_cam(1.12 + 0.08 * u, 530 + 36 * u, 965, 0.0, dof=0.10, dim=0.0)
        draw_rival_player_v5(c, 310.0, 1380.0, 1.24, 1, 0.35 + 0.08 * sin(t * 3.0), 0.0, t, speech=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "confident"
        shift = smootherstep(t,3.5,4.5) - .8*smootherstep(t,5.,6.2)
        ps.update(head_yaw=-32.+35.*shift, hip_x=12.*shift, spine_lean=-6.+10.*shift,
                  lh_x=-148., lh_y=98.-56.*shift, rh_x=118., rh_y=94.-118.*shift,
                  rh_z=32., chest_yaw=-10.+15.*shift)
        apply_motion_primitive(ps, "breathing", (t * 0.45) % 1.0, 0.9)
        ph = NICO.step_physics((750.0, 1405.0), ps, t, 1.2, 1.5)
        NICO.draw(c, (750.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, sun_rim=0.50, t_s=t, font_fn=D._font)

    elif t < 9.35:
        u = smootherstep(t, 6.30, 9.35)
        set_cam(2.25 + 0.35 * u, 580, 880, -3.0, dof=0.25, dim=0.10)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "determined"
        apply_motion_primitive(ps, "breathing", (t * 0.5) % 1.0, 0.8)
        touch = smootherstep(t,7.43,7.72) - smootherstep(t,8.65,9.12)
        ps.update(lh_x=-92.,lh_y=148.,lh_z=20.,rh_x=134.,rh_y=86.,rh_z=34.,
                  spine_lean=5.*touch,head_yaw=-28.*touch,head_pitch=9.*touch)
        ph = NICO.step_physics((610.0, 1405.0), ps, t, 1.5, 1.5)
        anchors = NICO.draw(c, (610.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, sun_rim=0.55, t_s=t, font_fn=D._font)
        if t > 7.35:
            x,y = anchors["near_shoulder"] + [-8.,18.]
            c.drawCircle(float(x),float(y),46.+5.*sin(t*14.),make_paint(0xFF4258,6.,int(215*touch)))
            c.save()
            c.translate(float(x)-30.-355.*(1.-touch),float(y)+105.*(1.-touch))
            c.rotate(-15.)
            c.scale(1.62,1.62)
            c.drawLine(-260.,0.,0.,0.,make_paint(0x16102A,26.))
            c.drawLine(-260.,0.,0.,0.,make_paint(0xFFCC9E,21.))
            draw_hand_v5(c, np.array([0.,0.]), np.array([56.,0.]), "open", 1., 0xFFCC9E, 0xD88862)
            c.restore()

    # --- ACT 3: RIVAL #1 REAL SPRINT SUPER SPEED (9.35 -> 13.75s) ---
    elif t < 11.75:
        ui_grade = 0.25
        speedlines_gpu = 0.85
        speed_col_gpu = (0.30, 1.0, 0.65)
        lt = t - 9.35
        if lt < 0.80:
            rx, vx = -120.0 + 1320.0 * smootherstep(lt, 0.0, 0.76), 1.0
        elif lt < 1.60:
            rx, vx = 1200.0 - 1320.0 * smootherstep(lt, 0.80, 1.56), -1.0
        else:
            rx, vx = -120.0 + 1280.0 * smootherstep(lt, 1.60, 2.38), 1.0
        speed = sin(pi * (lt % .8) / .8) ** 2
        speedlines_gpu = .25 + .65 * speed
        whip_blur = (0.012 * vx * speed, 0.0)
        set_cam(1.28 + 0.14 * sin(lt * 3.0), 540 + (rx - 540) * 0.22, 950, -6.0 * vx, dof=0.14, dim=0.25, ep=0.4)
        draw_superspeed_trails_v5(c, rx, 1400.0, vx, t, 0x38FF9C, 1.0)
        # REAL SPRINT LOCOMOTION CYCLE (alternating legs, leaning forward, foot smears!)
        draw_rival_player_v5(c, rx, 1410.0, 1.48, 1, 0.82, 0.0, t, speech=0.0, run_phase=(rx * vx + 120.) / 131.0, facing_x=vx)
        draw_foreground_parallax(c, 1080, 1920, t, 95.0 * vx, 0.6, 0.0)

    elif t < 13.75:
        # Rule-of-thirds right framing: "Quase! Muito lento!"
        u = sakuga_snap((t - 11.75) / 2.0, 0.14, 1.12)
        set_cam(1.88 + 0.18 * clamp(u, 0.0, 1.0), 475, 860, 3.0, dof=0.20, dim=0.15)
        ps = D.pose_eval.sample(465).copy()
        spring = smootherstep(t, 12.30, 12.78)
        for key, val in D.pose_eval.sample(652).items():
            if isinstance(val, (float, int)) and key != "body_roll":
                ps[key] += (val - ps[key]) * spring
        ps["lh_x"] = -160.
        ps["lh_z"] = 20.
        ps["lh_y"] = 82 - 38 * spring
        ps["head_yaw"] += 12 * sin((t-11.75)*3.5)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ph = NICO.step_physics((580.0, 1405.0), ps, t, 3.5, 2.0)
        NICO.draw(c, (580.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, mouth_open=m_open, viseme=m_vis, sun_rim=0.60, t_s=t, font_fn=D._font)

    # --- ACT 4: GOLDEN LIGHTNING TELEPORT ACTIVATION (CONTRA-PLONGEE!) & 4 JUMPS (13.75 -> 22.45s) ---
    elif t < 17.30:
        u = smootherstep(t, 13.75, 17.30)
        ui_grade = 0.50 * smootherstep(t, 14.5, 15.6)
        speedlines_gpu = 0.88 * u
        set_cam(1.38 + 0.45 * (1.0 - smootherstep(t, 15.05, 16.5)), 540, 910, -4.0 + 4.0 * u, dof=0.18, dim=0.50 * u, ep=u, ix=540.0, pitch=0.85)
        ps = D.pose_eval.sample(352).copy()
        rise = smootherstep(t, 14.85, 15.25)
        for key, val in D.pose_eval.sample(368).items():
            if isinstance(val, (float, int)) and key != "body_roll":
                ps[key] += (val - ps[key]) * rise
        ps["jump_y"] *= 1. - smootherstep(t, 15.27, 15.82)
        ps["mood"] = "determined" if t < 15.05 else "confident"
        ps["lh_pose"], ps["rh_pose"] = "energy", "energy"
        apply_motion_primitive(ps, "transform", clamp((t - 14.4) / 2.2, 0.0, 1.0), 0.9)
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 8.0 * u, 3.0)
        draw_golden_aura_v5(c, 540.0, 1405.0, clamp((t - 14.5) / 1.0, 0.0, 1.0), t)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, sun_rim=1.0, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 540.0, 1120.0, t, 15.05, GOLD_ACCENT, 0.45)
        draw_ground_shockwave_v5(c, 540.0, 1405.0, t, 15.05, GOLD_ACCENT, 0.72, 820.0)

    elif t < 22.45:
        ui_grade = 0.45
        speedlines_gpu = 0.80
        scorch = []
        if t >= 17.45: scorch.append((240.0, 1385.0))
        if t >= 18.10: scorch.append((820.0, 1365.0))
        if t >= 18.95: scorch.append((820.0, 1190.0))
        if t >= 19.85: scorch.append((635.0, 1395.0))

        # Whip-pan motion blur on each teleport jump!
        for jt in (17.45, 18.10, 18.95, 19.85):
            if 0.0 <= t - jt < 0.12:
                whip_blur = (0.018 if jt in (17.45, 18.95) else -0.018, 0.0)

        if t < 17.45: nx, ny, pf = 760.0, 1405.0, 465
        elif t < 18.10: nx, ny, pf = 240.0, 1385.0, 492
        elif t < 18.95: nx, ny, pf = 820.0, 1365.0, 557
        elif t < 19.85: nx, ny, pf = 820.0, 1190.0, 523
        else: nx, ny, pf = 635.0, 1395.0, 652

        set_cam(1.01 + 0.10 * smootherstep(t, 17.3, 22.4), 540 + .30 * (nx - 540) if pf == 492 else 540 + .44 * (nx - 540), 745 if pf == 523 else 940, -6.5 + 12.0 * smootherstep(t, 17.5, 21.8), dof=0.14, dim=0.48, ep=0.95, ix=nx, scorch=tuple(scorch), pitch=0.35)
        draw_rival_player_v5(c, 315.0 if pf == 523 else (620.0 if pf == 492 else 405.0), 1415.0, 1.40, 1, 0.88, 0.0, t, speech=0.0, back_view=(t >= 19.85))
        age = t - max(j for j in (17.30,17.45,18.10,18.95,19.85) if j <= t)
        settle = sin(12 * age) * exp(-4 * age)
        direction = 1 if pf in (557, 652) else -1
        nx += direction * 32 * settle
        if pf == 523:
            ny -= 62 * sin(pi * age / .9)
            nx -= 34 * sin(pi * age / .9)
        ps = D.pose_eval.sample(pf).copy()
        if pf == 523:
            ps["body_roll"] += 26. * (age / .9 - .5)
        if pf == 652:
            ps = act(ps, "brag", min(1.3, age))
        ps["spine_lean"] += direction * 17 * settle
        ps["head_yaw"] -= direction * 14 * sin(5 * age)
        apply_motion_primitive(ps, "breathing", (t * .6) % 1., .65)
        ps["mood"] = "smug" if t >= 19.85 else "confident"
        ps["rh_pose"] = "point" if t >= 19.85 else "energy"
        ph = NICO.step_physics((nx, ny), ps, t, 7.5, 4.0)
        draw_golden_aura_v5(c, nx, ny, 0.54 + .41 * exp(-5 * age), t)
        NICO.draw(c, (nx, ny), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=m_open if t > 18.8 else 0.0, viseme=m_vis, sun_rim=1.0, t_s=t, font_fn=D._font)
        flash_val = max(
            draw_teleport_flash_v5(c, 240.0, 1120.0, t, 17.45),
            draw_teleport_flash_v5(c, 820.0, 1100.0, t, 18.10),
            draw_teleport_flash_v5(c, 820.0, 770.0, t, 18.95),
            draw_teleport_flash_v5(c, 635.0, 1130.0, t, 19.85),
        )
        draw_ground_shockwave_v5(c, 635.0, 1405.0, t, 19.85, GOLD_ACCENT, 0.65, 720.0)

    # --- ACT 5: RIVAL #1 SPOTS THE PATTERN + NEW MATCHING OVERHEAD VIEW (22.45 -> 31.25s) ---
    elif t < 24.45:
        u = smootherstep(t, 22.45, 24.45)
        set_cam(2.55 + 0.35 * u, 600, 790, -3.5, dof=0.28, dim=0.20)
        draw_rival_player_v5(c, 540, 1420, 1.64, 1, 0.25, 0.0, t, speech=0.0)

    elif t < 31.25:
        ui_grade = 0.25
        cam_state = CAM.evaluate(t, 1.0, 540, 960, 0.0, is_cut=is_cut, dof_hint=0.06)
        draw_overhead_teleport_pattern_v5(c, t, (t - 24.45) / 6.80)

    # --- ACT 6: INSERT SHOT BRAKE + THE TRAP & DRAMATIC SILENCE (31.25 -> 38.05s) ---
    elif t < 31.72:
        # 0.47s INSERT SHOT: Close-up on Rival #1's sneakers braking hard with court dust!
        u = smootherstep(t, 31.25, 31.72)
        set_cam(2.95 + 0.25 * u, 560, 1345, -4.0, dof=0.30, dim=0.22)
        draw_rival_player_v5(c, 540.0 + 42.0 * (1.0 - u), 1420.0, 1.54, 1, 0.15, 0.0, t, speech=0.0)
        # Braking dust puffs rising from sneakers
        for k in range(6):
            dx_p = 610.0 + k * 28.0 + u * 65.0
            dy_p = 1410.0 - u * (25.0 + k * 14.0)
            draw_oval(c, 0xFFE6C8, dx_p, dy_p, 18.0 + u * 22.0, 14.0 + u * 16.0, alpha=int(155 * (1.0 - u)))

    elif t < 33.15:
        # Contra-plongee heroic low angle: Rival #1 stops dead still and closes his eyes!
        u = smootherstep(t, 31.72, 33.15)
        set_cam(1.62 + 0.28 * u, 540, 900, 0.0, dof=0.18, dim=0.28, pitch=0.75)
        draw_rival_player_v5(c, 540, 1420, 1.54, 1, 0.15, 0.0, t, speech=0.0, eye_open=1.0 - smootherstep(t, 32.1, 32.5))

    elif t < 34.75:
        # Rule-of-thirds left framing: Nico confused ("Ué... desistiu?")
        u = smootherstep(t, 33.15, 34.75)
        set_cam(2.15 + 0.22 * u, 600, 845, 3.5, dof=0.24, dim=0.20)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "confused"
        ps["head_pitch"] = -5.0
        ps["lh_pose"], ps["rh_pose"] = "open", "open"
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 1.0, 1.5)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, mouth_open=m_open, viseme=m_vis, sun_rim=0.55, t_s=t, font_fn=D._font)

    elif t < 36.20:
        u = smootherstep(t, 34.75, 36.20)
        set_cam(1.18 + 0.16 * u, 540, 960, 0.0, dof=0.12, dim=0.42)
        draw_rival_player_v5(c, 330.0, 1390.0, 1.25, 1, 0.12, 0.0, t, speech=0.0, eye_open=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["head_yaw"] = -18.0
        ph = NICO.step_physics((750.0, 1405.0), ps, t, 0.8, 1.0)
        NICO.draw(c, (750.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, sun_rim=0.65, t_s=t, font_fn=D._font)

    elif t < 38.05:
        u = smootherstep(t, 36.20, 38.05)
        ui_grade = 0.45 * smootherstep(t, 36.9, 37.5)
        set_cam(2.25 - 0.45 * smootherstep(t, 37.1, 37.9), 540, 865, -3.5 * u, dof=0.22, dim=0.45, ep=ui_grade)
        if t < 37.25:
            ps = D.pose_eval.sample(652)
            ps["mood"] = "smug"
            ps = act(ps, "launch", t - 36.2)
            ph = NICO.step_physics((540.0, 1405.0), ps, t, 5.0 * u, 2.0)
            draw_golden_aura_v5(c, 540.0, 1405.0, smootherstep(t, 36.6, 37.2), t)
            NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, sun_rim=0.95, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 540.0, 1110.0, t, 37.20, GOLD_ACCENT, 0.45)
        draw_ground_shockwave_v5(c, 540.0, 1405.0, t, 37.20, GOLD_ACCENT, 0.65, 760.0)

    # --- ACT 7: THE DRY BACK-VIEW TWIST ("TÔ AQUI!" -> BLIND REACH-BACK "PEGO!" -> COMIC DEFEAT) ---
    elif t < 39.35:
        u = smootherstep(t, 38.05, 39.35)
        ui_grade = 0.30
        set_cam(1.52 + 0.18 * u, 540, 910, -2.0, dof=0.16, dim=0.30, ep=0.7, ix=655.0, scorch=((655.0, 1405.0),))
        # Rival #1 stands completely BACK-VIEW facing away!
        arm = []
        draw_rival_player_v5(c, 295.0, 1425.0, 1.54, 1, 0.18, 0.0, t, back_view=True, reach_back=smootherstep(t, 39.16, 39.38), deferred_arm=arm)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ps["rh_x"], ps["rh_y"], ps["rh_z"] = 135.0, 10.0, 65.0
        ps = act(ps, "brag", t - 38.05)
        ph = NICO.step_physics((655.0, 1395.0), ps, t, 5.5, 2.5)
        draw_golden_aura_v5(c, 655.0, 1395.0, 0.85, t)
        anchors = NICO.draw(c, (655.0, 1395.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=m_open, viseme=m_vis, sun_rim=0.9, t_s=t, font_fn=D._font)
        arm[0](anchors["near_shoulder"])
        flash_val = draw_teleport_flash_v5(c, 655.0, 1120.0, t, 38.10, GOLD_ACCENT, 0.32)

    elif t < 40.20:
        # "PEGO!" — Sakuga snap: Rival #1 stays BACK-VIEW and casually extends his arm straight onto Nico's shoulder!
        u = sakuga_snap((t - 39.35) / 0.85, hold_in=0.08, overshoot=1.12)
        set_cam(1.53 + 0.15 * clamp(u, 0.0, 1.0), 552, 925, 4.5, dof=0.22, dim=0.15)
        arm = []
        draw_rival_player_v5(c, 295.0, 1425.0, 1.56, 1, 0.25, 0.0, t, back_view=True, reach_back=smootherstep(t, 39.16, 39.38), deferred_arm=arm)
        ps = D.pose_eval.sample(104).copy()
        ps.update(lh_x=-88., lh_y=135., lh_z=32., squash_y=.99)
        dt = t - 39.35
        ps["spine_lean"] += 15 * sin(15 * dt) * exp(-5 * dt)
        ps["mood"] = "surprise"
        apply_motion_primitive(ps, "surprise_react", clamp(u, 0.0, 1.0), 1.0)
        ph = NICO.step_physics((645.0, 1395.0), ps, t, 0.5, 0.0)
        anchors = NICO.draw(c, (645.0, 1395.0), ps, ph, ui_power=0.0, eye_open=1.0 - .82 * exp(-((dt - .08)/.044)**2), sweat=1.0, sun_rim=0.5, t_s=t, font_fn=D._font)
        arm[0](anchors["near_shoulder"])
        draw_ground_shockwave_v5(c, 560.0, 1020.0, t, 39.35, 0xFF4258, 0.50, 420.0)

    elif t < 44.75:
        u = smootherstep(t, 40.20, 44.75)
        set_cam(1.85 + .42 * sin(u * pi), 540 + 40 * sin(u * 2*pi), 875 - 30 * u, -4. + 7. * u + 3. * exp(-4*(t-40.2))*sin(17*(t-40.2)), dof=0.22, dim=0.0)
        ps = D.pose_eval.sample(104)
        ps["mood"] = "comic_defeat" if t > 42.5 else "surprise"
        ps["lh_pose"], ps["rh_pose"] = "open", "open"
        apply_motion_primitive(ps, "comic_react", (t * 0.7) % 1.0, 0.9)
        ps = act(ps, "protest", t - 40.2)
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 0.5, 0.0)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=m_open, viseme=m_vis, sweat=1.0, sun_rim=0.5, t_s=t, font_fn=D._font)

    else:
        # "Você sempre aparece no mesmo lugar." — Dry deadpan close on Rival #1 + diagonal inset!
        u = smootherstep(t, 44.75, 48.0)
        set_cam(2.15 + 0.25 * u, 555, 815, 0.0, dof=0.24, dim=0.0)
        draw_rival_player_v5(c, 540, 1420, 1.64, 1, 0.28, 0.0, t, speech=m_open, viseme=m_vis)

    c.restore()

    if 44.75 <= t < 48.0:
        painel(
            c,
            57.24 + (t - 44.75),
            lambda layer: NICO.draw(
                layer, (440.0, 1280.0),
                {**D.pose_eval.sample(104), "mood": "comic_defeat"},
                NICO.step_physics((440.0, 1280.0), {**D.pose_eval.sample(104), "mood": "comic_defeat"}, t, 0.0, 0.0),
                ui_power=0.0, eye_open=1.0, sweat=1.0, t_s=t, font_fn=D._font,
            ),
        )

    raw_bgra = s.makeImageSnapshot().tobytes()
    if use_gpu:
        cs = cam_state or CAM.evaluate(t, 1.0)
        bv = (cs.blur_vec[0] + whip_blur[0], cs.blur_vec[1] + whip_blur[1])
        raw_bgra = get_gpu().process_bgra(
            raw_bgra,
            t_s=t,
            bloom_amt=0.13 + 0.26 * ui_grade,
            bloom_thresh=0.83 - 0.08 * ui_grade,
            distort=0.34 * ui_grade,
            blur_vec=bv,
            radial_blur=cs.radial_blur,
            chroma=cs.chroma + flash_val * 0.012,
            dof=cs.dof_amt,
            bnw=bnw,
            bnw_inv=bnw_inv,
            flash=flash_val,
            ui_grade=ui_grade,
            speedlines=speedlines_gpu,
            speed_col=speed_col_gpu,
        )

    img_arr = np.frombuffer(raw_bgra, dtype=np.uint8).reshape((1280, 720, 4)).copy()
    s_sub = skia.Surface.MakeRasterDirect(
        skia.ImageInfo.Make(720, 1280, skia.ColorType.kBGRA_8888_ColorType, skia.AlphaType.kPremul_AlphaType),
        img_arr,
    )
    cs_sub = s_sub.getCanvas()
    cs_sub.scale(2.0 / 3.0, 2.0 / 3.0)
    a_t, txt = next(item for item in reversed(SUBS) if item[0] <= t)
    if txt != "-":
        draw_label(
            cs_sub, txt,
            1535 + 24 * exp(-23 * (t - a_t)),
            88 if len(txt) < 16 else 70,
            0xFF5A68 if (39.3 <= t < 40.3) else (GOLD_ACCENT if (t < 3.2 or 14.8 <= t < 22.4 or 36.8 <= t < 39.3) else WHITE),
        )
    return img_arr.tobytes()


def render_part(start_f: int, end_f: int, out_mp4: Path) -> float:
    t0 = time.perf_counter()
    NICO.rig.reset_temporal()
    CAM.reset()
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "720x1280", "-r", "60", "-i", "-",
        "-c:v", "h264_nvenc", "-preset", "p4", "-b:v", "9M", "-pix_fmt", "yuv420p", str(out_mp4),
    ]
    p = sp.Popen(cmd, stdin=sp.PIPE)
    for i in range(start_f, end_f):
        p.stdin.write(render_frame(i, use_gpu=True))
    p.stdin.close()
    if p.wait() != 0:
        raise RuntimeError(f"FFmpeg failed for {start_f}-{end_f}")
    return time.perf_counter() - t0


def generate_board(times: list[float], out_path: Path) -> None:
    from PIL import Image, ImageDraw

    cols, rows = 5, (len(times) + 4) // 5
    tw, th = 216, 384
    board = Image.new("RGB", (cols * tw, rows * th), (15, 15, 25))
    draw = ImageDraw.Draw(board)
    for idx, t in enumerate(times):
        NICO.rig.reset_temporal()
        CAM.reset()
        raw = render_frame(round(t * 60), use_gpu=True)
        im = Image.frombytes("RGBA", (720, 1280), raw, "raw", "BGRA").convert("RGB").resize((tw, th), Image.LANCZOS)
        x, y = (idx % cols) * tw, (idx // cols) * th
        board.paste(im, (x, y))
        draw.rectangle([x + 4, y + 4, x + 84, y + 24], fill=(0, 0, 0))
        draw.text((x + 8, y + 7), f"t={t:.2f}s", fill=(255, 224, 90))
    board.save(out_path, quality=93)


if __name__ == "__main__":
    out_dir = EP2_DIR / "v57_final"
    out_dir.mkdir(exist_ok=True)
    if len(sys.argv) >= 4 and sys.argv[1] == "parte":
        a, b = int(sys.argv[2]), int(sys.argv[3])
        dt = render_part(a, b, out_dir / f"parte-ep02-{a}.mp4")
        print(f"EP02 V5.7 PARTE {a}-{b} DONE in {dt:.2f}s", flush=True)
    elif len(sys.argv) >= 2 and sys.argv[1] == "board":
        times = [0.22, 0.65, 0.86, 2.30, 4.80, 8.20, 10.20, 12.60, 15.20, 18.60, 20.60, 27.50, 31.48, 32.50, 33.80, 35.50, 37.25, 38.40, 39.48, 46.20]
        generate_board(times, out_dir / "quadros-episodio-02-v5.jpg")
        print("EP02 V5.7 board saved.")
