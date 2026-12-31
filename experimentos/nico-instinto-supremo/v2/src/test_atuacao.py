import unittest
import numpy as np
from atuacao import gesto, envelope, piscar


class Atuacao(unittest.TestCase):
    def test_silencio_e_estereo(self):
        voz = np.zeros((24000, 2))
        self.assertFalse(envelope(voz, 24000).any())
        voz[8000:16000] = 1000
        a = envelope(voz, 24000)
        self.assertEqual(len(a), 60)
        self.assertTrue(0 <= a.min() <= a.max() <= 1)
        self.assertGreater(a[30], a[0])

    def test_piscada(self):
        self.assertEqual(piscar(1, [1]), 0)
        self.assertAlmostEqual(piscar(1.4, [1]), 1)

    def test_apoio_e_atrasos(self):
        def pose(t):
            p = dict.fromkeys(
                "hip_x hip_y spine_lean chest_yaw head_pitch head_yaw rh_y rh_x rf_x lf_x".split(),
                0.0,
            )
            gesto(p, t, 0, 0.5, 1)
            return p

        poses = [pose(i / 100) for i in range(101)]
        self.assertEqual(poses[0], poses[-1])
        self.assertTrue(all(p["rf_x"] == p["lf_x"] == 0 for p in poses))
        picos = [
            np.argmax([abs(p[k]) for p in poses])
            for k in ["hip_x", "spine_lean", "head_pitch", "rh_y"]
        ]
        self.assertTrue(all(a < b for a, b in zip(picos, picos[1:])))


if __name__ == "__main__":
    unittest.main()
