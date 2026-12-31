"""Pose Library: Artistic keyframe poses + PCHIP/Hermite evaluation for Nico."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Tuple

import numpy as np
from scipy.interpolate import PchipInterpolator

from physics_engine import spring_filter_series


POSE_FIELDS = [
    "hip_x",
    "hip_y",
    "pelvis_yaw",
    "chest_yaw",
    "head_yaw",
    "head_pitch",
    "spine_lean",
    "spine_arch",
    "squash_y",
    "jump_y",
    "body_roll",
    "lf_x",
    "lf_y",
    "lf_roll",
    "rf_x",
    "rf_y",
    "rf_roll",
    "lh_x",
    "lh_y",
    "lh_z",
    "rh_x",
    "rh_y",
    "rh_z",
]


@dataclass
class NicoKeyframe:
    frame: int
    hip_x: float = 0.0
    hip_y: float = -205.0
    pelvis_yaw: float = 0.0
    chest_yaw: float = 0.0
    head_yaw: float = 0.0
    head_pitch: float = 0.0
    spine_lean: float = 0.0
    spine_arch: float = 0.0
    squash_y: float = 1.0
    jump_y: float = 0.0
    body_roll: float = 0.0
    # Left foot & right foot target relative to court root (y<=0; 0 = floor contact)
    lf_x: float = -66.0
    lf_y: float = 0.0
    lf_roll: float = -4.0
    rf_x: float = 66.0
    rf_y: float = 0.0
    rf_roll: float = 4.0
    # Left hand & right hand target in chest local coords (x,y,z)
    lh_x: float = -105.0
    lh_y: float = 78.0
    lh_z: float = 28.0
    rh_x: float = 105.0
    rh_y: float = 78.0
    rh_z: float = 28.0
    # Non-interpolated artistic tags
    lh_pose: str = "relaxed"
    rh_pose: str = "relaxed"
    mood: str = "calm"
    name: str = "idle"
    gaze: Tuple[float, float] = (0.0, 0.0)

    def vec(self) -> np.ndarray:
        return np.array([getattr(self, f) for f in POSE_FIELDS], dtype=float)


def get_instinto_keyframes() -> List[NicoKeyframe]:
    """Full 720-frame artistic choreography for 'Nico — Instinto Supremo V2'."""
    return [
        # --- ACT 1: Barrage intro & Wide Reverse Court (frames 0..124) ---
        NicoKeyframe(
            frame=0, hip_x=0, hip_y=-210, pelvis_yaw=-14, chest_yaw=-10, head_yaw=-6,
            head_pitch=-3, spine_lean=0, spine_arch=4, squash_y=1.0,
            lf_x=-68, lf_y=0, lf_roll=-5, rf_x=68, rf_y=0, rf_roll=5,
            lh_x=-118, lh_y=72, lh_z=30, rh_x=122, rh_y=66, rh_z=32,
            lh_pose="open", rh_pose="open", mood="shocked", name="hook_stand",
        ),
        NicoKeyframe(
            frame=72, hip_x=0, hip_y=-212, pelvis_yaw=-8, chest_yaw=-6, head_yaw=-4,
            head_pitch=-6, spine_lean=-3, spine_arch=-4, squash_y=0.98,
            lf_x=-72, lf_y=0, lf_roll=-6, rf_x=72, rf_y=0, rf_roll=6,
            lh_x=-138, lh_y=40, lh_z=45, rh_x=138, rh_y=38, rh_z=45,
            lh_pose="open", rh_pose="open", mood="shocked", name="balls_incoming",
        ),
        # Shocked step-back & recoil as camera reaches Nico (96..135)
        NicoKeyframe(
            frame=104, hip_x=-12, hip_y=-196, pelvis_yaw=-26, chest_yaw=-34, head_yaw=-22,
            head_pitch=-8, spine_lean=-9, spine_arch=-14, squash_y=0.91,
            lf_x=-86, lf_y=0, lf_roll=-12, rf_x=62, rf_y=-28, rf_roll=18,
            lh_x=-148, lh_y=8, lh_z=68, rh_x=134, rh_y=20, rh_z=52,
            lh_pose="open", rh_pose="open", mood="shocked", name="panic_recoil",
        ),
        NicoKeyframe(
            frame=128, hip_x=8, hip_y=-206, pelvis_yaw=14, chest_yaw=10, head_yaw=6,
            head_pitch=-4, spine_lean=4, spine_arch=-6, squash_y=0.97,
            lf_x=-76, lf_y=0, lf_roll=-8, rf_x=76, rf_y=0, rf_roll=8,
            lh_x=-136, lh_y=36, lh_z=42, rh_x=136, rh_y=32, rh_z=46,
            lh_pose="open", rh_pose="open", mood="shocked", name="panic_balance",
        ),
        # --- ACT 2: Over-the-Shoulder Reverse 2.5D Turn -> Calm Focus (152..285) ---
        NicoKeyframe(
            frame=156, hip_x=14, hip_y=-208, pelvis_yaw=124, chest_yaw=138, head_yaw=148,
            head_pitch=4, spine_lean=-5, spine_arch=6, squash_y=0.99,
            lf_x=-60, lf_y=0, lf_roll=-8, rf_x=66, rf_y=0, rf_roll=10,
            lh_x=-114, lh_y=52, lh_z=36, rh_x=114, rh_y=56, rh_z=38,
            lh_pose="open", rh_pose="relaxed", mood="focused", name="over_shoulder_turn",
        ),
        NicoKeyframe(
            frame=198, hip_x=6, hip_y=-210, pelvis_yaw=116, chest_yaw=128, head_yaw=136,
            head_pitch=6, spine_lean=-4, spine_arch=4, squash_y=1.0,
            lf_x=-58, lf_y=0, lf_roll=-6, rf_x=64, rf_y=0, rf_roll=8,
            lh_x=-116, lh_y=58, lh_z=30, rh_x=116, rh_y=60, rh_z=28,
            lh_pose="fist", rh_pose="open", mood="focused", name="over_shoulder_brace",
        ),
        # Orbit back to Front-3/4, drop weight calmly, shut eyes (216..288)
        NicoKeyframe(
            frame=226, hip_x=0, hip_y=-198, pelvis_yaw=-24, chest_yaw=-20, head_yaw=-16,
            head_pitch=-9, spine_lean=0, spine_arch=8, squash_y=0.95,
            lf_x=-86, lf_y=0, lf_roll=-12, rf_x=86, rf_y=0, rf_roll=12,
            lh_x=-128, lh_y=72, lh_z=22, rh_x=128, rh_y=72, rh_z=22,
            lh_pose="fist", rh_pose="fist", mood="calm_shut", name="focus_drop",
        ),
        NicoKeyframe(
            frame=288, hip_x=0, hip_y=-192, pelvis_yaw=-18, chest_yaw=-16, head_yaw=-12,
            head_pitch=-11, spine_lean=0, spine_arch=10, squash_y=0.93,
            lf_x=-90, lf_y=0, lf_roll=-14, rf_x=90, rf_y=0, rf_roll=14,
            lh_x=-124, lh_y=84, lh_z=18, rh_x=124, rh_y=84, rh_z=18,
            lh_pose="fist", rh_pose="fist", mood="calm_shut", name="time_suspend",
        ),
        # Anticipation crouch just before awakening burst (350..374)
        NicoKeyframe(
            frame=352, hip_x=0, hip_y=-178, pelvis_yaw=-22, chest_yaw=-20, head_yaw=-14,
            head_pitch=-15, spine_lean=0, spine_arch=16, squash_y=0.88,
            lf_x=-94, lf_y=0, lf_roll=-16, rf_x=94, rf_y=0, rf_roll=16,
            lh_x=-116, lh_y=82, lh_z=38, rh_x=116, rh_y=82, rh_z=38,
            lh_pose="fist", rh_pose="fist", mood="calm_shut", name="power_coil",
        ),
        # --- ACT 3: ULTRA INSTINCT AWAKENING EXPLOSION (376..445) ---
        NicoKeyframe(
            frame=368, hip_x=0, hip_y=-214, pelvis_yaw=-24, chest_yaw=-28, head_yaw=-14,
            head_pitch=8, spine_lean=-2, spine_arch=-14, squash_y=1.10, jump_y=36,
            lf_x=-76, lf_y=-12, lf_roll=-18, rf_x=78, rf_y=-22, rf_roll=22,
            lh_x=-148, lh_y=36, lh_z=-20, rh_x=148, rh_y=36, rh_z=-20,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="explosion_lift",
        ),
        NicoKeyframe(
            frame=402, hip_x=0, hip_y=-202, pelvis_yaw=32, chest_yaw=24, head_yaw=14,
            head_pitch=2, spine_lean=3, spine_arch=6, squash_y=0.92, jump_y=0,
            lf_x=-92, lf_y=0, lf_roll=-14, rf_x=92, rf_y=0, rf_roll=14,
            lh_x=-138, lh_y=64, lh_z=-12, rh_x=134, rh_y=28, rh_z=68,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="ui_land_stance",
        ),
        NicoKeyframe(
            frame=436, hip_x=-6, hip_y=-204, pelvis_yaw=36, chest_yaw=28, head_yaw=18,
            head_pitch=0, spine_lean=4, spine_arch=8, squash_y=0.97, jump_y=0,
            lf_x=-90, lf_y=0, lf_roll=-14, rf_x=92, rf_y=0, rf_roll=14,
            lh_x=-126, lh_y=68, lh_z=-16, rh_x=132, rh_y=20, rh_z=86,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="ui_ready",
        ),
        # --- ACT 4: FIVE DISTINCT ANIME DODGES (446..608) ---
        # DODGE 1 (peak ~464): Sharp 3/4 Back-Spin & Torso Slip Right-to-Left
        NicoKeyframe(
            frame=452, hip_x=-26, hip_y=-188, pelvis_yaw=42, chest_yaw=56, head_yaw=24,
            head_pitch=-4, spine_lean=-18, spine_arch=8, squash_y=0.93,
            lf_x=-96, lf_y=0, lf_roll=-16, rf_x=86, rf_y=0, rf_roll=20,
            lh_x=-128, lh_y=24, lh_z=48, rh_x=96, rh_y=76, rh_z=-26,
            lh_pose="blade", rh_pose="open", mood="ui_serene", name="dodge1_antic",
        ),
        NicoKeyframe(
            frame=465, hip_x=-86, hip_y=-192, pelvis_yaw=54, chest_yaw=72, head_yaw=34,
            head_pitch=-2, spine_lean=-34, spine_arch=-6, squash_y=1.05,
            lf_x=-116, lf_y=0, lf_roll=-22, rf_x=48, rf_y=-18, rf_roll=34,
            lh_x=-146, lh_y=6, lh_z=62, rh_x=78, rh_y=84, rh_z=-42,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="dodge1_slip",
        ),
        # DODGE 2 (peak ~491): Extreme Low Matrix Duck (Ball screams overhead)
        NicoKeyframe(
            frame=480, hip_x=-16, hip_y=-176, pelvis_yaw=-28, chest_yaw=-36, head_yaw=-18,
            head_pitch=-8, spine_lean=12, spine_arch=26, squash_y=0.86,
            lf_x=-104, lf_y=0, lf_roll=-18, rf_x=108, rf_y=0, rf_roll=18,
            lh_x=-136, lh_y=42, lh_z=-36, rh_x=136, rh_y=42, rh_z=-36,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="dodge2_drop",
        ),
        NicoKeyframe(
            frame=492, hip_x=24, hip_y=-116, pelvis_yaw=-44, chest_yaw=-52, head_yaw=-28,
            head_pitch=16, spine_lean=16, spine_arch=54, squash_y=0.78,
            lf_x=-126, lf_y=0, lf_roll=-24, rf_x=132, rf_y=0, rf_roll=28,
            lh_x=-156, lh_y=46, lh_z=-64, rh_x=152, rh_y=42, rh_z=-58,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="dodge2_duck",
        ),
        # DODGE 3 (peak ~522): Inverted Mid-Air Acrobatic Backflip High Above Balls!
        NicoKeyframe(
            frame=507, hip_x=10, hip_y=-168, pelvis_yaw=-18, chest_yaw=-12, head_yaw=0,
            head_pitch=-10, spine_lean=-6, spine_arch=22, squash_y=0.85, jump_y=12, body_roll=-12,
            lf_x=-82, lf_y=0, lf_roll=-14, rf_x=78, rf_y=0, rf_roll=14,
            lh_x=-112, lh_y=64, lh_z=30, rh_x=112, rh_y=64, rh_z=30,
            lh_pose="fist", rh_pose="fist", mood="ui_serene", name="dodge3_launch",
        ),
        NicoKeyframe(
            frame=523, hip_x=-16, hip_y=-188, pelvis_yaw=14, chest_yaw=22, head_yaw=12,
            head_pitch=12, spine_lean=-8, spine_arch=-18, squash_y=1.08, jump_y=435, body_roll=-168,
            lf_x=-68, lf_y=-82, lf_roll=34, rf_x=60, rf_y=-104, rf_roll=-24,
            lh_x=-134, lh_y=46, lh_z=28, rh_x=142, rh_y=22, rh_z=46,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="dodge3_invert",
        ),
        NicoKeyframe(
            frame=538, hip_x=-10, hip_y=-178, pelvis_yaw=32, chest_yaw=38, head_yaw=20,
            head_pitch=-6, spine_lean=10, spine_arch=14, squash_y=0.86, jump_y=42, body_roll=-345,
            lf_x=-96, lf_y=-8, lf_roll=-16, rf_x=98, rf_y=-4, rf_roll=18,
            lh_x=-132, lh_y=36, lh_z=44, rh_x=124, rh_y=52, rh_z=-20,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="dodge3_land",
        ),
        # DODGE 4 (peak ~556): Grounded Profile Power-Slide + Knife-Hand Deflect
        NicoKeyframe(
            frame=557, hip_x=64, hip_y=-166, pelvis_yaw=76, chest_yaw=84, head_yaw=66,
            head_pitch=2, spine_lean=36, spine_arch=10, squash_y=0.91, jump_y=0, body_roll=-360,
            lf_x=-118, lf_y=-10, lf_roll=36, rf_x=114, rf_y=0, rf_roll=-12,
            lh_x=-92, lh_y=76, lh_z=-28, rh_x=156, rh_y=-18, rh_z=72,
            lh_pose="blade", rh_pose="blade", mood="ui_serene", name="dodge4_slide",
        ),
        # DODGE 5 (peak ~590): Ultra-Calm Zero-Look Micro-Step / Back-3/4 Ghost Step
        NicoKeyframe(
            frame=578, hip_x=22, hip_y=-202, pelvis_yaw=-118, chest_yaw=-132, head_yaw=-142,
            head_pitch=4, spine_lean=-8, spine_arch=2, squash_y=1.0, jump_y=0, body_roll=-360,
            lf_x=-72, lf_y=0, lf_roll=-8, rf_x=74, rf_y=0, rf_roll=10,
            lh_x=-86, lh_y=74, lh_z=18, rh_x=88, rh_y=72, rh_z=18,
            lh_pose="relaxed", rh_pose="relaxed", mood="ui_serene", name="dodge5_turn",
        ),
        NicoKeyframe(
            frame=592, hip_x=-38, hip_y=-204, pelvis_yaw=-136, chest_yaw=-148, head_yaw=-112,
            head_pitch=6, spine_lean=-22, spine_arch=-4, squash_y=1.04, jump_y=0, body_roll=-360,
            lf_x=-94, lf_y=0, lf_roll=-18, rf_x=48, rf_y=-14, rf_roll=26,
            lh_x=-82, lh_y=76, lh_z=14, rh_x=84, rh_y=76, rh_z=14,
            lh_pose="relaxed", rh_pose="relaxed", mood="ui_serene", name="dodge5_ghost",
        ),
        # --- ACT 5: HERO RECOVERY & CONFIDENT CLOSING LOOP (612..719) ---
        NicoKeyframe(
            frame=620, hip_x=-6, hip_y=-196, pelvis_yaw=-26, chest_yaw=-22, head_yaw=-14,
            head_pitch=-6, spine_lean=-2, spine_arch=8, squash_y=0.92, jump_y=0, body_roll=-360,
            lf_x=-78, lf_y=0, lf_roll=-10, rf_x=76, rf_y=0, rf_roll=10,
            lh_x=-122, lh_y=72, lh_z=22, rh_x=122, rh_y=68, rh_z=24,
            lh_pose="relaxed", rh_pose="relaxed", mood="ui_serene", name="recovery_settle",
        ),
        NicoKeyframe(
            frame=652, hip_x=0, hip_y=-210, pelvis_yaw=-18, chest_yaw=-16, head_yaw=-10,
            head_pitch=-2, spine_lean=0, spine_arch=0, squash_y=1.0, jump_y=0, body_roll=-360,
            lf_x=-68, lf_y=0, lf_roll=-6, rf_x=68, rf_y=0, rf_roll=6,
            lh_x=-118, lh_y=78, lh_z=22, rh_x=118, rh_y=74, rh_z=26,
            lh_pose="relaxed", rh_pose="open", mood="smirk_ui", name="hero_smirk",
        ),
        NicoKeyframe(
            frame=719, hip_x=0, hip_y=-210, pelvis_yaw=-14, chest_yaw=-12, head_yaw=-6,
            head_pitch=-3, spine_lean=0, spine_arch=3, squash_y=1.0, jump_y=0, body_roll=-360,
            lf_x=-62, lf_y=0, lf_roll=-5, rf_x=64, rf_y=0, rf_roll=5,
            lh_x=-118, lh_y=72, lh_z=26, rh_x=120, rh_y=68, rh_z=30,
            lh_pose="relaxed", rh_pose="open", mood="smirk_ui", name="hero_loop_end",
        ),
    ]


class PoseEvaluator:
    """Evaluates continuous 60 Hz pose trajectories with spring follow-through."""

    def __init__(self, keyframes: List[NicoKeyframe], total_frames: int = 720) -> None:
        self.keyframes = sorted(keyframes, key=lambda k: k.frame)
        self.total_frames = total_frames

        f_idx = np.array([k.frame for k in self.keyframes], dtype=float)
        mat = np.vstack([k.vec() for k in self.keyframes])
        t_all = np.arange(total_frames, dtype=float)

        interp = PchipInterpolator(f_idx, mat, axis=0)
        raw = interp(t_all)

        # Follow-through overlapping lag on head yaw, spine lean & vertical breath
        idx_hy = POSE_FIELDS.index("head_yaw")
        idx_cy = POSE_FIELDS.index("chest_yaw")
        idx_sl = POSE_FIELDS.index("spine_lean")
        idx_hip_y = POSE_FIELDS.index("hip_y")

        # Natural subtle idle breathing modulation in calmer windows
        breath = np.sin(t_all * 0.085) * 2.8
        raw[:, idx_hip_y] += breath

        # Subtle overlapping spring lag on chest & head turns
        lag_chest = spring_filter_series(raw[:, idx_cy], stiffness=0.34, damping=0.64)
        lag_head = spring_filter_series(raw[:, idx_hy], stiffness=0.30, damping=0.62)
        lag_lean = spring_filter_series(raw[:, idx_sl], stiffness=0.38, damping=0.62)

        raw[:, idx_cy] = 0.65 * raw[:, idx_cy] + 0.35 * lag_chest
        raw[:, idx_hy] = 0.55 * raw[:, idx_hy] + 0.45 * lag_head
        raw[:, idx_sl] = 0.70 * raw[:, idx_sl] + 0.30 * lag_lean

        self.track = raw

    def sample(self, frame: float) -> Dict[str, object]:
        fi = int(round(max(0, min(self.total_frames - 1, frame))))
        vals = self.track[fi]
        out: Dict[str, object] = {name: float(vals[i]) for i, name in enumerate(POSE_FIELDS)}
        # Find nearest surrounding keyframes for discrete artistic tags
        active_kf = self.keyframes[0]
        for k in self.keyframes:
            if k.frame <= fi:
                active_kf = k
            else:
                break
        out["lh_pose"] = active_kf.lh_pose
        out["rh_pose"] = active_kf.rh_pose
        out["mood"] = active_kf.mood
        out["pose_name"] = active_kf.name
        out["gaze"] = active_kf.gaze
        return out
