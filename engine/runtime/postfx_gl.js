/* postfx_gl.js — Compositor GLSL WebGL2 Determinístico (Bloom HDR, Motion Blur, Aberração Cromática & Impact Frame).
 * Expõe window.PostFXGL. Aplica shader único no canvas do mundo antes das legendas/HUD para máxima nitidez.
 */
(function (root) {
  'use strict';

  const VS_SRC = `#version 300 es
  in vec2 a_pos;
  out vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }`;

  const FS_SRC = `#version 300 es
  precision highp float;
  uniform sampler2D u_tex;
  uniform vec2 u_res;
  uniform float u_bloom;
  uniform float u_chroma;
  uniform float u_radialBlur;
  uniform vec2 u_dirBlur;
  uniform float u_edgeDof;
  uniform float u_impact;
  uniform float u_vignette;
  in vec2 v_uv;
  out vec4 outColor;

  vec3 sampleSoft(vec2 uv) {
    return texture(u_tex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
  }

  void main() {
    vec2 px = 1.0 / u_res;
    vec2 centerVec = v_uv - vec2(0.5, 0.48);
    float distC = length(centerVec);

    // 1. Motion Blur (Direcional + Radial de CrashZoom / Dive)
    vec3 col = vec3(0.0);
    vec2 blurVec = u_dirBlur + centerVec * u_radialBlur;
    float blurMag = length(blurVec);
    if (blurMag > 0.0005) {
      const int TAPS = 5;
      for (int i = -2; i <= 2; i++) {
        float fi = float(i) / 2.0;
        col += sampleSoft(v_uv + blurVec * fi);
      }
      col /= float(TAPS);
    } else {
      col = sampleSoft(v_uv);
    }

    // 2. Bokeh Dof Periférico sutil (lente cinematográfica fora da área central)
    if (u_edgeDof > 0.01 && distC > 0.34) {
      float dofAmt = smoothstep(0.34, 0.78, distC) * u_edgeDof * 3.2;
      vec3 b = vec3(0.0);
      b += sampleSoft(v_uv + vec2(dofAmt, 0.0) * px);
      b += sampleSoft(v_uv - vec2(dofAmt, 0.0) * px);
      b += sampleSoft(v_uv + vec2(0.0, dofAmt) * px);
      b += sampleSoft(v_uv - vec2(0.0, dofAmt) * px);
      col = mix(col, b * 0.25, 0.65);
    }

    // 3. Aberração Cromática em impacto / trauma
    if (u_chroma > 0.0002) {
      vec2 shift = normalize(centerVec + vec2(1e-5)) * u_chroma * distC * 1.4;
      float rC = sampleSoft(v_uv + shift).r;
      float bC = sampleSoft(v_uv - shift).b;
      col.r = mix(col.r, rC, 0.85);
      col.b = mix(col.b, bC, 0.85);
    }

    // 4. Bloom Seletivo HDR para neon, raios e gelo brilhante
    if (u_bloom > 0.01) {
      vec3 glow = vec3(0.0);
      float rad = 4.0;
      for (int ix = -1; ix <= 1; ix++) {
        for (int iy = -1; iy <= 1; iy++) {
          vec3 s = sampleSoft(v_uv + vec2(float(ix), float(iy)) * px * rad);
          float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
          glow += max(vec3(0.0), s - vec3(0.68)) * smoothstep(0.62, 0.96, l);
        }
      }
      col += (glow / 9.0) * u_bloom * 0.72;
    }

    // 5. Impact Frame (flash alto-contraste estilo anime nos picos exatos)
    if (u_impact > 0.01) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 hc = lum > 0.46 ? vec3(0.98, 0.99, 1.0) : vec3(0.04, 0.05, 0.12);
      col = mix(col, hc, clamp(u_impact, 0.0, 0.92));
    }

    // 6. Vinheta cinematográfica limpa
    if (u_vignette > 0.01) {
      float vig = smoothstep(0.45, 1.08, distC * 1.18);
      col *= 1.0 - vig * clamp(u_vignette, 0.0, 0.55);
    }

    outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  let gl = null;
  let glCanv = null;
  let prog = null;
  let tex = null;
  let locs = null;
  let curW = 0, curH = 0;

  function compileShader(gCtx, type, src) {
    const sh = gCtx.createShader(type);
    gCtx.shaderSource(sh, src);
    gCtx.compileShader(sh);
    if (!gCtx.getShaderParameter(sh, gCtx.COMPILE_STATUS)) {
      gCtx.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function ensureGL(W, H) {
    if (typeof document === 'undefined') return false;
    if (!gl) {
      glCanv = document.createElement('canvas');
      glCanv.width = W;
      glCanv.height = H;
      gl = glCanv.getContext('webgl2', { preserveDrawingBuffer: true, alpha: false, antialias: false });
      if (!gl) return false;
      const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC);
      if (!vs || !fs) { gl = null; return false; }
      prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      locs = {
        tex: gl.getUniformLocation(prog, 'u_tex'),
        res: gl.getUniformLocation(prog, 'u_res'),
        bloom: gl.getUniformLocation(prog, 'u_bloom'),
        chroma: gl.getUniformLocation(prog, 'u_chroma'),
        radialBlur: gl.getUniformLocation(prog, 'u_radialBlur'),
        dirBlur: gl.getUniformLocation(prog, 'u_dirBlur'),
        edgeDof: gl.getUniformLocation(prog, 'u_edgeDof'),
        impact: gl.getUniformLocation(prog, 'u_impact'),
        vignette: gl.getUniformLocation(prog, 'u_vignette')
      };
    }
    if (curW !== W || curH !== H) {
      curW = W;
      curH = H;
      glCanv.width = W;
      glCanv.height = H;
      gl.viewport(0, 0, W, H);
    }
    return true;
  }

  const PostFXGL = {
    isSupported() {
      return ensureGL(curW || 256, curH || 256);
    },

    apply(targetCtx, sourceCanvas, W, H, opts = {}) {
      if (!targetCtx || !sourceCanvas) return false;
      const rw = sourceCanvas.width || W;
      const rh = sourceCanvas.height || H;
      if (!ensureGL(rw, rh)) return false;

      gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      // Nota: texImage2D lê exatamente o buffer atual de #c antes das legendas
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);

      gl.uniform1i(locs.tex, 0);
      gl.uniform2f(locs.res, rw, rh);
      gl.uniform1f(locs.bloom, opts.bloom ?? 0.42);
      gl.uniform1f(locs.chroma, opts.chroma ?? 0.0);
      gl.uniform1f(locs.radialBlur, opts.radialBlur ?? 0.0);
      gl.uniform2f(locs.dirBlur, opts.dirBlurX ?? 0.0, opts.dirBlurY ?? 0.0);
      gl.uniform1f(locs.edgeDof, opts.edgeDof ?? 0.25);
      gl.uniform1f(locs.impact, opts.impact ?? 0.0);
      gl.uniform1f(locs.vignette, opts.vignette ?? 0.16);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      targetCtx.save();
      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.drawImage(glCanv, 0, 0, rw, rh);
      targetCtx.restore();
      return true;
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = PostFXGL;
  root.PostFXGL = PostFXGL;
})(typeof globalThis !== 'undefined' ? globalThis : this);
