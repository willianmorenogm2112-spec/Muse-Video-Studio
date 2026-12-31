"""Verifica as camadas de cobertura independentemente da edição."""

import unittest
import skia
import numpy as np
from cortes import alto, painel


class Cobertura(unittest.TestCase):
    def setUp(self):
        self.s = skia.Surface(270, 480)
        self.c = self.s.getCanvas()
        self.c.scale(0.25, 0.25)

    def test_vista_superior(self):
        for a, b in [(17.18, 19), (26.2, 27.25), (46.2, 48.13)]:
            anteriores = []
            for t in np.linspace(a, b - 0.02, 7):
                self.c.clear(0)
                nivel = self.c.getSaveCount()
                alto(self.c, t)
                self.assertEqual(nivel, self.c.getSaveCount())
                imagem = self.s.makeImageSnapshot().toarray()
                self.assertEqual(imagem[:, :, 3].min(), 255)
                if anteriores:
                    self.assertFalse(np.array_equal(imagem, anteriores[-1]))
                anteriores.append(imagem)

    def test_painel_preserva_legenda(self):
        for t in [57.25, 57.32, 57.4, 58.41]:
            self.c.clear(0)
            nivel = self.c.getSaveCount()
            painel(self.c, t, lambda c: c.drawColor(0xFFFFFFFF))
            self.assertEqual(nivel, self.c.getSaveCount())
            imagem = self.s.makeImageSnapshot().toarray()
            self.assertFalse(imagem[160:, :, 3].any())
            if t >= 57.4:
                self.assertTrue(imagem[0, :, 3].all())


if __name__ == "__main__":
    unittest.main()
