"""Solve in chest space before yaw projection. Coordinates are x right, y down, z forward."""

import numpy as np
from math import radians, cos, sin


def cadeia(lado, hx, hy, hz):
    ombro = np.array([lado * 54.0, 7.0, 0.0])
    delta = np.array([hx, hy, hz]) - ombro
    dist = np.linalg.norm(delta)
    eixo = delta / dist if dist > 1e-6 else np.array([0.0, 1.0, 0.0])
    alcance = np.clip(dist, 54, 156)
    punho = ombro + eixo * alcance
    polo = np.array([lado * 0.32, 1.0, -0.88])
    normal = polo - eixo * np.dot(eixo, polo)
    if np.linalg.norm(normal) < 1e-5:
        normal = np.cross(eixo, [0, 1, 0])
    paralelo = (82**2 - 76**2 + alcance**2) / (2 * alcance)
    cotovelo = (
        ombro
        + eixo * paralelo
        + normal / np.linalg.norm(normal) * np.sqrt(82**2 - paralelo**2)
    )
    return np.stack([ombro, cotovelo, punho])


def projetar(lado, hx, hy, hz, yaw, lean, origem):
    pontos = cadeia(lado, hx, hy, hz)
    a, b = radians(yaw), radians(lean)
    x, y, z = pontos.T
    u = x * cos(a) + z * sin(a)
    profundidade = z * cos(a) - x * sin(a)
    tela = np.column_stack([u * cos(b) - y * sin(b), u * sin(b) + y * cos(b)]) + origem
    return tela, profundidade
