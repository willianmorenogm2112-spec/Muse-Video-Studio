"""NICO ENGINE V5 — Episode 01 Renderer, 15s Priority Test (29-44s), Rivals Test & Character Model Sheet."""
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
from scipy.interpolate import PchipInterpolator
from scipy.io.wavfile import read as wav_read

EP_DIR = Path(__file__).resolve().parent
EXP_DIR = EP_DIR.parent
sys.path.insert(0, str(EXP_DIR))
sys.path.insert(0, str(EXP_DIR / "v2" / "src"))

from atuacao import envelope, gesto, piscar, pulso
from cortes import painel
from impactos import onda, passagem
from story_director import (
    InstintoSupremoV2Director,
    draw_bleachers_and_crowd,
    draw_dodgeball,
    draw_foreground_parallax,
    draw_line,
    draw_path,
    draw_perspective_court,
    draw_sky_and_buildings,
    make_paint,
)

from engine_v5.animation.motion_library import apply_motion_primitive
from engine_v5.cameras.cinematography import CameraRigV5, evaluate_transformation_v5
from engine_v5.character.nico_v5 import NicoCharacterV5
from engine_v5.character.overhead_v5 import draw_overhead_shot_v5
from engine_v5.character.rivals_v5 import draw_rival_player_v5
from engine_v5.core.colors import WHITE
from engine_v5.core.math_utils import PROFILER, clamp, smootherstep
from engine_v5.facial_animation.face_v5 import EXPRESSIONS, draw_eye_macro_v5, draw_nico_head_v5
from engine_v5.hands.hand_library import HAND_POSES, draw_hand_v5
from engine_v5.sound_design.mixer_v5 import build_mix_v5, mux_and_master_audio
from engine_v5.vfx.effects_v5 import (
    DebrisFieldV5,
    draw_aura_v5,
    draw_ground_shockwave_v5,
    draw_speedlines_v5,
)
from engine_v5.vfx.gpu_compositor import GLCompositorV5

# Shared Director poses + Audio speech envelope
D = InstintoSupremoV2Director(EXP_DIR / "v2" / "assets" / "audio")
NICO_V5 = NicoCharacterV5(scale=1.42)
NICO_OTS_V5 = NicoCharacterV5(scale=2.25)
CAM_V5 = CameraRigV5()
DEBRIS_V5 = DebrisFieldV5(count=52, seed=29)
_GPU_COMP: GLCompositorV5 | None = None

sr, v_raw = wav_read(str(EP_DIR / "voz.wav"))
voz = envelope(v_raw, sr)


def fala(t: float) -> float:
    return float(voz[min(round(t * 60), len(voz) - 1)])


subs = [
    (float(a), b.upper())
    for a, b in (
        l.split(" ", 1)
        for l in (EP_DIR / "falas.txt").read_text(encoding="utf-8-sig").splitlines()
    )
]


def get_compositor() -> GLCompositorV5:
    global _GPU_COMP
    if _GPU_COMP is None:
        _GPU_COMP = GLCompositorV5(720, 1280)
    return _GPU_COMP


@lru_cache(maxsize=6)
def fundo_v5(d_bucket: int, wind_bucket: int):
    d = d_bucket / 4.0
    w = wind_bucket / 2.0
    s = skia.Surface(1440, 1920)
    c = s.getCanvas()
    c.clear(0xFF15193C)
    c.translate(180, 0)
    draw_sky_and_buildings(c, 1080, 1920, 835, 1.0, d, d, 0, 0, blast_wind=w)
    return s.makeImageSnapshot()


@lru_cache(maxsize=64)
def torcida_v5(d_bucket: int, frame: int, shock_b: int):
    d = d_bucket / 4.0
    sh = shock_b / 2.0
    s = skia.Surface(1440, 450)
    c = s.getCanvas()
    c.clear(0)
    c.translate(180, -470)
    draw_bleachers_and_crowd(
        c, 1080, 835,
        0.43 - 0.39 * cos(frame * pi / 30),
        d, "shock" if d > 0.3 else "normal", sh, 0, 0,
    )
    return s.makeImageSnapshot()


def quadra_v5(c: skia.Canvas, t: float, z: float, x: float, y: float, dim: float, aura_p: float, crack_p: float, shock_p: float) -> None:
    d_b = int(round(clamp(dim, 0.0, 1.0) * 4))
    w_b = int(round(clamp(shock_p, 0.0, 1.0) * 2))
    c.save()
    c.translate(540 + (x - 540) * 0.45, 835 + (y - 960) * 0.09)
    k = 1.0 - 0.19 * (1.0 - 1.0 / max(0.5, z))
    c.scale(k, k)
    c.drawImage(fundo_v5(d_b, w_b), -720, -835)
    c.restore()
    c.drawImage(torcida_v5(d_b, abs(round(t * 30) % 60 - 30), w_b), -180 + (x - 540) * 0.25, 470)
    draw_perspective_court(c, 1080, 1920, 835, 1405, dim, aura_p, crack_p, 0, 0, impact_origin_x=540)
    c.drawColor(skia.ColorSetARGB(22, 14, 18, 48))
    if 25.0 < t < 35.6:
        c.drawColor(skia.ColorSetARGB(int(128 * smootherstep(t, 25.0, 29.5)), 16, 15, 52))


def label(c: skia.Canvas, txt: str, y: float, size: float, color: int) -> None:
    fn = D._font(size)
    fn.setSize(min(size, size * 936 / max(1, fn.measureText(txt))))
    x = 540 - fn.measureText(txt) / 2
    for w, col, dy in ((21, 0x0C0A25, 6), (15, 0x0C0A25, 0), (0, color, 0)):
        c.drawString(txt, x, y + dy, fn, make_paint(col, w))


def ball_v5(c: skia.Canvas, x: float, y: float, r: float, t: float, dx: float = 0, dy: float = 0) -> None:
    draw_dodgeball(c, x, y, r, t * 540, (dx, dy), 0xFF5928, glow_trail=bool(dx or dy))


def lineup_v5(c: skia.Canvas, t: float) -> None:
    for j in (-2, 2, -1, 1, 0):
        u = smootherstep(t, 21.28 + 0.065 * abs(j), 21.99 + 0.09 * abs(j))
        if j and not u:
            continue
        x = 540 + j * 202 * u
        y = 1370 - 80 * abs(j) + 8 * sin(t * 6 + j)
        p = 0.68 + 0.05 * sin(t * 4 + j * 0.23) + 0.25 * smootherstep(t, 22.73, 23.32)
        a, b = draw_rival_player_v5(c, x, y, 1.03 - 0.09 * abs(j), 8, p, 0.0, t)
        ball_v5(c, a, b, 48, t)


# Ring buffer of recent Nico poses/physics for ghost afterimages during the 5 dodges!
_GHOST_RING: list[tuple[float, dict, dict]] = []


def build_nico_pose_v5(t: float, f: float, step: float = 0.0) -> dict:
    a = min(len(D.poses) - 2, max(0, int(f)))
    u = f - a
    ps = D.pose_eval.sample(f)
    for k, val in D.poses[a].items():
        if isinstance(val, float):
            ps[k] = val * (1.0 - u) + D.poses[a + 1][k] * u

    # Expressive mood mapping using V5's 12-expression library
    if t < 5.25:
        ps["mood"] = "confident"
    elif 14.0 < t < 15.2:
        ps["mood"] = "smug"
    elif 23.2 <= t < 25.0:
        ps["mood"] = "surprise"
    elif 25.0 <= t < 29.0:
        ps["mood"] = "determined"
    elif 29.0 <= t < 35.5:
        ps["mood"] = "serene"
    elif 35.5 <= t < 44.2:
        ps["mood"] = "ultra_power"
    elif 50.0 <= t < 52.3:
        ps["mood"] = "confused"
    elif 52.3 <= t < 55.6:
        ps["mood"] = "fear"
    elif t >= 55.6:
        ps["mood"] = "angry"

    # Weighted organic breathing (replaces robotic sine float)
    apply_motion_primitive(ps, "breathing", (t * 0.45) % 1.0, intensity=0.85)

    # Eye-line leads torso through return & final feint
    ps["head_yaw"] += (
        2.5 * sin(2.4 * t)
        + 17 * pulso(t, 13.45, 0.22)
        - 20 * pulso(t, 13.86, 0.24)
        + 23 * pulso(t, 17.14, 0.43)
        + 14 * pulso(t, 51.05, 0.56)
    )
    ps["head_pitch"] += 8 * pulso(t, 52.84, 0.38) - 6 * pulso(t, 36.61, 0.19)
    ps["hip_y"] += 17 * pulso(t, 36.21, 0.25) - 7 * pulso(t, 36.66, 0.17)
    for side, hand in ((-1, "lh_"), (1, "rh_")):
        delay = t - 0.07 * side
        ps[hand + "y"] += 4.5 * sin(delay * 3.2) + 12 * pulso(delay, 36.34, 0.21) - 19 * pulso(delay, 36.79, 0.24)
        ps[hand + "x"] += side * (3.5 * cos(delay * 2.8) + 17 * pulso(delay, 36.84, 0.32))

    ps["spine_lean"] += 1.6 * sin(t * 3.5) + step * 9
    ps["rf_x"] += step * 154
    ps["rf_y"] -= sin(step * pi) * 46
    ps["hip_x"] += step * 85
    ps["hip_y"] += 23 * step + 8 * sin(step * pi)

    descanso = max(
        pulso(t, 3.42, 1.55),
        pulso(t, 28.9, 2.7),
        pulso(t, 37.84, 1.12),
        pulso(t, 51.32, 1.35),
    )
    for lado, mao in ((-1, "lh_"), (1, "rh_")):
        ps[mao + "y"] += descanso * (48 + lado * 14)
        ps[mao + "x"] -= descanso * lado * 28
        ps[mao + "z"] += descanso * lado * 12

    for beat in (
        (3.12, 3.96, 5.2, 1),
        (13.42, 14.43, 15.16, -1),
        (16.36, 16.89, 17.92, 1),
        (23.26, 23.95, 24.99, -1),
        (26, 27.86, 29.64, 1, 0.5),
        (35.52, 36.57, 37.91, -1, 0.8),
        (46.22, 47.77, 48.12, -1),
        (50.8, 52, 53.42, -1),
        (55.62, 56.44, 57.18, 1),
        (57.18, 57.94, 58.42, -1),
    ):
        gesto(ps, t, *beat)
    for hand in ("lh_", "rh_"):
        ps[hand + "y"] = max(ps[hand + "y"], 16.0)

    challenge = pulso(t, 4.04, 0.40)
    surprise = pulso(t, 23.96, 0.43)
    protest = pulso(t, 56.43, 0.34)
    ps["rh_y"] -= 35 * challenge + 31 * surprise
    ps["lh_y"] += 26 * challenge - 41 * protest
    ps["rh_x"] += 24 * challenge + 8 * surprise
    ps["lh_x"] -= 19 * surprise
    ps["chest_yaw"] += 9 * challenge - 8 * protest
    ps["head_pitch"] -= 7 * challenge + 5 * surprise
    ps["action_frame"] = f if (t < 1.32 or 35.5 <= t < 44.22) else -1.0
    return ps


def draw_nico_scene_v5(c: skia.Canvas, t: float, f: float, power: float, eye: float = 1.0, step: float = 0.0, ghosts: bool = False) -> None:
    ps = build_nico_pose_v5(t, f, step)
    # Keep eyes fiercely open during the heroic post-dodge pose (removed awkward 43.77 blink!)
    eye *= piscar(t, [3.36, 4.84, 14.12, 17.32, 23.51, 26.41, 50.87, 52.64, 55.93, 57.23])
    root = (540.0, 1405.0)
    ph = NICO_V5.step_physics(root, ps, t, power * 8.2, 3.6 * sin(4.8 * t))
    if not ph["continuous"]:
        _GHOST_RING.clear()

    mouth = (
        fala(t)
        if 3.12 < t < 5.0 or 14.0 < t < 15.0 or 23.0 < t < 25.0 or 50.0 < t < 54.4 or 55.6 < t < 58.4
        else 0.0
    )

    # Ghost echo afterimages during high-speed Ultra Instinct dodges!
    if ghosts and len(_GHOST_RING) >= 5:
        for lag_idx, g_alpha in ((-6, 46), (-3, 86)):
            if abs(lag_idx) <= len(_GHOST_RING):
                gt, gps, gph = _GHOST_RING[lag_idx]
                NICO_V5.draw(
                    c, root, gps, gph,
                    ui_power=1.0, hair_ui=1.0, eye_open=1.0,
                    t_s=gt, ghost_mode=True, ghost_alpha=g_alpha, font_fn=D._font,
                )

    NICO_V5.draw(
        c, root, ps, ph,
        ui_power=power, hair_ui=power, eye_open=eye, mouth_open=mouth,
        sweat=float(14.0 < t < 25.0 or t > 52.0),
        rim_strength=power * 1.15,
        t_s=t, font_fn=D._font,
    )

    _GHOST_RING.append((t, ps, ph))
    if len(_GHOST_RING) > 10:
        _GHOST_RING.pop(0)


dodge_curve = PchipInterpolator(
    [38, 39.32, 39.83, 40.48, 41.26, 41.97, 42.54, 43.1, 44.3],
    [409, 442, 465, 492, 523, 557, 591, 611, 652],
)

CUT_TIMES = {1.32, 3.12, 5.25, 8.48, 11.48, 12.17, 13.38, 15.17, 16.36, 17.18, 19.0, 21.33, 23.26, 25.0, 26.2, 27.25, 29.13, 31.2, 35.5, 37.36, 38.94, 44.22, 46.2, 48.13, 49.93, 50.77, 53.52, 55.61, 57.24, 58.42}


def render_frame_v5(i: int, use_gpu: bool = True) -> bytes:
    t = i / 60.0
    tr = evaluate_transformation_v5(t)
    is_cut = any(abs(t - ct) < 0.017 for ct in CUT_TIMES)

    s = skia.Surface(720, 1280)
    c = s.getCanvas()
    c.scale(2.0 / 3.0, 2.0 / 3.0)

    power = tr.aura_power
    cam_state = None
    dof_hint = 0.0

    def apply_cam(z: float, x: float = 540.0, y: float = 960.0, r: float = 0.0, dof: float = 0.0):
        nonlocal cam_state, dof_hint
        dof_hint = dof
        cam_state = CAM_V5.evaluate(t, z, x, y, r, is_cut=is_cut, dof_hint=dof)
        c.translate(540.0 + cam_state.shake_x, 960.0 + cam_state.shake_y)
        c.rotate(cam_state.roll)
        c.scale(cam_state.zoom, cam_state.zoom)
        c.translate(-cam_state.x, -cam_state.y)
        if not (31.2 <= t < 35.5):
            quadra_v5(c, t, cam_state.zoom, cam_state.x, cam_state.y, tr.atmosphere_dim, power, tr.ground_crack, tr.blast_burst)

    c.save()
    c.clear(0xFF14122E)

    if t < 1.32:
        f = float(np.interp(t, [0, 0.24, 0.49, 0.86, 1.32], [449, 463, 468, 483, 501]))
        apply_cam(
            1.24 + 0.55 * (1 - smootherstep(t, 0, 0.38)) + 0.28 * smootherstep(t, 0.75, 1.32),
            540 - 85 * pulso(t, 0.36, 0.25), 924,
            -6 + 11 * smootherstep(t, 0.1, 1.22), dof=0.14,
        )
        draw_aura_v5(c, 540, 1405, 0.94, 0.0, t)
        draw_speedlines_v5(c, 540, 945, t, 46, 0.86, 0xACFFFF, 150)
        draw_nico_scene_v5(c, t, f, 1.0, ghosts=True)
        D._draw_dodge_ball_act(c, f, (540, 1405))
        draw_foreground_parallax(c, 1080, 1920, t, 45.0, 0.9, 0.0)

    elif 17.18 <= t < 19.0 or 26.2 <= t < 27.25 or 46.2 <= t < 48.13:
        cam_state = CAM_V5.evaluate(t, 1.0, 540, 960, 0.0, is_cut=is_cut, dof_hint=0.06)
        draw_overhead_shot_v5(c, t, ball_v5)

    elif 31.2 <= t < 35.5:
        local_u = (t - 31.2) / (35.5 - 31.2)
        if t < 33.96:
            z_m = 1.04 + 0.22 * smootherstep(t, 31.2, 33.96)
            r_m = 0.0
        else:
            z_m = 1.56 - 0.34 * smootherstep(t, 33.96, 34.55)
            r_m = -3.2 * (1.0 - smootherstep(t, 33.96, 34.55))
        cam_state = CAM_V5.evaluate(t, z_m, 540, 960, r_m, is_cut=is_cut, dof_hint=0.20)
        eye_open = smootherstep(t, 33.86, 34.18)
        reflect_b = smootherstep(t, 34.08, 34.75)
        draw_eye_macro_v5(
            c, t, local_u, tr.eye_silver, eye_open, reflect_b,
            shake_x=cam_state.shake_x, shake_y=cam_state.shake_y,
            zoom=cam_state.zoom, roll=cam_state.roll,
        )
        if t > 34.05:
            draw_speedlines_v5(c, 540, 960, t, 40, 0.78, 0x90FCFF, int(155 * smootherstep(t, 34.05, 35.3)))

    else:
        if (
            t < 3.12 or 11.48 <= t < 13.38 or 15.17 <= t < 16.36
            or 19.0 <= t < 21.33 or 44.22 <= t < 46.2 or 49.93 <= t < 50.77 or t >= 58.42
        ):
            rid = 5 if 11.0 < t < 19.0 else 8
            p = 0.69 + 0.038 * sin(t * 3)
            if 11 < t < 14:
                p = 0.68 - 0.115 * pulso(t, 12.54, 0.25) + 0.31 * smootherstep(t, 12.57, 13.16)
            if 19 < t < 22:
                p = 0.65 + 0.32 * smootherstep(t, 19.55, 20.32) - 0.30 * smootherstep(t, 20.96, 21.33)
            if 49 < t < 51:
                p = 0.68 + 0.28 * smootherstep(t, 50.0, 50.76)

            z = 1.42 + 0.29 * smootherstep(t, 11.48, 12.58) - 0.32 * smootherstep(t, 12.6, 13.32) if t < 14 else 1.43 - 0.17 * pulso(t, 20.62, 0.38)
            if t < 3.12:
                z = 1.46 + 0.76 * smootherstep(t, 1.32, 2.68)
            if 15 < t < 17 or 44 < t < 46.2 or t > 58:
                z = 1.78 + 0.28 * max(
                    smootherstep(t, 15.17, 16.32) if t < 17 else 0,
                    smootherstep(t, 44.22, 46.16) if t < 48 else 0,
                    smootherstep(t, 58.5, 59.24),
                )
            if 12.17 <= t < 12.92:
                z = 2.32 + 0.14 * smootherstep(t, 12.17, 12.92)
                apply_cam(z, 718, 858, 7 - 9 * smootherstep(t, 12.17, 12.92), dof=0.22)
            elif 45.02 <= t < 46.2:
                apply_cam(3.04 + 0.36 * smootherstep(t, 45.02, 46.2), 594, 766, -4, dof=0.26)
            else:
                apply_cam(
                    z, 603 - 18 * pulso(t, 20.63, 0.36),
                    970 - 149 * (z - 1) + 114 * pulso(t, 20.62, 0.3),
                    3 - 6 * smootherstep(t, 12.68, 13.32), dof=0.14,
                )
            accent = sum(pulso(t, h, 0.17) for h in (1.9, 2.54, 12.46, 15.51, 16.07, 20.32, 45.67, 50.52, 58.92))
            bx_r, by_r = draw_rival_player_v5(
                c, 540, 1420, 1.64, rid, min(1.0, p + 0.045 * accent),
                smootherstep(t, 58.45, 58.75), t,
                fala(t) if t < 3.12 or 15.17 < t < 16.36 else 0.0,
                aura_bounce=power * 0.4,
            )
            if 19 < t < 22:
                bounce = max(0.0, 1.0 - abs(t - 20.62) / 0.35) ** 1.7
                by_r += (1344 - by_r) * bounce
                bx_r += (805 - bx_r) * bounce
            if 12.99 < t < 13.38:
                u = (t - 12.99) / 0.39
                bx_r, by_r = bx_r + (540 - bx_r) * u, by_r + (850 - by_r) * u
                ball_v5(c, bx_r, by_r, 74 + 620 * (u ** 4), t, 18, 25)
            elif t < 58:
                ball_v5(c, bx_r, by_r, 76, t)

        elif 5.25 <= t < 8.48 or 21.33 <= t < 23.26:
            apply_cam(
                1.16 + 0.51 * (1 - smootherstep(t, 21.33, 22.23)) if t > 20 else 1.29,
                540 if t > 20 else 462 + 156 * smootherstep(t, 5.25, 8.48), 970, 0, dof=0.10,
            )
            if t > 20:
                lineup_v5(c, t)
            else:
                for j in (-1, 1):
                    rx_p, ry_p = draw_rival_player_v5(
                        c, 540 + 250 * j, 1340 + 50 * j, 1.25,
                        8 if j > 0 else 5, 0.69 + 0.06 * sin(4 * t + j), 0.0, t,
                    )
                    ball_v5(c, rx_p, ry_p, 63, t)
                ph_ots = NICO_OTS_V5.step_physics((350, 1790), D.poses[173], t, 0.0, 0.0)
                NICO_OTS_V5.draw(c, (350, 1790), D.poses[173], ph_ots, t_s=t, font_fn=D._font)

        elif 8.48 <= t < 11.48 or 48.13 <= t < 49.93 or 53.52 <= t < 55.61:
            step = smootherstep(t, 53.79, 54.52) if t > 50 else 0.0
            apply_cam(
                3.32 + 0.52 * smootherstep(t, 8.48, 11.47) if t < 12 else 3.32 + 0.4 * step,
                743 + step * 135, 1352, -3 + 5 * step, dof=0.22,
            )
            draw_path(c, 0xFB3254, [(774, 1120), (1300, 1120), (1300, 1700), (900, 1700)], alpha=170)
            draw_line(c, WHITE, 18, (774, 1120), (900, 1700))
            draw_nico_scene_v5(c, t, 650 + 8 * sin(t * 3), power, step=step)

        else:
            z, r, y, x = 1.22, 2 - 4 * smootherstep(t, 25, 30), 960.0, 540.0
            f = 77 + 23 * pulso(t, 23.86, 0.28)
            dof = 0.12
            if t < 5.25 or 23.26 <= t < 25.0 or t >= 55.61:
                z, y = 1.69 + 0.31 * max(pulso(t, 4.26, 0.89), pulso(t, 24.0, 0.7), pulso(t, 57.85, 0.66)), 825.0
                f = 650 if t < 5.25 else (104 if t > 55 else f)
                dof = 0.18
            elif t < 19.0:
                z = 1.22 + 0.26 * pulso(t, 16.49, 0.22)
                f = 73 + 32 * smootherstep(t, 16.21, 16.78)
                if 14.0 < t < 15.17:
                    z, y, dof = 2.28, 830.0, 0.22
            elif t < 31.2:
                z = 1.13 + 0.98 * smootherstep(t, 26.0, 31.2)
                y = 960.0 - 150.0 * smootherstep(t, 26.0, 31.2)
                f = 226 + 60 * smootherstep(t, 25.0, 31.2)
                dof = 0.18
            elif t < 44.22:
                f = 352 + 57 * smootherstep(t, 35.5, 38.0) if t < 38.0 else float(dodge_curve(t))
                z = 1.23 + 0.88 * (1 - smootherstep(t, 35.5, 36.84)) + 0.54 * smootherstep(t, 42.76, 44.22)
                y = 960.0 - 150.0 * (z - 1.0) - 190.0 * exp(-(((t - 41.26) / 0.27) ** 2))
                r = (
                    -5.5 * pulso(t, 39.85, 0.24)
                    + 6.5 * pulso(t, 40.52, 0.22)
                    - 9.5 * pulso(t, 41.26, 0.26)
                    + 5.5 * pulso(t, 42.10, 0.28)
                )
                x += -55 * pulso(t, 39.83, 0.26) + 67 * pulso(t, 41.95, 0.34)
                dof = 0.14
            else:
                f = 650 + 20 * sin(4 * t)
                z = 1.26 + 0.25 * smootherstep(t, 50.77, 52.3)
                if 52.33 < t < 53.52:
                    z, y, dof = 2.32, 829.0, 0.22

            if 3.92 <= t < 5.25:
                z, y, x, r, dof = 2.77 + 0.19 * smootherstep(t, 3.92, 5.25), 827, 535, -3, 0.24
            elif 29.13 <= t < 31.2:
                z, y, r, dof = 2.70 + 0.45 * smootherstep(t, 29.13, 31.2), 828, 0, 0.26
            elif 37.36 <= t < 38.94:
                z, y, x, r, dof = 2.58 - 0.22 * smootherstep(t, 37.36, 38.94), 816, 545 + 48 * smootherstep(t, 37.36, 38.94), -4, 0.22
            elif 39.58 <= t < 40.16:
                z, y, x, dof = 1.37, 958, 489, 0.14
            elif 42.91 <= t < 44.22:
                z, y, r, dof = 1.79 + 0.44 * smootherstep(t, 42.91, 44.22), 828, 3, 0.20
            elif 57.24 <= t < 58.42:
                z, y, r, dof = 1.81, 726, 0, 0.18

            apply_cam(z, x, y, r, dof=dof)

            if 25.0 <= t < 29.4:
                D._draw_orbit_balls(c, t * 49, 540, 1020, 405 - 28 * (t - 25), 65)

            # Expanding ground shockwaves on awakening explosion!
            draw_ground_shockwave_v5(c, 540, 1405, t, 35.58, 0x58F8FF, 0.78, 820.0)
            draw_ground_shockwave_v5(c, 540, 1405, t, 36.54, 0xC8FAFF, 0.68, 720.0)

            # Multi-layer Ultra Instinct Aura + spectral reveal + branching lightning
            draw_aura_v5(
                c, 540, 1405,
                power * (0.98 if t < 44.2 else 0.40),
                tr.spectral_alpha, t,
                compress=tr.energy_compress, seed_aura=tr.aura_seed,
            )

            if 35.5 < t < 43.2 or 16.4 < t < 17.45:
                draw_speedlines_v5(c, 540, 945, t, 48, 0.86, 0xACFFFF, 165)

            # Levitating court pebbles before blast & flying shards during blast!
            DEBRIS_V5.draw(c, 540, 1405, t, tr.debris_levitate, tr.blast_burst, t - 35.58)

            eye_val = 1.0 - smootherstep(t, 29.22, 29.71) + smootherstep(t, 33.0, 34.0)
            draw_nico_scene_v5(c, t, f, power, eye=eye_val, ghosts=(38.8 < t < 43.1))

            if 13.38 <= t < 14.0 or 16.36 <= t < 17.18:
                u = (t - 13.38) / 0.62 if t < 14.0 else (t - 16.36) / 2.58
                bx = 1200 - 1540 * u if t < 14.0 else -115 + 1380 * (1 - (1 - u) ** 3)
                by = 520 - 112 * sin(pi * u) if t < 14.0 else 483 + 820 * u * u
                ball_v5(c, bx, by, 78 + 68 * u, t, -36 if t < 14.0 else 35, 18)
            if 38.0 < t < 43.1:
                D._draw_dodge_ball_act(c, f, (540, 1405))
            if 50.77 < t < 52.33:
                u = (t - 50.77) / 1.56
                ball_v5(c, 1090 - 494 * u, 1040 - 180 * sin(pi * u), 149 - 83 * u, t * 0.25)

            # Foreground atmospheric dust/energy motes
            if power > 0.15 or tr.debris_levitate > 0.1:
                draw_foreground_parallax(c, 1080, 1920, t, 28.0 * power, power, 0.0)

    c.restore()

    if 57.24 <= t < 58.42:
        painel(c, t, lambda layer: draw_rival_player_v5(layer, 427, 1660, 3.56, 8, 0.66, 0.0, t, 0.0))

    # Motion carried through cuts
    for cut, direction in (
        (1.32, 1), (13.38, -1), (16.36, 1), (17.18, 1), (26.2, -1),
        (38.94, 1), (46.2, -1), (57.24, 1), (23.26, -1), (35.5, 1), (44.22, -1),
    ):
        if abs(t - cut) < 0.14:
            passagem(c, t, cut, direction, 0xFFE4A6 if t < 24 else 0xACEDFF)

    if t < 1.32:
        label(c, "INSTINTO SUPERIOR", 294, 76, 0xACFFFF)

    onda(c, t, 20.61, 775, 1240, 0xFFE17E)
    onda(c, t, 21.58, 540, 1040, 0x80FFDF)
    onda(c, t, 36.54, 540, 960, 0xCCFAFF, 0.67)
    onda(c, t, 54.48, 492, 1110, 0xFFE474, 0.30)

    for k, marco in enumerate((0.34, 1.06, 13.38, 16.58, 39.83, 40.48, 41.26, 41.97, 42.54)):
        passagem(c, t, marco, (-1) ** k, 0xDCFAFF if t > 19 or t < 2 else 0xFFDC88)

    flash_val = 0.0
    for hit in (0.34, 1.06, 13.35, 20.62, 21.64, 34.14, 35.58, 36.55, 39.83, 40.48, 41.26, 41.97, 42.54, 54.52):
        if 0.0 <= t - hit < 0.10:
            pk = 0.42 if hit in (35.58, 36.55) else 0.12
            flash_val = max(flash_val, pk * (1.0 - (t - hit) / 0.10) ** 2)

    raw_bgra = s.makeImageSnapshot().tobytes()

    # GPU Compositing Pass (RTX 4060 ModernGL): Selective Bloom (preserves skin tone!), Heat Distortion, Motion Blur, DOF, Chroma, Impact Frames!
    if use_gpu:
        cs = cam_state or CAM_V5.evaluate(t, 1.0)
        raw_bgra = get_compositor().process_bgra(
            raw_bgra,
            t_s=t,
            bloom_amt=0.12 + 0.30 * power + 0.16 * tr.blast_burst,
            bloom_thresh=0.84 - 0.10 * power,
            distort=0.45 * power + 0.75 * tr.blast_burst,
            distort_center=(0.5, 0.56),
            blur_vec=cs.blur_vec,
            radial_blur=cs.radial_blur,
            chroma=cs.chroma,
            dof=cs.dof_amt,
            bnw=tr.impact_bnw,
            bnw_inv=tr.impact_bnw_inv,
            flash=flash_val,
            ui_grade=power,
        )

    # Draw crisp subtitles AFTER GPU compositing so text never blurs or distorts!
    img_arr = np.frombuffer(raw_bgra, dtype=np.uint8).reshape((1280, 720, 4)).copy()
    s_sub = skia.Surface.MakeRasterDirect(
        skia.ImageInfo.Make(720, 1280, skia.ColorType.kBGRA_8888_ColorType, skia.AlphaType.kPremul_AlphaType),
        img_arr,
    )
    cs_sub = s_sub.getCanvas()
    cs_sub.scale(2.0 / 3.0, 2.0 / 3.0)
    a_t, txt = next(item for item in reversed(subs) if item[0] <= t)
    if txt != "-":
        label(
            cs_sub, txt,
            1535 + 24 * exp(-23 * (t - a_t)),
            89 if len(txt) < 16 else 71,
            0xA3FBFF if 35.4 < t < 44.0 else (0xFFDB49 if len(txt) < 16 else WHITE),
        )
    return img_arr.tobytes()


def render_range_mp4(start_f: int, end_f: int, out_mp4: Path, use_cpu: bool = False) -> float:
    t0 = time.perf_counter()
    NICO_V5.rig.reset_temporal()
    CAM_V5.reset()
    _GHOST_RING.clear()
    encoder = ["libx264", "-preset", "veryfast"] if use_cpu else ["h264_nvenc", "-preset", "p4"]
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "720x1280", "-r", "60", "-i", "-",
        "-c:v", *encoder, "-b:v", "9M", "-pix_fmt", "yuv420p", str(out_mp4),
    ]
    p = sp.Popen(cmd, stdin=sp.PIPE)
    for i in range(start_f, end_f):
        p.stdin.write(render_frame_v5(i, use_gpu=True))
    p.stdin.close()
    ret = p.wait()
    if ret != 0:
        raise RuntimeError(f"FFmpeg failed with exit code {ret}")
    return time.perf_counter() - t0


def generate_model_sheet(out_path: Path) -> None:
    """Generates Nico V5 Character Model Sheet: turnarounds, action/rest/UI poses, 12 expressions & 9 hands."""
    from PIL import Image

    W, H = 1920, 1600
    s = skia.Surface(W, H)
    c = s.getCanvas()
    c.clear(0xFF171832)

    fn_title = D._font(42)
    fn_lbl = D._font(22)
    c.drawString("NICO ENGINE V5 — CHARACTER MODEL SHEET, 12 EXPRESSOES & 9 MAOS", 42, 58, fn_title, make_paint(0x72FAFF))

    rig = NicoCharacterV5(scale=0.62)
    base_p = D.pose_eval.sample(652)

    # Row 1: 8 Turnarounds & Action/UI Poses
    views = [
        ("FRENTE", 0, 0, 0.0, 652),
        ("3/4 DIR", 38, 32, 0.0, 652),
        ("PERFIL DIR", 88, 76, 0.0, 652),
        ("PERFIL ESQ", -88, -76, 0.0, 652),
        ("COSTAS", 168, 158, 0.0, 578),
        ("REPOUSO", -14, -10, 0.0, 652),
        ("ESQUIVA", 54, 70, 0.0, 465),
        ("INSTINTO SUP.", 24, 20, 1.0, 436),
    ]
    for idx, (lbl, hy, cy, uip, pf) in enumerate(views):
        cx = 120 + idx * 235
        cy_pos = 480
        card = skia.Rect.MakeXYWH(cx - 108, 95, 216, 430)
        c.drawRect(card, make_paint(0x212346))
        c.save()
        c.clipRect(card)
        p = D.pose_eval.sample(pf)
        p["head_yaw"] = hy
        p["chest_yaw"] = cy
        p["pelvis_yaw"] = cy * 0.8
        p["hip_x"] = 0.0
        p["jump_y"] = 0.0
        p["body_roll"] = 0.0
        rig.rig.reset_temporal()
        ph = rig.step_physics((cx, cy_pos), p, idx * 0.5, uip * 6.0, 0.0)
        if uip > 0.5:
            draw_aura_v5(c, cx, cy_pos, 0.75, 0.0, 1.2)
        rig.draw(c, (cx, cy_pos), p, ph, ui_power=uip, hair_ui=uip, t_s=1.2, font_fn=D._font)
        c.restore()
        c.drawString(lbl, cx - fn_lbl.measureText(lbl) / 2, 515, fn_lbl, make_paint(WHITE))

    # Row 2: 12 Reusable Facial Expressions (2 rows x 6)
    c.drawString("12 EXPRESSOES FACIAIS REUTILIZAVEIS", 42, 578, D._font(28), make_paint(0xFFD83B))
    for idx, ename in enumerate(list(EXPRESSIONS.keys())[:12]):
        col_i, row_i = idx % 6, idx // 6
        cx = 165 + col_i * 315
        cy_pos = 735 + row_i * 250
        c.drawRect(skia.Rect.MakeXYWH(cx - 140, cy_pos - 125, 280, 232), make_paint(0x212346))
        c.save()
        c.translate(cx, cy_pos - 10)
        c.scale(0.68, 0.68)
        uip = 1.0 if ename == "ultra_power" else 0.0
        draw_nico_head_v5(c, 12.0, 0.0, uip, uip, 1.0, ename, 0.0, (0, 0), np.zeros(9), t_s=1.0)
        c.restore()
        lbl = ename.upper()
        c.drawString(lbl, cx - fn_lbl.measureText(lbl) / 2, cy_pos + 96, fn_lbl, make_paint(WHITE))

    # Row 3: 9 Articulated Hand Poses
    c.drawString("BIBLIOTECA DE 9 MAOS (SEM INVERSAO DE POLEGAR)", 42, 1148, D._font(28), make_paint(0xFFD83B))
    for idx, hpose in enumerate(HAND_POSES):
        cx = 115 + idx * 210
        cy_pos = 1350
        c.drawRect(skia.Rect.MakeXYWH(cx - 95, cy_pos - 145, 190, 260), make_paint(0x212346))
        c.save()
        c.translate(cx - 28, cy_pos - 20)
        c.scale(2.1, 2.1)
        draw_hand_v5(c, np.array([0.0, 0.0]), np.array([58.0, -8.0]), hpose, 1.0, 0xFFBC8E, 0xDA7D62)
        c.restore()
        lbl = hpose.upper()
        c.drawString(lbl, cx - fn_lbl.measureText(lbl) / 2, cy_pos + 100, fn_lbl, make_paint(WHITE))

    raw = s.makeImageSnapshot().tobytes()
    Image.frombytes("RGBA", (W, H), raw, "raw", "BGRA").convert("RGB").save(out_path, quality=94)


def generate_keyframe_board(times: list[float], out_path: Path) -> None:
    from PIL import Image, ImageDraw

    cols, rows = 5, (len(times) + 4) // 5
    tw, th = 216, 384
    board = Image.new("RGB", (cols * tw, rows * th), (15, 15, 25))
    draw = ImageDraw.Draw(board)
    for idx, t in enumerate(times):
        NICO_V5.rig.reset_temporal()
        CAM_V5.reset()
        _GHOST_RING.clear()
        # Warm up 3 frames for physics & ghost continuity
        f_tgt = round(t * 60)
        for wf in range(max(0, f_tgt - 4), f_tgt):
            render_frame_v5(wf, use_gpu=False)
        raw = render_frame_v5(f_tgt, use_gpu=True)
        im = Image.frombytes("RGBA", (720, 1280), raw, "raw", "BGRA").convert("RGB").resize((tw, th), Image.LANCZOS)
        x, y = (idx % cols) * tw, (idx // cols) * th
        board.paste(im, (x, y))
        draw.rectangle([x + 4, y + 4, x + 84, y + 24], fill=(0, 0, 0))
        draw.text((x + 8, y + 7), f"t={t:.2f}s", fill=(130, 250, 255))
    board.save(out_path, quality=93)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "test15"
    out_dir = EP_DIR / "v5_out"
    out_dir.mkdir(exist_ok=True)
    use_cpu = "--cpu" in sys.argv

    if mode == "modelsheet":
        ms = out_dir / "prancha-personagens-v5.jpg"
        generate_model_sheet(ms)
        print("Model sheet saved:", ms)

    elif mode == "test15":
        PROFILER.reset()
        # 1. Build V5 layered audio mix
        mix_wav = out_dir / "mix_v5.wav"
        build_mix_v5(EP_DIR / "voz.wav", EP_DIR / "trilha.mp3", mix_wav, 60.0)
        # 2. Render 15s priority sequence (29.0s -> 44.0s = frames 1740..2640)
        raw_mp4 = out_dir / "teste-15s-raw-v5.mp4"
        final_mp4 = out_dir / "Teste-15s-V5.mp4"
        elapsed = render_range_mp4(1740, 2640, raw_mp4, use_cpu=use_cpu)
        mux_and_master_audio(raw_mp4, mix_wav, final_mp4, ss=29.0, dur=15.0)
        # 3. Generate 20-frame keyframe contact sheet (exact same timestamps as V4 audit!)
        times_29_44 = [29.2, 30.2, 31.8, 33.8, 34.4, 35.6, 36.2, 36.8, 37.8, 38.6, 39.6, 39.83, 40.48, 41.0, 41.26, 41.97, 42.54, 43.2, 43.8, 44.1]
        generate_keyframe_board(times_29_44, out_dir / "quadros-chave-29-44-v5.jpg")
        # 4. Save profiler proof
        (out_dir / "profiler_test15_v5.json").write_text(json.dumps({"render_s": round(elapsed, 2), "modules": PROFILER.summary()}, indent=2))
        print(f"TEST 15s DONE in {elapsed:.2f}s -> {final_mp4}")

    elif mode == "rivals":
        # Render rival showcase clips: Cinco throw (11.5..14.0s) & Oito bounce + clones (19.0..24.5s)
        mix_wav = out_dir / "mix_v5.wav"
        if not mix_wav.exists():
            build_mix_v5(EP_DIR / "voz.wav", EP_DIR / "trilha.mp3", mix_wav, 60.0)
        raw_c = out_dir / "teste-cinco-raw-v5.mp4"
        out_c = out_dir / "Teste-Cinco-V5.mp4"
        render_range_mp4(690, 840, raw_c, use_cpu=use_cpu)
        mux_and_master_audio(raw_c, mix_wav, out_c, ss=11.5, dur=2.5)

        raw_o = out_dir / "teste-oito-raw-v5.mp4"
        out_o = out_dir / "Teste-Oito-Clones-V5.mp4"
        render_range_mp4(1140, 1470, raw_o, use_cpu=use_cpu)
        mux_and_master_audio(raw_o, mix_wav, out_o, ss=19.0, dur=5.5)

        times_riv = [12.0, 12.6, 13.1, 14.5, 17.8, 19.8, 20.62, 21.8, 22.8, 23.9, 26.6, 45.4, 47.2, 54.4, 57.6]
        generate_keyframe_board(times_riv, out_dir / "quadros-rivais-e-aerea-v5.jpg")
        print("RIVALS TEST DONE:", out_c, out_o)

    elif mode == "parte":
        start_f, end_f = int(sys.argv[2]), int(sys.argv[3])
        out_p = out_dir / f"parte-v5-{start_f}.mp4"
        dt = render_range_mp4(start_f, end_f, out_p, use_cpu=use_cpu)
        print(f"PARTE {start_f}-{end_f} DONE in {dt:.2f}s")

    elif mode == "full":
        PROFILER.reset()
        mix_wav = out_dir / "mix_v5.wav"
        build_mix_v5(EP_DIR / "voz.wav", EP_DIR / "trilha.mp3", mix_wav, 60.0)
        raw_full = out_dir / "cena-v5.mp4"
        final_full = out_dir / "Nico-01-V5.mp4"
        elapsed = render_range_mp4(0, 3600, raw_full, use_cpu=use_cpu)
        mux_and_master_audio(raw_full, mix_wav, final_full)
        (out_dir / "profiler_full_v5.json").write_text(json.dumps({"render_s": round(elapsed, 2), "modules": PROFILER.summary()}, indent=2))
        print(f"FULL EPISODE V5 DONE in {elapsed:.2f}s -> {final_full}")
