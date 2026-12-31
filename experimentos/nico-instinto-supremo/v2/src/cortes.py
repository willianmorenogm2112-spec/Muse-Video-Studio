"""Planos de cobertura da quadra. Coordenadas virtuais em 1080 x 1920."""

from math import cos, sin, pi
import skia
from facial_animation import draw_line, draw_oval, draw_path, make_paint, INK, WHITE
from anime_effects import draw_dodgeball
from apoio import suave


def alto(c, t):
    # Overhead camera on Nico's half. The baseline stays below his heels.
    curva = t < 20
    mira = t > 40
    inicio, fim = (17.18, 19) if curva else ((46.2, 48.13) if mira else (26.2, 27.25))
    u = suave((t - inicio) / (fim - inicio))
    c.save()
    c.translate(540, 910)
    c.rotate((-15 + 24 * u) if curva else 8 - 11 * u)
    z = (0.91 + 0.16 * u) if not curva and not mira else 1.01 + 0.25 * u
    c.scale(z, z)
    c.translate(-540, -940)
    c.drawColor(0xFF422341)
    for j in range(-20, 52):
        c.drawRect(
            skia.Rect.MakeXYWH(-900, j * 56, 3100, 55),
            make_paint([0xAA4965, 0xAC4C65, 0xA74862][j % 3]),
        )
    for x in [36, 1044]:
        draw_line(c, WHITE, 12, (x, -800), (x, 1470))
    draw_line(c, WHITE, 14, (-800, 1470), (1800, 1470))
    draw_line(c, WHITE, 12, (-800, 194), (1800, 194))
    c.drawCircle(540, 194, 254, make_paint(WHITE, 9))
    c.drawRect(skia.Rect.MakeXYWH(-800, 1478, 2700, 1200), make_paint(0xEC3057, 0, 180))
    for j in range(-6, 15):
        draw_line(c, 0xFF8790, 23, (j * 130, 1490), (j * 130 - 128, 1690), alpha=82)
    x = 540 + (104 * suave((u - 0.41) * 3) if curva else 0)
    y = 974 + (172 * suave((u - 0.54) * 3) if mira else 0)

    # Orbit path or straight approach, drawn only behind the travelling ball.
    def path(q):
        if curva:
            a = pi * (0.22 + 1.38 * q)
            return 540 + 301 * sin(a), 927 - 271 * cos(a)
        return 540, 84 + 853 * q

    if curva or mira:
        for j in range(36):
            q = u - j * 0.014
            if q > 0.014:
                draw_line(
                    c,
                    0xFFE698,
                    18 - j * 0.4,
                    path(q - 0.014),
                    path(q),
                    alpha=237 - j * 6,
                )
    else:
        for j in range(5):
            a = j * 2 * pi / 5 + 0.85 * u
            dx, dy = cos(a), sin(a)
            draw_line(
                c,
                0xFFDEA1,
                6,
                (x + dx * 175, y + dy * 175),
                (x + dx * 464, y + dy * 464),
            )
            draw_dodgeball(
                c,
                x + dx * (440 - 86 * u),
                y + dy * (440 - 86 * u),
                52,
                t * 340,
                (0, 0),
                glow_trail=False,
            )
    c.save()
    c.translate(x, y)
    c.rotate(14 * sin(4 * u) if curva else -5)
    draw_oval(c, 0x2B173A, 26, 46, 155, 118, alpha=128)
    for d in (-1, 1):
        draw_oval(c, 0xD43444, d * 89, 66, 27, 55, 5)
        punho = (d * (175 + 16 * sin(5 * u + d)), -51 + 22 * cos(4 * u + d))
        draw_line(c, INK, 42, (d * 82, 18), (d * 158, 38), punho)
        draw_line(c, 0xFFC18E, 32, (d * 82, 18), (d * 158, 38), punho)
        draw_oval(c, 0xFFCA91, *punho, 20, 23, 4)
    draw_oval(c, 0x2555BA if mira else 0xFFD532, 0, 14, 133, 65, 6)
    points = []
    for j in range(26):
        a = j * pi / 13
        r = 99 if j % 2 else 134 + 9 * sin(6 * a + t * 5)
        points.append((cos(a) * r, sin(a) * r - 17))
    draw_path(c, 0xC0D9FF if mira else 0x171532, points, 6)
    draw_oval(c, 0xEFFAFF if mira else 0x292449, 0, -18, 86, 79)
    draw_line(c, 0x32DDEE, 12, (-94, 3), (0, 63, 94, 3))
    draw_line(c, 0xFFDA36, 9, (55, -55), (87, -69))
    c.restore()
    if mira and u > 0.54:
        for j in range(3):
            yy = y + 138 + j * 43
            draw_line(
                c,
                0xFFF495,
                10,
                (x - 42, yy),
                (x, yy + 20),
                (x + 42, yy),
                alpha=int(220 * suave((u - 0.54) / 0.24)),
            )
    if curva or mira:
        bx, by = path(u)
        draw_oval(c, INK, bx + 36, by + 74, 67, 48, alpha=88)
        draw_dodgeball(c, bx, by, 79 + 11 * u, t * 412, (0, 0), glow_trail=False)
    c.restore()


def painel(c, t, desenhar):
    # Diagonal manga inset. Clip the rival independently of the underlying camera.
    v = suave((t - 57.24) / 0.16)
    if not v:
        return
    c.save()
    c.translate(0, -685 * (1 - v))
    p = skia.Path()
    p.moveTo(0, 0)
    p.lineTo(1080, 0)
    p.lineTo(1080, 385)
    p.lineTo(0, 607)
    p.close()
    c.save()
    c.clipPath(p, True)
    c.drawColor(0xFF402256)
    for j in range(25):
        x = (j * 101 + t * 380) % 1650 - 400
        draw_line(c, 0xFF9248, 3 + j % 6, (x, 0), (x + 480, 630), alpha=92)
    desenhar(c)
    c.restore()
    draw_line(c, INK, 29, (0, 607), (1080, 385))
    draw_line(c, WHITE, 10, (0, 607), (1080, 385))
    c.restore()
