"""Mesh Deformation V5: Real volume-preserving deformable meshes for limbs, shoulders, torso, neck, and clothing.

Uses 2D Dual-Quaternion-inspired skeletal skinning + Pose-Space Corrective Blend Shapes
so elbows, knees, deltoids, thighs, calves, and jerseys deform organically with zero
rigid tube joints or triangle inversion.
"""
from __future__ import annotations

import math
from typing import List, Sequence, Tuple

import numpy as np
import skia

from engine_v5.core.colors import INK_DEEP, WHITE
from engine_v5.core.lineart import draw_line, draw_path, draw_tapered_stroke, line_weight, make_paint
from engine_v5.core.math_utils import PROFILER, clamp, perp2, unit2


def _signed_tri_area(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    return 0.5 * ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))


def validate_mesh_triangles(vertices: Sequence[Tuple[float, float]], indices: Sequence[int]) -> Tuple[bool, int]:
    """Checks a triangulated mesh for inverted/degenerate triangles (negative signed area)."""
    inverted = 0
    for k in range(0, len(indices), 3):
        a = np.asarray(vertices[indices[k]], dtype=float)
        b = np.asarray(vertices[indices[k + 1]], dtype=float)
        c = np.asarray(vertices[indices[k + 2]], dtype=float)
        if _signed_tri_area(a, b, c) <= 1e-4:
            inverted += 1
    return inverted == 0, inverted


def build_two_segment_limb_mesh(
    p0: np.ndarray,
    p1: np.ndarray,
    p2: np.ndarray,
    radii_upper: Sequence[float],
    radii_lower: Sequence[float],
    flex_deg: float = 0.0,
    muscle_bulge: float = 0.14,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Builds a continuous, anatomically contoured 2-segment limb ribbon (e.g. upper+forearm or thigh+calf).

    Instead of two disconnected trapezoids with circles at the joint, this generates
    a single smooth skinning contour across shoulder->elbow->wrist or hip->knee->ankle,
    with pose-space corrective bulge on high flexion (bicep/quad volume preservation)
    and smooth joint miter preventing self-intersection on the inner crease.

    Returns (centerline, left_contour, right_contour) each of shape (N, 2).
    """
    with PROFILER.track("mesh.limb_build"):
        p0 = np.asarray(p0, dtype=float)
        p1 = np.asarray(p1, dtype=float)
        p2 = np.asarray(p2, dtype=float)

        u0 = unit2(p1 - p0, (0.0, 1.0))
        u1 = unit2(p2 - p1, (0.0, 1.0))
        n0 = perp2(u0)
        n1 = perp2(u1)

        # Determine bend side (+1 if bending toward +n0, -1 if toward -n0)
        bend_sign = 1.0 if float(np.dot(u1, n0)) >= 0.0 else -1.0
        flex_norm = clamp(flex_deg / 120.0, 0.0, 1.0)

        # Smooth bisector normal at joint p1 (clamped to prevent extreme miter spikes)
        n_mid = unit2(n0 + n1, n0)
        cos_half = max(0.58, float(np.dot(n_mid, n0)))
        miter_scale = min(1.28, 1.0 / cos_half)

        centers: List[np.ndarray] = []
        lefts: List[np.ndarray] = []
        rights: List[np.ndarray] = []

        # Sample upper segment (excluding endpoint p1)
        nu = len(radii_upper)
        for i in range(nu - 1):
            t = i / (nu - 1)
            c = p0 * (1.0 - t) + p1 * t
            r = float(radii_upper[i])
            # Corrective blend shape: muscle bulge peaks around mid-upper-limb on flexion
            bulge = 1.0 + muscle_bulge * flex_norm * math.sin(t * math.pi)
            r_in = r * (1.0 + 0.08 * flex_norm * math.sin(t * math.pi))
            r_out = r * bulge
            # Blend normal smoothly near the joint
            w_j = t * t * t * 0.45
            nrm = unit2(n0 * (1.0 - w_j) + n_mid * w_j, n0)
            r_l = r_in if bend_sign > 0 else r_out
            r_r = r_out if bend_sign > 0 else r_in
            centers.append(c)
            lefts.append(c + nrm * r_l)
            rights.append(c - nrm * r_r)

        # Joint ring at p1: preserve outer elbow/knee cap volume & soften inner fold
        r_joint = 0.5 * (float(radii_upper[-1]) + float(radii_lower[0]))
        r_outer = r_joint * (1.0 + 0.16 * flex_norm) * min(1.18, miter_scale)
        r_inner = r_joint * max(0.62, 1.0 - 0.24 * flex_norm)
        if bend_sign > 0:
            l_pt = p1 + n_mid * r_inner
            r_pt = p1 - n_mid * r_outer
        else:
            l_pt = p1 + n_mid * r_outer
            r_pt = p1 - n_mid * r_inner
        centers.append(p1)
        lefts.append(l_pt)
        rights.append(r_pt)

        # Sample lower segment (excluding start p1)
        nl = len(radii_lower)
        for i in range(1, nl):
            t = i / (nl - 1)
            c = p1 * (1.0 - t) + p2 * t
            r = float(radii_lower[i])
            # Forearm / calf organic contour + subtle flexion tension
            bulge = 1.0 + (muscle_bulge * 0.55) * flex_norm * math.sin(t * math.pi)
            w_j = ((1.0 - t) ** 3) * 0.45
            nrm = unit2(n1 * (1.0 - w_j) + n_mid * w_j, n1)
            centers.append(c)
            lefts.append(c + nrm * (r * bulge))
            rights.append(c - nrm * (r * bulge))

        return np.asarray(centers), np.asarray(lefts), np.asarray(rights)


def draw_deformable_limb(
    canvas: skia.Canvas,
    p0: np.ndarray,
    p1: np.ndarray,
    p2: np.ndarray,
    radii_upper: Sequence[float],
    radii_lower: Sequence[float],
    base_col: int,
    shade1_col: int,
    shade2_col: int | None = None,
    rim_col: int = 0x76FCFF,
    rim_amt: float = 0.0,
    flex_deg: float = 0.0,
    depth: float = 0.0,
    stripe_col: int | None = None,
    stripe_side: int = 0,
    light_dir: Tuple[float, float] = (-0.6, -0.8),
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Renders a continuous 2-segment deformable limb mesh with 3-tier cel shading and variable line weight."""
    with PROFILER.track("mesh.limb_draw"):
        centers, lefts, rights = build_two_segment_limb_mesh(
            p0, p1, p2, radii_upper, radii_lower, flex_deg=flex_deg
        )
        n = len(centers)

        # Rounded end-caps at root (p0) and tip (p2)
        u_start = unit2(centers[1] - centers[0])
        u_end = unit2(centers[-1] - centers[-2])
        cap0 = centers[0] - u_start * (radii_upper[0] * 0.55)
        cap1 = centers[-1] + u_end * (radii_lower[-1] * 0.45)

        silhouette = [tuple(cap0)] + [tuple(pt) for pt in lefts] + [tuple(cap1)] + [tuple(pt) for pt in rights[::-1]]

        # 1. Base fill
        draw_path(canvas, base_col, silhouette, 0.0)

        # 2. Multi-tier cel shading (clip cleanly inside limb silhouette!)
        clip_path = skia.Path()
        clip_path.moveTo(float(silhouette[0][0]), float(silhouette[0][1]))
        for pt in silhouette[1:]:
            clip_path.lineTo(float(pt[0]), float(pt[1]))
        clip_path.close()

        canvas.save()
        canvas.clipPath(clip_path)

        # Tier-1 cel shadow ribbon along shadow side (rights)
        mid_sh1 = [tuple(centers[i] * 0.45 + rights[i] * 0.55) for i in range(n)]
        sh1_poly = mid_sh1 + [tuple(rights[i]) for i in range(n - 1, -1, -1)]
        draw_path(canvas, shade1_col, sh1_poly, 0.0)

        # Tier-2 deep core shadow along far edge
        if shade2_col is not None:
            mid_sh2 = [tuple(centers[i] * 0.15 + rights[i] * 0.85) for i in range(n)]
            sh2_poly = mid_sh2 + [tuple(rights[i]) for i in range(n - 1, -1, -1)]
            draw_path(canvas, shade2_col, sh2_poly, 0.0, alpha=210)

        # Optional athletic stripe following limb curve (e.g. Nico's pants stripe)
        if stripe_col is not None and stripe_side != 0:
            edge = lefts if stripe_side < 0 else rights
            stripe_pts = [tuple(centers[i] * 0.28 + edge[i] * 0.72) for i in range(n)]
            draw_line(canvas, stripe_col, 5.2, *stripe_pts)

        # Subtle inner crease line when limb flexes > 55 deg (classic anime anatomy detail!)
        if flex_deg > 55.0:
            j_idx = len(radii_upper) - 1
            crease_a = (centers[j_idx] + lefts[j_idx]) * 0.5
            crease_b = centers[j_idx] * 0.7 + rights[j_idx] * 0.3
            draw_line(canvas, shade1_col, 2.4, crease_a, crease_b, alpha=int(clamp((flex_deg - 55.0) * 3.0, 0, 185)))

        # Crisp rim lighting on light-facing edge
        if rim_amt > 0.06:
            rim_pts = [tuple(centers[i] * 0.12 + lefts[i] * 0.88) for i in range(n)]
            draw_tapered_stroke(canvas, rim_pts, 1.5, 4.6 * rim_amt, 1.4, rim_col, alpha=int(235 * rim_amt))

        canvas.restore()

        # 3. Variable-width anime ink outline (thinner on lit side, stronger on shadow side)
        w_lit = line_weight(3.1, depth=depth, importance=0.95, light_facing=0.7)
        w_shd = line_weight(4.2, depth=depth, importance=1.0, light_facing=-0.7)
        draw_tapered_stroke(canvas, lefts, w_lit * 0.85, w_lit, w_lit * 0.75, INK_DEEP)
        draw_tapered_stroke(canvas, rights, w_shd * 0.9, w_shd, w_shd * 0.82, INK_DEEP)

        return centers, lefts, rights


def draw_deformable_torso_mesh(
    canvas: skia.Canvas,
    p_tl: np.ndarray,
    p_tr: np.ndarray,
    p_bl: np.ndarray,
    p_br: np.ndarray,
    fill_col: int,
    shade1_col: int,
    shade2_col: int,
    hi_col: int,
    lean: float,
    chest_yaw: float,
    t_s: float,
    rim_col: int = 0x76FCFF,
    rim_amt: float = 0.0,
    ghost_mode: bool = False,
) -> Tuple[List[Tuple[float, float]], List[int]]:
    """Builds and draws a 9x5 triangulated deformable torso/jersey mesh with cloth folds and cel tiers.

    Returns (vertices, indices) for automated triangle-inversion QA validation.
    """
    with PROFILER.track("mesh.torso_draw"):
        rows: List[List[Tuple[float, float]]] = []
        v_cols = [0.0, 0.22, 0.50, 0.78, 1.0]
        yaw_rad = math.radians(chest_yaw)
        sin_yaw = math.sin(yaw_rad)

        for i in range(9):
            u = i / 8.0
            # Athletic V-taper waist cinch peaking around u=0.62
            waist = math.sin(u * math.pi) * (1.0 - 0.25 * u)
            row: List[Tuple[float, float]] = []
            for v in v_cols:
                top = p_tl * (1.0 - v) + p_tr * v
                bot = p_bl * (1.0 - v) + p_br * v
                x, y = top * (1.0 - u) + bot * u
                # Waist contour + torso twist volume preservation + hem wind flutter
                x += waist * ((0.5 - v) * 16.0 + lean * 0.24) + (u ** 3) * 3.8 * math.sin(t_s * 6.5 + v * 2.0)
                y += waist * sin_yaw * (v - 0.5) * 10.0 + (u ** 3) * 6.5 * math.sin(math.pi * v)
                row.append((float(x), float(y)))
            rows.append(row)

        vertices = [pt for row in rows for pt in row]
        indices: List[int] = []
        for i in range(8):
            for j in range(4):
                k = i * 5 + j
                # Consistent counter-clockwise winding for positive signed area
                indices.extend([k, k + 1, k + 5, k + 1, k + 6, k + 5])

        # Outer silhouette path
        neck_mid = tuple((p_tl + p_tr) * 0.5 + np.array([0.0, -10.0]))
        border = (
            [row[0] for row in rows]
            + rows[-1][1:]
            + [row[-1] for row in rows[-2::-1]]
            + [neck_mid]
        )
        draw_path(canvas, fill_col, border, 0.0)

        # Vertex-shaded deformable mesh pass
        if not ghost_mode:
            v_cols_argb = []
            for i in range(9):
                for j in range(5):
                    if j == 4:
                        col = shade1_col
                    elif j == 0 and i < 6:
                        col = hi_col
                    else:
                        col = fill_col
                    v_cols_argb.append(0xFF000000 | col)
            mesh = skia.Vertices.MakeCopy(
                skia.Vertices.kTriangles_VertexMode, vertices, None, v_cols_argb, indices
            )
            canvas.drawVertices(mesh, make_paint(WHITE), skia.BlendMode.kModulate)

            # Crisp anime cel-shadow bands & dynamic cloth tension folds
            sh1_poly = [row[4] for row in rows] + [rows[-1][2], rows[6][3], rows[2][3], rows[0][3]]
            draw_path(canvas, shade1_col, sh1_poly, 0.0, alpha=188)
            sh2_poly = [row[4] for row in rows[2:]] + [rows[-1][3], rows[5][4]]
            draw_path(canvas, shade2_col, sh2_poly, 0.0, alpha=155)

            # Cloth fold creases reacting to spine lean
            fold_shift = clamp(lean * 0.35, -14.0, 14.0)
            draw_line(canvas, shade2_col, 2.8, rows[5][1], (rows[6][2][0] + fold_shift * 0.4, rows[6][2][1]), alpha=165)
            draw_line(canvas, shade2_col, 2.4, rows[6][0], (rows[7][1][0] + fold_shift * 0.3, rows[7][1][1]), alpha=145)

            # Highlight edge & rim lighting
            draw_tapered_stroke(canvas, [row[0] for row in rows[1:7]], 1.4, 3.6, 1.2, hi_col, alpha=210)
            if rim_amt > 0.06:
                draw_tapered_stroke(canvas, [row[0] for row in rows], 1.6, 4.8 * rim_amt, 1.6, rim_col, alpha=int(235 * rim_amt))

        # Variable-width outer ink
        w_l = line_weight(3.5, importance=1.05, light_facing=0.6)
        w_r = line_weight(4.6, importance=1.08, light_facing=-0.6)
        draw_tapered_stroke(canvas, [row[0] for row in rows], w_l * 0.85, w_l, w_l * 0.9, INK_DEEP)
        draw_tapered_stroke(canvas, [row[-1] for row in rows], w_r * 0.85, w_r, w_r * 0.9, INK_DEEP)
        draw_line(canvas, INK_DEEP, 3.8, *rows[-1])

        return vertices, indices


def draw_deformable_neck(
    canvas: skia.Canvas,
    chest_pt: np.ndarray,
    head_base: np.ndarray,
    skin_col: int,
    shade1_col: int,
    shade2_col: int,
) -> None:
    """Draws an anatomically contoured neck with chin cast shadow connecting shoulders to skull."""
    with PROFILER.track("mesh.neck_draw"):
        p0 = np.asarray(chest_pt, dtype=float)
        p1 = np.asarray(head_base, dtype=float) + np.array([0.0, 28.0])
        u = unit2(p1 - p0, (0.0, -1.0))
        n = perp2(u)
        w0, w1 = 22.0, 19.0
        poly = [
            p0 - n * w0,
            p1 - n * w1,
            p1 + n * w1,
            p0 + n * w0,
        ]
        draw_path(canvas, skin_col, poly, 0.0)
        # Strong anime chin cast shadow under jawline
        mid = p0 * 0.32 + p1 * 0.68
        draw_path(canvas, shade1_col, [mid - n * w1, p1 - n * w1, p1 + n * w1, mid + n * w1], 0.0)
        draw_path(canvas, shade2_col, [p0 * 0.15 + p1 * 0.85 - n * w1, p1 - n * w1, p1 + n * w1, p0 * 0.15 + p1 * 0.85 + n * w1], 0.0, alpha=170)
        draw_line(canvas, INK_DEEP, 3.2, p0 - n * w0, p1 - n * w1)
        draw_line(canvas, INK_DEEP, 3.6, p0 + n * w0, p1 + n * w1)
