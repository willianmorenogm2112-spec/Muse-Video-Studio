"""Regressões visuais do desenho em espaço local."""

import unittest
import skia
import numpy as np
from character_engine import _draw_articulated_hand, SKIN, SKIN_SHADE
from facial_animation import draw_nico_head


def rosto(yaw, abertura=0):
    surface = skia.Surface(320, 400)
    c = surface.getCanvas()
    c.clear(0)
    c.translate(160, 250)
    draw_nico_head(c, yaw, 0, 0, 0, 1, "focused", "X", abertura, (0, 0), [0] * 12)
    return surface.makeImageSnapshot().toarray()


class Expressao(unittest.TestCase):
    def test_fala_seria(self):
        a, b = rosto(0), rosto(0, 0.9)
        self.assertTrue(np.array_equal(a[:285], b[:285]))
        self.assertGreater(np.count_nonzero(a[285:] != b[285:]), 250)

    def test_contorno_da_mandibula(self):
        for lado in (-1, 1):
            anterior = None
            for angulo in range(0, 91):
                mascara = rosto(lado * angulo)[300:, :, 3] > 127
                if anterior is not None:
                    self.assertLess(np.count_nonzero(anterior != mascara), 340)
                anterior = mascara

    def test_alinhamento_mao(self):
        for angulo in np.arange(0, 360, 15):
            eixo = np.array([np.cos(np.radians(angulo)), np.sin(np.radians(angulo))])
            for lado in [-1, 1]:
                for pose in ["fist", "open", "relaxed", "blade"]:
                    surface = skia.Surface(120, 120)
                    c = surface.getCanvas()
                    c.clear(0)
                    _draw_articulated_hand(
                        c,
                        np.array([60.0, 60.0]),
                        eixo * 76,
                        pose,
                        lado,
                        SKIN,
                        SKIN_SHADE,
                    )
                    alpha = surface.makeImageSnapshot().toarray()[:, :, 3]
                    y, x = np.where(alpha > 128)
                    centro = np.array([x.mean(), y.mean()]) - 59.5
                    self.assertGreater(centro @ eixo, 8.0)
                    self.assertLess(abs(centro @ np.array([-eixo[1], eixo[0]])), 4.0)
                    self.assertGreater(alpha[60, 60], 128)


if __name__ == "__main__":
    unittest.main()
