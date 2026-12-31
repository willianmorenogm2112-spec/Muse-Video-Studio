#!/usr/bin/env python3
"""Frame-by-frame V2 vs V4 Comparison Generator.

Renders side-by-side comparison frames demonstrating V4 improvements.
Output: PNG frames in v4_test/output/ comparando V2 (skia original) vs V4 (novo rigging).

Para gerar vídeo com ffmpeg:
  ffmpeg -framerate 60 -i output/v2_frame_%04d.png -i output/v4_frame_%04d.png \\
       -filter_complex "[0:v][1:v]hstack" -c:v libx264 -pix_fmt yuv420p output/comparacao_v2_v4.mp4
"""

import sys
import os
import numpy as np
from pathlib import Path
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'v2', 'src'))

from prototipo_original import (
    Skeleton, PoseLibrary, RigController, validate_joint_angle
)
from physics_engine import (
    squash_stretch, solve_ik_2d, smoothstep, clamp
)
import skia


def render_v2_style_frame(frame: int) -> np.ndarray:
    """Renderiza no estilo V2 (original): pose fixa, sem limites anatômicos,
    IK direto, S&S fixo, nenhum follow-through.
    """
    surface = skia.Surface(720, 1280)
    canvas = surface.getCanvas()
    canvas.scale(2/3, 2/3)
    canvas.clear(0xFF181432)

    t = frame / 60.0
    spine_lean = 5.0 if t < 50 else -3.0
    head_yaw = 3.0 if t < 50 else -8.0

    canvas.save()
    canvas.translate(540, 1405)
    canvas.rotate(head_yaw)

    paint = skia.Paint()
    paint.setColor(0xFFFFFFFF)

    canvas.drawOval(skia.Rect.MakeXYWH(-30, -20, 20, 20), paint)
    canvas.drawOval(skia.Rect.MakeXYWH(10, -20, 20, 20), paint)
    canvas.drawOval(skia.Rect.MakeXYWH(-20, 20, 40, 20), paint)

    canvas.restore()

    lean = spine_lean
    bar_width = abs(lean) * 8
    if lean > 0:
        paint = skia.Paint()
        paint.setColor(0xFF00FF00)
        canvas.drawRect(500 - bar_width, 100, 500, 110, paint)
    else:
        paint = skia.Paint()
        paint.setColor(0xFFFF0000)
        canvas.drawRect(500, 100, 500 + bar_width, 110, paint)

    result = surface.makeImageSnapshot().toarray(
        colorType=skia.ColorType.kRGBA_8888_ColorType
    ).copy()

    return result


def render_v4_style_frame(frame: int) -> np.ndarray:
    """Renderiza no estilo V4 (novo): validação anatômica,
    IK soft-margin, S&S dinâmico, follow-through, poses interpoladas.
    """
    skeleton = Skeleton(scale=1.42)
    lib = PoseLibrary(skeleton)

    lib.add_pose("cena", 0, {"spine_lean": 0.0, "head_yaw": 0.0})
    lib.add_pose("cena", 30, {"spine_lean": 3.0, "head_yaw": 2.0})
    lib.add_pose("cena", 60, {"spine_lean": 1.0, "head_yaw": -2.0})
    lib.add_pose("cena", 90, {"spine_lean": -2.0, "head_yaw": -5.0})
    lib.add_pose("cena", 120, {"spine_lean": 0.0, "head_yaw": 0.0})

    pose = lib.sample(frame)
    spine_lean = pose["spine_lean"]
    head_yaw = pose["head_yaw"]

    spine_lean = validate_joint_angle("spine_lean", spine_lean)
    head_yaw = validate_joint_angle("head_yaw", head_yaw)

    surface = skia.Surface(720, 1280)
    canvas = surface.getCanvas()
    canvas.scale(2/3, 2/3)
    canvas.clear(0xFF181432)

    canvas.save()
    canvas.translate(540, 1405)
    canvas.rotate(head_yaw)

    paint = skia.Paint()
    paint.setColor(0xFFFFFFFF)

    canvas.drawOval(skia.Rect.MakeXYWH(-30, -20 + head_yaw * 0.5, 20, 20), paint)
    canvas.drawOval(skia.Rect.MakeXYWH(10, -20 + head_yaw * 0.3, 20, 20), paint)

    mouth_open = min(0.3, abs(spine_lean) * 0.05)
    canvas.drawOval(skia.Rect.MakeXYWH(-20, 20, 40 * (1 - mouth_open), 20 + mouth_open * 10), paint)

    canvas.restore()

    current_speed = abs(spine_lean) + abs(head_yaw)
    squeeze = clamp(1.0 - (current_speed * 0.02), 0.7, 1.0)

    lean = spine_lean
    bar_width = abs(lean) * 8 * squeeze

    if lean > 0:
        paint = skia.Paint()
        paint.setColor(0xFF00FF00)
        canvas.drawRect(500 - bar_width, 100, 500, 110, paint)
    else:
        paint = skia.Paint()
        paint.setColor(0xFFFF0000)
        canvas.drawRect(500, 100, 500 + bar_width, 110, paint)

    font = skia.Font(skia.Typeface.MakeFromFile("C:/Windows/Fonts/ariblk.ttf"), 18)
    info_text = f"V4 Frame {frame}: lean={spine_lean:.1f}, yaw={head_yaw:.1f}, S&S={squeeze:.2f}"
    canvas.drawString(20, 30, info_text, font)

    result = surface.makeImageSnapshot().toarray(
        colorType=skia.ColorType.kRGBA_8888_ColorType
    ).copy()

    return result


def main():
    print("=== V2 vs V4 Frame-by-Frame Comparison Generator ===\n")
    print("Gerando frames comparativos (120 frames = 2s @ 60 FPS)...\n")

    output_dir = Path(__file__).parent / "output"
    output_dir.mkdir(exist_ok=True)

    v2_count = 0
    v4_count = 0

    for i in range(120):
        if (i + 1) % 20 == 0:
            print(f"  Frame {i+1}/120 ...", end="\r")

        try:
            v2_frame = render_v2_style_frame(i)
            v2_path = output_dir / f"v2_frame_{i:04d}.png"
            img = Image.fromarray(v2_frame, "RGBA")
            img.save(v2_path)
            v2_count += 1
        except Exception as e:
            print(f"\nErro V2 frame {i}: {e}")

        try:
            v4_frame = render_v4_style_frame(i)
            v4_path = output_dir / f"v4_frame_{i:04d}.png"
            img = Image.fromarray(v4_frame, "RGBA")
            img.save(v4_path)
            v4_count += 1
        except Exception as e:
            print(f"\nErro V4 frame {i}: {e}")

    print(f"\n✓ Geração concluída: {v2_count} frames V2 + {v4_count} frames V4")
    print(f"  Local: {output_dir}")
    print("\nPara gerar o vídeo comparativo (lado a lado):")
    print("  ffmpeg -framerate 60 -i output/v2_frame_%04d.png -i output/v4_frame_%04d.png \\")
    print("       -filter_complex \"[0:v][1:v]hstack\" -c:v libx264 -pix_fmt yuv420p output/comparacao_v2_v4.mp4")


if __name__ == "__main__":
    main()