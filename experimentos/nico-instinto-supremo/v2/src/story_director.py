"""Story Director: Unified 12s narrative & shot composer driving all procedural anime modules."""
from __future__ import annotations

import math
from typing import List, Tuple

import numpy as np
import skia

from anime_effects import (
    GLShaderCompositor,
    draw_dodgeball,
    draw_speedlines_radial,
    draw_ui_aura_and_lightning,
)
from camera_director import CameraState, evaluate_camera
from character_engine_v4 import NicoRigV4 as NicoRig, draw_rival_player
from environment_engine import (
    draw_bleachers_and_crowd,
    draw_foreground_parallax,
    draw_perspective_court,
    draw_sky_and_buildings,
)
from facial_animation import INK, WHITE, draw_anime_eye, draw_line, draw_oval, draw_path, make_paint, mix_rgb
from physics_engine import DebrisField, clamp, smoothstep
from pose_library import PoseEvaluator, get_instinto_keyframes
from subtitle_engine import CaptionBlock, draw_captions, get_instinto_captions
from transformation_system import TransformationState, evaluate_transformation

W, H = 1080, 1920
FPS = 60.0
TOTAL_FRAMES = 720


def _compute_mako_envelope(audio_path) -> np.ndarray:
    """Computes frame-aligned 60 Hz vocal openness envelope directly from audio track."""
    from scipy.io import wavfile
    sr, data = wavfile.read(str(audio_path))
    x = data.astype(np.float32) / 32768.0
    if x.ndim > 1:
        x = x.mean(axis=1)
    # Build aligned speech timeline matching Sound Director exact split offsets
    y = np.zeros(int(12.0 * sr), dtype=np.float32)
    for src_a, src_b, dst_t in [(0.00, 5.02, 0.00), (5.02, 6.69, 5.80), (6.69, 8.30, 10.02)]:
        seg = x[round(src_a * sr) : round(src_b * sr)]
        p = round(dst_t * sr)
        n = min(len(seg), len(y) - p)
        y[p : p + n] = seg[:n]
    step = sr // int(FPS)
    env = np.array([float(np.sqrt(np.mean(y[i * step : (i + 1) * step] ** 2))) for i in range(TOTAL_FRAMES)])
    peak = max(1e-4, float(np.percentile(env, 98)))
    return np.clip(env / peak, 0.0, 1.0)


class InstintoSupremoV2Director:
    """Orchestrates pre-physics simulation and clean 1080x1920 @ 60fps rendering."""

    def __init__(self, audio_dir) -> None:
        self.keyframes = get_instinto_keyframes()
        self.pose_eval = PoseEvaluator(self.keyframes, TOTAL_FRAMES)
        self.captions: List[CaptionBlock] = get_instinto_captions()
        self.debris = DebrisField(count=56, seed=29)
        self.speech_env = _compute_mako_envelope(audio_dir / "mako.wav")
        self.tf = skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf")

        # Precompute deterministic continuous character physics (Verlet/PBD ribbons + hair + pose history)
        self.rig = NicoRig(scale=1.42)
        self.rig_ots = NicoRig(scale=2.25)  # Dedicated rig for Over-The-Shoulder shot scale
        self.poses = []
        self.phys_states = []
        self.phys_ots = []
        self.trans_states: List[TransformationState] = []
        self.cam_states: List[CameraState] = []

        for f in range(TOTAL_FRAMES):
            tr = evaluate_transformation(f, FPS)
            cm = evaluate_camera(f, FPS)
            ps = self.pose_eval.sample(f)
            up = tr.updraft * 1.65
            wx = -2.2 + 4.0 * math.sin(f * 0.09) + cm.parallax_x * 0.06
            root = self._nico_root(f)
            ph = self.rig.step_physics(root, ps, tr.t_s, up, wx)
            ph_ots = self.rig_ots.step_physics((320.0, 1595.0), ps, tr.t_s, up, wx)

            self.trans_states.append(tr)
            self.cam_states.append(cm)
            self.poses.append(ps)
            self.phys_states.append(ph)
            self.phys_ots.append(ph_ots)

    def _font(self, size: float) -> skia.Font:
        return skia.Font(self.tf, float(size))

    @staticmethod
    def _nico_root(frame: int) -> Tuple[float, float]:
        if 72 <= frame < 122:
            # Smaller far court figure during incoming barrage reverse wide shot
            return 540.0, 1295.0
        if 160 <= frame < 215:
            # Large over-the-shoulder foreground silhouette!
            return 320.0, 1595.0
        return 540.0, 1405.0

    def _draw_orbit_balls(self, canvas: skia.Canvas, frame: int, cx: float, cy: float, radius: float, scale_r: float) -> None:
        for j in range(5):
            ang = j * (math.tau / 5.0) + frame * 0.015
            bx = cx + math.cos(ang) * radius
            by = cy + math.sin(ang) * radius * 0.92
            draw_dodgeball(canvas, bx, by, scale_r, frame * 4.5 + j * 48.0, (0.0, 0.0), glow_trail=False)

    def _draw_dodge_ball_act(self, canvas: skia.Canvas, frame: int, root_xy: Tuple[float, float]) -> None:
        """Draws the 5 dynamic dodging dodgeballs with distinct diagonal/vertical/horizontal comet paths."""
        # Every trajectory was geometrically chosen so its path clears Nico's peak pose silhouette by >=180 px!
        specs = [
            # Ball 1 (peak 465): Nico slips far LEFT (x~418); ball blasts diagonally down-right at x~825 (clean from foot!)
            (465, 16, 1020.0, 480.0, 790.0, 1690.0, 62.0, 144.0, 0xFF6B2B),
            # Ball 2 (peak 492): Nico crouches ultra-low; ball blasts HIGH OVER head spikes at y~535!
            (492, 15, -240.0, 515.0, 1340.0, 560.0, 82.0, 112.0, 0xFFA226),
            # Ball 3 (peak 523): Nico leaps upside-down; ball shoots LOW ALONG COURT FLOOR at y~1485!
            (523, 17, 1320.0, 1470.0, -240.0, 1525.0, 88.0, 118.0, 0x35FF8B),
            # Ball 4 (peak 557): Nico slides RIGHT (x~630); ball cuts diagonally down on LEFT side at x~270!
            (557, 16, 120.0, 480.0, 410.0, 1680.0, 64.0, 154.0, 0xFF42B8),
            # Ball 5 (peak 591): Nico back-3/4 steps LEFT (x~485); ball whizzes past RIGHT outer air at x~845!
            (591, 16, 780.0, 520.0, 950.0, 1560.0, 52.0, 140.0, 0x4DF7FF),
        ]
        for j, (pf, hw, x0, y0, x1, y1, r0, r1, ccol) in enumerate(specs):
            u = (frame - (pf - hw)) / (2.0 * hw)
            if u < -0.15 or u > 1.15:
                continue
            u_c = clamp(u, -0.15, 1.15)
            bx = x0 + (x1 - x0) * u_c
            by = y0 + (y1 - y0) * u_c
            br = max(12.0, r0 + (r1 - r0) * u_c)
            vx = (x1 - x0) / (2.0 * hw)
            vy = (y1 - y0) / (2.0 * hw)

            # Motion afterimages + main comet ball
            for lag_k in (3, 2, 1):
                canvas.saveLayerAlpha(None, 55 - lag_k * 10)
                draw_dodgeball(canvas, bx - vx * lag_k * 0.7, by - vy * lag_k * 0.7, br * (1.0 - lag_k * 0.08), frame * 14.0 - lag_k * 20.0, (vx, vy), ccol, glow_trail=False)
                canvas.restore()

            draw_dodgeball(canvas, bx, by, br, frame * 14.0 + j * 40.0, (vx, vy), ccol, glow_trail=True)

            # Outer shock ring (never filling white over the ball core!)
            if abs(frame - pf) <= 4:
                p = 1.0 - abs(frame - pf) / 5.0
                canvas.drawCircle(float(bx), float(by), float(br * 1.48), make_paint(ccol, 6.0, int(175 * p)))

    def _draw_eye_macro_shot(self, canvas: skia.Canvas, frame: int, tr: TransformationState, cm: CameraState) -> None:
        """Extreme closeup of Nico's eye (4.78..5.86s): shut lid breathing -> snap open -> balls in UI iris."""
        canvas.save()
        canvas.translate(W * 0.5 + cm.shake_x, H * 0.5 + cm.shake_y)
        canvas.rotate(cm.roll)
        canvas.scale(cm.zoom, cm.zoom)

        # Warm anime shaded skin base across whole frame
        grad = skia.Paint(
            Shader=skia.GradientShader.MakeRadial(
                (0.0, -80.0), 920.0,
                [0xFFFFBD8E, 0xFFCE6A54],
            )
        )
        canvas.drawRect(skia.Rect.MakeXYWH(-800, -1400, 1600, 2800), grad)

        # Bridge shadow & subtle cheek lines framing the eye socket
        draw_path(canvas, 0xB85947, [(-650, -350), (-360, -120), (-380, 620), (-650, 700)], alpha=95)

        # Eyelid snaps open crisply around frame 315..323
        eye_op = smoothstep(frame, 314, 323)
        canvas.save()
        canvas.scale(8.8, 8.8)
        draw_anime_eye(
            canvas,
            ui_power=tr.eye_ui,
            openness=eye_op,
            side=1,
            brow_tilt=16.0 if eye_op > 0.3 else 4.0,
            look_x=0.0,
            look_y=0.0,
            yaw_scale=1.0,
            reflect_balls=tr.eye_reflect if eye_op > 0.25 else 0.0,
            macro_mode=True,
            t_s=tr.t_s,
            impact_pulse=smoothstep(frame, 325, 351),
        )
        canvas.restore()

        # Subtle floating glowing cyan particles & energy waves drifting across eye macro (zero static frames!)
        for i in range(28):
            ang = i * 2.1 + tr.t_s * 3.6
            rad = 180.0 + (i % 6) * 115.0 - tr.eye_reflect * 55.0
            px = math.cos(ang) * rad
            py = math.sin(ang) * rad * 1.35 + ((tr.t_s * 240.0 + i * 80.0) % 400.0 - 200.0)
            draw_oval(canvas, 0x72FBFF, px, py, 7.0 + (i % 3) * 3.5, 7.0 + (i % 3) * 3.5, alpha=int(155 + 85 * smoothstep(frame, 290, 348)))

        draw_speedlines_radial(
            canvas, 0.0, 0.0, tr.t_s, count=38, spread=0.78, color=0x90FCFF,
            alpha=int(55 + 115 * smoothstep(frame, 320, 351)),
        )

        canvas.restore()

    def render_skia_frame(self, frame: int) -> np.ndarray:
        """Renders full 1080x1920 RGBA frame via Skia CPU engine prior to GPU GLSL shaders."""
        surf = skia.Surface(W, H)
        canvas = surf.getCanvas()
        canvas.clear(0xFF15143B)

        tr = self.trans_states[frame]
        cm = self.cam_states[frame]
        pose = self.poses[frame]
        phys = self.phys_states[frame]
        root = self._nico_root(frame)

        # Calculate Nico's eye openness & speech mouth openness (keep eyes fiercely open across awakening & dodges!)
        blink = 1.0 - (0.95 if any(abs(frame - b) <= 1 for b in (22, 138, 195, 646, 686)) else 0.0)
        if 228 <= frame < 316:
            eye_op = max(0.0, 1.0 - smoothstep(frame, 224, 236))
        elif 316 <= frame < 352:
            eye_op = smoothstep(frame, 314, 323)
        else:
            eye_op = blink
        mouth_open = float(self.speech_env[frame]) if (frame < 160 or frame >= 600) else 0.0

        # Branch: Extreme Eye Macro Shot (frames 287..351)
        if 287 <= frame < 352:
            self._draw_eye_macro_shot(canvas, frame, tr, cm)
            draw_captions(canvas, self.captions, tr.t_s, W, H, y_center=1445.0)
            return surf.makeImageSnapshot().toarray(colorType=skia.ColorType.kRGBA_8888_ColorType).copy()

        # Apply main 2.5D Camera Transform cleanly around screen target
        canvas.save()
        canvas.translate(W * 0.5 + cm.shake_x, H * 0.5 + cm.shake_y)
        canvas.rotate(cm.roll)
        canvas.scale(cm.zoom, cm.zoom)
        canvas.translate(-cm.cam_x, -cm.cam_y)

        horizon_y = 835.0
        ground_y = 1405.0
        if 72 <= frame < 122:
            ground_y = 1300.0
        crowd_mood = "laugh" if 122 <= frame < 160 else ("shock" if 215 <= frame < 444 else ("cheer" if frame >= 599 else "normal"))

        # Layer 1 & 2: Sky & Architecture
        draw_sky_and_buildings(
            canvas, W, H, horizon_y, tr.t_s, tr.ambient_dim, tr.aura_power,
            cm.parallax_x, cm.parallax_y, blast_wind=tr.crowd_shock,
        )
        # Layer 3: Bleachers & Expressive Crowd
        draw_bleachers_and_crowd(
            canvas, W, horizon_y, tr.t_s, tr.ambient_dim, crowd_mood, tr.crowd_shock,
            cm.parallax_x, cm.parallax_y,
        )
        # Layer 4: Perspective Court & Fracture Crater
        draw_perspective_court(
            canvas, W, H, horizon_y, ground_y, tr.ambient_dim, tr.aura_power, tr.ground_crack,
            0.0, 0.0, impact_origin_x=root[0] + pose["hip_x"] * 0.8,
        )

        # --- SHOT SPECIFIC STAGING ---
        if frame < 72:
            # 3 Whip-Cut Throwers Montage (#1 -> #8 -> #5): ball visible IN HAND right away, then explodes toward lens!
            shot_idx = 0 if frame < 24 else (1 if frame < 48 else 2)
            rival_id = [1, 8, 5][shot_idx]
            local_f = frame % 24
            throw_p = smoothstep(local_f, 1, 14)
            rx_pos = [380.0, 650.0, 520.0][shot_idx]
            hx, hy = draw_rival_player(canvas, rx_pos, 1390.0, 1.48, rival_id, throw_p, 0.0, tr.t_s)
            b_u = smoothstep(local_f, 6, 23)
            bx = hx + ([640.0, -680.0, 60.0][shot_idx]) * b_u
            by = hy + ([-140.0, -90.0, 180.0][shot_idx]) * b_u
            br = 54.0 + 205.0 * (b_u ** 1.35)
            draw_dodgeball(canvas, bx, by, br, frame * 16.0, (bx - hx, by - hy), 0xFF6B2B, glow_trail=b_u > 0.05)
            if local_f > 7:
                draw_speedlines_radial(canvas, W * 0.5, H * 0.45, tr.t_s, count=34, spread=0.75, color=0xFFF099, alpha=145)

        elif frame < 122:
            # Wide Reverse Court shot: Nico in mid-court, 5 comet balls scattered in depth converging cleanly!
            self.rig.draw(
                canvas, root, pose, phys,
                ui_power=0.0, hair_ui=0.0, eye_open=eye_op,
                mouth_open=mouth_open, sweat=0.7, t_s=tr.t_s, font_fn=self._font,
            )
            draw_speedlines_radial(canvas, 540.0, 1080.0, tr.t_s, count=38, spread=0.7, color=0xFFE88A, alpha=135)
            # Scattered elevation & depth arcs framing Nico dramatically without covering his face or captions!
            conv_specs = [
                (140.0, 1160.0, 340.0, 950.0, 142.0, 50.0),
                (940.0, 1120.0, 740.0, 940.0, 140.0, 50.0),
                (230.0, 1640.0, 410.0, 1120.0, 170.0, 52.0),
                (860.0, 1620.0, 670.0, 1100.0, 168.0, 52.0),
                (760.0, 610.0, 680.0, 790.0, 98.0, 46.0),
            ]
            u_b = (frame - 72) / 50.0
            for j, (x0, y0, x1, y1, r0, r1) in enumerate(conv_specs):
                prog = clamp((u_b - j * 0.03) * 1.12, 0.0, 1.0)
                bx = x0 + (x1 - x0) * prog
                by = y0 + (y1 - y0) * prog
                br = r0 + (r1 - r0) * prog
                draw_dodgeball(canvas, bx, by, br, frame * 12.0 + j * 45, (x1 - x0, y1 - y0), 0xFF5A2E)

        elif frame < 160:
            # Crowd/Rivals laughing smugly! Clean spacing so arms never collide
            for idx, (rid, rx, sc) in enumerate([(8, 240.0, 1.12), (5, 840.0, 1.12), (1, 540.0, 1.32)]):
                draw_rival_player(canvas, rx, 1380.0, sc, rid, 0.0, laugh_p=1.0, t_s=tr.t_s + idx * 0.2)

        elif frame < 215:
            # Over-the-Shoulder Reverse 2.5D Shot: incoming 5 balls in mid-distance + large back-3/4 Nico in FG!
            self._draw_orbit_balls(canvas, frame, 690.0, 860.0, 220.0 - (frame - 160) * 1.8, 52.0)
            self.rig_ots.draw(
                canvas, (320.0, 1595.0), pose, self.phys_ots[frame],
                ui_power=0.0, hair_ui=0.0, eye_open=eye_op,
                mouth_open=0.0, sweat=0.6, t_s=tr.t_s, font_fn=self._font,
            )

        elif frame < 287:
            # Slow-mo Front-3/4 Focus Drop + Orbiting Balls Framing Outer Edge (head 100% clear!) + Levitating Pebbles
            draw_oval(canvas, 0x090C30, 540.0, 960.0, 1400.0, 1800.0, alpha=int(120 * tr.ambient_dim))
            self._draw_orbit_balls(canvas, frame, 540.0, 1110.0, 470.0 - (frame - 215) * 0.65, 68.0)
            # Pebbles trembling & levitating around Nico
            for p_it in self.debris.sample(tr.t_s, tr.levitate, 0.0, -1.0):
                px = root[0] + p_it["x"]
                py = ground_y + p_it["y"]
                draw_oval(canvas, 0x4E4678, px, py, p_it["r"], p_it["r"] * 0.72, 2.5, INK, alpha=int(230 * p_it["alpha"]))
            self.rig.draw(
                canvas, root, pose, phys,
                ui_power=0.12 * tr.levitate, hair_ui=0.0, eye_open=eye_op,
                mouth_open=0.0, sweat=0.35 * (1.0 - tr.levitate), t_s=tr.t_s, font_fn=self._font,
            )

        else:
            # Awakening Explosion (352..443) + 5 Dodges (444..598) + Recovery (599..719)
            if 352 <= frame < 444:
                draw_speedlines_radial(canvas, 540.0, 1080.0, tr.t_s, count=52, spread=0.95, color=0x70FAFF, alpha=int(200 * tr.aura_power))

            # Expanding ground crater shockwave rings at explosion!
            if 355 <= frame < 410:
                age = frame - 355
                ring_r = 45.0 + age * 28.0
                canvas.drawOval(
                    skia.Rect.MakeXYWH(540.0 - ring_r, ground_y - ring_r * 0.28, ring_r * 2.0, ring_r * 0.56),
                    make_paint(0xFFFFFF, 10.0, max(0, int(255 * (1.0 - age / 54.0)))),
                )
                canvas.drawOval(
                    skia.Rect.MakeXYWH(540.0 - ring_r * 1.15, ground_y - ring_r * 0.34, ring_r * 2.3, ring_r * 0.68),
                    make_paint(0x4DF7FF, 16.0, max(0, int(210 * (1.0 - age / 54.0)))),
                )

            # Volumetric UI Aura + Looming Spectral UI Avatar + Electric Arcs
            nx = root[0] + float(pose["hip_x"]) * 1.42
            ny = ground_y - float(pose["jump_y"]) * 1.42
            draw_ui_aura_and_lightning(canvas, nx, ny, tr.aura_power, tr.spectral_alpha, tr.t_s)

            # Ghost Echo Afterimages during rapid dodging (frames 450..602)
            if 450 <= frame < 602:
                for lag_f, g_alpha in ((7, 45), (4, 82)):
                    lf = max(0, frame - lag_f)
                    self.rig.draw(
                        canvas, self._nico_root(lf), self.poses[lf], self.phys_states[lf],
                        ui_power=1.0, hair_ui=1.0, eye_open=1.0, t_s=lf / FPS,
                        ghost_mode=True, ghost_alpha=g_alpha, font_fn=self._font,
                    )

            # Main Awakened Nico!
            self.rig.draw(
                canvas, root, pose, phys,
                ui_power=tr.aura_power, hair_ui=tr.hair_ui, eye_open=eye_op,
                mouth_open=mouth_open, rim_strength=tr.rim_strength,
                t_s=tr.t_s, font_fn=self._font,
            )

            # Flying concrete slabs & blast sparks
            if frame >= 355:
                for p_it in self.debris.sample(tr.t_s, 0.0, 1.0, tr.blast_age):
                    px = root[0] + p_it["x"]
                    py = ground_y + p_it["y"]
                    col_d = [0x4B4478, 0x7A88C8, 0x4DF7FF][p_it["ci"]]
                    draw_oval(canvas, col_d, px, py, p_it["r"] * 1.3, p_it["r"] * 0.85, 2.5, INK, alpha=int(240 * p_it["alpha"]))

            # Five distinct dodging dodgeballs!
            if 442 <= frame < 606:
                self._draw_dodge_ball_act(canvas, frame, root)

        # Layer 5: Foreground fast parallax particles & speed dust
        draw_foreground_parallax(canvas, W, H, tr.t_s, cm.blur_dx * 120.0, tr.aura_power, cm.parallax_x)
        canvas.restore()  # End camera transform

        # Layer 6: Kinetic Shorts Captions (strictly screen-locked in safe lower band above 22% bottom)
        draw_captions(canvas, self.captions, tr.t_s, W, H, y_center=1472.0)

        return surf.makeImageSnapshot().toarray(colorType=skia.ColorType.kRGBA_8888_ColorType).copy()
