"""ModernGL GPU Compositor V5 (RTX 4060): Selective anime bloom, heat distortion, DOF, motion blur, chromatic aberration & impact frames."""
from __future__ import annotations

from typing import Tuple

import moderngl
import numpy as np

from engine_v5.core.math_utils import PROFILER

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
    float w = smoothstep(u_thresh - 0.10, u_thresh + 0.16, lum);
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

_FRAG_COMPOSE_V5 = """#version 330 core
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
uniform float u_dof;
uniform float u_bnw;
uniform float u_bnw_inv;
uniform float u_flash;
uniform float u_ui_grade;
uniform float u_speedlines;
uniform vec3 u_speed_col;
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

    // 1. Heat / Space Refraction localized around Ultra Instinct aura
    if (u_distort > 0.001) {
        vec2 d_uv = uv - u_distort_center;
        d_uv.y *= 1.7777;
        float dist = length(d_uv);
        float mask = exp(-dist * dist * 5.0);
        float n1 = vnoise(uv * vec2(12.0, 22.0) + vec2(0.0, u_time * 4.2));
        float n2 = vnoise(uv * vec2(26.0, 44.0) - vec2(u_time * 1.3, u_time * 5.5));
        float ang = (n1 * 0.7 + n2 * 0.3) * 6.28318;
        uv += vec2(cos(ang), sin(ang)) * (0.0068 * u_distort * mask);
    }

    // 2. Directional & Radial Motion Blur
    vec3 col = vec3(0.0);
    int samples = (length(u_blur_vec) > 0.0004 || u_radial_blur > 0.0004) ? 7 : 1;
    if (samples == 1) {
        col = sample_scene(uv);
    } else {
        vec2 rad_dir = (uv - vec2(0.5)) * u_radial_blur;
        for (int i = 0; i < 7; i++) {
            float k = (float(i) / 6.0) - 0.5;
            vec2 o_uv = uv + u_blur_vec * k + rad_dir * (float(i) / 6.0);
            col += sample_scene(o_uv);
        }
        col /= 7.0;
    }

    // 3. Selective Edge Depth-of-Field (subtle cinematic lens bokeh on peripheral background)
    if (u_dof > 0.01) {
        float edge = smoothstep(0.28, 0.78, length(v_uv - vec2(0.5, 0.48)));
        float dof_r = u_dof * edge * 0.0045;
        if (dof_r > 0.0003) {
            vec3 blur_c = (
                sample_scene(uv + vec2(dof_r, 0.0)) +
                sample_scene(uv - vec2(dof_r, 0.0)) +
                sample_scene(uv + vec2(0.0, dof_r * 0.56)) +
                sample_scene(uv - vec2(0.0, dof_r * 0.56))
            ) * 0.25;
            col = mix(col, blur_c, clamp(edge * u_dof * 1.6, 0.0, 0.65));
        }
    }

    // 4. Selective Anime Bloom (screen-space halation on energy/highlights)
    vec3 bloom = texture(u_bloom, clamp(uv, 0.001, 0.999)).rgb;
    col += bloom * u_bloom_amt;

    // 4b. GPU-Accelerated Radial Anime Speedlines (zero CPU overhead on RTX 4060!)
    if (u_speedlines > 0.01) {
        vec2 sc = (v_uv - vec2(0.5, 0.48)) * vec2(1.0, 1.7777);
        float r_s = length(sc);
        float ang_s = atan(sc.y, sc.x);
        float rays = pow(abs(sin(ang_s * 34.0 + floor(u_time * 24.0) * 1.7)), 14.0);
        float mask_s = smoothstep(0.28, 0.72, r_s);
        col = mix(col, u_speed_col, clamp(rays * mask_s * u_speedlines * 0.65, 0.0, 0.65));
    }

    // 5. Cinematic Anime Color Grading (rich warm punch -> electrified cool UI contrast)
    if (u_ui_grade > 0.01) {
        vec3 cooled = vec3(col.r * 0.94, col.g * 1.01, min(1.0, col.b * 1.08));
        col = mix(col, cooled, u_ui_grade * 0.52);
        vec3 scurve = col * col * (3.0 - 2.0 * col);
        col = mix(col, scurve, 0.18 * u_ui_grade);
    } else {
        // Gentle filmic contrast polish on normal daylight scenes
        vec3 scurve = col * col * (3.0 - 2.0 * col);
        col = mix(col, scurve, 0.08);
    }

    // 6. High-Contrast Sakuga B&W Impact Frame Shader
    if (u_bnw > 0.5) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float bw = step(0.45, lum);
        if (u_bnw_inv > 0.5) bw = 1.0 - bw;
        col = mix(vec3(0.02, 0.03, 0.10), vec3(0.90, 0.99, 1.0), bw);
    }

    // 7. Flash burst & subtle cinematic vignette
    col = mix(col, vec3(0.96, 0.99, 1.0), clamp(u_flash, 0.0, 1.0));
    float vig = 1.0 - dot(v_uv - 0.5, v_uv - 0.5) * (0.22 + 0.24 * u_ui_grade);
    col *= clamp(vig, 0.58, 1.0);

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
"""


class GLCompositorV5:
    """Headless ModernGL RTX 4060 compositor operating directly on 720x1280 BGRA Skia frames."""

    def __init__(self, width: int = 720, height: int = 1280) -> None:
        self.w = width
        self.h = height
        self.ctx = moderngl.create_context(standalone=True)
        self.bw = max(64, width // 4)
        self.bh = max(64, height // 4)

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
        self.prog_compose = self.ctx.program(vertex_shader=_VERT_QUAD, fragment_shader=_FRAG_COMPOSE_V5)

        self.vao_bright = self.ctx.simple_vertex_array(self.prog_bright, self.vbo, "in_pos")
        self.vao_blur = self.ctx.simple_vertex_array(self.prog_blur, self.vbo, "in_pos")
        self.vao_compose = self.ctx.simple_vertex_array(self.prog_compose, self.vbo, "in_pos")

    def process_bgra(
        self,
        bgra_bytes: bytes,
        t_s: float,
        bloom_amt: float = 0.42,
        bloom_thresh: float = 0.68,
        distort: float = 0.0,
        distort_center: Tuple[float, float] = (0.5, 0.55),
        blur_vec: Tuple[float, float] = (0.0, 0.0),
        radial_blur: float = 0.0,
        chroma: float = 0.0,
        dof: float = 0.0,
        bnw: bool = False,
        bnw_inv: bool = False,
        flash: float = 0.0,
        ui_grade: float = 0.0,
        speedlines: float = 0.0,
        speed_col: Tuple[float, float, float] = (1.0, 0.88, 0.35),
    ) -> bytes:
        """Processes raw BGRA Skia bytes through GPU shaders and returns BGRA bytes for FFmpeg."""
        with PROFILER.track("vfx.gpu_compositor_v5"):
            arr = np.frombuffer(bgra_bytes, dtype=np.uint8).reshape((self.h, self.w, 4))
            # Convert BGRA -> RGBA for shader
            rgba = arr[:, :, [2, 1, 0, 3]]
            self.tex_in.write(np.ascontiguousarray(rgba))

            # 1. Bright-pass extraction
            self.fbo_b1.use()
            self.ctx.viewport = (0, 0, self.bw, self.bh)
            self.tex_in.use(0)
            self.prog_bright["u_tex"] = 0
            self.prog_bright["u_thresh"] = float(bloom_thresh)
            self.vao_bright.render(moderngl.TRIANGLES)

            # 2. Separable Gaussian blur (2 iterations)
            for _ in range(2):
                self.fbo_b2.use()
                self.tex_b1.use(0)
                self.prog_blur["u_tex"] = 0
                self.prog_blur["u_step"] = (1.65 / self.bw, 0.0)
                self.vao_blur.render(moderngl.TRIANGLES)

                self.fbo_b1.use()
                self.tex_b2.use(0)
                self.prog_blur["u_tex"] = 0
                self.prog_blur["u_step"] = (0.0, 1.65 / self.bh)
                self.vao_blur.render(moderngl.TRIANGLES)

            # 3. Full compositing pass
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
            p["u_dof"] = float(dof)
            p["u_bnw"] = 1.0 if bnw else 0.0
            p["u_bnw_inv"] = 1.0 if bnw_inv else 0.0
            p["u_flash"] = float(flash)
            p["u_ui_grade"] = float(ui_grade)
            p["u_speedlines"] = float(speedlines)
            p["u_speed_col"] = (float(speed_col[0]), float(speed_col[1]), float(speed_col[2]))
            self.vao_compose.render(moderngl.TRIANGLES)

            raw = self.fbo_out.read(components=4, dtype="f1")
            out_rgba = np.frombuffer(raw, dtype=np.uint8).reshape((self.h, self.w, 4))
            # Convert RGBA back to BGRA for FFmpeg -pix_fmt bgra
            return np.ascontiguousarray(out_rgba[:, :, [2, 1, 0, 3]]).tobytes()

    def release(self) -> None:
        self.ctx.release()
