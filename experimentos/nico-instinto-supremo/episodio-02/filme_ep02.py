"""NICO ENGINE V5.1 — Episode 02 ('Sempre no Mesmo Lugar') with Brand-New Sunset Schoolyard & Explosive 0-3s Hook."""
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

EP2_DIR = Path(__file__).resolve().parent
EXP_DIR = EP2_DIR.parent
EP1_DIR = EXP_DIR / "episodio-01"
sys.path.insert(0, str(EXP_DIR))
sys.path.insert(0, str(EXP_DIR / "v2" / "src"))

from atuacao import envelope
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
from engine_v5.sound_design.mixer_v5 import mux_and_master_audio
from engine_v5.sound_design.sfx_ep02 import build_ep02_preview_mix
from engine_v5.vfx.effects_v5 import draw_ground_shockwave_v5, draw_speedlines_v5
from engine_v5.vfx.gpu_compositor import GLCompositorV5
from engine_v5.vfx.teleport_v5 import (
    draw_golden_aura_v5,
    draw_overhead_teleport_pattern_v5,
    draw_superspeed_trails_v5,
    draw_teleport_flash_v5,
)

D = InstintoSupremoV2Director(EXP_DIR / "v2" / "assets" / "audio")
NICO = NicoCharacterV5(scale=1.42)
CAM = CameraRigV5()
_GPU: GLCompositorV5 | None = None

# Auto-detect Flow / Gemini TTS voice if user downloaded voz.wav or voz.mp3 into episodio-02/
VOICE_FILE: Path | None = None
for cand in ("voz.wav", "voz.mp3"):
    if (EP2_DIR / cand).exists():
        VOICE_FILE = EP2_DIR / cand
        break

VOICE_ENV: np.ndarray | None = None
if VOICE_FILE is not None:
    raw_v = sp.check_output(["ffmpeg", "-v", "error", "-i", str(VOICE_FILE), "-ar", "48000", "-ac", "1", "-f", "s16le", "-"])
    VOICE_ENV = envelope(np.frombuffer(raw_v, "<i2"), 48000)


def speech_at(t: float, fallback_active: bool) -> float:
    if VOICE_ENV is not None:
        return float(VOICE_ENV[min(round(t * 60), len(VOICE_ENV) - 1)])
    return 0.65 * abs(sin(t * 15.0)) if fallback_active else 0.0


PREVIEW_SUBS = [
    (0.00, "1 CENTÍMETRO..."),
    (0.66, "SUMIU?!"),
    (1.48, "JÁ PERDEU!"),
    (2.85, "APOSTO QUE TE PEGO"),
    (3.95, "SEM DAR UM PASSO!"),
    (5.05, "ENTÃO BOA SORTE!"),
    (6.85, "O UM ESCOLHEU"),
    (8.10, "SUPER VELOCIDADE!"),
    (9.85, "TELETRANSPORTE"),
    (10.90, "DO RELÂMPAGO!"),
    (11.85, "ATRÁS DE VOCÊ!"),
    (12.65, "SÓ QUE O UM PERCEBEU"),
    (13.85, "UM PADRÃO..."),
]

CUT_TIMES = {0.34, 0.65, 1.45, 2.8, 5.0, 6.8, 9.8, 12.6}


def get_gpu() -> GLCompositorV5:
    global _GPU
    if _GPU is None:
        _GPU = GLCompositorV5(720, 1280)
    return _GPU


@lru_cache(maxsize=6)
def bg_sunset_v5(dim_b: int, wind_b: int):
    d = dim_b / 4.0
    w = wind_b / 2.0
    s = skia.Surface(1440, 1920)
    c = s.getCanvas()
    c.clear(0xFF14122E)
    c.translate(180, 0)
    draw_anime_sunset_sky_v5(c, 1080, 1920, 835.0, 1.0, d, GOLD_ACCENT, 0.0, 0.0, wind=w)
    return s.makeImageSnapshot()


@lru_cache(maxsize=64)
def bg_fence_v5(dim_b: int, frame: int, shock_b: int):
    d = dim_b / 4.0
    sh = shock_b / 2.0
    s = skia.Surface(1440, 480)
    c = s.getCanvas()
    c.clear(0)
    c.translate(180, -500)
    draw_fence_and_crowd_v5(c, 1080, 835.0, 0.43 - 0.39 * cos(frame * pi / 30), d, sh, 0.0, 0.0)
    return s.makeImageSnapshot()


def draw_court_v5(
    c: skia.Canvas,
    t: float,
    z: float,
    x: float,
    y: float,
    dim: float,
    energy_p: float = 0.0,
    impact_x: float = 540.0,
    scorch: tuple = (),
) -> None:
    db = int(round(clamp(dim, 0.0, 1.0) * 4))
    wb = int(round(clamp(energy_p, 0.0, 1.0) * 2))
    c.save()
    c.translate(540 + (x - 540) * 0.45, 835 + (y - 960) * 0.09)
    k = 1.0 - 0.19 * (1.0 - 1.0 / max(0.5, z))
    c.scale(k, k)
    c.drawImage(bg_sunset_v5(db, wb), -720, -835)
    c.restore()
    c.drawImage(bg_fence_v5(db, abs(round(t * 30) % 60 - 30), wb), -180 + (x - 540) * 0.25, 500)
    draw_multisport_court_v5(c, 1080, 1920, 835.0, 1405.0, dim, energy_p, GOLD_ACCENT, impact_x, scorch)


def draw_label(c: skia.Canvas, txt: str, y: float, size: float, color: int) -> None:
    fn = D._font(size)
    fn.setSize(min(size, size * 936 / max(1, fn.measureText(txt))))
    x = 540 - fn.measureText(txt) / 2
    for w, col, dy in ((21, 0x0C0A25, 6), (15, 0x0C0A25, 0), (0, color, 0)):
        c.drawString(txt, x, y + dy, fn, make_paint(col, w))


def render_ep02_frame(i: int, use_gpu: bool = True) -> bytes:
    t = i / 60.0
    is_cut = any(abs(t - ct) < 0.017 for ct in CUT_TIMES)

    s = skia.Surface(720, 1280)
    c = s.getCanvas()
    c.scale(2.0 / 3.0, 2.0 / 3.0)

    flash_val = 0.0
    # Sakuga B&W impact frames at exact teleport vanish (0.65s = f39,40) and final rear teleport (11.9s = f714)
    bnw = i in (39, 40, 606, 714)
    bnw_inv = i in (40, 714)
    ui_grade = 0.0
    cam_state = None

    def set_cam(z: float, x: float = 540.0, y: float = 960.0, r: float = 0.0, dof: float = 0.12, dim: float = 0.0, ep: float = 0.0, ix: float = 540.0, scorch: tuple = ()):
        nonlocal cam_state
        cam_state = CAM.evaluate(t, z, x, y, r, is_cut=is_cut, dof_hint=dof)
        c.translate(540.0 + cam_state.shake_x, 960.0 + cam_state.shake_y)
        c.rotate(cam_state.roll)
        c.scale(cam_state.zoom, cam_state.zoom)
        c.translate(-cam_state.x, -cam_state.y)
        draw_court_v5(c, t, cam_state.zoom, cam_state.x, cam_state.y, dim, ep, ix, scorch)

    c.save()
    c.clear(0xFF14122E)

    # =========================================================================
    # EXPLOSIVE ANIME HOOK (0.00s -> 2.80s): 1cm from touch -> Vanish -> Behind you!
    # =========================================================================
    if t < 0.34:
        # 0.00-0.34s: Extreme tension — Rival #1's super-speed hand 1cm from Nico's shoulder!
        u = smootherstep(t, 0.0, 0.34)
        ui_grade = 0.35
        set_cam(2.15 + 0.45 * u, 540, 910, -7.0, dof=0.28, dim=0.35, ep=0.4)
        draw_speedlines_v5(c, 540, 910, t, 54, 0.92, 0x38FF9C, 175)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "focused"
        ps["head_yaw"] = -28.0
        ph = NICO.step_physics((610.0, 1405.0), ps, t, 3.0, 2.0)
        NICO.draw(c, (610.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, rim_strength=0.85, t_s=t, font_fn=D._font)
        # Rival #1's giant foreground reaching hand lunging right at Nico's shoulder!
        hx = 295.0 + 185.0 * u
        hy = 985.0 - 14.0 * u
        draw_superspeed_trails_v5(c, hx - 90, hy + 240, 1.0, t, 0x38FF9C, 1.0)
        c.save()
        c.translate(hx, hy)
        c.scale(2.8, 2.8)
        draw_hand_v5(c, np.array([0.0, 0.0]), np.array([62.0, -4.0]), "grab", 1.0, 0xFFCC9E, 0xD88862, rim_col=0x38FF9C, rim_amt=1.0)
        c.restore()

    elif t < 0.65:
        # 0.34-0.65s: Extreme Eye Macro — Nico's eye flashes with golden lightning right before vanish!
        u = (t - 0.34) / 0.31
        ui_grade = 0.55
        cam_state = CAM.evaluate(t, 1.25 + 0.38 * u, 540, 960, -4.0 * u, is_cut=is_cut, dof_hint=0.22)
        draw_eye_macro_v5(c, t, 0.85, 0.25 + 0.65 * u, 1.0, 0.0, cam_state.shake_x, cam_state.shake_y, cam_state.zoom, cam_state.roll)
        # Golden lightning glint inside macro eye
        draw_speedlines_v5(c, 540, 960, t, 46, 0.85, GOLD_ACCENT, int(190 * u))

    elif t < 1.45:
        # 0.65-1.45s: Rival #1's hand slices through EMPTY AIR where Nico's golden afterimage shatters!
        u = smootherstep(t, 0.65, 1.45)
        ui_grade = 0.55
        set_cam(1.48 - 0.16 * u, 540, 930, 5.0 - 6.0 * u, dof=0.18, dim=0.55, ep=0.9, ix=610.0, scorch=((610.0, 1405.0),))
        draw_speedlines_v5(c, 540, 930, t, 48, 0.90, GOLD_ACCENT, 165)
        # Rival #1 lunging forward past the empty golden ghost of Nico!
        draw_rival_player_v5(c, 365.0 + 95.0 * u, 1415.0, 1.56, 1, 0.95, 0.0, t, speech=0.0)
        # Shattering golden afterimage of Nico fading out
        g_alp = int(175 * (1.0 - u))
        if g_alp > 12:
            ps_g = D.pose_eval.sample(465)
            ph_g = NICO.step_physics((640.0, 1405.0), ps_g, t, 8.0, 5.0)
            NICO.draw(c, (640.0, 1405.0), ps_g, ph_g, ui_power=0.0, eye_open=1.0, t_s=t, ghost_mode=True, ghost_alpha=g_alp, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 640.0, 1130.0, t, 0.65, GOLD_ACCENT, 0.42)
        draw_ground_shockwave_v5(c, 640.0, 1405.0, t, 0.65, GOLD_ACCENT, 0.65, 760.0)
        draw_foreground_parallax(c, 1080, 1920, t, 65.0, 0.9, 0.0)

    elif t < 2.80:
        # 1.45-2.80s: Dramatic reveal — Nico materializes right behind #1's back grinning ("JÁ PERDEU!")
        u = smootherstep(t, 1.45, 2.80)
        ui_grade = 0.40
        set_cam(1.52 + 0.34 * u, 560, 880 - 25 * u, -4.0 + 4.0 * u, dof=0.22, dim=0.35, ep=0.8, ix=650.0, scorch=((650.0, 1405.0),))
        draw_speedlines_v5(c, 640, 880, t, 40, 0.80, GOLD_ACCENT, 130)
        # Rival #1 in foreground-left looking stunned
        draw_rival_player_v5(c, 360.0, 1450.0, 1.66, 1, 0.92, 0.0, t, speech=0.0)
        # Nico appears behind him with golden aura & smug grin
        ps = D.pose_eval.sample(652)
        ps["mood"] = "smug"
        ps["rh_pose"] = "point"
        ps["rh_x"] = 135.0
        ps["rh_y"] = 10.0
        ps["rh_z"] = 65.0
        ph = NICO.step_physics((660.0, 1385.0), ps, t, 6.0, 3.0)
        draw_golden_aura_v5(c, 660.0, 1385.0, 0.92, t)
        NICO.draw(c, (660.0, 1385.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=speech_at(t, 1.55 < t < 2.45), rim_strength=0.95, t_s=t, font_fn=D._font)
        flash_val = draw_teleport_flash_v5(c, 660.0, 1110.0, t, 1.48, GOLD_ACCENT, 0.36)
        draw_ground_shockwave_v5(c, 660.0, 1385.0, t, 1.48, GOLD_ACCENT, 0.55, 620.0)

    elif t < 5.0:
        # BEAT 2: Rival #1 issues the impossible bet ("Aposto que te pego sem dar um passo!")
        u = smootherstep(t, 2.8, 5.0)
        set_cam(1.74 + 0.44 * u, 560, 860 - 40 * u, -2.5 + 4.5 * u, dof=0.22, dim=0.0)
        draw_rival_player_v5(c, 540, 1420, 1.62, 1, 0.32 + 0.14 * sin(t * 3.5), 0.0, t, speech=speech_at(t, 2.95 < t < 4.7))

    elif t < 6.8:
        # BEAT 3: Nico grins confidently ("Então boa sorte!")
        u = smootherstep(t, 5.0, 6.8)
        set_cam(2.15 + 0.28 * u, 540, 835, -3.0, dof=0.24, dim=0.0)
        ps = D.pose_eval.sample(652)
        ps["mood"] = "confident"
        ps["rh_pose"] = "point"
        ps["rh_x"] = 135.0
        ps["rh_y"] = 12.0
        ps["rh_z"] = 68.0
        apply_motion_primitive(ps, "breathing", (t * 0.5) % 1.0, 0.9)
        ph = NICO.step_physics((540.0, 1405.0), ps, t, 1.5, 2.0)
        NICO.draw(c, (540.0, 1405.0), ps, ph, ui_power=0.0, eye_open=1.0, mouth_open=speech_at(t, 5.1 < t < 6.4), t_s=t, font_fn=D._font)

    elif t < 9.8:
        # BEAT 4: Rival #1 unleashes Super Speed across the new golden-hour schoolyard!
        ui_grade = 0.25
        local_t = t - 6.8
        if local_t < 1.0:
            rx = -120.0 + 1320.0 * smootherstep(local_t, 0.0, 0.92)
            vx = 1.0
        elif local_t < 2.0:
            rx = 1200.0 - 1320.0 * smootherstep(local_t, 1.0, 1.92)
            vx = -1.0
        else:
            rx = -120.0 + 1280.0 * smootherstep(local_t, 2.0, 2.95)
            vx = 1.0
        set_cam(1.28 + 0.14 * sin(local_t * 3.0), 540 + (rx - 540) * 0.22, 950, -6.0 * vx, dof=0.14, dim=0.25, ep=0.4)
        draw_speedlines_v5(c, 540, 960, t, 46, 0.85, 0x38FF9C, 145)
        draw_superspeed_trails_v5(c, rx, 1400.0, vx, t, 0x38FF9C, 1.0)
        draw_rival_player_v5(c, rx, 1410.0, 1.48, 1, 0.82, 0.0, t, speech=0.0)
        draw_foreground_parallax(c, 1080, 1920, t, 90.0 * vx, 0.6, 0.0)

    elif t < 12.6:
        # BEAT 5: Nico's 3 Golden Lightning Teleports leaving scorch rings on the court!
        ui_grade = 0.45
        scorch_pts = []
        if t >= 10.1:
            scorch_pts.append((230.0, 1380.0))
        if t >= 11.0:
            scorch_pts.append((820.0, 1365.0))
        if t >= 11.9:
            scorch_pts.append((620.0, 1395.0))

        if t < 10.1:
            nx, ny, pf = 760.0, 1405.0, 465
        elif t < 11.0:
            nx, ny, pf = 230.0, 1380.0, 492
        elif t < 11.9:
            nx, ny, pf = 820.0, 1365.0, 557
        else:
            nx, ny, pf = 620.0, 1395.0, 652

        set_cam(1.24 + 0.22 * smootherstep(t, 9.8, 12.6), 540, 945, -7.0 + 13.0 * smootherstep(t, 10.1, 12.3), dof=0.15, dim=0.48, ep=0.95, ix=nx, scorch=tuple(scorch_pts))
        draw_speedlines_v5(c, 540, 940, t, 50, 0.90, GOLD_ACCENT, 155)
        draw_rival_player_v5(c, 410.0, 1415.0, 1.40, 1, 0.88, 0.0, t, speech=0.0)

        ps = D.pose_eval.sample(pf)
        ps["mood"] = "smug" if t >= 11.9 else "confident"
        ps["rh_pose"] = "point" if t >= 11.9 else "energy"
        ph = NICO.step_physics((nx, ny), ps, t, 7.5, 4.0)
        draw_golden_aura_v5(c, nx, ny, 0.96, t)
        NICO.draw(c, (nx, ny), ps, ph, ui_power=0.0, eye_open=1.0, rim_strength=1.0, t_s=t, font_fn=D._font)

        flash_val = max(
            draw_teleport_flash_v5(c, 230.0, 1120.0, t, 10.1),
            draw_teleport_flash_v5(c, 820.0, 1100.0, t, 11.0),
            draw_teleport_flash_v5(c, 620.0, 1130.0, t, 11.9),
        )
        draw_ground_shockwave_v5(c, 620.0, 1405.0, t, 11.9, GOLD_ACCENT, 0.65, 720.0)
        draw_foreground_parallax(c, 1080, 1920, t, 45.0, 0.8, 0.0)

    else:
        # BEAT 6: Overhead tactical view revealing the fatal pattern behind Rival #1's back!
        ui_grade = 0.28
        cam_state = CAM.evaluate(t, 1.0, 540, 960, 0.0, is_cut=is_cut, dof_hint=0.06)
        draw_overhead_teleport_pattern_v5(c, t, (t - 12.6) / 2.4)

    c.restore()

    raw_bgra = s.makeImageSnapshot().tobytes()
    if use_gpu:
        cs = cam_state or CAM.evaluate(t, 1.0)
        raw_bgra = get_gpu().process_bgra(
            raw_bgra,
            t_s=t,
            bloom_amt=0.14 + 0.26 * ui_grade,
            bloom_thresh=0.83 - 0.08 * ui_grade,
            distort=0.35 * ui_grade,
            blur_vec=cs.blur_vec,
            radial_blur=cs.radial_blur,
            chroma=cs.chroma + flash_val * 0.012,
            dof=cs.dof_amt,
            bnw=bnw,
            bnw_inv=bnw_inv,
            flash=flash_val,
            ui_grade=ui_grade,
        )

    # Crisp captions drawn after GPU shader
    img_arr = np.frombuffer(raw_bgra, dtype=np.uint8).reshape((1280, 720, 4)).copy()
    s_sub = skia.Surface.MakeRasterDirect(
        skia.ImageInfo.Make(720, 1280, skia.ColorType.kBGRA_8888_ColorType, skia.AlphaType.kPremul_AlphaType),
        img_arr,
    )
    cs_sub = s_sub.getCanvas()
    cs_sub.scale(2.0 / 3.0, 2.0 / 3.0)
    a_t, txt = next(item for item in reversed(PREVIEW_SUBS) if item[0] <= t)
    draw_label(
        cs_sub, txt,
        1535 + 24 * exp(-23 * (t - a_t)),
        88 if len(txt) < 16 else 70,
        GOLD_ACCENT if (t < 2.8 or 9.8 <= t < 12.6) else WHITE,
    )
    return img_arr.tobytes()


def generate_board(times: list[float], out_path: Path) -> None:
    from PIL import Image, ImageDraw

    cols, rows = 5, (len(times) + 4) // 5
    tw, th = 216, 384
    board = Image.new("RGB", (cols * tw, rows * th), (15, 15, 25))
    draw = ImageDraw.Draw(board)
    for idx, t in enumerate(times):
        NICO.rig.reset_temporal()
        CAM.reset()
        raw = render_ep02_frame(round(t * 60), use_gpu=True)
        im = Image.frombytes("RGBA", (720, 1280), raw, "raw", "BGRA").convert("RGB").resize((tw, th), Image.LANCZOS)
        x, y = (idx % cols) * tw, (idx // cols) * th
        board.paste(im, (x, y))
        draw.rectangle([x + 4, y + 4, x + 84, y + 24], fill=(0, 0, 0))
        draw.text((x + 8, y + 7), f"t={t:.2f}s", fill=(255, 224, 90))
    board.save(out_path, quality=93)


if __name__ == "__main__":
    out_dir = EP2_DIR / "v5_out"
    out_dir.mkdir(exist_ok=True)
    PROFILER.reset()
    t0 = time.perf_counter()

    mix_wav = out_dir / "mix_previa_ep02.wav"
    build_ep02_preview_mix(EP1_DIR / "trilha.mp3", mix_wav, 15.0, voice_path=VOICE_FILE)

    raw_mp4 = out_dir / "previa-ep02-raw.mp4"
    final_mp4 = out_dir / "Previa-15s-Ep02-V5.mp4"
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "720x1280", "-r", "60", "-i", "-",
        "-c:v", "h264_nvenc", "-preset", "p4", "-b:v", "9M", "-pix_fmt", "yuv420p", str(raw_mp4),
    ]
    p = sp.Popen(cmd, stdin=sp.PIPE)
    for i in range(900):
        p.stdin.write(render_ep02_frame(i, use_gpu=True))
    p.stdin.close()
    if p.wait() != 0:
        raise RuntimeError("FFmpeg encode failed")

    mux_and_master_audio(raw_mp4, mix_wav, final_mp4)
    dt = time.perf_counter() - t0

    board_times = [0.18, 0.52, 0.66, 0.85, 1.65, 2.40, 3.60, 5.60, 7.60, 9.20, 10.18, 11.08, 11.98, 13.40, 14.60]
    generate_board(board_times, out_dir / "quadros-previa-ep02-v5.jpg")
    (out_dir / "profiler_ep02_v5.json").write_text(json.dumps({"render_s": round(dt, 2), "voice_used": str(VOICE_FILE), "modules": PROFILER.summary()}, indent=2))
    print(f"EP02 V5.1 PREVIEW 15s DONE in {dt:.2f}s (voice={VOICE_FILE}) -> {final_mp4}")
