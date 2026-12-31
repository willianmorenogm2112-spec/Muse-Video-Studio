import sys, subprocess as sp
from pathlib import Path
from math import sin, cos, exp, pi

sys.path.insert(0, "../v2/src")
import skia
import numpy as np
from story_director import (
    InstintoSupremoV2Director,
    draw_sky_and_buildings,
    draw_bleachers_and_crowd,
    draw_perspective_court,
    draw_rival_player,
    draw_dodgeball,
    draw_line,
    draw_path,
    make_paint,
    WHITE,
    mix_rgb,
    draw_ui_aura_and_lightning,
    draw_speedlines_radial,
)
import character_engine as ch, facial_animation as face
from scipy.io.wavfile import read
from scipy.interpolate import PchipInterpolator

D = InstintoSupremoV2Director(Path("../v2/assets/audio"))
face.SILVER_EYES = True
face.HAIR_BASE, face.HAIR_MID, face.HAIR_TOP = 0x111128, 0x23223D, 0x59567D
face.HAIR_UI_BASE, face.HAIR_UI_MID = 0x97A5C8, 0xE4EBFF
colors = "GOLD_SHIRT ORANGE_SHADE PANTS_BASE PANTS_SHADE PANTS_STRIPE".split()
base = [getattr(ch, k) for k in colors]
battle = [0x2155BC, 0x13285D, 0xFF8C16, 0xDF4812, 0xFFB237]
from cortes import alto, painel
from impactos import onda, passagem
from atuacao import gesto, piscar, envelope, pulso

sr, v = read("voz.wav")
voz = envelope(v, sr)


def fala(t):
    return float(voz[min(round(t * 60), len(voz) - 1)])


subs = [
    (float(a), b.upper())
    for a, b in (
        l.split(" ", 1)
        for l in Path("falas.txt").read_text(encoding="utf-8-sig").splitlines()
    )
]


def ramp(x, a, b):
    u = max(0, min(1, (x - a) / (b - a)))
    return u * u * (3 - 2 * u)


from functools import lru_cache


@lru_cache(maxsize=2)
def fundo(d):
    s = skia.Surface(1440, 1920)
    c = s.getCanvas()
    c.clear(0xFF191E44)
    c.translate(180, 0)
    draw_sky_and_buildings(c, 1080, 1920, 835, 1, d, d, 0, 0, blast_wind=0)
    return s.makeImageSnapshot()


@lru_cache(maxsize=64)
def torcida(d, frame):
    # A short periodic movement, eased at each reversal.
    s = skia.Surface(1440, 450)
    c = s.getCanvas()
    c.clear(0)
    c.translate(180, -470)
    draw_bleachers_and_crowd(
        c,
        1080,
        835,
        0.43 - 0.39 * cos(frame * pi / 30),
        d,
        "shock" if d else "normal",
        0,
        0,
        0,
    )
    return s.makeImageSnapshot()


def quadra(c, t, z, x, y, d):
    # Hold the baseline fixed and move distant layers less than the lens.
    c.save()
    c.translate(540 + (x - 540) * 0.45, 835 + (y - 960) * 0.09)
    k = 1 - 0.19 * (1 - 1 / z)
    c.scale(k, k)
    c.drawImage(fundo(d), -720, -835)
    c.restore()
    c.drawImage(torcida(d, abs(round(t * 30) % 60 - 30)), -180 + (x - 540) * 0.25, 470)
    draw_perspective_court(c, 1080, 1920, 835, 1405, d, d, 0, 0, 0, impact_origin_x=540)
    c.drawColor(skia.ColorSetARGB(24, 15, 19, 51))
    if 25 < t < 35.5:
        c.drawColor(skia.ColorSetARGB(int(125 * ramp(t, 25, 29)), 18, 17, 55))


def label(c, txt, y, size, color):
    fn = D._font(size)
    fn.setSize(min(size, size * 936 / max(1, fn.measureText(txt))))
    x = 540 - fn.measureText(txt) / 2
    for w, col, dy in [(21, 0x0C0A25, 6), (15, 0x0C0A25, 0), (0, color, 0)]:
        c.drawString(txt, x, y + dy, fn, make_paint(col, w))


def ball(c, x, y, r, t, dx=0, dy=0):
    draw_dodgeball(c, x, y, r, t * 540, (dx, dy), 0xFF5928, glow_trail=bool(dx or dy))


def lineup(c, t):
    for j in [-2, 2, -1, 1, 0]:
        u = ramp(t, 21.28 + 0.065 * abs(j), 21.99 + 0.09 * abs(j))
        if j and not u:
            continue
        x = 540 + j * 202 * u
        y = 1370 - 80 * abs(j) + 8 * sin(t * 6 + j)
        p = 0.68 + 0.05 * sin(t * 4 + j * 0.23) + 0.25 * ramp(t, 22.73, 23.32)
        a, b = draw_rival_player(c, x, y, 1.03 - 0.09 * abs(j), 8, p, 0, t)
        ball(c, a, b, 48, t)


def nico(c, t, f, power, eye=1, step=0):
    a = int(f)
    u = f - a
    ps = D.pose_eval.sample(f)
    for k, val in D.poses[a].items():
        if type(val) == float:
            ps[k] = val * (1 - u) + D.poses[a + 1][k] * u
    if t < 5.25 or 27 < t < 39:
        ps["mood"] = "focused"
    if t > 52:
        ps["mood"] = "shocked"
    # Eye-line leads the torso through the return and the final feint.
    ps["head_yaw"] += (
        3 * sin(2.7 * t)
        + 17 * pulso(t, 13.45, 0.22)
        - 20 * pulso(t, 13.86, 0.24)
        + 23 * pulso(t, 17.14, 0.43)
        + 14 * pulso(t, 51.05, 0.56)
    )
    ps["head_pitch"] += 8 * pulso(t, 52.84, 0.38) - 6 * pulso(t, 36.61, 0.19)
    ps["hip_y"] += 17 * pulso(t, 36.21, 0.25) - 7 * pulso(t, 36.66, 0.17)
    for side, hand in [(-1, "lh_"), (1, "rh_")]:
        delay = t - 0.07 * side
        ps[hand + "y"] += (
            6 * sin(delay * 3.6)
            + 12 * pulso(delay, 36.34, 0.21)
            - 19 * pulso(delay, 36.79, 0.24)
        )
        ps[hand + "x"] += side * (4 * cos(delay * 3.1) + 17 * pulso(delay, 36.84, 0.32))

    ps["hip_y"] += 4 * cos(5 * t)
    ps["spine_lean"] += 2 * sin(t * 4) + step * 9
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
    for lado, mao in [(-1, "lh_"), (1, "rh_")]:
        ps[mao + "y"] += descanso * (50 + lado * 14)
        ps[mao + "x"] -= descanso * lado * 29
        ps[mao + "z"] += descanso * lado * 13
    for beat in [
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
    ]:
        gesto(ps, t, *beat)
    for hand in ("lh_", "rh_"):
        ps[hand + "y"] = max(ps[hand + "y"], 16.0)
    eye *= piscar(
        t, [3.36, 4.84, 14.12, 17.32, 23.51, 26.41, 43.77, 50.87, 52.64, 55.93, 57.23]
    )
    root = (540, 1405)
    # Beats played with opposite shoulders instead of both arms moving together.
    challenge = pulso(t, 4.04, 0.40)
    surprise = pulso(t, 23.96, 0.43)
    protest = pulso(t, 56.43, 0.34)
    ps["rh_y"] -= 35 * challenge + 31 * surprise
    ps["lh_y"] += 26 * challenge - 41 * protest
    ps["rh_x"] += 24 * challenge + 8 * surprise
    ps["lh_x"] -= 19 * surprise
    ps["chest_yaw"] += 9 * challenge - 8 * protest
    ps["head_pitch"] -= 7 * challenge + 5 * surprise
    ps["action_frame"] = f if (t < 1.32 or 35.5 <= t < 44.22) else -1
    ph = D.rig.step_physics(
        root,
        ps,
        t,
        power * 8,
        4 * sin(5 * t),
    )
    mouth = (
        fala(t)
        if 3.12 < t < 5
        or 14 < t < 15
        or 23 < t < 25
        or 50 < t < 54.4
        or 55.6 < t < 58.4
        else 0
    )
    if ps["jump_y"] > 1:
        lift = min(1, ps["jump_y"] / 440)
        c.drawOval(
            skia.Rect.MakeXYWH(540 - 159 + 64 * lift, 1391, 318 - 128 * lift, 32),
            make_paint(0x17152F, 0, int(109 - 56 * lift)),
        )
    D.rig.draw(
        c,
        root,
        ps,
        ph,
        ui_power=power,
        hair_ui=power,
        eye_open=eye,
        mouth_open=mouth,
        sweat=float(14 < t < 25 or t > 52),
        t_s=t,
        font_fn=D._font,
    )


dodge = PchipInterpolator(
    [38, 39.32, 39.83, 40.48, 41.26, 41.97, 42.54, 43.1, 44.3],
    [409, 442, 465, 492, 523, 557, 591, 611, 652],
)


def render(i):
    t = i / 60
    s = skia.Surface(720, 1280)
    c = s.getCanvas()
    c.scale(2 / 3, 2 / 3)
    power = 1 if t < 1.32 else ramp(t, 35.48, 36.66)
    for k, a, b in zip(colors, base, battle):
        setattr(ch, k, mix_rgb(a, b, power))

    def cam(z, x=540, y=960, r=0):
        c.translate(540, 960)
        c.rotate(r)
        c.scale(z, z)
        c.translate(-x, -y)
        if not 31.2 <= t < 35.5:
            quadra(c, t, z, x, y, 0.85 if t < 1.32 or 35.5 <= t < 44.22 else 0)

    c.save()
    c.clear(0xFF181432)
    if t < 1.32:
        f = float(np.interp(t, [0, 0.24, 0.49, 0.86, 1.32], [449, 463, 468, 483, 501]))
        cam(
            1.24 + 0.55 * (1 - ramp(t, 0, 0.38)) + 0.28 * ramp(t, 0.75, 1.32),
            540 - 85 * pulso(t, 0.36, 0.25),
            924,
            -6 + 11 * ramp(t, 0.1, 1.22),
        )
        draw_ui_aura_and_lightning(c, 540, 1405, 0.91, 0, t)
        draw_speedlines_radial(c, 540, 945, t, 46, 0.86, 0xACFFFF, 145)
        nico(c, t, f, 1)
        D._draw_dodge_ball_act(c, f, (540, 1405))
    elif 17.18 <= t < 19 or 26.2 <= t < 27.25 or 46.2 <= t < 48.13:
        alto(c, t)
    elif 31.2 <= t < 35.5:
        f = int(np.interp(t, [31.2, 33.93, 34.22, 35.5], [287, 315, 335, 351]))
        if t < 33.96:
            cam(1.03 + 0.19 * ramp(t, 31.2, 33.96))
        else:
            cam(
                1.56 - 0.38 * ramp(t, 33.96, 34.49),
                540,
                960,
                -3 * (1 - ramp(t, 33.96, 34.49)),
            )
        D._draw_eye_macro_shot(c, f, D.trans_states[f], D.cam_states[f])
    else:
        if (
            t < 3.12
            or 11.48 <= t < 13.38
            or 15.17 <= t < 16.36
            or 19 <= t < 21.33
            or 44.22 <= t < 46.2
            or 49.93 <= t < 50.77
            or t >= 58.42
        ):
            rid = 5 if 11 < t < 19 else 8
            p = 0.69 + 0.038 * sin(t * 3)
            if 11 < t < 14:
                p = 0.68 - 0.115 * pulso(t, 12.54, 0.25) + 0.31 * ramp(t, 12.57, 13.16)
            if 19 < t < 22:
                p = 0.65 + 0.32 * ramp(t, 19.55, 20.32) - 0.30 * ramp(t, 20.96, 21.33)
            if 49 < t < 51:
                p = 0.68 + 0.28 * ramp(t, 50, 50.76)
            z = (
                1.42 + 0.29 * ramp(t, 11.48, 12.58) - 0.32 * ramp(t, 12.6, 13.32)
                if t < 14
                else 1.43 - 0.17 * pulso(t, 20.62, 0.38)
            )
            if t < 3.12:
                z = 1.46 + 0.76 * ramp(t, 1.32, 2.68)
            if 15 < t < 17 or 44 < t < 46.2 or t > 58:
                z = 1.78 + 0.28 * max(
                    ramp(t, 15.17, 16.32) if t < 17 else 0,
                    ramp(t, 44.22, 46.16) if t < 48 else 0,
                    ramp(t, 58.5, 59.24),
                )
            if 12.17 <= t < 12.92:
                # Close on the ball and windup, before cutting back on release.
                z = 2.32 + 0.14 * ramp(t, 12.17, 12.92)
                cam(z, 718, 858, 7 - 9 * ramp(t, 12.17, 12.92))
            elif 45.02 <= t < 46.2:
                cam(3.04 + 0.36 * ramp(t, 45.02, 46.2), 594, 766, -4)
            else:
                cam(
                    z,
                    603 - 18 * pulso(t, 20.63, 0.36),
                    970 - 149 * (z - 1) + 114 * pulso(t, 20.62, 0.3),
                    3 - 6 * ramp(t, 12.68, 13.32),
                )
            accent = sum(
                pulso(t, h, 0.17)
                for h in [1.9, 2.54, 12.46, 15.51, 16.07, 20.32, 45.67, 50.52, 58.92]
            )
            x, y = draw_rival_player(
                c,
                540,
                1420,
                1.64,
                rid,
                min(1.0, p + 0.045 * accent),
                ramp(t, 58.45, 58.75),
                t,
                fala(t) if t < 3.12 or 15.17 < t < 16.36 else 0,
            )
            if 19 < t < 22:
                bounce = max(0, 1 - abs(t - 20.62) / 0.35) ** 1.7
                y += (1344 - y) * bounce
                x += (805 - x) * bounce
            if 12.99 < t < 13.38:
                u = (t - 12.99) / 0.39
                x, y = x + (540 - x) * u, y + (850 - y) * u
                ball(c, x, y, 74 + 620 * u**4, t, 18, 25)
            elif t < 58:
                ball(c, x, y, 76, t)
        elif 5.25 <= t < 8.48 or 21.33 <= t < 23.26:
            cam(
                1.16 + 0.51 * (1 - ramp(t, 21.33, 22.23)) if t > 20 else 1.29,
                540 if t > 20 else 462 + 156 * ramp(t, 5.25, 8.48),
                970,
                0,
            )
            if t > 20:
                lineup(c, t)
            else:
                for j in [-1, 1]:
                    x, y = draw_rival_player(
                        c,
                        540 + 250 * j,
                        1340 + 50 * j,
                        1.25,
                        8 if j > 0 else 5,
                        0.69 + 0.06 * sin(4 * t + j),
                        0,
                        t,
                    )
                    ball(c, x, y, 63, t)
                D.rig_ots.draw(c, (350, 1790), D.poses[173], D.phys_ots[173], t_s=t)
        elif 8.48 <= t < 11.48 or 48.13 <= t < 49.93 or 53.52 <= t < 55.61:
            step = ramp(t, 53.79, 54.52) if t > 50 else 0
            cam(
                3.32 + 0.52 * ramp(t, 8.48, 11.47) if t < 12 else 3.32 + 0.4 * step,
                743 + step * 135,
                1352,
                -3 + 5 * step,
            )
            draw_path(
                c,
                0xFB3254,
                [(774, 1120), (1300, 1120), (1300, 1700), (900, 1700)],
                alpha=170,
            )
            draw_line(c, WHITE, 18, (774, 1120), (900, 1700))
            nico(c, t, 650 + 8 * sin(t * 3), power, step=step)
        else:
            z, r, y, x = 1.22, 2 - 4 * ramp(t, 25, 30), 960, 540
            f = 77 + 23 * pulso(t, 23.86, 0.28)
            if t < 5.25 or 23.26 <= t < 25 or t >= 55.61:
                z, y = (
                    1.69
                    + 0.31
                    * max(
                        pulso(t, 4.26, 0.89), pulso(t, 24, 0.7), pulso(t, 57.85, 0.66)
                    ),
                    825,
                )
                if t < 5.25:
                    f = 650
                if t > 55:
                    f = 104
            elif t < 19:
                z = 1.22 + 0.26 * pulso(t, 16.49, 0.22)
                f = 73 + 32 * ramp(t, 16.21, 16.78)
                if 14 < t < 15.17:
                    z, y = 2.28, 830
            elif t < 31.2:
                z = 1.13 + 0.98 * ramp(t, 26, 31.2)
                y = 960 - 150 * ramp(t, 26, 31.2)
                f = 226 + 60 * ramp(t, 25, 31.2)
            elif t < 44.22:
                f = 352 + 57 * ramp(t, 35.5, 38) if t < 38 else float(dodge(t))
                z = (
                    1.23
                    + 0.88 * (1 - ramp(t, 35.5, 36.84))
                    + 0.54 * ramp(t, 42.76, 44.22)
                )
                y = 960 - 150 * (z - 1) - 190 * exp(-(((t - 41.26) / 0.27) ** 2))
                r = (
                    -5 * pulso(t, 39.85, 0.24)
                    + 6 * pulso(t, 40.52, 0.22)
                    - 9 * pulso(t, 41.26, 0.26)
                    + 5 * pulso(t, 42.1, 0.28)
                )
                x += -55 * pulso(t, 39.83, 0.26) + 67 * pulso(t, 41.95, 0.34)
            else:
                f = 650 + 20 * sin(4 * t)
                z = 1.26 + 0.25 * ramp(t, 50.77, 52.3)
                if 52.33 < t < 53.52:
                    z, y = 2.32, 829
            if 3.92 <= t < 5.25:
                z, y, x, r = 2.77 + 0.19 * ramp(t, 3.92, 5.25), 827, 535, -3
            elif 29.13 <= t < 31.2:
                z, y, r = 2.7 + 0.45 * ramp(t, 29.13, 31.2), 828, 0
            elif 37.36 <= t < 38.94:
                z, y, x, r = (
                    2.61 - 0.22 * ramp(t, 37.36, 38.94),
                    816,
                    545 + 48 * ramp(t, 37.36, 38.94),
                    -4,
                )
            elif 39.58 <= t < 40.16:
                z, y, x = 1.37, 958, 489
            elif 42.91 <= t < 44.22:
                z, y, r = 1.79 + 0.44 * ramp(t, 42.91, 44.22), 828, 3
            elif 57.24 <= t < 58.42:
                z, y, r = 1.81, 726, 0
            cam(z, x, y, r)
            if 25 <= t < 29.4:
                D._draw_orbit_balls(c, t * 49, 540, 1020, 405 - 28 * (t - 25), 65)
            if power:
                draw_ui_aura_and_lightning(
                    c, 540, 1405, power * (0.97 if t < 44 else 0.38), 0, t
                )
            if 35.5 < t < 43 or 16.4 < t < 17.45:
                draw_speedlines_radial(c, 540, 945, t, 48, 0.86, 0xACFFFF, 165)
            nico(c, t, f, power, 1 - ramp(t, 29.22, 29.71) + ramp(t, 33, 34))
            if 13.38 <= t < 14 or 16.36 <= t < 17.18:
                u = (t - 13.38) / 0.62 if t < 14 else (t - 16.36) / 2.58
                bx = 1200 - 1540 * u if t < 14 else -115 + 1380 * (1 - (1 - u) ** 3)
                by = 520 - 112 * sin(pi * u) if t < 14 else 483 + 820 * u * u
                ball(c, bx, by, 78 + 68 * u, t, -36 if t < 14 else 35, 18)
            if 38 < t < 43.1:
                D._draw_dodge_ball_act(c, f, (540, 1405))
            if 50.77 < t < 52.33:
                u = (t - 50.77) / 1.56
                ball(
                    c, 1090 - 494 * u, 1040 - 180 * sin(pi * u), 149 - 83 * u, t * 0.25
                )
    c.restore()
    if 57.24 <= t < 58.42:
        painel(
            c,
            t,
            lambda layer: draw_rival_player(layer, 427, 1660, 3.56, 8, 0.66, 0, t, 0),
        )
    # Motion carried through the cut, with the captions on top.
    for cut, direction in [
        (1.32, 1),
        (13.38, -1),
        (16.36, 1),
        (17.18, 1),
        (26.2, -1),
        (38.94, 1),
        (46.2, -1),
        (57.24, 1),
        (23.26, -1),
        (35.5, 1),
        (44.22, -1),
    ]:
        if abs(t - cut) < 0.14:
            passagem(c, t, cut, direction, 0xFFE4A6 if t < 24 else 0xACEDFF)
    if t < 1.32:
        label(c, "INSTINTO SUPERIOR", 294, 76, 0xACFFFF)
    onda(c, t, 20.61, 775, 1240, 0xFFE17E)
    onda(c, t, 21.58, 540, 1040, 0x80FFDF)
    onda(c, t, 36.54, 540, 960, 0xCCFAFF, 0.67)
    onda(c, t, 54.48, 492, 1110, 0xFFE474, 0.3)
    for k, marco in enumerate(
        [0.34, 1.06, 13.38, 16.58, 39.83, 40.48, 41.26, 41.97, 42.54]
    ):
        passagem(c, t, marco, (-1) ** k, 0xDCFAFF if t > 19 or t < 2 else 0xFFDC88)
    for hit in [
        0.34,
        1.06,
        13.35,
        20.62,
        21.64,
        34.14,
        35.54,
        36.66,
        39.83,
        40.48,
        41.26,
        41.97,
        42.54,
        54.52,
    ]:
        if 0 <= t - hit < 0.1:
            c.drawColor(
                skia.ColorSetARGB(
                    int(
                        (92 if hit in [35.54, 36.66] else 27)
                        * (1 - (t - hit) / 0.1) ** 2
                    ),
                    196,
                    244,
                    255,
                )
            )
    a, txt = next(item for item in reversed(subs) if item[0] <= t)
    if txt != "-":
        label(
            c,
            txt,
            1535 + 24 * exp(-23 * (t - a)),
            89 if len(txt) < 16 else 71,
            0xA3FBFF if 35.4 < t < 44 else 0xFFDB49 if len(txt) < 16 else WHITE,
        )
    return s.makeImageSnapshot().tobytes()


if __name__ == "__main__":
    if "test" in sys.argv:
        from PIL import Image

        board = Image.new("RGB", (900, 1280))
        for j, t in enumerate(
            [
                1,
                4,
                7,
                10,
                12,
                14,
                17,
                20.62,
                22.6,
                24,
                26,
                30,
                34.7,
                36.9,
                39.86,
                41.26,
                45,
                51,
                55,
                57,
            ]
        ):
            board.paste(
                Image.frombytes(
                    "RGBA", (720, 1280), render(round(t * 60)), "raw", "BGRA"
                ).resize((180, 320)),
                (180 * (j % 5), 320 * (j // 5)),
            )
        board.save("quadros.jpg", quality=94)
    else:
        start, end = (
            map(int, sys.argv[2:4]) if sys.argv[1:2] == ["parte"] else (0, 3600)
        )
        output = f"parte-{start}.mp4" if "parte" in sys.argv else "cena.mp4"
        encoder = (
            "libx264 -preset veryfast"
            if "--cpu" in sys.argv
            else "h264_nvenc -preset p4"
        )
        p = sp.Popen(
            f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt bgra -s 720x1280 -r 60 -i - -c:v {encoder} -b:v 9M -pix_fmt yuv420p {output}".split(),
            stdin=sp.PIPE,
        )
        for i in range(start, end):
            p.stdin.write(render(i))
            if i % 600 == 0:
                print(i, flush=True)
        p.stdin.close()
        sys.exit(p.wait())
