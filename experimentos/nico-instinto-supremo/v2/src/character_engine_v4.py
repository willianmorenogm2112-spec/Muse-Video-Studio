"""Nico V4. Coordinates of poses and joints are relative to the pelvis.
The secondary simulation alone operates in world coordinates.
"""

from math import sin, cos, radians, pi
import numpy as np
from scipy.interpolate import PchipInterpolator
import skia
from character_engine import (
    NicoRig,
    _rot2,
    _proj3,
    draw_rival_player as draw_rival_player,
)
from facial_animation import draw_line, draw_path, make_paint, WHITE
from bracos import projetar
from apoio import apoio, perna
from physics_engine import squash_stretch, clamp

# Action accents in pose-library time. Columns: lean, head pitch, hip Y,
# left palm X/Y, right palm X/Y, foot L/R lift. No offsets on the planted foot.
KEYS = {
    352: (0, 0, 0, 0, 0, 0, 0, 0, 0),
    363: (-5, 9, 13, 23, 20, -20, 26, 0, 0),
    377: (5, -8, -2, -18, -25, 16, -12, 0, 0),
    403: (0, 0, 0, 12, 45, -8, 38, 0, 0),
    436: (0, 0, 0, 0, 0, 0, 0, 0, 0),
    452: (7, 5, 10, 14, 6, -18, -28, 0, 0),
    465: (-5, -5, 0, 21, -23, 25, 15, 0, 0),
    479: (-3, 3, 5, -5, 14, -10, -6, 0, 0),
    492: (7, -4, 6, 5, -24, -9, 18, 0, 0),
    505: (-4, 8, 19, 22, 47, -17, 39, 0, 0),
    513: (-3, -8, 0, 13, -48, -9, -37, -19, -4),
    523: (6, 9, 0, 35, 19, -20, -17, -9, -28),
    533: (-4, -6, 0, 4, -8, 15, 10, -8, 0),
    540: (-6, 12, 21, -16, 24, 2, -16, 0, 0),
    547: (3, -3, 7, 10, 8, -12, 21, 0, 0),
    557: (3, -3, 0, -14, 10, -2, -18, 0, 0),
    575: (-6, 2, 11, -16, -39, 8, 12, 0, 0),
    591: (-3, 2, 0, 8, 7, -5, -23, 0, 0),
    605: (4, 6, 12, -14, 7, -8, 30, 0, 0),
    621: (0, 0, 0, 0, 0, 0, 0, 0, 0),
}
curve = PchipInterpolator(list(KEYS), list(KEYS.values()), axis=0)
CHANNELS = "spine_lean head_pitch hip_y lh_x lh_y rh_x rh_y lf_y rf_y".split()


class RigController:
    def __init__(self, scale=1.0):
        self.scale = scale
        self.previous = None
        self.frame = None

    def set_pose(self, source, frame):
        p = dict(source)
        f = p.get("action_frame", -1)
        if 352 <= f <= 621:
            for key, offset in zip(CHANNELS, curve(f)):
                p[key] += float(offset)
        continuous = self.frame is not None and self.frame + 1 == frame
        # Lead with the weight transfer, let shoulders, wrists and gaze settle separately.
        if continuous:
            for key, lag in [
                ("spine_lean", 0.18),
                ("head_pitch", 0.32),
                ("head_yaw", 0.19),
                ("lh_x", 0.27),
                ("lh_y", 0.32),
                ("rh_x", 0.31),
                ("rh_y", 0.29),
            ]:
                change = self.previous[key] - p[key]
                if abs(change) < 52:
                    p[key] += change * lag
        p["head_pitch"] = clamp(p["head_pitch"], -32, 32)
        p["spine_lean"] = clamp(p["spine_lean"], -53, 53)
        sx, sy = squash_stretch(1.0 / p["squash_y"])
        # Shift the pelvis toward the planted feet rather than stretching the shins.
        if p["jump_y"] < 1:
            for d in (-1, 1):
                hip, _ = _proj3(d * 34.0, 6.0, 0.0, p["pelvis_yaw"])
                dest, _ = apoio(p, d, sx, sy)
                dx, dy = dest - hip
                p["hip_y"] += max(0.0, dy - max(0.0, 223**2 - dx**2) ** 0.5) * sy
        self.previous = p
        self.frame = frame
        return p, continuous

    def solve(self, p):
        sx, sy = squash_stretch(1.0 / p["squash_y"])
        lean = p["spine_lean"]
        chest = _rot2(lean) @ np.array(
            [0.0, -148 * cos(radians(p["spine_arch"] * 0.6))]
        )
        head = chest + _rot2(lean * 0.72) @ np.array([0.0, -108.0])
        parts = []
        for d, prefix in [(-1, "lh_"), (1, "rh_")]:
            hip, z = _proj3(d * 34.0, 6.0, 0.0, p["pelvis_yaw"])
            target, angle = apoio(p, d, sx, sy)
            knee, ankle = perna(hip, d, target, p["pelvis_yaw"])
            parts.append((z - 15 + d * 0.1, "leg", (d, hip, knee, ankle, angle)))
            xyz = [p[prefix + k] for k in "xyz"]
            (shoulder, elbow, wrist), depths = projetar(
                d, *xyz, p["chest_yaw"], lean, chest
            )
            depth = 0.7 * depths[0] + 0.3 * depths[2]
            parts.append(
                (
                    min(7.0, depth + 5),
                    "arm",
                    (d, shoulder, elbow, wrist, p[prefix + "pose"], depth),
                )
            )
        return chest, head, parts


class NicoRigV4(NicoRig):
    def __init__(self, scale=1.0):
        super().__init__(scale)
        self.controller = RigController(scale)

    def step_physics(self, root_xy, pose, t_s, updraft, wind_x):
        p, continuous = self.controller.set_pose(pose, round(t_s * 60))
        chest, head, parts = self.controller.solve(p)
        hip = np.array(root_xy) + self.scale * np.array(
            [p["hip_x"], p["hip_y"] - p["jump_y"]]
        )
        sx, sy = squash_stretch(1.0 / p["squash_y"])
        basis = _rot2(p["body_roll"]) @ np.diag([sx, sy]) * self.scale
        offset, _ = _proj3(-36.0, -12.0, -24.0, p["head_yaw"], p["head_pitch"])
        anchor = hip + basis @ (chest + offset)
        if not continuous:
            self.prev_hip_world = None
            self.prev_l_hand = self.prev_r_hand = None
            self.hair_springs.fill(0)
            self.hair_vels.fill(0)
        delta = (
            hip - self.prev_hip_world
            if self.prev_hip_world is not None
            else np.zeros(2)
        )
        wind = np.array([clamp(wind_x - 0.85 * delta[0], -28, 28), 0.0])
        state = {"joints": (chest, head, parts), "resolved_pose": p}
        for k, ribbon in enumerate((self.headband_a, self.headband_b)):
            origin = anchor + basis @ np.array([0.0, 10.0 * k])
            if not continuous:
                ribbon.reset(origin)
            pts = ribbon.step(
                origin,
                wind * (1 - 0.1 * k),
                updraft=updraft * (1 + 0.15 * k),
                flutter_amp=1.2 + 0.2 * k + updraft * 2.2,
                time_s=t_s,
                seed=k * 1.9,
            )
            # A final root-to-tip pass keeps the fabric inextensible through flips.
            for i in range(1, len(pts)):
                diff = pts[i] - pts[i - 1]
                length = np.linalg.norm(diff)
                pts[i] = pts[i - 1] + ribbon.seg_len * (
                    diff / length if length > 1e-6 else np.array([-1.0, 0.0])
                )
            ribbon.pos[:] = pts
            state["ribbon_b" if k else "ribbon_a"] = pts.copy()
        self.prev_hip_world = hip
        target = (
            -delta[0] * 0.7
            + wind_x
            + np.sin(t_s * 12 + np.arange(len(self.hair_vels)) * 0.9)
            * (3 + updraft * 2.1)
        )
        self.hair_vels[:] = self.hair_vels * 0.69 + (target - self.hair_springs) * 0.21
        self.hair_springs[:] = np.clip(self.hair_springs + self.hair_vels, -24, 24)
        state["hair_offsets"] = self.hair_springs.copy()
        return state

    @staticmethod
    def draw_jersey(c, corners, fill, shade, lean, yaw, t):
        tl, tr, bl, br = corners
        # Skin each row to the shoulder and pelvis using smooth rotation weights.
        rows = []
        for i in range(9):
            u = i / 8
            w = u * (1 - u) * 4
            row = []
            for v in [0, 0.22, 0.52, 0.79, 1]:
                top = tl * (1 - v) + tr * v
                bottom = bl * (1 - v) + br * v
                x, y = top * (1 - u) + bottom * u
                x += w * ((0.5 - v) * 14 + lean * 0.26) + u**3 * 3 * sin(t * 5)
                y += w * sin(radians(yaw)) * (v - 0.5) * 11 + u**4 * 6 * sin(pi * v)
                row.append((float(x), float(y)))
            rows.append(row)
        border = (
            [row[0] for row in rows]
            + rows[-1][1:]
            + [row[-1] for row in rows[-2::-1]]
            + [tuple((tl + tr) / 2 + [0, -14])]
        )
        draw_path(c, fill, border, 5.2)
        vertices = [pt for row in rows for pt in row]
        indices = []
        for i in range(8):
            for j in range(4):
                k = i * 5 + j
                indices.extend([k, k + 5, k + 1, k + 1, k + 5, k + 6])
        colors = [
            0xFF000000 | col
            for i in range(9)
            for col in (shade, fill, fill, fill, shade)
        ]
        mesh = skia.Vertices.MakeCopy(
            skia.Vertices.kTriangles_VertexMode, vertices, None, colors, indices
        )
        c.drawVertices(mesh, make_paint(WHITE), skia.BlendMode.kModulate)
        draw_path(
            c,
            shade,
            [row[-1] for row in rows] + [rows[-1][2], rows[6][3], rows[1][3]],
            alpha=194,
        )
        draw_line(c, WHITE, 3.4, *[row[0] for row in rows[2:7]])
        draw_line(c, shade, 3, rows[6][0], rows[7][1], alpha=155)
