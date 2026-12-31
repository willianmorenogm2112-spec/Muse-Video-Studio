"""NICO ENGINE V5 — Episode 02 Full 48s Renderer ('Sempre no Mesmo Lugar') synced to Mako voz.wav."""
from __future__ import annotations

import json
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
EP1_DIR = EXP_DIR / "episodio-01"
sys.path.insert(0, str(EXP_DIR))
sys.path.insert(0, str(EXP_DIR / "v2" / "src"))

from atuacao import envelope, piscar
from cortes import painel
from story_director import InstintoSupremoV2Director, draw_foreground_parallax, make_paint

from engine_v5.animation.motion_library import apply_motion_primitive
from engine_v5.cameras.cinematography import CameraRigV5
from engine_v5.character.nico_v5 import NicoCharacterV5
from engine_v5.character.rivals_v5 import draw_rival_player_v5
from engine_v5.core.colors import GOLD_ACCENT, INK_DEEP, WHITE
from engine_v5.core.lineart import draw_line, draw_oval, draw_path
from engine_v5.core.math_utils import PROFILER, clamp, smootherstep
from engine_v5.environments.court_v5 import (
    draw_anime_sunset_sky_v5,
    draw_fence_and_crowd_v5,
    draw_multisport_court_v5,
)
from engine_v5.facial_animation.face_v5 import draw_eye_macro_v5
from engine_v5.hands.hand_library import draw_hand_v5
from engine_v5.vfx.effects_v5 import draw_ground_shockwave_v5, draw_speedlines_v5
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
VOZ_ENV = envelope(v_raw, sr)


def fala(t: float) -> float:
    return float(VOZ_ENV[min(round(t * 60), len(VOZ_ENV) - 1)])


SUBS = [
    (float(a), b.upper())
    for a, b in (
        l.split(" ", 1)
        for l in (EP2_DIR / "falas.txt").read_text(encoding="utf-8-sig").splitlines()
    )
]

CUT_TIMES = {0.45, 0.85, 2.05, 3.25, 6.30, 9.35, 11.75, 13.75, 17.30, 22.45, 24.45, 31.25, 33.15, 34.75, 36.20, 38.05, 39.35, 40.20, 44.75}


def get_gpu() -> GLCompositorV5:
    global _GPU
    if _GPU is None:
        _GPU = GLCompositorV5(720, 1280)
    return _GPU


@lru_cache(maxsize=6)
def bg_sunset(dim_b: int, wind_b: int):
    d = dim_b / 4.0
    w = wind_b / 2.0
    s = skia.Surface(1440, 1920)
    c = s.getCanvas()
    c.clear(0xFF14122E)
    c.translate(180, 0)
    draw_anime_sunset_sky_v5(c, 1080, 1920, 835.0, 1.0, d, GOLD_ACCENT, 0.0, 0.0, wind=w)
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


def draw_court(c: skia.Canvas, t: float, z: float, x: float, y: float, dim: float, ep: float = 0.0, ix: float = 540.0, scorch: tuple = ()) -> None:
    db = int(round(clamp(dim, 0.0, 1.0) * 4))
    wb = int(round(clamp(ep, 0.0, 1.0) * 2))
    c.save()
    c.translate(540 + (x - 540) * 0.45, 835 + (y - 960) * 0.09)
    k = 1.0 - 0.19 * (1.0 - 1.0 / max(0.5, z))
    c.scale(k, k)
    c.drawImage(bg_sunset(db, wb), -720, -835)
    c.restore()
    c.drawImage(bg_fence(db, abs(round(t * 30) % 60 - 30), wb), -180 + (x - 540) * 0.25, 500)
    draw_multisport_court_v5(c, 1080, 1920, 835.0, 1405.0, dim, ep, GOLD_ACCENT, ix, scorch)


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
    # Sakuga B&W Impact Frames: Hook vanish (0.85s), Activation (15.05s), Teleport vanish (37.2s), DRY "PEGO!" (39.35s)
    bnw = i in (51, 52, 903, 904, 2232, 2361, 2362)
    bnw_inv = i in (52, 904, 2362)
    ui_grade = 0.0
    cam_state = None
    eye_blink = piscar(t, [4.2, 7.1, 12.2, 23.1, 33.6, 41.2, 43.8])

    def set_cam(z: float, x: float = 540.0, y: float = 960.0, r: float = 0.0, dof: float = 0.12, dim: float = 0.0, ep: float = 0.0, ix: float = 540.0, scorch: tuple = ()):
        nonlocal cam_state
        cam_state = CAM.evaluate(t, z, x, y, r, is_cut=is_cut, dof_hint=dof)
        c.translate(540.0 + cam_state.shake_x, 960.0 + cam_state.shake_y)
        c.rotate(cam_state.roll)
        c.scale(cam_state.zoom, cam_state.zoom)
        c.translate(-cam_state.x, -cam_state.y)
        draw_court(c, t, cam_state.zoom, cam_state.x, cam_state.y, dim, ep, ix, scorch)

    c.save()
    c.clear(0xFF14122E)

    # --- ACT 1: EXPLOSIVE HOOK (0.00 -> 3.25s) ---
    if t < 0.45:
        u = smootherstep(t, 0.0, 0.45)
        ui_grade = 0.35
        set_cam(2.15 + 0.42 * u, 540, 910, -7.0, dof=0.26, dim=0.35, ep=0.4)
        draw_speedlines_v5(c, 540, 910, t, 52, 0.90, 0x38FF9C, 175)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "focused"
        ps["head_yaw"] = -28.0
        ph = NICO.step_physics((610.0, 1405.0), ps, t, 3.0, 2.0)
        NICO.draw(c, (610.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, rim_strength=0.85, t_s=t, font_fn=D._font)
        hx, hy = 290.0 + 190.0 * u, 985.0 - 14.0 * u
        draw_superspeed_trails_v5(c, hx - 90, hy + 240, 1.0, t, 0x38FF9C, 1.0)
        c.save()
        c.translate(hx, hy)
        c.scale(2.8, 2.8)
        draw_hand_v5(c, np.array([0.0, 0.0]), np.array([62.0, -4.0]), "grab", 1.0, 0xFFCC9E, 0xD88862, rim_col=0x38FF9C, rim_amt=1.0)
        c.restore()

    elif t < 0.85:
        u = (t - 0.45) / 0.40
        ui_grade = 0.55
        cam_state = CAM.evaluate(t, 1.25 + 0.36 * u, 540, 960, -4.0 * u, is_cut=is_cut, dof_hint=0.22)
        draw_eye_macro_v5(c, t, 0.85, 0.25 + 0.65 * u, 1.0, 0.0, cam_state.shake_x, cam_state.shake_y, cam_state.zoom, cam_state.roll)
        draw_speedlines_v5(c, 540, 960, t, 46, 0.85, GOLD_ACCENT, int(190 * u))

    elif t < 2.05:
        u = smootherstep(t, 0.85, 2.05)
        ui_grade = 0.50
        set_cam(1.48 - 0.14 * u, 540, 930, 5.0 - 6.0 * u, dof=0.18, dim=0.50, ep=0.9, ix=630.0, scorch=((630.0, 1405.0),))
        draw_speedlines_v5(c, 540, 930, t, 48, 0.90, GOLD_ACCENT, 160)
        draw_rival_player_v5(c, 365.0 + 95.0 * u, 1415.0, 1.56, 1, 0.95, 0.0, t, speech=fala(t))
        g_alp = int(175 * (1.0 - u))
        if g_alp > 12:
            ps_g = D.pose_eval.sample(465)
            ph_g = NICO.step_physics((640.0, 1405.0), ps_g, t, 8.0, 5.0)
            NICO.draw(c, (640.0, 1405.0), ps_g, ph_g, ui_power=0.0, eye_open=1.0, t_s=t, ghost_mode=True, ghost_alpha=g_alp, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 640.0, 1130.0, t, 0.85, GOLD_ACCENT, 0.42)
        draw_ground_shockwave_v5(c, 640.0, 1405.0, t, 0.85, GOLD_ACCENT, 0.65, 760.0)

    elif t < 3.25:
        u = smootherstep(t, 2.05, 3.25)
        ui_grade = 0.35
        set_cam(1.56 + 0.30 * u, 560, 875 - 20 * u, -3.5 + 3.5 * u, dof=0.22, dim=0.30, ep=0.8, ix=655.0, scorch=((655.0, 1405.0),))
        draw_rival_player_v5(c, 360.0, 1450.0, 1.64, 1, 0.92, 0.0, t, speech=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ps["rh_x"], ps["rh_y"], ps["rh_z"] = 135.0, 10.0, 65.0
        ph = NICO.step_physics((660.0, 1385.0), ps, t, 6.0, 3.0)
        draw_golden_aura_v5(c, 660.0, 1385.0, 0.90, t)
        NICO.draw(c, (660.0, 1385.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=fala(t), rim_strength=0.95, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 660.0, 1110.0, t, 2.05, GOLD_ACCENT, 0.34)

    # --- ACT 2: RULE & FACE-OFF (3.25 -> 9.35s) ---
    elif t < 6.30:
        u = smootherstep(t, 3.25, 6.30)
        set_cam(1.18 + 0.14 * u, 520 + 40 * u, 965, 0.0, dof=0.10, dim=0.0)
        draw_rival_player_v5(c, 310.0, 1380.0, 1.24, 1, 0.35 + 0.08 * sin(t * 3.0), 0.0, t, speech=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "confident"
        ps["head_yaw"] = -22.0
        apply_motion_primitive(ps, "breathing", (t * 0.45) % 1.0, 0.9)
        ph = NICO.step_physics((750.0, 1405.0), ps, t, 1.2, 1.5)
        NICO.draw(c, (750.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, t_s=t, font_fn=D._font)

    elif t < 9.35:
        # Close-up illustrating the rule: "Tocou no ombro, tá pego!"
        u = smootherstep(t, 6.30, 9.35)
        set_cam(2.25 + 0.35 * u, 560, 880, -3.0, dof=0.25, dim=0.10)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "determined"
        apply_motion_primitive(ps, "breathing", (t * 0.5) % 1.0, 0.8)
        ph = NICO.step_physics((590.0, 1405.0), ps, t, 1.5, 1.5)
        NICO.draw(c, (590.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, t_s=t, font_fn=D._font)
        # Animated rule highlight circle on Nico's shoulder
        if t > 7.35:
            a_r = int(230 * smootherstep(t, 7.35, 7.85))
            c.drawCircle(505.0, 995.0, 48.0 + 8.0 * sin(t * 14.0), make_paint(0xFF4258, 8.0, a_r))
            hx = 290.0 + 145.0 * smootherstep(t, 7.50, 8.85)
            c.save()
            c.translate(hx, 995.0)
            c.scale(2.1, 2.1)
            draw_hand_v5(c, np.array([0.0, 0.0]), np.array([56.0, 0.0]), "open", 1.0, 0xFFCC9E, 0xD88862)
            c.restore()

    # --- ACT 3: RIVAL #1 SUPER SPEED (9.35 -> 13.75s) ---
    elif t < 11.75:
        ui_grade = 0.25
        lt = t - 9.35
        if lt < 0.80:
            rx, vx = -120.0 + 1320.0 * smootherstep(lt, 0.0, 0.76), 1.0
        elif lt < 1.60:
            rx, vx = 1200.0 - 1320.0 * smootherstep(lt, 0.80, 1.56), -1.0
        else:
            rx, vx = -120.0 + 1280.0 * smootherstep(lt, 1.60, 2.38), 1.0
        set_cam(1.28 + 0.14 * sin(lt * 3.0), 540 + (rx - 540) * 0.22, 950, -6.0 * vx, dof=0.14, dim=0.25, ep=0.4)
        draw_speedlines_v5(c, 540, 960, t, 46, 0.85, 0x38FF9C, 145)
        draw_superspeed_trails_v5(c, rx, 1400.0, vx, t, 0x38FF9C, 1.0)
        draw_rival_player_v5(c, rx, 1410.0, 1.48, 1, 0.82, 0.0, t, speech=0.0)
        draw_foreground_parallax(c, 1080, 1920, t, 90.0 * vx, 0.6, 0.0)

    elif t < 13.75:
        # "Quase! Muito lento!" — Nico slips aside smugly
        u = smootherstep(t, 11.75, 13.75)
        set_cam(1.85 + 0.22 * u, 540, 860, 3.0, dof=0.20, dim=0.15)
        ps = D.pose_eval.sample(465 if t < 12.6 else 652)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 3.5, 2.0)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, mouth_open=fala(t), t_s=t, font_fn=D._font)

    # --- ACT 4: GOLDEN LIGHTNING TELEPORT ACTIVATION & 4 JUMPS (13.75 -> 22.45s) ---
    elif t < 17.30:
        u = smootherstep(t, 13.75, 17.30)
        ui_grade = 0.50 * smootherstep(t, 14.5, 15.6)
        set_cam(1.38 + 0.45 * (1.0 - smootherstep(t, 15.05, 16.5)), 540, 910, -4.0 + 4.0 * u, dof=0.18, dim=0.50 * u, ep=u, ix=540.0)
        draw_speedlines_v5(c, 540, 940, t, 48, 0.88, GOLD_ACCENT, int(170 * u))
        ps = D.pose_eval.sample(368 if t > 15.05 else 352)
        ps["mood"] = "determined" if t < 15.05 else "confident"
        ps["lh_pose"], ps["rh_pose"] = "energy", "energy"
        apply_motion_primitive(ps, "transform", clamp((t - 14.4) / 2.2, 0.0, 1.0), 0.9)
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 8.0 * u, 3.0)
        draw_golden_aura_v5(c, 540.0, 1405.0, clamp((t - 14.5) / 1.0, 0.0, 1.0), t)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, rim_strength=u, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 540.0, 1120.0, t, 15.05, GOLD_ACCENT, 0.45)
        draw_ground_shockwave_v5(c, 540.0, 1405.0, t, 15.05, GOLD_ACCENT, 0.72, 820.0)

    elif t < 22.45:
        ui_grade = 0.45
        scorch = []
        if t >= 17.45: scorch.append((240.0, 1385.0))
        if t >= 18.45: scorch.append((820.0, 1365.0))
        if t >= 19.45: scorch.append((540.0, 1250.0))
        if t >= 20.45: scorch.append((635.0, 1395.0))

        if t < 17.45: nx, ny, pf = 760.0, 1405.0, 465
        elif t < 18.45: nx, ny, pf = 240.0, 1385.0, 492
        elif t < 19.45: nx, ny, pf = 820.0, 1365.0, 557
        elif t < 20.45: nx, ny, pf = 540.0, 1250.0, 523  # "Aqui em cima!"
        else: nx, ny, pf = 635.0, 1395.0, 652            # "Atrás de você!"

        set_cam(1.24 + 0.20 * smootherstep(t, 17.3, 22.4), 540, 940, -6.5 + 12.0 * smootherstep(t, 17.5, 21.8), dof=0.14, dim=0.48, ep=0.95, ix=nx, scorch=tuple(scorch))
        draw_speedlines_v5(c, 540, 940, t, 48, 0.88, GOLD_ACCENT, 155)
        draw_rival_player_v5(c, 405.0, 1415.0, 1.40, 1, 0.88, 0.0, t, speech=0.0)
        ps = D.pose_eval.sample(pf)
        ps["mood"] = "smug" if t >= 20.45 else "confident"
        ps["rh_pose"] = "point" if t >= 20.45 else "energy"
        ph = NICO.step_physics((nx, ny), ps, t, 7.5, 4.0)
        draw_golden_aura_v5(c, nx, ny, 0.95, t)
        NICO.draw(c, (nx, ny), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=fala(t) if t > 18.8 else 0.0, rim_strength=1.0, t_s=t, font_fn=D._font)
        flash_val = max(
            draw_teleport_flash_v5(c, 240.0, 1120.0, t, 17.45),
            draw_teleport_flash_v5(c, 820.0, 1100.0, t, 18.45),
            draw_teleport_flash_v5(c, 540.0, 990.0, t, 19.45),
            draw_teleport_flash_v5(c, 635.0, 1130.0, t, 20.45),
        )
        draw_ground_shockwave_v5(c, 635.0, 1405.0, t, 20.45, GOLD_ACCENT, 0.65, 720.0)

    # --- ACT 5: RIVAL #1 SPOTS THE PATTERN + OVERHEAD VIEW (22.45 -> 31.25s) ---
    elif t < 24.45:
        u = smootherstep(t, 22.45, 24.45)
        set_cam(2.55 + 0.35 * u, 575, 790, -3.5, dof=0.28, dim=0.20)
        draw_rival_player_v5(c, 540, 1420, 1.64, 1, 0.25, 0.0, t, speech=0.0)

    elif t < 31.25:
        ui_grade = 0.25
        cam_state = CAM.evaluate(t, 1.0, 540, 960, 0.0, is_cut=is_cut, dof_hint=0.06)
        draw_overhead_teleport_pattern_v5(c, t, (t - 24.45) / 6.80)

    # --- ACT 6: THE TRAP & DRAMATIC SILENCE (31.25 -> 38.05s) ---
    elif t < 33.15:
        # "Então o Um parou de correr." — Rival #1 stands dead still in center court
        u = smootherstep(t, 31.25, 33.15)
        set_cam(1.55 + 0.28 * u, 540, 900, 0.0, dof=0.18, dim=0.25)
        draw_rival_player_v5(c, 540, 1420, 1.54, 1, 0.15, 0.0, t, speech=0.0)

    elif t < 34.75:
        # "Ué... desistiu?" — Nico confused
        u = smootherstep(t, 33.15, 34.75)
        set_cam(2.15 + 0.22 * u, 540, 845, 3.5, dof=0.24, dim=0.20)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "confused"
        ps["head_pitch"] = -5.0
        ps["lh_pose"], ps["rh_pose"] = "open", "open"
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 1.0, 1.5)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=eye_blink, mouth_open=fala(t), t_s=t, font_fn=D._font)

    elif t < 36.20:
        # "Silêncio na quadra." — Wide tense sunset silence
        u = smootherstep(t, 34.75, 36.20)
        set_cam(1.18 + 0.16 * u, 540, 960, 0.0, dof=0.12, dim=0.42)
        draw_rival_player_v5(c, 330.0, 1390.0, 1.25, 1, 0.12, 0.0, t, speech=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["head_yaw"] = -18.0
        ph = NICO.step_physics((750.0, 1405.0), ps, t, 0.8, 1.0)
        NICO.draw(c, (750.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, t_s=t, font_fn=D._font)

    elif t < 38.05:
        # "O Nico sorriu... e sumiu num raio!"
        u = smootherstep(t, 36.20, 38.05)
        ui_grade = 0.45 * smootherstep(t, 36.9, 37.5)
        set_cam(2.25 - 0.45 * smootherstep(t, 37.1, 37.9), 540, 865, -3.5 * u, dof=0.22, dim=0.45, ep=ui_grade)
        if t < 37.25:
            ps = D.pose_eval.sample(652)
            ps["mood"] = "smug"
            ph = NICO.step_physics((540.0, 1405.0), ps, t, 5.0 * u, 2.0)
            draw_golden_aura_v5(c, 540.0, 1405.0, smootherstep(t, 36.6, 37.2), t)
            NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, rim_strength=u, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 540.0, 1110.0, t, 37.20, GOLD_ACCENT, 0.45)
        draw_ground_shockwave_v5(c, 540.0, 1405.0, t, 37.20, GOLD_ACCENT, 0.65, 760.0)

    # --- ACT 7: THE DRY TWIST ("TÔ AQUI!" -> "PEGO!" -> COMIC DEFEAT) (38.05 -> 48.0s) ---
    elif t < 39.35:
        # "Tô aqui!" — Nico materializes right behind #1's back making his pose!
        u = smootherstep(t, 38.05, 39.35)
        ui_grade = 0.30
        set_cam(1.52 + 0.18 * u, 540, 910, -2.0, dof=0.16, dim=0.30, ep=0.7, ix=655.0, scorch=((655.0, 1405.0),))
        draw_rival_player_v5(c, 395.0, 1425.0, 1.54, 1, 0.18, 0.0, t, speech=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ps["rh_x"], ps["rh_y"], ps["rh_z"] = 135.0, 10.0, 65.0
        ph = NICO.step_physics((655.0, 1395.0), ps, t, 5.5, 2.5)
        draw_golden_aura_v5(c, 655.0, 1395.0, 0.85, t)
        NICO.draw(c, (655.0, 1395.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=fala(t), rim_strength=0.9, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 655.0, 1120.0, t, 38.10, GOLD_ACCENT, 0.32)

    elif t < 40.20:
        # "PEGO!" — Without turning, Rival #1 casually extends his hand straight onto Nico's shoulder!
        u = smootherstep(t, 39.35, 40.20)
        set_cam(1.92 + 0.25 * u, 540, 895, 4.5, dof=0.22, dim=0.15)
        draw_rival_player_v5(c, 405.0, 1425.0, 1.56, 1, 0.92, 0.0, t, speech=fala(t))
        ps = D.pose_eval.sample(104)
        ps["mood"] = "surprise"
        apply_motion_primitive(ps, "surprise_react", u, 1.0)
        ph = NICO.step_physics((645.0, 1395.0), ps, t, 0.5, 0.0)
        NICO.draw(c, (645.0, 1395.0), ps, ph, ui_power=0.0, eye_open=1.0, sweat=1.0, t_s=t, font_fn=D._font)
        draw_ground_shockwave_v5(c, 560.0, 1020.0, t, 39.35, 0xFF4258, 0.50, 420.0)

    elif t < 44.75:
        # "QUÊ?! Eu teletransportei na velocidade da luz! Como você me pegou sem sair do lugar?!"
        u = smootherstep(t, 40.20, 44.75)
        set_cam(1.95 + 0.35 * sin(u * pi), 540, 845, -4.0 + 8.0 * sin(t * 7.0) * (1.0 - u), dof=0.22, dim=0.0)
        ps = D.pose_eval.sample(104)
        ps["mood"] = "comic_defeat" if t > 42.5 else "surprise"
        ps["lh_pose"], ps["rh_pose"] = "open", "open"
        apply_motion_primitive(ps, "comic_react", (t * 0.7) % 1.0, 0.9)
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 0.5, 0.0)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=fala(t), sweat=1.0, t_s=t, font_fn=D._font)

    else:
        # "Você sempre aparece no mesmo lugar." — Dry deadpan close on Rival #1 + diagonal inset!
        u = smootherstep(t, 44.75, 48.0)
        set_cam(2.15 + 0.25 * u, 555, 815, 0.0, dof=0.24, dim=0.0)
        draw_rival_player_v5(c, 540, 1420, 1.64, 1, 0.28, 0.0, t, speech=fala(t))

    c.restore()

    if 44.75 <= t < 48.0:
        # Diagonal manga panel showing Nico's stunned comic defeat simultaneously!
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
        raw_bgra = get_gpu().process_bgra(
            raw_bgra,
            t_s=t,
            bloom_amt=0.13 + 0.26 * ui_grade,
            bloom_thresh=0.83 - 0.08 * ui_grade,
            distort=0.34 * ui_grade,
            blur_vec=cs.blur_vec,
            radial_blur=cs.radial_blur,
            chroma=cs.chroma + flash_val * 0.012,
            dof=cs.dof_amt,
            bnw=bnw,
            bnw_inv=bnw_inv,
            flash=flash_val,
            ui_grade=ui_grade,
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
    out_dir = EP2_DIR / "v5_out"
    out_dir.mkdir(exist_ok=True)
    if len(sys.argv) >= 4 and sys.argv[1] == "parte":
        a, b = int(sys.argv[2]), int(sys.argv[3])
        dt = render_part(a, b, out_dir / f"parte-ep02-{a}.mp4")
        print(f"EP02 PARTE {a}-{b} DONE in {dt:.2f}s", flush=True)
    elif len(sys.argv) >= 2 and sys.argv[1] == "board":
        times = [0.22, 0.65, 0.86, 2.30, 4.80, 8.20, 10.60, 12.60, 15.20, 18.60, 20.60, 27.50, 32.00, 33.80, 35.50, 37.25, 38.40, 39.45, 42.00, 46.20]
        generate_board(times, out_dir / "quadros-episodio-02-v5.jpg")
        print("EP02 board saved.")
