"""Anime Effects & ModernGL GPU Post-FX: Volumetric aura, lightning, comet dodgeballs, GLSL bloom/distort."""
from __future__ import annotations

import math
from typing import Sequence

import moderngl
import numpy as np
import skia

from facial_animation import draw_line, draw_oval, draw_path, make_paint

INK = 0x131333
WHITE = 0xFFFFFF
CYAN = 0x4DF7FF
BLUE_DEEP = 0x0A5CF5


def draw_speedlines_radial(
    canvas: skia.Canvas,
    cx: float,
    cy: float,
    t_s: float,
    count: int = 46,
    spread: float = 0.85,
    color: int = CYAN,
    alpha: int = 185,
) -> None:
    """Draws radiating anime sakuga speed rays with organic thickness jitter."""
    for j in range(count):
        ang = j * 2.39996 + t_s * 0.25
        u = np.array([math.cos(ang), math.sin(ang)])
        v = np.array([-u[1], u[0]])
        r_in = 290.0 + ((j * 137 + int(t_s * 420)) % 420)
        r_out = 1480.0
        half_w = (4.0 + (j % 4) * 3.5) * spread
        p0 = np.array([cx, cy]) + u * r_in
        p1 = np.array([cx, cy]) + u * r_out + v * half_w
        p2 = np.array([cx, cy]) + u * r_out - v * half_w
        c = WHITE if j % 3 == 0 else color
        draw_path(canvas, c, [p0, p1, p2], alpha=alpha)


def draw_dodgeball(
    canvas: skia.Canvas,
    x: float,
    y: float,
    r: float,
    spin_deg: float,
    vel_vec: Sequence[float] = (0.0, 0.0),
    comet_color: int = 0xFF6B2B,
    glow_trail: bool = True,
) -> None:
    """Draws stylized 3D-shaded red/white star dodgeball with dynamic plasma comet streaks."""
    vx, vy = float(vel_vec[0]), float(vel_vec[1])
    speed = math.hypot(vx, vy)

    # Dynamic fire / plasma trail aligned backward along velocity vector
    if glow_trail and speed > 4.0 and r > 8.0:
        ux, uy = vx / speed, vy / speed
        nx, ny = -uy, ux
        tail_len = min(560.0, r * 3.4 + speed * 4.5)
        tx, ty = x - ux * tail_len, y - uy * tail_len
        draw_path(
            canvas, comet_color,
            [(x + nx * r * 0.92, y + ny * r * 0.92), (tx, ty), (x - nx * r * 0.92, y - ny * r * 0.92)],
            alpha=155,
        )
        draw_path(
            canvas, 0xFFF29A,
            [(x + nx * r * 0.45, y + ny * r * 0.45), (x - ux * tail_len * 0.65, y - uy * tail_len * 0.65), (x - nx * r * 0.45, y - ny * r * 0.45)],
            alpha=195,
        )

    canvas.save()
    canvas.translate(float(x), float(y))
    canvas.rotate(float(spin_deg))
    s = max(0.04, r / 100.0)
    canvas.scale(s, s)

    draw_oval(canvas, 0x8C123F, 0, 0, 100, 100, 6.0)
    draw_oval(canvas, 0xF53046, -6, -8, 92, 88)
    draw_path(canvas, 0xFF7B47, [(-82, -37), (-44, -118, 53, -73), (-32, -67, -82, -37)])
    draw_line(canvas, INK, 5.5, (-98, -12), (-28, 43, 92, 34))
    draw_line(canvas, INK, 5.5, (-26, -95), (48, -31, 1, 98))
    draw_line(canvas, 0xFFCA83, 7.0, (-76, -48), (-59, -70, -31, -80))
    # Star emblem on dodgeball
    draw_path(canvas, WHITE, [(-52, -14), (-14, -42), (-24, -16), (8, -22), (-29, 10), (-22, -10)])
    canvas.restore()


def draw_ui_aura_and_lightning(
    canvas: skia.Canvas,
    cx: float,
    floor_y: float,
    power: float,
    spectral_alpha: float,
    t_s: float,
) -> None:
    """Multi-layered volumetric Ultra Instinct flame aura + procedural jagged lightning arcs + spectral silhouette."""
    if power <= 0.02:
        return

    # 1. Outer ambient radial pillar
    sh_outer = skia.GradientShader.MakeRadial(
        (float(cx), float(floor_y - 260)), 520.0,
        [(int(195 * power) << 24) | 0x0A5CF5, 0x0A5CF5],
    )
    canvas.drawCircle(float(cx), float(floor_y - 260), 520.0, skia.Paint(Shader=sh_outer))

    # 2. Spectral looming UI energy silhouette behind Nico right at explosion climax!
    if spectral_alpha > 0.04:
        a = int(145 * spectral_alpha)
        canvas.save()
        canvas.translate(float(cx), float(floor_y - 360))
        s_scale = 1.65 + 0.15 * math.sin(t_s * 18.0)
        canvas.scale(s_scale, s_scale)
        # Towering spectral shoulders + head silhouette + hair crown
        draw_path(canvas, 0x99F3FF, [(-110, 120), (-82, -30), (0, -56), (82, -30), (110, 120)], alpha=a)
        draw_oval(canvas, 0xC2FAFF, 0, -108, 66, 68, alpha=a)
        draw_path(canvas, 0xFFFFFF, [(-68, -126), (-98, -196), (-36, -158), (0, -218), (40, -158), (98, -192), (68, -124)], alpha=a)
        canvas.restore()

    # 3. Multi-tier rising flame tongues around body
    for i in range(28):
        side = -1 if i % 2 == 0 else 1
        cycle = (i * 0.27 + t_s * 2.9) % 1.0
        fx = cx + side * (120.0 + 95.0 * (1.0 - cycle) + 34.0 * math.sin(t_s * 11.0 + i))
        fy = floor_y + 30.0 - cycle * 560.0
        fw = (68.0 - cycle * 38.0) * power
        fh = (180.0 + 80.0 * math.sin(i * 1.3)) * power
        col = WHITE if i % 4 == 0 else (CYAN if i % 2 == 0 else 0x167BFF)
        alp = int((1.0 - cycle) * 210 * power)
        draw_path(
            canvas, col,
            [(fx, fy), (fx + side * fw * 0.85, fy - fh * 0.45, fx + side * fw * 0.22, fy - fh), (fx - side * fw * 0.35, fy - fh * 0.35)],
            alpha=alp,
        )

    # 4. Inner hot bright white-cyan core halo
    sh_core = skia.GradientShader.MakeRadial(
        (float(cx), float(floor_y - 240)), 290.0,
        [(int(195 * power) << 24) | CYAN, CYAN],
    )
    canvas.drawCircle(float(cx), float(floor_y - 240), 290.0, skia.Paint(Shader=sh_core))

    # 5. Procedural branching electric arcs
    for k in range(10):
        phase = t_s * 24.0 + k * 2.13
        ang = k * (math.tau / 10.0) + math.sin(t_s * 4.0 + k) * 0.4
        rx = 165.0 + 75.0 * math.sin(phase)
        ry = 275.0 + 60.0 * math.cos(phase * 0.7)
        x0 = cx + math.cos(ang) * rx
        y0 = floor_y - 250.0 + math.sin(ang) * ry
        pts = [(x0, y0)]
        for seg in range(1, 5):
            jx = x0 + math.cos(ang + 0.4 * seg) * (35.0 * seg) + math.sin(phase * 2.1 + seg * 3.7) * 42.0
            jy = y0 - seg * 46.0 + math.cos(phase * 1.9 + seg * 2.3) * 32.0
            pts.append((jx, jy))
        draw_line(canvas, CYAN, 7.5, *pts, alpha=int(215 * power))
        draw_line(canvas, WHITE, 2.8, *pts, alpha=int(240 * power))


_VERT_QUAD = """#version 330 core
in vec2 in_pos;
out vec2 v_uv;
void main() {
    v_uv = in_pos * 0.5 + 0.5;
    gl_Position = vec4(in_pos, 0.0, 1.0);
}
"""

_FRAG_BRIGHT = """#version 330 core
in vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_thresh;
out vec4 fragColor;
void main() {
    vec3 c = texture(u_tex, v_uv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float w = smoothstep(u_thresh - 0.12, u_thresh + 0.15, lum);
    fragColor = vec4(c * w, 1.0);
}
"""

_FRAG_BLUR = """#version 330 core
in vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_step;
out vec4 fragColor;
void main() {
    vec3 acc = texture(u_tex, v_uv).rgb * 0.227027;
    acc += texture(u_tex, v_uv + u_step * 1.384615).rgb * 0.316216;
    acc += texture(u_tex, v_uv - u_step * 1.384615).rgb * 0.316216;
    acc += texture(u_tex, v_uv + u_step * 3.230769).rgb * 0.070270;
    acc += texture(u_tex, v_uv - u_step * 3.230769).rgb * 0.070270;
    fragColor = vec4(acc, 1.0);
}
"""

_FRAG_COMPOSE = """#version 330 core
in vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_bloom;
uniform float u_time;
uniform float u_bloom_amt;
uniform float u_distort;
uniform vec2 u_distort_center;
uniform vec2 u_blur_vec;
uniform float u_radial_blur;
uniform float u_chroma;
uniform float u_bnw;
uniform float u_bnw_inv;
uniform float u_flash;
uniform float u_ui_grade;
out vec4 fragColor;

float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float vnoise(vec2 uv) {
    vec2 i = floor(uv);
    vec2 f = fract(uv);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec3 sample_scene(vec2 uv) {
    if (u_chroma <= 0.0001) {
        return texture(u_scene, clamp(uv, 0.001, 0.999)).rgb;
    }
    vec2 dir = uv - vec2(0.5);
    float r = texture(u_scene, clamp(uv + dir * u_chroma, 0.001, 0.999)).r;
    float g = texture(u_scene, clamp(uv, 0.001, 0.999)).g;
    float b = texture(u_scene, clamp(uv - dir * u_chroma, 0.001, 0.999)).b;
    return vec3(r, g, b);
}

void main() {
    vec2 uv = v_uv;

    // 1. Localized Air / Heat Refraction around Ultra Instinct aura & shockwaves
    if (u_distort > 0.001) {
        vec2 d_uv = uv - u_distort_center;
        d_uv.y *= 1.7777;
        float dist = length(d_uv);
        float mask = exp(-dist * dist * 5.2);
        float n1 = vnoise(uv * vec2(12.0, 22.0) + vec2(0.0, u_time * 3.8));
        float n2 = vnoise(uv * vec2(26.0, 44.0) - vec2(u_time * 1.2, u_time * 5.2));
        float ang = (n1 * 0.7 + n2 * 0.3) * 6.28318;
        uv += vec2(cos(ang), sin(ang)) * (0.0075 * u_distort * mask);
    }

    // 2. Directional & Radial Velocity Motion Blur (60 FPS smooth whip pans / zoom bursts)
    vec3 col = vec3(0.0);
    int samples = (length(u_blur_vec) > 0.0005 || u_radial_blur > 0.0005) ? 7 : 1;
    if (samples == 1) {
        col = sample_scene(uv);
    } else {
        vec2 rad_dir = (uv - vec2(0.5)) * u_radial_blur;
        for (int i = 0; i < 7; i++) {
            float k = (float(i) / 6.0) - 0.5;
            vec2 o_uv = uv + u_blur_vec * k + rad_dir * float(i) / 6.0;
            col += sample_scene(o_uv);
        }
        col /= 7.0;
    }

    // 3. Screen-Space Anime Bloom (additive cyan/light halation)
    vec3 bloom = texture(u_bloom, clamp(uv, 0.001, 0.999)).rgb;
    col += bloom * u_bloom_amt;

    // 4. Dramatic Color Grading shift (warm punch -> electrified cool UI contrast)
    if (u_ui_grade > 0.01) {
        vec3 cooled = vec3(col.r * 0.93, col.g * 1.01, min(1.0, col.b * 1.08));
        col = mix(col, cooled, u_ui_grade * 0.55);
        // Subtle S-curve contrast boost
        vec3 scurve = col * col * (3.0 - 2.0 * col);
        col = mix(col, scurve, 0.22 * u_ui_grade);
    }

    // 5. High-Contrast Sakuga Black & White Impact Frame Shader!
    if (u_bnw > 0.5) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float bw = step(0.46, lum);
        if (u_bnw_inv > 0.5) bw = 1.0 - bw;
        // Retain fiery cyan outline accent
        col = mix(vec3(0.02, 0.03, 0.09), vec3(0.88, 0.98, 1.0), bw);
    }

    // 6. Burst white flash & gentle vignette
    col = mix(col, vec3(0.96, 0.99, 1.0), clamp(u_flash, 0.0, 1.0));
    float vig = 1.0 - dot(v_uv - 0.5, v_uv - 0.5) * (0.28 + 0.22 * u_ui_grade);
    col *= clamp(vig, 0.55, 1.0);

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
"""


class GLShaderCompositor:
    """Headless NVIDIA RTX 4060 ModernGL GPU shader pipeline for 1080x1920 60fps anime compositing."""

    def __init__(self, width: int = 1080, height: int = 1920) -> None:
        self.w = width
        self.h = height
        self.ctx = moderngl.create_context(standalone=True)
        self.bw = width // 4
        self.bh = height // 4

        self.tex_in = self.ctx.texture((width, height), components=4)
        self.tex_in.filter = (moderngl.LINEAR, moderngl.LINEAR)

        self.tex_b1 = self.ctx.texture((self.bw, self.bh), components=4)
        self.tex_b2 = self.ctx.texture((self.bw, self.bh), components=4)
        for t in (self.tex_b1, self.tex_b2):
            t.filter = (moderngl.LINEAR, moderngl.LINEAR)

        self.tex_out = self.ctx.texture((width, height), components=4)
        self.fbo_b1 = self.ctx.framebuffer(color_attachments=[self.tex_b1])
        self.fbo_b2 = self.ctx.framebuffer(color_attachments=[self.tex_b2])
        self.fbo_out = self.ctx.framebuffer(color_attachments=[self.tex_out])

        quad = np.array([-1.0, -1.0, 1.0, -1.0, -1.0, 1.0, 1.0, 1.0, -1.0, 1.0, 1.0, -1.0], dtype="f4")
        self.vbo = self.ctx.buffer(quad.tobytes())

        self.prog_bright = self.ctx.program(vertex_shader=_VERT_QUAD, fragment_shader=_FRAG_BRIGHT)
        self.prog_blur = self.ctx.program(vertex_shader=_VERT_QUAD, fragment_shader=_FRAG_BLUR)
        self.prog_compose = self.ctx.program(vertex_shader=_VERT_QUAD, fragment_shader=_FRAG_COMPOSE)

        self.vao_bright = self.ctx.simple_vertex_array(self.prog_bright, self.vbo, "in_pos")
        self.vao_blur = self.ctx.simple_vertex_array(self.prog_blur, self.vbo, "in_pos")
        self.vao_compose = self.ctx.simple_vertex_array(self.prog_compose, self.vbo, "in_pos")

    def process(
        self,
        rgba_frame: np.ndarray,
        t_s: float,
        bloom_amt: float = 0.65,
        bloom_thresh: float = 0.62,
        distort: float = 0.0,
        distort_center: tuple[float, float] = (0.5, 0.55),
        blur_vec: tuple[float, float] = (0.0, 0.0),
        radial_blur: float = 0.0,
        chroma: float = 0.0,
        bnw: bool = False,
        bnw_inv: bool = False,
        flash: float = 0.0,
        ui_grade: float = 0.0,
    ) -> np.ndarray:
        """Applies GPU bloom, refraction, motion blur, chromatic aberration & grading; returns BGR uint8."""
        self.tex_in.write(np.ascontiguousarray(rgba_frame))

        # 1. Extract bright luminance to 1/4 res
        self.fbo_b1.use()
        self.ctx.viewport = (0, 0, self.bw, self.bh)
        self.tex_in.use(0)
        self.prog_bright["u_tex"] = 0
        self.prog_bright["u_thresh"] = float(bloom_thresh)
        self.vao_bright.render(moderngl.TRIANGLES)

        # 2. Dual separable Gaussian blur passes (H then V)
        for _ in range(2):
            self.fbo_b2.use()
            self.tex_b1.use(0)
            self.prog_blur["u_tex"] = 0
            self.prog_blur["u_step"] = (1.6 / self.bw, 0.0)
            self.vao_blur.render(moderngl.TRIANGLES)

            self.fbo_b1.use()
            self.tex_b2.use(0)
            self.prog_blur["u_tex"] = 0
            self.prog_blur["u_step"] = (0.0, 1.6 / self.bh)
            self.vao_blur.render(moderngl.TRIANGLES)

        # 3. Full 1080x1920 Anime Compositing Pass
        self.fbo_out.use()
        self.ctx.viewport = (0, 0, self.w, self.h)
        self.tex_in.use(0)
        self.tex_b1.use(1)
        p = self.prog_compose
        p["u_scene"] = 0
        p["u_bloom"] = 1
        p["u_time"] = float(t_s)
        p["u_bloom_amt"] = float(bloom_amt)
        p["u_distort"] = float(distort)
        p["u_distort_center"] = (float(distort_center[0]), float(distort_center[1]))
        p["u_blur_vec"] = (float(blur_vec[0]), float(blur_vec[1]))
        p["u_radial_blur"] = float(radial_blur)
        p["u_chroma"] = float(chroma)
        p["u_bnw"] = 1.0 if bnw else 0.0
        p["u_bnw_inv"] = 1.0 if bnw_inv else 0.0
        p["u_flash"] = float(flash)
        p["u_ui_grade"] = float(ui_grade)
        self.vao_compose.render(moderngl.TRIANGLES)

        raw = self.fbo_out.read(components=4, dtype="f1")
        out_rgba = np.frombuffer(raw, dtype=np.uint8).reshape((self.h, self.w, 4))
        # OpenGL reads RGBA; return contiguous BGR for FFmpeg rawvideo -pix_fmt bgr24
        return out_rgba[:, :, [2, 1, 0]].copy()

    def release(self) -> None:
        self.ctx.release()
