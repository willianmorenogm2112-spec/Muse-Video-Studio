"""Checks on the production renderer, including flips, cuts and world space."""

import unittest
from unittest.mock import patch

import numpy as np
import skia
import character_engine
from character_engine_v4 import NicoRigV4, KEYS
from pose_library import PoseEvaluator, get_instinto_keyframes
from story_director import NicoRig


class V4(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.library = PoseEvaluator(get_instinto_keyframes())

    def setUp(self):
        self.rig = NicoRig(1.42)
        self.root = (540.0, 1405.0)

    def pose(self, n):
        return dict(self.library.sample(n), action_frame=n)

    def test_controller_reaches_canvas(self):
        self.assertIsInstance(self.rig, NicoRigV4)
        p = self.pose(505)
        state = self.rig.step_physics(self.root, p, 0, 0, 0)
        self.assertEqual(state["resolved_pose"]["hip_y"], p["hip_y"] + KEYS[505][2])
        self.assertEqual(len(state["joints"][2]), 4)
        surf = skia.Surface(1080, 1920)
        with patch.object(self.rig, "draw_jersey", wraps=self.rig.draw_jersey) as draw:
            out = self.rig.draw(surf.getCanvas(), self.root, p, state)
        draw.assert_called_once()
        self.assertAlmostEqual(
            out["hip_world"][1], 1405 + 1.42 * (p["hip_y"] + 19 - p["jump_y"])
        )

    def test_ribbon(self):
        for i in range(240):
            p = self.pose(650 if i < 120 else 455 + i - 120)
            state = self.rig.step_physics(self.root, p, i / 60, 0, 0)
            for name, length in [("ribbon_a", 24), ("ribbon_b", 21)]:
                np.testing.assert_allclose(
                    np.linalg.norm(np.diff(state[name], axis=0), axis=1),
                    length,
                    atol=0.0001,
                )
            if i == 119:
                self.assertLess(
                    np.linalg.norm(state["ribbon_a"][-1] - state["ribbon_a"][0]), 169
                )

    def test_head_tracking(self):
        surf = skia.Surface(1080, 1920)
        for n in (465, 492, 523, 557, 591):
            p = self.pose(n)
            state = self.rig.step_physics(self.root, p, n / 60, 0, 0)
            captured = []

            def capture(canvas, **kw):
                pt = canvas.getTotalMatrix().mapXY(0, 0)
                captured.append([pt.x(), pt.y()])

            with patch.object(character_engine, "draw_nico_head", capture):
                out = self.rig.draw(surf.getCanvas(), self.root, p, state)
            np.testing.assert_allclose(out["head_world"], captured[0], atol=0.001)

    def test_cut_and_translation(self):
        self.rig.step_physics(self.root, self.pose(523), 0, 0, 0)
        p = self.pose(650)
        a = self.rig.step_physics(self.root, p, 2, 0, 0)
        b = NicoRig(1.42).step_physics((800.0, 1505.0), p, 2, 0, 0)
        np.testing.assert_allclose(
            a["ribbon_a"] + [260, 100], b["ribbon_a"], atol=0.0001
        )
        np.testing.assert_allclose(a["hair_offsets"], b["hair_offsets"])


if __name__ == "__main__":
    unittest.main()
