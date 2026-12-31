"""Poses de arremesso e pernas em coordenadas locais, com Y para baixo."""

from math import radians, cos, sin, tanh
import numpy as np


def direcao(graus):
    a = radians(graus)
    return np.array([cos(a), sin(a)])


def suave(x):
    u = min(1.0, max(0.0, x))
    return u * u * (3 - 2 * u)


def braco_rival(ombro, lado, fase, risada, tempo):
    # Angles are relative to the outward axis of each shoulder.
    carga = suave((fase - 0.51) / 0.19)
    soltar = suave((fase - 0.70) / 0.30)
    if lado == 1:
        superior = 18 + 21 * carga + 26 * soltar
        inferior = -91 + 20 * carga + 92 * suave((fase - 0.735) / 0.265)
        alvo = (44 + 7 * sin(tempo * 9), -58 + 5 * sin(tempo * 9))
    else:
        superior = 48 + 21 * carga - 40 * soltar
        inferior = 6 + 19 * carga - 42 * soltar
        alvo = (71, -4)
    r = suave(risada)
    superior += (alvo[0] - superior) * r
    inferior += (alvo[1] - inferior) * r
    eixo = np.array([lado, 1.0])
    cotovelo = ombro + eixo * direcao(superior) * 74
    mao = cotovelo + eixo * direcao(inferior) * 70
    return cotovelo, mao


def perna(quadril, lado, alvo, yaw, coxa=114.0, canela=110.0):
    delta = alvo - quadril
    d = max(1e-6, np.linalg.norm(delta))
    eixo = delta / d
    # Keep contact exact. The out-of-plane component disappears in projection.
    alcance = min(coxa + canela, max(abs(coxa - canela) + 0.1, d))
    paralelo = (coxa * coxa - canela * canela + alcance * alcance) / (2 * alcance)
    altura = np.sqrt(max(0.0, coxa * coxa - paralelo * paralelo))
    frente = sin(radians(yaw))
    polo = tanh(lado * 0.48 + frente * 1.24)
    joelho = (
        quadril
        + delta * (paralelo / alcance)
        + np.array([eixo[1], -eixo[0]]) * altura * polo
    )
    return joelho, alvo.copy()


def apoio(pose, lado, sx, sy):
    prefix = "lf_" if lado < 0 else "rf_"
    x, y = pose[prefix + "x"], pose[prefix + "y"]
    giro = (pose["body_roll"] + 180) % 360 - 180
    salto = pose["jump_y"]
    ar = suave(salto / 95)
    dx = x - pose["hip_x"]
    dy = y - pose["hip_y"]
    a = radians(giro)
    fixo = np.array(
        [(dx * cos(a) + dy * sin(a)) / sx, (dy * cos(a) - dx * sin(a)) / sy]
    )
    livre = np.array([dx, 194 + y])
    angulo = pose[prefix + "roll"] * max(ar, suave(-y / 55)) - (1 - ar) * giro
    return fixo + (livre - fixo) * ar, angulo
