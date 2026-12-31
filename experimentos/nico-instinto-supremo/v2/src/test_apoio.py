import unittest
import numpy as np
from apoio import apoio, braco_rival, perna


class Apoio(unittest.TestCase):
    def test_cotovelo_dos_dois_lados(self):
        for lado in (-1, 1):
            ombro = np.array([lado * 51.0, 6.0])
            ultimo = None
            for fase in np.linspace(0.51, 1, 200):
                cotovelo, mao = braco_rival(ombro, lado, fase, 0, 0)
                self.assertAlmostEqual(np.linalg.norm(cotovelo - ombro), 74)
                self.assertAlmostEqual(np.linalg.norm(mao - cotovelo), 70)
                if ultimo is not None:
                    self.assertLess(np.linalg.norm(mao - ultimo), 3)
                ultimo = mao

    def test_continuidade_do_joelho(self):
        for lado in (-1, 1):
            base = np.array([lado * 34.0, 6])
            alvo = np.array([lado * 122.0, 135.0])
            pontos = [
                perna(base, lado, alvo, yaw)[0] for yaw in np.arange(-150, 150, 0.5)
            ]
            self.assertLess(np.linalg.norm(np.diff(pontos, axis=0), axis=1).max(), 1.5)

    def test_contato_apos_giro(self):
        for giro in [0, -360, -355, 5]:
            for lado in [-1, 1]:
                pose = dict(
                    body_roll=giro,
                    jump_y=0,
                    hip_x=23,
                    hip_y=-177,
                    lf_x=-84,
                    rf_x=84,
                    lf_y=0,
                    rf_y=0,
                    lf_roll=-22,
                    rf_roll=22,
                )
                xy, angulo = apoio(pose, lado, 1.1, 0.91)
                t = np.deg2rad(giro)
                rot = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
                ponto = rot @ (xy * [1.1, 0.91]) + [23, -177]
                np.testing.assert_allclose(ponto, [lado * 84, 0], atol=1e-5)
                self.assertAlmostEqual((angulo + giro + 180) % 360, 180)


if __name__ == "__main__":
    unittest.main()
