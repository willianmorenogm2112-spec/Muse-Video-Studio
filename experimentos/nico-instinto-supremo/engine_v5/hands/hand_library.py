"""Hand Library V5: 9 distinct anime hand poses with individual fingers and anti-inversion thumb orientation.

Poses: relaxed, fist, open, point, guard, grab, throw, energy, smear (+ alias 'blade' -> 'energy').
"""
from __future__ import annotations

import math

import numpy as np
import skia

from engine_v5.core.colors import INK_DEEP
from engine_v5.core.lineart import draw_line, draw_oval, draw_path, line_weight
from engine_v5.core.math_utils import PROFILER, clamp


HAND_POSES = (
    "relaxed",
    "fist",
    "open",
    "point",
    "guard",
    "grab",
    "throw",
    "energy",
    "smear",
)


def _normalize_pose(pose: str) -> str:
    if pose == "blade":
        return "energy"
    return pose if pose in HAND_POSES else "relaxed"


def draw_hand_v5(
    canvas: skia.Canvas,
    wrist: np.ndarray,
    forearm_dir: np.ndarray,
    hand_pose: str,
    side_sign: float,
    skin_col: int,
    shade_col: int,
    depth: float = 0.0,
    rim_col: int = 0x76FCFF,
    rim_amt: float = 0.0,
) -> dict:
    """Draws an articulated anime hand aligned with forearm_dir without thumb inversion.

    Returns diagnostic dict with thumb_side_sign and foreshortening for automated QA.
    """
    with PROFILER.track("hands.draw_v5"):
        pose = _normalize_pose(hand_pose)
        f_vec = np.asarray(forearm_dir, dtype=float)
        length = float(np.linalg.norm(f_vec))

        # Stabilize orientation when forearm points directly toward/away from camera
        if length < 22.0:
            short = 1.0 - length / 22.0
            f_vec = f_vec + (short * short) * np.array([side_sign * 14.0, 10.0])
            length = float(np.linalg.norm(f_vec))

        angle_deg = math.degrees(math.atan2(float(f_vec[1]), float(f_vec[0])))
        # Foreshortening factor when hand approaches camera
        ext = clamp(length / 56.0, 0.35, 1.0)
        sx = 0.62 + 0.38 * ext

        # Keep thumb consistently on anatomical medial side without sudden sign flips
        # In local space (+X along forearm, -Y is thumb side when sy = side_sign)
        sy = 1.0 if side_sign >= 0 else -1.0
        lw = line_weight(2.9, depth=depth, importance=0.95)

        canvas.save()
        canvas.translate(float(wrist[0]), float(wrist[1]))
        canvas.rotate(angle_deg)
        canvas.scale(sx, sy)

        if pose == "fist":
            # Compact heroic clenched fist with distinct knuckle ridge & wrapped thumb
            palm = [
                (-5, -9),
                (6, -12, 16, -13),
                (25, -12, 27, -5),
                (28, 3, 25, 11),
                (17, 15, 6, 13),
                (-5, 9),
            ]
            draw_path(canvas, skin_col, palm, lw)
            # Shadow underside of fist
            draw_path(canvas, shade_col, [(2, 4), (24, 5), (23, 11), (12, 13), (2, 10)])
            # Finger crease lines
            for fy in (-6, 0, 6):
                draw_line(canvas, shade_col, 1.9, (15, fy), (25, fy + 0.5))
            # Wrapped thumb across index/middle fingers
            draw_path(
                canvas, skin_col,
                [(0, -9), (9, -17, 19, -12), (21, -5, 14, -2), (7, -3, 2, -5)],
                lw * 0.85,
            )

        elif pose == "point":
            # Extended index finger + curled other 3 fingers
            draw_path(
                canvas, skin_col,
                [
                    (-5, -9), (10, -12), (38, -11), (42, -8, 38, -4),
                    (20, -3), (23, 2), (22, 11), (12, 13), (-5, 9),
                ],
                lw,
            )
            draw_path(canvas, shade_col, [(6, 2), (21, 3), (20, 11), (10, 12)])
            for fy in (2, 7):
                draw_line(canvas, shade_col, 1.8, (13, fy), (21, fy))
            draw_path(
                canvas, skin_col,
                [(0, -8), (8, -17, 18, -13), (18, -7, 10, -5)],
                lw * 0.82,
            )

        elif pose == "open" or pose == "guard":
            # Splayed 4-finger anime palm (guard curls slightly more defensively)
            spread = 1.0 if pose == "open" else 0.72
            draw_path(
                canvas, skin_col,
                [(-6, -9), (8, -13), (18, -12), (18, 12), (6, 13), (-6, 9)],
                lw * 0.9,
            )
            # Individual sculpted fingers
            fingers = [
                (-9 * spread, 36, -12 * spread),
                (-3 * spread, 40, -4 * spread),
                (3 * spread, 38, 4 * spread),
                (9 * spread, 32, 11 * spread),
            ]
            for y0, tip_x, tip_y in fingers:
                draw_path(
                    canvas, skin_col,
                    [(14, y0 - 2.6), (tip_x, tip_y - 2.2), (tip_x + 3, tip_y, tip_x, tip_y + 2.2), (14, y0 + 2.6)],
                    lw * 0.78,
                )
            draw_path(canvas, shade_col, [(2, 5), (17, 6), (16, 12), (4, 11)])
            # Thumb angled outward cleanly
            draw_path(
                canvas, skin_col,
                [(1, -8), (8, -20, 22, -19), (25, -15, 19, -11), (10, -9, 4, -5)],
                lw * 0.82,
            )

        elif pose == "energy":
            # Ultra Instinct martial knife-hand / sleek blade palm
            draw_path(
                canvas, skin_col,
                [
                    (-6, -8), (8, -12), (38, -9), (44, -3, 40, 4),
                    (32, 10, 12, 12), (-6, 8),
                ],
                lw,
            )
            draw_path(canvas, shade_col, [(4, 4), (36, 4), (30, 10), (8, 11)])
            for fy in (-4, 0, 4):
                draw_line(canvas, shade_col, 1.6, (22, fy), (38, fy - 0.5))
            draw_path(
                canvas, skin_col,
                [(1, -7), (9, -16, 23, -13), (24, -8, 16, -6), (8, -6)],
                lw * 0.82,
            )

        elif pose == "grab" or pose == "throw":
            # Cupped palm gripping dodgeball or releasing in throw follow-through
            cup = 1.0 if pose == "grab" else 1.25
            draw_path(
                canvas, skin_col,
                [
                    (-5, -9), (9, -14), (26 * cup, -14), (33 * cup, -6, 31 * cup, 4),
                    (25 * cup, 13, 9, 13), (-5, 9),
                ],
                lw,
            )
            draw_path(canvas, shade_col, [(4, 4), (26 * cup, 5), (22 * cup, 12), (6, 12)])
            for fy in (-6, 0, 6):
                draw_line(canvas, shade_col, 1.8, (18 * cup, fy), (29 * cup, fy + 1.5))
            draw_path(
                canvas, skin_col,
                [(1, -8), (11, -21, 24, -16), (25, -10, 16, -8), (8, -6)],
                lw * 0.82,
            )

        elif pose == "smear":
            # High-speed sakuga hand smear silhouette
            draw_path(
                canvas, skin_col,
                [(-8, -11), (18, -16), (48, -10), (52, 0, 46, 10), (18, 16), (-8, 11)],
                lw * 0.7,
                alpha=215,
            )
            draw_line(canvas, 0xFFFFFF, 2.2, (12, -8), (44, -6), alpha=180)
            draw_line(canvas, 0xFFFFFF, 2.2, (12, 6), (42, 4), alpha=160)

        else:  # relaxed
            draw_path(
                canvas, skin_col,
                [
                    (-6, -8), (7, -11), (28, -10), (34, -4, 32, 4),
                    (26, 11, 8, 11), (-6, 8),
                ],
                lw,
            )
            draw_path(canvas, shade_col, [(3, 4), (27, 4), (24, 10), (6, 10)])
            for fy in (-4, 1, 6):
                draw_line(canvas, shade_col, 1.7, (17, fy), (30, fy + 0.5))
            draw_path(
                canvas, skin_col,
                [(1, -7), (7, -16, 18, -13), (20, -8, 13, -6), (7, -5)],
                lw * 0.82,
            )

        # Rim highlight along top of hand
        if rim_amt > 0.1:
            draw_line(canvas, rim_col, 2.4 * rim_amt, (2, -11), (24, -10), alpha=int(215 * rim_amt))

        # Smooth wrist blend oval (no ink seam)
        draw_oval(canvas, skin_col, -4, 0, 6.2, 7.5)
        canvas.restore()

        return {
            "pose": pose,
            "thumb_side": sy,
            "foreshorten": sx,
            "angle_deg": angle_deg,
        }
