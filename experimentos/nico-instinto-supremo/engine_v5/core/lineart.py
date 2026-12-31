"""Variable-width anime line art, smooth vector paths, and multi-tier cel-shading primitives in Skia."""
from __future__ import annotations

from typing import Sequence

import numpy as np
import skia

from engine_v5.core.colors import INK_DEEP
from engine_v5.core.math_utils import clamp, perp2, unit2


def make_paint(color: int, stroke_w: float = 0.0, alpha: int = 255) -> skia.Paint:
    return skia.Paint(
        Color=((int(clamp(alpha, 0, 255)) & 0xFF) << 24) | (color & 0xFFFFFF),
        AntiAlias=True,
        Style=skia.Paint.kStroke_Style if stroke_w > 0.0 else skia.Paint.kFill_Style,
        StrokeWidth=float(stroke_w),
        StrokeCap=skia.Paint.kRound_Cap,
        StrokeJoin=skia.Paint.kRound_Join,
    )


def make_path(pts: Sequence, close: bool = False) -> skia.Path:
    p = skia.Path()
    if not pts:
        return p
    p.moveTo(float(pts[0][0]), float(pts[0][1]))
    for q in pts[1:]:
        n = len(q)
        if n == 2:
            p.lineTo(float(q[0]), float(q[1]))
        elif n == 4:
            p.quadTo(float(q[0]), float(q[1]), float(q[2]), float(q[3]))
        else:
            p.cubicTo(
                float(q[0]), float(q[1]),
                float(q[2]), float(q[3]),
                float(q[4]), float(q[5]),
            )
    if close:
        p.close()
    return p


def draw_path(
    canvas: skia.Canvas,
    fill_col: int | None,
    pts: Sequence,
    stroke_w: float = 0.0,
    stroke_col: int = INK_DEEP,
    alpha: int = 255,
) -> None:
    if not pts:
        return
    p = make_path(pts, close=(fill_col is not None))
    if fill_col is not None:
        canvas.drawPath(p, make_paint(fill_col, 0.0, alpha))
    if stroke_w > 0.0:
        canvas.drawPath(p, make_paint(stroke_col, stroke_w, alpha))


def draw_line(
    canvas: skia.Canvas,
    col: int,
    w: float,
    *pts: Sequence[float],
    alpha: int = 255,
) -> None:
    if len(pts) < 2:
        return
    p = make_path(pts, close=False)
    canvas.drawPath(p, make_paint(col, w, alpha))


def draw_oval(
    canvas: skia.Canvas,
    col: int | None,
    x: float,
    y: float,
    rx: float,
    ry: float,
    stroke_w: float = 0.0,
    stroke_col: int = INK_DEEP,
    alpha: int = 255,
) -> None:
    rect = skia.Rect.MakeXYWH(float(x - rx), float(y - ry), float(rx * 2.0), float(ry * 2.0))
    if col is not None:
        canvas.drawOval(rect, make_paint(col, 0.0, alpha))
    if stroke_w > 0.0:
        canvas.drawOval(rect, make_paint(stroke_col, stroke_w, alpha))


def line_weight(
    base: float,
    depth: float = 0.0,
    importance: float = 1.0,
    light_facing: float = 0.0,
) -> float:
    """Computes variable anime ink thickness from depth, element importance, and light direction.

    - Closer elements (positive depth) get slightly bolder silhouettes.
    - Light-facing edges (positive light_facing) get thinner, crisper lines.
    - Shadow-side edges get thicker weighted lines (classic anime genga/douga feel).
    """
    depth_fac = clamp(1.0 + depth * 0.0045, 0.72, 1.25)
    light_fac = clamp(1.0 - light_facing * 0.28, 0.65, 1.32)
    return clamp(base * importance * depth_fac * light_fac, 1.1, 9.0)


def draw_tapered_stroke(
    canvas: skia.Canvas,
    pts: Sequence[Sequence[float]],
    w_start: float,
    w_mid: float,
    w_end: float,
    col: int = INK_DEEP,
    alpha: int = 255,
) -> None:
    """Draws a true variable-width calligraphic anime stroke along a polyline."""
    n = len(pts)
    if n < 2:
        return
    arr = np.asarray(pts, dtype=float)
    left_side = []
    right_side = []
    for i in range(n):
        u = i / max(1, n - 1)
        if u <= 0.5:
            w = w_start + (w_mid - w_start) * (u * 2.0)
        else:
            w = w_mid + (w_end - w_mid) * ((u - 0.5) * 2.0)
        hw = max(0.35, w * 0.5)
        if i == 0:
            tan = unit2(arr[1] - arr[0])
        elif i == n - 1:
            tan = unit2(arr[-1] - arr[-2])
        else:
            tan = unit2(arr[i + 1] - arr[i - 1])
        nrm = perp2(tan)
        left_side.append(arr[i] + nrm * hw)
        right_side.append(arr[i] - nrm * hw)

    poly = left_side + right_side[::-1]
    draw_path(canvas, col, poly, 0.0, col, alpha)
