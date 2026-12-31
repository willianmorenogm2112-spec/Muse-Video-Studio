import unittest
import numpy as np
from bracos import cadeia, projetar


class Bracos(unittest.TestCase):
    def test_comprimento(self):
        for d in [-1, 1]:
            for x, y, z in [
                (120, 70, 35),
                (54, 7, 0),
                (210, 30, 0),
                (132, -12, 55),
                (70, 135, -20),
            ]:
                juntas = cadeia(d, d * x, y, z)
                comprimentos = np.linalg.norm(np.diff(juntas, axis=0), axis=1)
                np.testing.assert_allclose(comprimentos, [82, 76], atol=1e-6)

    def test_virada(self):
        for d in [-1, 1]:
            for sentido in [-1, 1]:
                telas = np.array(
                    [
                        projetar(d, d * 120, 68, 42, angulo * sentido, 10, np.zeros(2))[
                            0
                        ]
                        for angulo in np.arange(-180, 180.5, 0.5)
                    ]
                )
                self.assertLess(
                    np.max(np.linalg.norm(np.diff(telas, axis=0), axis=2)), 1.25
                )

    def test_ombro_acompanha_inclinacao(self):
        for d in [-1, 1]:
            pos, _ = projetar(d, d * 120, 70, 45, 0, 90, np.zeros(2))
            np.testing.assert_allclose(pos[0], [-7, d * 54], atol=1e-6)


if __name__ == "__main__":
    unittest.main()
