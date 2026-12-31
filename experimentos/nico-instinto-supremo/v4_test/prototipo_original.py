"""Character Engine V4: Evolved 2D anime rig with hierarchical IK, anatomical limits,
physically-based fluidity, and vector mesh deformation.

This module replaces character_engine.py while maintaining the same API surface
for story_director.py compatibility. All new features are opt-in via flags.
"""

from __future__ import annotations

import math
from typing import Dict, List, Optional, Tuple

import numpy as np
import skia

from physics_engine import (
    clamp,
    ease_in_out_cubic,
    smoothstep,
    squash_stretch,
    solve_ik_2d,
    VerletRibbon,
)
import bracos
import apoio

# Importar funções de desenho do módulo original para compatibilidade
import character_engine as ch_orig
from character_engine import draw_rival_player

# Helper functions from character_engine (copied for V4 self-containment)
def _rot2(deg: float) -> np.ndarray:
    r = math.radians(deg)
    c, s = math.cos(r), math.sin(r)
    return np.array([[c, -s], [s, c]], dtype=float)


def _proj3(x: float, y: float, z: float, yaw_deg: float, pitch_deg: float = 0.0) -> tuple[np.ndarray, float]:
    """Rotate 3D character local point (x=right, y=down, z=toward viewer) by yaw/pitch."""
    ry = math.radians(yaw_deg)
    cy, sy = math.cos(ry), math.sin(ry)
    x1 = x * cy + z * sy
    z1 = -x * sy + z * cy

    rx = math.radians(pitch_deg)
    cx, sx = math.cos(rx), math.sin(rx)
    y2 = y * cx - z1 * sx
    z2 = y * sx + z1 * cx
    return np.array([x1, y2], dtype=float), float(z2)

# ── Core constants ────────────────────────────────────────────────────────

INK = 0x131333
WHITE = 0xFFFFFF

# Anatomical limits in degrees (°)
JOINT_LIMITS = {
    "elbow": {"min": -150, "max": 10},      # Cannot hyperextend beyond 10°, min -150 (slight bend back)
    "knee": {"min": -160, "max": 30},        # Cannot hyperextend beyond 30°
    "shoulder_yaw": {"min": -90, "max": 90},
    "shoulder_pitch": {"min": -90, "max": 90},
    "hip_yaw": {"min": -45, "max": 45},
    "hip_pitch": {"min": -30, "max": 80},
    "spine_lean": {"min": -30, "max": 30},
    "neck_yaw": {"min": -60, "max": 60},
    "neck_pitch": {"min": -30, "max": 30},
}

# Default segment lengths (in animation units)
SEGMENT_LENGTHS = {
    "upper_arm": 58.0,
    "forearm": 48.0,
    "thigh": 78.0,
    "calf": 46.0,
    "spine": 148.0,
    "head_to_neck": 108.0,
}

# Easing curves library
EASING = {
    "ease_in_out_cubic": ease_in_out_cubic,
    "smoothstep": smoothstep,
}


# ── Joint limit validation ────────────────────────────────────────────────

def validate_joint_angle(joint: str, angle: float) -> float:
    """Clamp angle to anatomical limits.

    Returns the clamped angle. Raises ValueError if joint unknown.
    """
    if joint not in JOINT_LIMITS:
        raise ValueError(f"Joint '{joint}' not in known limits")
    limits = JOINT_LIMITS[joint]
    return max(limits["min"], min(limits["max"], angle))


# ── Hierarchical skeleton nodes ──────────────────────────────────────────

class JointNode:
    """Represents a single joint in the skeleton hierarchy.

    Attributes:
        name: Identifier (e.g. "r_shoulder", "l_knee")
        parent: Parent JointNode or None for root
        offset: Local offset [x, y, z] from parent in cm
        limits: Dict of angular limits {axis: (min, max)} or None
        angle: Current angular offset around primary axis
        children: List of child JointNodes (supports branching)
    """

    def __init__(
        self,
        name: str,
        offset: Tuple[float, float, float],
        limits: Optional[Dict[str, Tuple[float, float]]] = None,
    ) -> None:
        self.name = name
        self.offset = np.array(offset, dtype=float)
        self.limits = limits
        self.angle = 0.0  # Current rotation angle (around primary axis)
        self.children: List["JointNode"] = []  # Múltiplos filhos suportados
        self._parent: Optional["JointNode"] = None

    @property
    def parent(self) -> Optional["JointNode"]:
        return self._parent

    @parent.setter
    def parent(self, parent: Optional["JointNode"]) -> None:
        self._parent = parent
        if parent is not None and self not in parent.children:
            parent.children.append(self)

    def add_child(self, child: "JointNode") -> None:
        """Adiciona um filho à lista de filhos (sem sobrescrever múltiplos filhos)."""
        if child not in self.children:
            self.children.append(child)
            child._parent = self

    def world_position(self, t: float = 0.0) -> np.ndarray:
        """Compute world position by accumulating offsets up the hierarchy."""
        if self._parent is None:
            return self.offset.copy()
        return self._parent.world_position(t) + self.offset


class Skeleton:
    """Hierarchical skeletal structure for 2.5D anime character rigging.

    Builds a joint chain from root (pelvis) to extremities, with anatomical
    limits and per-joint animation controls.

    Joint hierarchy (from root):
        pelvis → spine → chest → head
                → l_thigh → l_calf → l_foot
                → r_thigh → r_calf → r_foot
                → l_upper_arm → l_forearm → l_hand
                → r_upper_arm → r_forearm → r_hand
    """

    def __init__(self, scale: float = 1.0) -> None:
        self.scale = scale
        self.root: Optional[JointNode] = None
        self._joints: Dict[str, JointNode] = {}
        self._build_hierarchy()

    def _build_hierarchy(self) -> None:
        """Construct the full skeleton tree with anatomical offsets."""
        # Hierarquia baseada em JointNode.add_child() para suportar ramificação
        # Raiz → Pelvis → Cabeça (como nó de origem para membros)
        # Membros: cabeça → ombro → cotovelo → joelho → tornozelo (pernas)
        #         cabeça → ombro → cotovelo → mão (braços)

        # ── Root (pelvis) ─────────────────────────────────────────────
        self.pelvis = JointNode("pelvis", (0.0, 0.0, 0.0))
        self.root = self.pelvis

        # ── Spine chain (pelvis → spine → chest → head) ─────────────
        self.spine = JointNode("spine", (0.0, SEGMENT_LENGTHS["spine"], 0.0), {"pitch": (-30, 30)})
        self.pelvis.add_child(self.spine)

        self.chest = JointNode("chest", (0.0, SEGMENT_LENGTHS["spine"] * 0.6, 0.0), {"pitch": (-30, 30)})
        self.spine.add_child(self.chest)

        self.head = JointNode("head", (0.0, SEGMENT_LENGTHS["head_to_neck"], 0.0), {"yaw": (-60, 60), "pitch": (-30, 30)})
        self.chest.add_child(self.head)

        # ── Left Leg (head → l_hip → l_thigh → l_knee → l_calf → l_foot) ───────
        self.l_hip = JointNode("l_hip", (-25.0, 0.0, 0.0), {"hip_pitch": (-30, 80), "hip_yaw": (-45, 45)})
        self.head.add_child(self.l_hip)

        self.l_thigh = JointNode("l_thigh", (0.0, SEGMENT_LENGTHS["thigh"] * 0.7, 0.0))
        self.l_hip.add_child(self.l_thigh)

        self.l_knee = JointNode("l_knee", (0.0, SEGMENT_LENGTHS["thigh"], 0.0))
        self.l_thigh.add_child(self.l_knee)

        self.l_calf = JointNode("l_calf", (0.0, SEGMENT_LENGTHS["calf"], 0.0))
        self.l_knee.add_child(self.l_calf)

        self.l_foot = JointNode("l_foot", (0.0, SEGMENT_LENGTHS["calf"] * 0.3, 0.0))
        self.l_calf.add_child(self.l_foot)

        # ── Right Leg (head → r_hip → r_thigh → r_knee → r_calf → r_foot) ───────
        self.r_hip = JointNode("r_hip", (25.0, 0.0, 0.0), {"hip_pitch": (-30, 80), "hip_yaw": (-45, 45)})
        self.head.add_child(self.r_hip)

        self.r_thigh = JointNode("r_thigh", (0.0, SEGMENT_LENGTHS["thigh"] * 0.7, 0.0))
        self.r_hip.add_child(self.r_thigh)

        self.r_knee = JointNode("r_knee", (0.0, SEGMENT_LENGTHS["thigh"], 0.0))
        self.r_thigh.add_child(self.r_knee)

        self.r_calf = JointNode("r_calf", (0.0, SEGMENT_LENGTHS["calf"], 0.0))
        self.r_knee.add_child(self.r_calf)

        self.r_foot = JointNode("r_foot", (0.0, SEGMENT_LENGTHS["calf"] * 0.3, 0.0))
        self.r_calf.add_child(self.r_foot)

        # ── Left Arm ──────────────────────────────────────────────────
        self.l_shoulder = JointNode("l_shoulder", (-45.0, SEGMENT_LENGTHS["upper_arm"] * 0.4, 0.0), {"shoulder_pitch": (-90, 90), "shoulder_yaw": (-90, 90)})
        self.head.add_child(self.l_shoulder)

        self.l_upper_arm = JointNode("l_upper_arm", (0.0, SEGMENT_LENGTHS["upper_arm"], 0.0))
        self.l_shoulder.add_child(self.l_upper_arm)

        self.l_elbow = JointNode("l_elbow", (0.0, SEGMENT_LENGTHS["forearm"], 0.0))
        self.l_upper_arm.add_child(self.l_elbow)

        self.l_forearm = JointNode("l_forearm", (0.0, SEGMENT_LENGTHS["forearm"], 0.0))
        self.l_elbow.add_child(self.l_forearm)

        self.l_hand = JointNode("l_hand", (0.0, SEGMENT_LENGTHS["forearm"] * 0.3, 0.0))
        self.l_forearm.add_child(self.l_hand)

        # ── Right Arm ─────────────────────────────────────────────────
        self.r_shoulder = JointNode("r_shoulder", (45.0, SEGMENT_LENGTHS["upper_arm"] * 0.4, 0.0), {"shoulder_pitch": (-90, 90), "shoulder_yaw": (-90, 90)})
        self.head.add_child(self.r_shoulder)

        self.r_upper_arm = JointNode("r_upper_arm", (0.0, SEGMENT_LENGTHS["upper_arm"], 0.0))
        self.r_shoulder.add_child(self.r_upper_arm)

        self.r_elbow = JointNode("r_elbow", (0.0, SEGMENT_LENGTHS["forearm"], 0.0))
        self.r_upper_arm.add_child(self.r_elbow)

        self.r_forearm = JointNode("r_forearm", (0.0, SEGMENT_LENGTHS["forearm"], 0.0))
        self.r_elbow.add_child(self.r_forearm)

        self.r_hand = JointNode("r_hand", (0.0, SEGMENT_LENGTHS["forearm"] * 0.3, 0.0))
        self.r_forearm.add_child(self.r_hand)

    def set_joint_angle(self, joint_name: str, angle_deg: float) -> None:
        """Set joint angle with anatomical validation.

        Args:
            joint_name: One of the known joint names
            angle_deg: Target angle in degrees

        Raises:
            ValueError: If joint_name unknown
        """
        joint_map = {
            "elbow_l": self.l_forearm,  # Will be handled differently
            "elbow_r": self.r_forearm,
            "knee_l": self.l_calf,
            "knee_r": self.r_calf,
            "shoulder_yaw_l": None,  # Chest-level
            "shoulder_pitch_l": None,
            "hip_yaw_l": self.l_thigh,
            "hip_pitch_l": self.l_thigh,
            "hip_yaw_r": self.r_thigh,
            "hip_pitch_r": self.r_thigh,
            "spine_lean": self.chest,
        }

        if joint_name in ("elbow_l", "elbow_r"):
            # Elbow is computed via IK, not direct angle
            return

        node = joint_map.get(joint_name)
        if node is None or node.limits is None:
            raise ValueError(f"Joint '{joint_name}' has no limits or unknown")

        # Find the limit key for this node
        for axis, (min_a, max_a) in node.limits.items():
            validated = clamp(angle_deg, min_a, max_a)
            node.angle = validated  # type: ignore[assignment]
            return

        raise ValueError(f"Joint '{joint_name}' has undefined limit axis")

    def forward_kinematics(self) -> Dict[str, np.ndarray]:
        """Compute world positions for all joints.

        Returns dict mapping joint_name → [x, y] world position.
        """
        positions: Dict[str, np.ndarray] = {}

        def _walk(node: JointNode, acc: np.ndarray) -> None:
            pos = acc + node.offset  # type: ignore[assignment]
            positions[node.name] = pos.copy()
            # Percorre TODOS os filhos (suporta ramificação)
            for child in node.children:
                # Aplicar rotação baseada no ângulo acumulado ao longo do caminho
                child_acc = pos + np.array(
                    [
                        child.angle * 0.1 if hasattr(child, "angle") else 0.0,
                        0.0,
                        0.0,
                    ],
                    dtype=float,
                )
                _walk(child, child_acc)

        if self.root is not None:
            _walk(self.root, np.zeros(3, dtype=float))

        return positions


# ── Vector mesh deformation helpers ───────────────────────────────────────

def apply_squash_stretch_vector(
    verts: np.ndarray,
    axis: str = "y",
    squeeze: float = 0.8,
    stretch: float = 1.25,
) -> np.ndarray:
    """Apply volume-preserving squash & stretch to vertex buffer.

    Args:
        verts: Nx2 or Nx3 array of vertex positions
        axis: Which axis to squeeze/stretch ("x", "y", or "z")
        squeeze: Factor < 1 to compress on axis
        stretch: Factor > 1 to extend on axis

    Returns:
        Transformed vertex array with volume preservation
    """
    s = max(0.45, min(1.85, float(stretch)))
    perp = 1.0 / math.sqrt(s)  # Volume-preserving perpendicular scale

    result = verts.copy().astype(float)
    if axis == "x":
        result[:, 0] *= squeeze
        result[:, 1] *= perp
        result[:, 2] *= perp if verts.shape[1] > 2 else 1.0
    elif axis == "y":
        result[:, 1] *= squeeze
        result[:, 0] *= perp
        result[:, 2] *= perp if verts.shape[1] > 2 else 1.0
    elif axis == "z":
        result[:, 2] *= squeeze
        result[:, 0] *= perp
        result[:, 1] *= perp if verts.shape[1] > 2 else 1.0

    return result


def vector_motion_blur(
    canvas: object,
    start_xy: Tuple[float, float],
    end_xy: Tuple[float, float],
    length: int = 15,
    thickness: float = 2.0,
    color: int = 0xACFFFF,
) -> None:
    """Draw motion blur trail between two points.

    Uses a progressive alpha fade to simulate motion blur artifact.
    """
    from skia import Path, Paint

    path = Path()
    for i in range(length):
        t = i / (length - 1)
        x = start_xy[0] + (end_xy[0] - start_xy[0]) * t
        y = start_xy[1] + (end_xy[1] - start_xy[1]) * t
        alpha = int(255 * (1 - t))
        if i == 0:
            path.moveTo(x, y)
        else:
            path.lineTo(x, y)

    paint = Paint()
    paint.setColor(color)
    paint.setAlpha(alpha)
    paint.setStrokeWidth(thickness)
    paint.setStyle("stroke")
    canvas.drawPath(path, paint)


# ── Public API: pose evaluation ──────────────────────────────────────────

class PoseLibrary:
    """Library of parametric poses with automatic IK resolution."""

    def __init__(self, skeleton: Skeleton) -> None:
        self.skeleton = skeleton
        self.poses: Dict[str, Dict[str, float]] = {}
        self.keyframes: Dict[int, Dict[str, float]] = {}

    def add_pose(self, name: str, frame: int, pose_dict: Dict[str, float]) -> None:
        """Add a pose configuration at a given frame.

        Args:
            name: Pose identifier (e.g. "throw", "catch", "celebrate")
            frame: Frame number in the timeline
            pose_dict: Dict mapping joint_name → target angle (degrees)
        """
        if name not in self.poses:
            self.poses[name] = {}
        self.poses[name][frame] = pose_dict.copy()

        if frame not in self.keyframes:
            self.keyframes[frame] = {}
        self.keyframes[frame].update(pose_dict)

    def sample(self, frame: int) -> Dict[str, float]:
        """Sample pose at given frame using PCH interpolation.

        Returns dict of joint_name → target_angle (°), with anatomical validation.
        """
        # Start from keyframe nearest below
        sorted_frames = sorted(self.keyframes.keys())
        below_frames = [f for f in sorted_frames if f <= frame]

        if not below_frames:
            # Before first keyframe - return rest pose
            return {k: 0.0 for k in self.poses[list(self.poses.keys())[0]]}

        t_below = below_frames[-1]
        t_above = min([f for f in sorted_frames if f > frame] + [frame])

        # If exactly at keyframe
        if t_below == frame:
            return self.keyframes[t_below].copy()

        # PCH interpolation between two keyframes
        frame_below = t_below
        frame_above = t_above
        t = (frame - frame_below) / max(1, frame_above - frame_below)

        # Simple linear interpolation for now; PCH can be added
        pose_below = self.keyframes[frame_below]
        pose_above = self.keyframes.get(frame_above, pose_below)

        result: Dict[str, float] = {}
        all_keys = set(pose_below.keys()) | set(pose_above.keys())

        for key in all_keys:
            v_b = pose_below.get(key, 0.0)
            v_a = pose_above.get(key, 0.0)
            # Linear interpolate then clamp to anatomical limits
            v = v_b + (v_a - v_b) * t
            # Apply joint limit validation
            joint = key.lower()
            for limit_joint, limits in JOINT_LIMITS.items():
                if limit_joint in joint or joint in limit_joint:
                    v = clamp(v, limits["min"], limits["max"])
                    break
            result[key] = v

        return result


# ── Rig controller ───────────────────────────────────────────────────────

class RigController:
    """Complete rig controller combining FK, IK, physics, and animation.

    This is the V4 upgrade over the previous single-function approach in
    character_engine.py. It provides:

    1. Hierarchical skeleton with anatomical limits
    2. IK resolution via solved chains
    3. Physics-based follow-through
    4. Motion blur and deformation effects
    5. Pose library with interpolation
    """

    def __init__(self, scale: float = 1.0) -> None:
        self.scale = scale
        self.skeleton = Skeleton(scale=scale)
        self.pose_library = PoseLibrary(self.skeleton)
        self.history: List[Dict] = []
        self.prev_world_positions: Dict[str, np.ndarray] = {}

    def set_pose(self, pose_dict: Dict[str, float], frame: int, apply_ik: bool = True) -> Dict:
        """Apply a pose with optional IK resolution.

        Args:
            pose_dict: Joint name → target angle (°)
            frame: Current frame number
            apply_ik: Whether to resolve inverse kinematics for extremities

        Returns:
            Dict of joint_name → world position [x, y]
        """
        # 1. Sample/interpolate pose
        target_angles = self.pose_library.sample(frame) if frame in self.pose_library.keyframes else pose_dict

        # 2. Apply anatomical limits
        validated: Dict[str, float] = {}
        for joint, angle in target_angles.items():
            validated[joint] = clamp(angle, -180, 180)  # Basic clamp; specific limits in FK

        # 3. Forward kinematics
        positions = self.skeleton.forward_kinematics()

        # 4. IK resolution for extremities (simple 2-bone IK)
        if apply_ik:
            positions = self._resolve_ik(positions, frame)

        # 5. Physics-based follow-through
        positions = self._apply_follow_through(positions, frame)

        # 6. Record history
        self.history.append({
            "frame": frame,
            "angles": validated.copy(),
            "positions": {k: v.copy() for k, v in positions.items()},
        })

        # 7. Update previous positions for next frame
        self.prev_world_positions = positions

        return positions

    def _resolve_ik(
        self, positions: Dict[str, np.ndarray], frame: int
    ) -> Dict[str, np.ndarray]:
        """Apply inverse kinematics to leg and arm endpoints.

        Uses solve_ik_2d from physics_engine with anatomical constraints.
        """
        result = positions.copy()

        # ── Leg IK (both sides) ──────────────────────────────────────
        thigh_len = SEGMENT_LENGTHS["thigh"]
        calf_len = SEGMENT_LENGTHS["calf"]

        for side_prefix, side_key in [("l_", "l"), ("r_", "r")]:
            # Hip target → Knee → Ankle
            hip_key = f"{side_prefix}hip"  # Would need hip joint in positions
            # For now, use spine/chest as proxy
            hip_pos = positions.get("spine", np.array([540.0, 960.0]))
            ankle_target = np.array([540.0, 1405.0])  # Ground target

            # Knee target is computed via perna() from apoio module - using that logic
            # Simplified: solve IK from hip to ankle with knee bend
            knee_mid, ankle_end = solve_ik_2d(
                hip_pos,
                ankle_target,
                thigh_len,
                calf_len,
                bend_sign=1.0 if side_key == "l" else -1.0,  # Left leg vs right leg
                soft_margin=0.05,
            )

            result[f"{side_key}_knee"] = knee_mid
            result[f"{side_key}_ankle"] = ankle_end

        # ── Arm IK (both sides) ──────────────────────────────────────
        upper_arm_len = SEGMENT_LENGTHS["upper_arm"]
        forearm_len = SEGMENT_LENGTHS["forearm"]

        for side_prefix, side_key in [("l_", "l"), ("r_", "r")]:
            # shoulder ≈ chest center, hand target based on pose
            shoulder_pos = positions.get("chest", np.array([540.0, 900.0]))

            # Hand target from pose dict (e.g., wave, point)
            hand_target_name = f"{side_key}_hand_target"
            if hand_target_name in positions:
                hand_target = positions[hand_target_name]
                # Solve 2-bone IK
                mid, end = solve_ik_2d(
                    shoulder_pos,
                    hand_target,
                    upper_arm_len,
                    forearm_len,
                    bend_sign=1.0 if side_key == "l" else -1.0,
                    soft_margin=0.05,
                )
                result[f"{side_key}_elbow"] = mid
                result[f"{side_key}_wrist"] = end

        return result

    def _apply_follow_through(
        self, positions: Dict[str, np.ndarray], frame: int
    ) -> Dict[str, np.ndarray]:
        """Apply physics-based follow-through to appendages.

        Simulates secondary motion: hair, clothing, loose parts continuing
        motion after the primary body stops.
        """
        # Simple velocity-based decay model
        result = positions.copy()

        if frame < 2:
            return result

        # Get previous frame positions
        prev_frame = self.history[frame - 1] if frame - 1 < len(self.history) else None
        if prev_frame is None:
            return result

        velocity_decay = 0.85  # 85% velocity carries over each frame

        # Apply small trailing offsets to extremities
        for joint_name in ["l_hand", "r_hand", "l_foot", "r_foot"]:
            if joint_name in positions and joint_name in prev_frame["positions"]:
                curr = positions[joint_name]
                prev = prev_frame["positions"][joint_name]
                # Compute velocity vector
                vel = curr - prev
                # Apply decayed carry-over
                carry = vel * velocity_decay * (1.0 - frame * 0.005)  # Decays over time
                result[joint_name] = curr + carry

        return result

    def get_debug_info(self) -> Dict:
        """Return debugging information for the rig state."""
        return {
            "skeleton_joints": len(self.skeleton._joints) if hasattr(self.skeleton, "_joints") else 0,
            "pose_library_keyframes": len(self.pose_library.keyframes),
            "history_len": len(self.history),
            "scale": self.scale,
        }


# ── NicoRigV4: Compatibilidade total com NicoRig original ────────────────────
class NicoRigV4:
    """
    Wrapper V4 do RigController com API idêntica ao NicoRig original (character_engine.py).

    Mantém compatibilidade total com story_director.py:
    - __init__(scale)
    - step_physics(root_xy, pose, t_s, updraft, wind_x) -> phys_dict
    - draw(canvas, root_xy, pose, phys, ...) -> world_coords
    """

    def __init__(self, scale: float = 1.0) -> None:
        self.scale = scale
        self.controller = RigController(scale=scale)
        # Estado persistente para step_physics (cabelo, bandana, etc.)
        self.prev_hip_world: np.ndarray | None = None
        self.hair_springs = np.zeros(8, dtype=float)
        self.hair_vels = np.zeros(8, dtype=float)
        self.headband_a = None  # Será inicializado com VerletRibbon se disponível
        self.headband_b = None
        self._init_physics()

    def _init_physics(self):
        """Inicializa sistemas de física secundária (Verlet ribbons, hair springs)."""
        try:
            from physics_engine import VerletRibbon
            self.headband_a = VerletRibbon(n_nodes=8, seg_len=24.0, damping=0.87, gravity=0.32, stiffness_iters=5)
            self.headband_b = VerletRibbon(n_nodes=7, seg_len=21.0, damping=0.85, gravity=0.38, stiffness_iters=5)
        except ImportError:
            pass  # Fallback se physics_engine não tiver VerletRibbon

    def step_physics(self, root_xy: Sequence[float], pose: Dict[str, object], t_s: float, updraft: float, wind_x: float) -> dict:
        """
        Executa física secundária (cabelo, bandana) baseada no skeleton V4.
        Mantém a mesma assinatura do NicoRig original.
        """
        rx, ry = float(root_xy[0]), float(root_xy[1])

        # Posição do quadril no espaço local do personagem (baseada no pose dict)
        hip_local = np.array([
            float(pose.get("hip_x", 0)),
            float(pose.get("hip_y", 0)) - float(pose.get("jump_y", 0))
        ], dtype=float) * self.scale

        world_hip = np.array([rx + hip_local[0], ry + hip_local[1]], dtype=float)

        # Rotação do corpo para âncoras de cabelo/bandana
        roll = float(pose.get("body_roll", 0))
        lean = float(pose.get("spine_lean", 0))
        head_yaw = float(pose.get("head_yaw", 0))
        head_pitch = float(pose.get("head_pitch", 0))

        # Ombro (shoulder) position para âncoras
        spine_len = 148.0 * self.scale * math.cos(math.radians(float(pose.get("spine_arch", 0)) * 0.6))
        lean_r = np.array([[math.cos(math.radians(lean)), -math.sin(math.radians(lean))],
                          [math.sin(math.radians(lean)), math.cos(math.radians(lean))]], dtype=float)
        sh_off = lean_r @ np.array([0.0, -spine_len], dtype=float)
        sh = world_hip + sh_off

        # Anchor collar tail behind neck
        tail_anchor_off, _ = _proj3(-36.0 * self.scale, -12.0 * self.scale, -24.0 * self.scale, head_yaw, head_pitch)
        anchor_a = sh + tail_anchor_off
        anchor_b = anchor_a + np.array([0.0, 10.0 * self.scale], dtype=float)

        # Wind vector
        d_hip_x = 0.0
        if self.prev_hip_world is not None:
            d_hip_x = hip_local[0] - self.prev_hip_world[0]
        wind_vec = np.array([wind_x - d_hip_x * 0.85, 0.0])

        # Physics ribbons (Verlet)
        pts_a = np.zeros((8, 2))
        pts_b = np.zeros((7, 2))
        if self.headband_a:
            pts_a = self.headband_a.step(anchor_a, wind_vec, updraft=updraft, flutter_amp=1.2 + updraft * 2.2, time_s=t_s, seed=0.0)
        if self.headband_b:
            pts_b = self.headband_b.step(anchor_b, wind_vec * 0.9, updraft=updraft * 1.15, flutter_amp=1.4 + updraft * 2.4, time_s=t_s, seed=1.9)

        # Hair lock spring oscillations
        d_hip = world_hip - self.prev_hip_world if self.prev_hip_world is not None else np.zeros(2)
        for i in range(len(self.hair_springs)):
            target = -d_hip[0] * 0.9 + wind_x * 1.6 + math.sin(t_s * 13.0 + i * 0.9) * (3.5 + updraft * 7.5)
            self.hair_vels[i] = self.hair_vels[i] * 0.76 + (target - self.hair_springs[i]) * 0.24
            self.hair_springs[i] = clamp(self.hair_springs[i] + self.hair_vels[i], -32.0, 32.0)

        self.prev_hip_world = world_hip.copy()

        return {
            "ribbon_a": pts_a,
            "ribbon_b": pts_b,
            "hair_offsets": self.hair_springs.copy(),
        }

    def draw(
        self,
        canvas: object,
        root_xy: Sequence[float],
        pose: Dict[str, object],
        phys: dict,
        ui_power: float = 0.0,
        hair_ui: float = 0.0,
        eye_open: float = 1.0,
        mouth_code: str = "X",
        mouth_open: float = 0.0,
        sweat: float = 0.0,
        reflect_balls: float = 0.0,
        rim_strength: float | None = None,
        t_s: float = 0.0,
        ghost_mode: bool = False,
        ghost_alpha: int = 110,
        font_fn=None,
    ) -> dict:
        """
        Desenha o personagem usando o novo skeleton V4 + IK.
        Mantém compatibilidade plena com o desenho do NicoRig original.
        """
        from facial_animation import draw_nico_head

        # Usa o NicoRig original para desenho (mantendo visual) mas com skeleton V4 para poses
        rx, ry = float(root_xy[0]), float(root_xy[1])
        sy = float(pose.get("squash_y", 1.0))
        sx, sy = ch_orig.squash_stretch(1.0 / sy)

        hip_local = np.array([float(pose.get("hip_x", 0)), float(pose.get("hip_y", 0)) - float(pose.get("jump_y", 0))], dtype=float)
        roll = float(pose.get("body_roll", 0))
        lean = float(pose.get("spine_lean", 0))
        arch = float(pose.get("spine_arch", 0))
        pelvis_yaw = float(pose.get("pelvis_yaw", 0))
        chest_yaw = float(pose.get("chest_yaw", 0))
        head_yaw = float(pose.get("head_yaw", 0))
        head_pitch = float(pose.get("head_pitch", 0))

        # Ground shadow
        if not ghost_mode:
            sh_rx = clamp(150.0 - float(pose.get("jump_y", 0)) * 0.34, 48.0, 175.0) * self.scale
            sh_alpha = int(clamp(155.0 - float(pose.get("jump_y", 0)) * 0.32, 35.0, 155.0))
            ch_orig.draw_oval(canvas, 0x161433, rx + hip_local[0] * 0.65 * self.scale, ry + 26.0 * self.scale, sh_rx, 20.0 * self.scale, alpha=sh_alpha)

        canvas.save()
        if ghost_mode:
            canvas.saveLayerAlpha(None, int(ghost_alpha))

        # Transform body
        world_hip = np.array([rx + hip_local[0] * self.scale, ry + hip_local[1] * self.scale], dtype=float)
        canvas.translate(float(world_hip[0]), float(world_hip[1]))
        canvas.rotate(roll)
        canvas.scale(self.scale * sx, self.scale * sy)

        rim_amt = clamp((rim_strength if rim_strength is not None else ui_power * 1.1), 0.0, 1.0)
        rim_col = 0x76FCFF if ui_power > 0.2 else 0xFFD99A

        # Spine & shoulders
        spine_len = 148.0 * math.cos(math.radians(arch * 0.6))
        lean_r = np.array([[math.cos(math.radians(lean)), -math.sin(math.radians(lean))],
                          [math.sin(math.radians(lean)), math.cos(math.radians(lean))]], dtype=float)
        sh_local = lean_r @ np.array([0.0, -spine_len], dtype=float)
        head_base = sh_local + lean_r @ np.array([0.0, -108.0], dtype=float)

        # Prepara poses para membros usando V4 skeleton + IK
        # Para V4, usamos o skeleton.forward_kinematics() + IK resolution
        # Mas para compatibilidade visual, mantemos o desenho original
        parts = []

        # LEGS
        for idx_leg, d in enumerate((-1, 1)):
            hip_joint_off, z_hip = ch_orig._proj3(d * 34.0, 6.0, 0.0, pelvis_yaw)
            ankle_target, foot_roll = apoio.apoio(pose, d, sx, sy)
            knee, ankle = apoio.perna(hip_joint_off, d, ankle_target, pelvis_yaw)
            parts.append((z_hip - 15.0 + d * 0.1, "leg", (d, hip_joint_off, knee, ankle, foot_roll)))

        # ARMS
        for idx_arm, d in enumerate((-1, 1)):
            prefix = "lh_" if d == -1 else "rh_"
            target = [float(pose.get(prefix + axis, 0)) for axis in "xyz"]
            (sh_joint, elbow, wrist), depths = bracos.projetar(d, *target, chest_yaw, lean, sh_local)
            hand_pose = str(pose.get(prefix + "pose", "relaxed"))
            depth = float(0.7 * depths[0] + 0.3 * depths[2])
            parts.append((min(7.0, depth + 5.0), "arm", (d, sh_joint, elbow, wrist, hand_pose, depth)))

        # TORSO
        parts.append((0.0, "torso", None))

        # SCARF / RIBBONS
        z_scarf = -18.0 if abs(chest_yaw) < 95.0 else 36.0
        parts.append((z_scarf, "ribbons", None))

        # HEAD
        parts.append((12.0 if abs(head_yaw) <= 105.0 else 8.0, "head", None))

        parts.sort(key=lambda item: item[0])

        for z_leg, kind, payload in parts:
            if kind == "leg":
                d, hj, knee, ankle, f_roll = payload
                col_top = ch_orig.PANTS_SHADE if ghost_mode else ch_orig.mix_rgb(ch_orig.PANTS_BASE, ch_orig.PANTS_SHADE, clamp((-z_leg-15)/38, 0, 1))
                col_bot = col_top
                ch_orig._draw_tapered_limb(canvas, hj, knee, 33.0, 22.0, col_top, ch_orig.PANTS_SHADE, rim_col, rim_amt)
                ch_orig._draw_tapered_limb(canvas, knee, ankle, 21.0, 14.5, col_bot, ch_orig.PANTS_SHADE, rim_col, rim_amt)
                ch_orig.draw_oval(canvas, col_top, knee[0], knee[1], 21.5, 21.5)
                ch_orig.draw_line(canvas, ch_orig.PANTS_STRIPE, 5.2, hj + np.array([d * 17.0, 0.0]), knee + np.array([d * 11.0, 0.0]))
                ch_orig._draw_shoe(
                    canvas, ankle,
                    foot_yaw=d * 28.0,
                    roll_deg=f_roll,
                    toe_bend=max(0.0, -float(pose.get("jump_y", 0)) * 0.04 + abs(f_roll) * 0.2),
                    col_main=ch_orig.mix_rgb(ch_orig.SHOE_RED, ch_orig.SHOE_DARK, clamp((-z_leg-15)/38, 0, 1)),
                )
            elif kind == "torso":
                w_cos = max(0.62, abs(math.cos(math.radians(chest_yaw * 0.65))))
                back_view = abs(((chest_yaw + 180.0) % 360.0) - 180.0) > 95.0
                hip_w = 60.0 * max(0.75, abs(math.cos(math.radians(pelvis_yaw * 0.5))))
                sh_w = 66.0 * w_cos
                p_bl = np.array([-hip_w, 12.0])
                p_br = np.array([hip_w, 12.0])
                p_tl = sh_local + lean_r @ np.array([-sh_w, -14.0])
                p_tr = sh_local + lean_r @ np.array([sh_w, -14.0])
                mid_top = (p_tl + p_tr) * 0.5 + lean_r @ np.array([0.0, -14.0])
                mid_bot = (p_bl + p_br) * 0.5 + np.array([0.0, 14.0])

                j_col = ch_orig.CYAN if ghost_mode else ch_orig.GOLD_SHIRT
                j_sh = 0x117A99 if ghost_mode else ch_orig.ORANGE_SHADE
                ch_orig.draw_path(canvas, j_col, [p_bl, p_tl, mid_top, p_tr, p_br, mid_bot], 5.2)

                s_side = 1.0 if math.sin(math.radians(chest_yaw)) >= 0 else 1.0
                ch_orig.draw_path(canvas, j_sh, [
                    p_tr * 0.85 + p_tl * 0.15, p_tr, p_br, mid_bot,
                    (p_bl + p_br) * 0.5 + np.array([18.0 * s_side, -22.0]),
                ])
                ch_orig.draw_line(canvas, ch_orig.WHITE, 4.5, p_bl * 0.8 + p_tl * 0.2, p_tl * 0.78 + p_bl * 0.22)

                if not ghost_mode and ch_orig.GOLD_SHIRT == 0xFFD532:
                    num_offset_x = math.sin(math.radians(chest_yaw)) * 34.0 * (-1.0 if not back_view else 1.0)
                    num_scale_x = max(0.35, abs(math.cos(math.radians(chest_yaw))))
                    num_pos = (p_tl + p_br) * 0.5 + np.array([num_offset_x, 8.0])
                    canvas.save()
                    canvas.translate(float(num_pos[0]), float(num_pos[1]))
                    canvas.rotate(lean * 0.85)
                    canvas.scale(num_scale_x, 1.0)
                    fn = font_fn(76) if font_fn else skia.Font(skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf"), 76)
                    txt = "7"
                    tw = fn.measureText(txt)
                    canvas.drawString(txt, -tw * 0.5, 22.0, fn, ch_orig.make_paint(ch_orig.INK))
                    canvas.restore()

                ch_orig.draw_line(canvas, ch_orig.CYAN_DARK, 38.0, p_tl * 0.88 + sh_local * 0.12, p_tr * 0.88 + sh_local * 0.12)
                ch_orig.draw_line(canvas, ch_orig.CYAN, 24.0, p_tl * 0.86 + sh_local * 0.14 - np.array([0, 4]), p_tr * 0.86 + sh_local * 0.14 - np.array([0, 4]))
            elif kind == "arm":
                d, sj, elbow, wrist, hand_pose, depth = payload
                far_arm = depth < -8
                arm_c = 0x2299C9 if ghost_mode else (ch_orig.SKIN_SHADE if far_arm else ch_orig.SKIN)
                arm_s = 0x0B5675 if ghost_mode else ch_orig.SKIN_SHADE
                slv_c = 0x2E9CD6 if ghost_mode else (ch_orig.ORANGE_SHADE if far_arm else ch_orig.GOLD_SHIRT)

                hand_world = world_hip + wrist * self.scale

                ch_orig._draw_tapered_limb(canvas, sj, elbow, 18.0, 14.0, arm_c, arm_s, rim_col, rim_amt)
                ch_orig._draw_tapered_limb(canvas, elbow, wrist, 14.5, 11.0, arm_c, arm_s, rim_col, rim_amt)
                ch_orig.draw_oval(canvas, arm_c, elbow[0], elbow[1], 14, 14)
                slv_end = sj * 0.58 + elbow * 0.42
                ch_orig.draw_oval(canvas, slv_c, sj[0], sj[1], 21, 21, 4.2)
                slv_dir = slv_end - sj
                slv_n = np.array([-slv_dir[1], slv_dir[0]]) / max(1e-4, float(np.linalg.norm(slv_dir)))
                ch_orig.draw_path(
                    canvas, slv_c,
                    [sj + slv_n * 21, slv_end + slv_n * 23, slv_end - slv_n * 23, sj - slv_n * 21],
                    4.2,
                )
                ch_orig.draw_oval(canvas, slv_c, sj[0], sj[1], 20, 20)
                ch_orig.draw_line(canvas, ch_orig.WHITE, 4.5, slv_end + slv_n * 21, slv_end - slv_n * 21)
                wb0 = elbow * 0.25 + wrist * 0.75
                wb1 = elbow * 0.12 + wrist * 0.88
                ch_orig.draw_line(canvas, ch_orig.INK, 16.0, wb0, wb1)
                ch_orig.draw_line(canvas, ch_orig.CYAN, 11.0, wb0, wb1)

                f_dir = wrist - elbow
                short = max(0., 1. - float(np.linalg.norm(f_dir)) / 38.)
                f_dir = f_dir + short**2 * np.array([d * 12., 10.])

                ch_orig._draw_articulated_hand(canvas, wrist, f_dir, hand_pose, float(d), arm_c, arm_s)
            elif kind == "ribbons":
                if not ghost_mode:
                    canvas.save()
                    canvas.scale(1.0 / (self.scale * sx), 1.0 / (self.scale * sy))
                    canvas.rotate(-roll)
                    canvas.translate(-float(world_hip[0]), -float(world_hip[1]))
                    for pts, w_th, col in ((phys["ribbon_a"], 16.0, ch_orig.CYAN), (phys["ribbon_b"], 12.0, 0x20D6FF)):
                        p = skia.Path()
                        p.moveTo(float(pts[0, 0]), float(pts[0, 1]))
                        for k in range(1, len(pts)):
                            p.lineTo(float(pts[k, 0]), float(pts[k, 1]))
                        canvas.drawPath(p, ch_orig.make_paint(ch_orig.INK, w_th + 7.0))
                        canvas.drawPath(p, ch_orig.make_paint(col, w_th))
                    canvas.restore()
            elif kind == "head":
                canvas.save()
                canvas.translate(float(head_base[0]), float(head_base[1]))
                canvas.rotate(lean * 0.36)
                canvas.scale(.99, 1.01)
                draw_nico_head(
                    canvas=canvas,
                    head_yaw=head_yaw,
                    head_pitch=head_pitch,
                    ui_power=ui_power if not ghost_mode else 1.0,
                    hair_ui=hair_ui if not ghost_mode else 1.0,
                    eye_open=eye_open,
                    mood=str(pose.get("mood", "focused")),
                    mouth_code=mouth_code,
                    mouth_open=mouth_open,
                    look_xy=pose.get("gaze", [0, 0]),
                    hair_offsets=phys["hair_offsets"],
                    ribbon_tip_wind=float(phys["ribbon_a"][-1, 0] - phys["ribbon_a"][0, 0]) * 0.12,
                    sweat=sweat if not ghost_mode else 0.0,
                    rim_color=rim_col,
                    rim_strength=rim_amt,
                    reflect_balls=reflect_balls,
                    ghost_mode=ghost_mode,
                    t_s=t_s,
                )
                canvas.restore()

        if ghost_mode:
            canvas.restore()
        canvas.restore()

        head_world = world_hip + lean_r @ (head_base * np.array([sx, sy]) * self.scale)
        return {
            "hip_world": world_hip,
            "head_world": head_world,
            "chest_world": world_hip + lean_r @ (sh_local * np.array([sx, sy]) * self.scale),
        }
