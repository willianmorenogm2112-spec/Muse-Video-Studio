"""Efeitos direcionais em coordenadas da tela, sem cobrir a silhueta."""

from math import sin, cos, tau
import skia
from facial_animation import make_paint, draw_path


def onda(c, t, marco, x, y, cor, duracao=0.44):
    u = (t - marco) / duracao
    if not 0 <= u < 1:
        return
    r = 32 + 1190 * (1 - (1 - u) ** 2)
    for scale, largura in [(1, 8), (0.92, 2)]:
        rect = skia.Rect.MakeLTRB(
            x - r * scale, y - r * 0.55 * scale, x + r * scale, y + r * 0.55 * scale
        )
        c.drawOval(rect, make_paint(cor, largura, int(195 * (1 - u) ** 2)))
    for j in range(17):
        a = tau * j / 17 + 0.2
        m = r * (0.68 + 0.24 * sin(j * 35))
        p = x + m * cos(a), y + m * sin(a)
        q = x + (m + 78) * cos(a), y + (m + 78) * sin(a)
        draw_path(
            c,
            cor,
            [p, q, (p[0] - 6 * sin(a), p[1] + 6 * cos(a))],
            alpha=int(205 * (1 - u)),
        )


def passagem(c, t, marco, sentido, cor):
    u = (t - marco + 0.11) / 0.25
    if not 0 < u < 1:
        return
    c.save()
    if sentido < 0:
        c.translate(1080, 0)
        c.scale(-1, 1)
    for j in range(26):
        x = u * 2200 - 870 + 240 * cos(31 * j)
        y = 60 + j * 71 + 34 * sin(71 * j)
        if 590 < y < 1240:
            continue
        draw_path(
            c,
            cor,
            [(x, y), (x - 460, y + 36), (x - 200, y + 19 + j % 7)],
            alpha=int(187 * sin(u * 3.14159)),
        )
    c.restore()
