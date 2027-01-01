"""Automated Quality Control Suite for NICO ENGINE V5.

Tests skeletal continuity, bone lengths, hand anti-inversion, foot locking, CoM stability,
deformable mesh triangle winding (zero inversions), ribbon inextensibility, expressions,
motion primitives, and runtime module profiling.
"""
from __future__ import annotations

import math
import sys
import unittest
from pathlib import Path

import numpy as np
import skia

ROOT_EXP = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_EXP))
sys.path.insert(0, str(ROOT_EXP / "v2" / "src"))

from engine_v5.animation.motion_library import MOTION_PRIMITIVES, apply_motion_primitive
from engine_v5.cameras.cinematography import SHOT_PRESETS, CameraRigV5, evaluate_transformation_v5
from engine_v5.character.nico_v5 import NicoCharacterV5
from engine_v5.character.rivals_v5 import draw_rival_player_v5, tap_arm, sprint_foot
from engine_v5.core.colors import energy_transition_rgb, get_nico_palette
from engine_v5.core.math_utils import PROFILER
from engine_v5.facial_animation.face_v5 import EXPRESSIONS, draw_nico_head_v5
from engine_v5.hands.hand_library import HAND_POSES, draw_hand_v5
from engine_v5.inverse_kinematics.ik_solver import solve_arm_3d, solve_fabrik_2d, solve_leg_2d
from engine_v5.mesh_deformation.deformer import validate_mesh_triangles
from pose_library import PoseEvaluator, get_instinto_keyframes


class ContactTests(unittest.TestCase):
    def test_tap_tracks_moving_target_without_overstretch(self):
        root = np.array([42., -305.])
        for x in np.linspace(0., 205., 120):
            target = root + np.array([x, 15 * math.sin(x / 25)])
            elbow, wrist = tap_arm(root, target)
            self.assertTrue(np.isfinite(elbow).all())
            for bone in (elbow - root, wrist - elbow):
                self.assertLessEqual(np.linalg.norm(bone), 76.00001)
            if np.linalg.norm(target - root) <= 151.9:
                np.testing.assert_allclose(wrist, target)


class TestNicoEngineV5(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.pose_eval = PoseEvaluator(get_instinto_keyframes(), 720)

    def test_sprint_plant_and_loop(self):
        for t in np.linspace(-.78,.78,61):
            foot, angle = sprint_foot(math.pi+t)
            np.testing.assert_allclose(foot*1.48 + [131*t,0], [0,0], atol=1e-7)
            self.assertAlmostEqual(angle, 0., places=10)
        for t in np.linspace(0,math.tau,120):
            a, b = sprint_foot(t), sprint_foot(t+math.tau)
            np.testing.assert_allclose(a[0], b[0], atol=1e-7)
            self.assertAlmostEqual(a[1], b[1])

    def test_cut_discards_inertia(self):
        rig = NicoCharacterV5(scale=1.42)
        pose = self.pose_eval.sample(652)
        for i,x in enumerate([300,304,900]):
            state = rig.step_physics((x,1400),pose,i/60,1.,2.)
            self.assertEqual(state["continuous"], i == 1)
        clean = NicoCharacterV5(scale=1.42).step_physics((900,1400),pose,2/60,1.,2.)
        for name in ("hem","hair_offsets","ribbon_a"):
            np.testing.assert_allclose(state[name],clean[name])

    def test_rigid_spine_and_head_pivot(self):
        actor = NicoCharacterV5(scale=1.42)
        for frame in range(0,720,2):
            pose = self.pose_eval.sample(frame)
            skel, _ = actor.rig.solve_skeleton(pose, frame)
            self.assertEqual(skel.resolved_pose["squash_y"], 1.)
            nodes = (skel.pelvis, skel.spine_lumbar, skel.spine_thoracic, skel.chest, skel.head_base)
            for a,b,length in zip(nodes,nodes[1:],(148*.34,148*.34,148*.32,106)):
                self.assertAlmostEqual(np.linalg.norm(b-a), length, places=6)

    def test_acting_sweep(self):
        from engine_v5.animation.acting57 import act, KEYS
        for name,keys in KEYS.items():
            rig = NicoCharacterV5(scale=1.42)
            base = self.pose_eval.sample(104 if name=="protest" else 652)
            for i in range(round(keys[-1][0]*60)+1):
                pose = act(base,name,i/60)
                state = rig.step_physics((540,1405),pose,i/60,1.,2.)
                for arm in state["skeleton"].arms.values():
                    for a,b,limit in [("shoulder","elbow",82),("elbow","wrist",76)]:
                        length = np.linalg.norm(arm[a]-arm[b])
                        self.assertGreater(length, 1.)
                        self.assertLessEqual(length,limit+.01)

    def test_fabrik_and_arm_lengths_and_continuity(self) -> None:
        # 2D FABRIK preserves bone lengths
        pts = solve_fabrik_2d(
            np.array([[0.0, 0.0], [50.0, 0.0], [100.0, 0.0]]),
            [50.0, 50.0],
            np.array([60.0, 45.0]),
            pole_dir=np.array([0.0, 1.0]),
        )
        self.assertAlmostEqual(float(np.linalg.norm(pts[1] - pts[0])), 50.0, delta=0.8)
        self.assertAlmostEqual(float(np.linalg.norm(pts[2] - pts[1])), 50.0, delta=0.8)

        # 3D arm IK continuous across smooth target sweep
        prev_el = None
        for deg in range(-120, 121, 5):
            r = math.radians(deg)
            tgt = np.array([60.0 + 70.0 * math.cos(r), 40.0 + 60.0 * math.sin(r), 30.0])
            sh, el, wr, flex = solve_arm_3d(1, np.array([54.0, 6.0, 0.0]), tgt, 82.0, 76.0, prev_el)
            self.assertAlmostEqual(float(np.linalg.norm(el - sh)), 82.0, delta=1.5)
            if prev_el is not None:
                self.assertLess(float(np.linalg.norm(el - prev_el)), 28.0)
            prev_el = el

    def test_leg_knee_continuity_and_foot_lock(self) -> None:
        prev_k = None
        foot = np.array([68.0, 200.0])
        for yaw in range(-90, 91, 5):
            knee, ankle, flex = solve_leg_2d(np.array([33.0, 6.0]), 1, foot, float(yaw), 114.0, 110.0, prev_k)
            # Exact foot lock
            self.assertAlmostEqual(float(np.linalg.norm(ankle - foot)), 0.0, delta=1e-4)
            if prev_k is not None:
                self.assertLess(float(np.linalg.norm(knee - prev_k)), 22.0)
            prev_k = knee

    def test_deformable_torso_mesh_no_inverted_triangles(self) -> None:
        rig = NicoCharacterV5(scale=1.42)
        surf = skia.Surface(720, 1280)
        canvas = surf.getCanvas()
        for f in (0, 104, 226, 368, 465, 492, 523, 557, 592, 652):
            ps = self.pose_eval.sample(f)
            ps["action_frame"] = f
            ph = rig.step_physics((540, 1405), ps, f / 60.0, 4.0, 0.0)
            rig.draw(canvas, (540, 1405), ps, ph, ui_power=0.8, t_s=f / 60.0)
            self.assertIsNotNone(rig.last_mesh_data)
            verts, idxs = rig.last_mesh_data
            ok, inv = validate_mesh_triangles(verts, idxs)
            self.assertTrue(ok, f"Frame {f} had {inv} inverted torso mesh triangles")

    def test_ribbon_inextensible_during_flip(self) -> None:
        rig = NicoCharacterV5(scale=1.42)
        for f in range(505, 545):
            ps = self.pose_eval.sample(f)
            ps["action_frame"] = f
            ph = rig.step_physics((540, 1405), ps, f / 60.0, 6.0, 2.0)
            for key, expected in (("ribbon_a", 24.0), ("ribbon_b", 21.0)):
                pts = ph[key]
                lens = np.linalg.norm(np.diff(pts, axis=0), axis=1)
                self.assertTrue(np.allclose(lens, expected, atol=0.15), f"{key} stretched at frame {f}: {lens}")

    def test_hand_library_all_poses_and_no_thumb_flip(self) -> None:
        self.assertGreaterEqual(len(HAND_POSES), 9)
        surf = skia.Surface(256, 256)
        c = surf.getCanvas()
        for pose in HAND_POSES:
            for side in (-1.0, 1.0):
                for ang in range(0, 360, 45):
                    d = np.array([math.cos(math.radians(ang)) * 60.0, math.sin(math.radians(ang)) * 60.0])
                    info = draw_hand_v5(c, np.array([128.0, 128.0]), d, pose, side, 0xFFBC8E, 0xDA7D62)
                    self.assertEqual(info["thumb_side"], 1.0 if side >= 0 else -1.0)

    def test_12_expressions_and_15_motions_and_energy_no_gray(self) -> None:
        self.assertGreaterEqual(len(EXPRESSIONS), 12)
        self.assertGreaterEqual(len(MOTION_PRIMITIVES), 15)
        self.assertGreaterEqual(len(SHOT_PRESETS), 20)

        # Midpoint of gold -> blue costume transition must stay vibrant (not dull gray!)
        mid = energy_transition_rgb(0xFFD538, 0x1E56C8, 0.5)
        r, g, b = (mid >> 16) & 0xFF, (mid >> 8) & 0xFF, mid & 0xFF
        sat = (max(r, g, b) - min(r, g, b)) / max(1, max(r, g, b))
        self.assertGreater(sat, 0.25, f"Mid-transition color too desaturated/gray: #{mid:06X}")

        # Exercise all 12 expressions & 15 motion primitives
        surf = skia.Surface(300, 300)
        c = surf.getCanvas()
        for name in EXPRESSIONS:
            draw_nico_head_v5(c, 15.0, 0.0, 0.5, 0.5, 1.0, name, 0.2, (0, 0), np.zeros(9))

        base_pose = self.pose_eval.sample(436)
        for mname in MOTION_PRIMITIVES:
            p = dict(base_pose)
            apply_motion_primitive(p, mname, 0.5, 1.0, 1)
            self.assertTrue(np.isfinite(p["hip_y"]))

    def test_profiler_proves_modules_active(self) -> None:
        PROFILER.reset()
        rig = NicoCharacterV5(scale=1.42)
        cam = CameraRigV5()
        surf = skia.Surface(720, 1280)
        c = surf.getCanvas()
        ps = self.pose_eval.sample(465)
        ps["action_frame"] = 465
        tr = evaluate_transformation_v5(39.83)
        _ = cam.evaluate(39.83, 1.35, 540, 960, -4.0)
        ph = rig.step_physics((540, 1405), ps, 39.83, tr.wind_updraft * 8.0, 0.0)
        info = rig.draw(c, (540, 1405), ps, ph, ui_power=tr.aura_power, t_s=39.83)
        draw_rival_player_v5(c, 540, 1420, 1.4, 5, 0.7, 0.0, 12.5)
        self.assertIn("com_world", info)
        summary = PROFILER.summary()
        for required in (
            "skeleton.solve_v5",
            "ik.arm_3d",
            "ik.leg_2d",
            "mesh.limb_draw",
            "mesh.torso_draw",
            "hands.draw_v5",
            "face.nico_head_v5",
            "character.rival_draw_v5",
            "cinema.camera_v5",
            "cinema.transformation_v5",
        ):
            self.assertIn(required, summary, f"Module {required} was not executed!")
            self.assertGreater(summary[required]["calls"], 0)


if __name__ == "__main__":
    unittest.main()
