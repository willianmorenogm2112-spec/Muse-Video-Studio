/* camera_rig.js — <CameraRig> 2.5D Studio V2 com Paralaxe em 4 Camadas, DoF, Trauma Shake e Transições Motivadas.
 * Expõe window.CameraRig (compatível com CommonJS).
 * Depende de: motion.js (M) e draw.js (D).
 */
(function (root) {
  'use strict';
  const M = root.M || require('./motion.js');
  const D = root.D || require('./draw.js');

  const PRESETS = Object.freeze({
    wide:            { zoom: 1.03, dofBlur: 0.0, fgBlur: 0.0, rot: 0.0 },
    medium:          { zoom: 1.16, dofBlur: 0.0, fgBlur: 0.0, rot: 0.0 },
    closeup:         { zoom: 1.42, dofBlur: 2.6, fgBlur: 0.0, rot: 0.0 },
    extremeCloseup:  { zoom: 1.82, dofBlur: 4.5, fgBlur: 0.0, rot: 0.0 },
    dutchPanic:      { zoom: 1.28, dofBlur: 1.5, fgBlur: 0.0, rot: 0.0785 }, // ~4.5° dentro da faixa 3°–6°
    // Studio V3 (Híbrida) — Presets ultra-expressivos estilo V1
    comicSnap:       { zoom: 1.92, dofBlur: 5.0, fgBlur: 3.4, rot: 0.042 },
    megaCloseCareta: { zoom: 2.22, dofBlur: 6.2, fgBlur: 4.2, rot: -0.052 },
    lowHero:         { zoom: 1.22, dofBlur: 1.4, fgBlur: 1.6, rot: -0.032 },
    whipDutch:       { zoom: 1.46, dofBlur: 3.2, fgBlur: 2.8, rot: 0.102 },
    comedyPop:       { zoom: 1.58, dofBlur: 3.4, fgBlur: 1.4, rot: -0.028 }
  });

  const blurBuffers = {
    sky: { full: null, tiny: null },
    dof: { full: null, tiny: null },
    fg:  { full: null, tiny: null },
    bt:  { full: null, tiny: null }
  };

  function getBlurPair(slot) {
    if (typeof document === 'undefined') return null;
    if (!blurBuffers[slot]) blurBuffers[slot] = { full: null, tiny: null };
    return blurBuffers[slot];
  }

  function ensureOffscreen(w, h, slot = 'bt') {
    const pair = getBlurPair(slot);
    if (!pair) return null;
    if (!pair.full) pair.full = document.createElement('canvas');
    if (pair.full.width !== w || pair.full.height !== h) {
      pair.full.width = w;
      pair.full.height = h;
    }
    return pair.full;
  }

  function applyBlurryLayer(g, W, H, cam, factor, blurAmt, slot, drawFn) {
    const amt = M.clamp(blurAmt || 0, 0, 8);
    if (amt <= 0.25 || typeof document === 'undefined') {
      g.save();
      D.cam(g, W, H, {
        x: W * 0.5 + (cam.x - W * 0.5) * factor,
        y: H * 0.5 + (cam.y - H * 0.5) * factor,
        zoom: 1 + (cam.zoom - 1) * factor,
        rot: cam.rot * factor
      });
      drawFn(g, cam);
      g.restore();
      return;
    }
    // Downsample/upsample bilinear determinístico em buffers dedicados (zero vazamento entre frames/camadas)
    const pair = getBlurPair(slot);
    const full = ensureOffscreen(W, H, slot);
    const fg = full.getContext('2d');
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.clearRect(0, 0, W, H);
    fg.save();
    D.cam(fg, W, H, {
      x: W * 0.5 + (cam.x - W * 0.5) * factor,
      y: H * 0.5 + (cam.y - H * 0.5) * factor,
      zoom: 1 + (cam.zoom - 1) * factor,
      rot: cam.rot * factor
    });
    drawFn(fg, cam);
    fg.restore();

    const kScale = M.clamp(1 / (1 + amt * 0.95), 0.14, 0.55);
    const tw = Math.max(64, Math.round(W * kScale));
    const th = Math.max(64, Math.round(H * kScale));
    if (!pair.tiny) pair.tiny = document.createElement('canvas');
    if (pair.tiny.width !== tw || pair.tiny.height !== th) {
      pair.tiny.width = tw;
      pair.tiny.height = th;
    }
    const tg = pair.tiny.getContext('2d');
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.imageSmoothingEnabled = true;
    tg.imageSmoothingQuality = 'high';
    tg.clearRect(0, 0, tw, th);
    tg.drawImage(pair.full, 0, 0, tw, th);

    g.save();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(pair.tiny, 0, 0, W, H);
    g.restore();
  }

  function evalCameraCore(t, dur, spec, W, H) {
    const kfs = Array.isArray(spec.keyframes) && spec.keyframes.length ? spec.keyframes : null;
    let zoom, tx, ty, rot, dofBlur, fgBlur;

    if (kfs) {
      const p0 = CameraRig.resolvePreset(kfs[0][1].preset);
      zoom = kfs[0][1].zoom ?? p0.zoom;
      tx = kfs[0][1].x ?? W * 0.48;
      ty = kfs[0][1].y ?? H * 0.48;
      rot = kfs[0][1].rot ?? p0.rot;
      dofBlur = kfs[0][1].dofBlur ?? p0.dofBlur;
      fgBlur = kfs[0][1].fgBlur ?? (p0.fgBlur || 0);

      let prevZ = zoom, prevX = tx, prevY = ty, prevR = rot, prevB = dofBlur, prevFgB = fgBlur;
      for (let i = 1; i < kfs.length; i++) {
        const kt = kfs[i][0];
        const kf = kfs[i][1] || {};
        const pk = CameraRig.resolvePreset(kf.preset);
        const nz = kf.zoom ?? (kf.preset ? pk.zoom : prevZ);
        const nx = kf.x ?? prevX;
        const ny = kf.y ?? prevY;
        const nr = kf.rot ?? (kf.preset ? pk.rot : prevR);
        const nb = kf.dofBlur ?? (kf.preset ? pk.dofBlur : prevB);
        const nfg = kf.fgBlur ?? (kf.preset ? (pk.fgBlur || 0) : prevFgB);

        const dt = t - kt;
        const k = dt > 0 ? M.spring(dt, kf.stiffness ?? spec.stiffness ?? 150, kf.damping ?? spec.damping ?? 15, kf.mass ?? spec.mass ?? 1.1) : 0;
        zoom += (nz - prevZ) * k;
        tx += (nx - prevX) * k;
        ty += (ny - prevY) * k;
        rot += (nr - prevR) * k;
        dofBlur += (nb - prevB) * k;
        fgBlur += (nfg - prevFgB) * k;
        prevZ = nz; prevX = nx; prevY = ny; prevR = nr; prevB = nb; prevFgB = nfg;
      }
    } else {
      const pr = CameraRig.resolvePreset(spec.preset || 'medium');
      const p = M.clamp(dur > 0 ? t / dur : 0);
      const driftZ = spec.zoomDrift ?? 0.04;
      zoom = M.lerp(spec.zoomFrom ?? pr.zoom, spec.zoomTo ?? (pr.zoom + driftZ), M.ease.inOutCubic(p));
      tx = spec.x ?? W * 0.48;
      ty = spec.y ?? H * 0.48;
      rot = spec.rot ?? pr.rot;
      dofBlur = spec.dofBlur ?? pr.dofBlur;
      fgBlur = spec.fgBlur ?? (pr.fgBlur || 0);
      if ((spec.preset || '') === 'dutchPanic' && spec.rot == null) {
        const sign = (spec.tiltSign ?? 1) >= 0 ? 1 : -1;
        rot = sign * (0.072 + Math.sin(t * 2.2) * 0.016); // 3.2°..5.0°
      }
    }

    // Dolly Arc 2.5D orbital suave para revelar paralaxe real entre todas as 5 camadas
    if (spec.dollyArc && typeof spec.dollyArc === 'object') {
      const da = spec.dollyArc;
      const dp = M.ease.inOutCubic(M.clamp((da.dur ?? dur) > 0 ? (t - (da.t0 ?? 0)) / (da.dur ?? dur) : 0));
      tx = M.lerp(da.fromX ?? tx, da.toX ?? tx, dp);
      ty = M.lerp(da.fromY ?? ty, da.toY ?? ty, dp) + Math.sin(dp * Math.PI) * (da.arcY ?? -24);
      zoom = M.lerp(da.fromZoom ?? zoom, da.toZoom ?? zoom, dp);
      rot = M.lerp(da.rotFrom ?? rot, da.rotTo ?? rot, dp);
    }

    // Crash-Zoom ultra-expressivo V1 (antecipação + mola rápida + hitstop no impacto + trauma shake)
    let czTrauma = 0;
    let czTraumaStart = 0;
    let czShakeOpts = {};
    if (spec.crashZoom && typeof spec.crashZoom === 'object') {
      const cz = spec.crashZoom;
      const tHit = cz.tHit ?? 0;
      const antDur = cz.antDur ?? 0.08;
      const actDur = cz.actDur ?? 0.14;
      const hitstop = cz.hitstop ?? 0.05;
      const peakAt = tHit + actDur * 0.55;
      const tEff = (hitstop > 0 && t >= peakAt && t < peakAt + hitstop)
        ? peakAt
        : (t >= peakAt + hitstop ? t - hitstop : t);
      const kCz = M.anticipation(tEff, tHit, antDur, actDur, cz.recoil ?? 0.08, cz.mass ?? 0.9);
      const kClamp = M.clamp(kCz, -0.15, 1.18);
      zoom = M.lerp(cz.fromZoom ?? zoom, cz.toZoom ?? Math.max(zoom, 1.92), kClamp);
      const focusBlend = M.clamp(kCz, 0, 1);
      if (cz.fx != null) tx = M.lerp(tx, cz.fx, focusBlend);
      if (cz.fy != null) ty = M.lerp(ty, cz.fy, focusBlend);
      rot += M.impulse(tEff, tHit, 0.02, 11) * (cz.rotPunch ?? 0.045);
      if ((cz.shake ?? 26) > 0 && t >= tHit) {
        czTrauma = cz.trauma ?? M.clamp((cz.shake ?? 26) / 36, 0.35, 0.95);
        czTraumaStart = tHit;
        czShakeOpts = { maxX: cz.shake ?? 26, maxY: Math.round((cz.shake ?? 26) * 0.78), maxRot: cz.shakeRot ?? 0.048 };
      }
    }

    // Rack Focus dinâmico entre primeiro plano (fgProps) e fundo (bgFar)
    if (spec.rackFocus && typeof spec.rackFocus === 'object') {
      const rf = spec.rackFocus;
      const rDur = Math.max(0.06, rf.dur ?? 0.35);
      const rp = M.ease.inOutCubic(M.clamp((t - (rf.tHit ?? 0)) / rDur));
      if (rf.fromBgBlur != null || rf.toBgBlur != null) {
        dofBlur = M.lerp(rf.fromBgBlur ?? dofBlur, rf.toBgBlur ?? dofBlur, rp);
      }
      if (rf.fromFgBlur != null || rf.toFgBlur != null) {
        fgBlur = M.lerp(rf.fromFgBlur ?? fgBlur, rf.toFgBlur ?? fgBlur, rp);
      }
    }

    // Punch elástico na entrada de cena V8 (cutEntryPunch)
    if (spec.cutEntryPunch && t >= 0 && t < 0.25) {
      const punchAmt = typeof spec.cutEntryPunch === 'number' ? spec.cutEntryPunch : 0.08;
      zoom += M.impulse(t, 0, 0.02, 14) * punchAmt;
    }

    // Respiração orgânica contínua de câmera portátil
    const handAmp = spec.handheld ?? 6.5;
    const hx = M.noise(t * 0.78, 17) * handAmp;
    const hy = M.noise(t * 0.66, 53) * (handAmp * 0.75);
    const hr = M.noise(t * 0.52, 89) * 0.006;

    // Trauma shake procedural exponencial
    let sh = { x: 0, y: 0, rot: 0, trauma: 0 };
    const reqTrauma = Math.max(spec.trauma || 0, czTrauma);
    if (reqTrauma > 0.01) {
      const useCzStart = czTrauma >= (spec.trauma || 0) && czTrauma > 0;
      sh = M.traumaShake(t, useCzStart ? czTraumaStart : (spec.traumaStart ?? 0), reqTrauma, {
        decay: spec.traumaDecay ?? 3.4,
        maxX: spec.shakeX ?? czShakeOpts.maxX ?? 26,
        maxY: spec.shakeY ?? czShakeOpts.maxY ?? 20,
        maxRot: spec.shakeRot ?? czShakeOpts.maxRot ?? 0.045,
        seed: spec.seed ?? 37
      });
    }

    // Beat Pop cômico opcional: micro-pulsos elásticos sincronizados em batidas/piadas
    if (spec.beatPop && Array.isArray(spec.beatPop.times)) {
      const bpStr = spec.beatPop.strength ?? 0.14;
      for (const bt of spec.beatPop.times) {
        zoom += M.impulse(t, bt, 0.025, spec.beatPop.decay ?? 11) * bpStr;
      }
    }

    const finalZoom = Math.max(1.0, zoom);
    const finalRot = rot + hr + sh.rot;
    const halfW = (W * 0.5) / finalZoom;
    const halfH = (H * 0.5) / finalZoom;
    const rotHalfW = halfW * Math.abs(Math.cos(finalRot)) + halfH * Math.abs(Math.sin(finalRot));
    const rotHalfH = halfW * Math.abs(Math.sin(finalRot)) + halfH * Math.abs(Math.cos(finalRot));
    const safeX = Math.max(0, (W * 0.5 + 260) - rotHalfW);
    const safeY = Math.max(0, (H * 0.5 + 260) - rotHalfH);
    const finalX = M.clamp(tx + hx + sh.x, W * 0.5 - safeX, W * 0.5 + safeX);
    const finalY = M.clamp(ty + hy + sh.y, H * 0.5 - safeY, H * 0.5 + safeY);

    return {
      x: finalX,
      y: finalY,
      zoom: finalZoom,
      rot: finalRot,
      dofBlur: spec.dofBlur != null && !spec.rackFocus ? spec.dofBlur : M.clamp(dofBlur, 0, 8),
      fgBlur: spec.fgBlur != null && !spec.rackFocus ? spec.fgBlur : M.clamp(fgBlur, 0, 8),
      panNormX: M.clamp((finalX - W * 0.5) / Math.max(1, W * 0.5), -1, 1),
      trauma: sh.trauma
    };
  }

  const CameraRig = {
    PRESETS,

    resolvePreset(name) {
      return PRESETS[name] || PRESETS.medium;
    },

    // Avalia estado físico da câmera + velocidade óptica determinística para Motion Blur WebGL2 (V8)
    evaluate(t, dur = 3.0, spec = {}, W = 1080, H = 1920) {
      const cur = evalCameraCore(t, dur, spec, W, H);
      const dtVel = 1 / 30;
      const prev = evalCameraCore(Math.max(0, t - dtVel), dur, spec, W, H);
      const vx = (cur.x - prev.x) / Math.max(1, W);
      const vy = (cur.y - prev.y) / Math.max(1, H);
      const vz = cur.zoom - prev.zoom;
      cur.blurX = M.clamp(-vx * 0.32, -0.016, 0.016);
      cur.blurY = M.clamp(-vy * 0.32, -0.016, 0.016);
      cur.radialBlur = M.clamp(Math.abs(vz) * 0.11, 0, 0.028);
      return cur;
    },

    // Renderiza 4 camadas (V2), 5 camadas 2.5D (V3) ou Stage3D Toon WebGL2 + Atores 2.5D (V4 Ultra):
    // [stage3d] -> bgSky (0.12x) -> bgFar (0.35x/0.30x + DoF) -> bgMid (0.72x/0.70x) -> actors (1.0x) -> fgProps (1.42x + bokeh DoF) & foregroundFX (1.32x/1.30x)
    render(g, W, H, cam, layers = {}) {
      const c = cam || CameraRig.evaluate(0, 1, {}, W, H);
      if (root.__CAM_FX) {
        const fx = root.__CAM_FX;
        if (Math.hypot(c.blurX || 0, c.blurY || 0) > Math.hypot(fx.dirBlurX, fx.dirBlurY)) {
          fx.dirBlurX = c.blurX || 0;
          fx.dirBlurY = c.blurY || 0;
        }
        fx.radialBlur = Math.max(fx.radialBlur, c.radialBlur || 0);
        fx.chroma = Math.max(fx.chroma, (c.trauma || 0) * 0.011);
      }
      const is5Layer = typeof layers.bgSky === 'function' || typeof layers.fgProps === 'function';
      if (layers.stage3d && root.Stage3D) {
        const s3 = typeof layers.stage3d === 'function' ? layers.stage3d(c) : layers.stage3d;
        if (s3) {
          const st = (root.__QA_TELEMETRY__ && root.__QA_TELEMETRY__.stageScale) || 1;
          root.Stage3D.render(g, W, H, s3.t ?? 0, Object.assign({ cam2d: c, stageScale: st }, s3));
        }
      }
      const applyLayer = (factor, fn) => {
        if (typeof fn !== 'function') return;
        g.save();
        D.cam(g, W, H, {
          x: W * 0.5 + (c.x - W * 0.5) * factor,
          y: H * 0.5 + (c.y - H * 0.5) * factor,
          zoom: 1 + (c.zoom - 1) * factor,
          rot: c.rot * factor
        });
        fn(g, c);
        g.restore();
      };

      if (typeof layers.bgSky === 'function') {
        const skyBlur = (c.dofBlur || 0) > 1.0 ? (c.dofBlur * 0.65) : 0;
        applyBlurryLayer(g, W, H, c, 0.12, skyBlur, 'sky', layers.bgSky);
      }
      if (typeof layers.bgFar === 'function') {
        const farFactor = is5Layer ? 0.35 : 0.30;
        applyBlurryLayer(g, W, H, c, farFactor, c.dofBlur || 0, 'dof', layers.bgFar);
      }
      if (typeof layers.aerialHaze === 'function') {
        applyLayer(is5Layer ? 0.52 : 0.50, layers.aerialHaze);
      }
      applyLayer(is5Layer ? 0.72 : 0.70, layers.bgMid);
      applyLayer(1.00, layers.actors);
      if (typeof layers.fgProps === 'function') {
        applyBlurryLayer(g, W, H, c, 1.42, c.fgBlur || 0, 'fg', layers.fgProps);
      }
      applyLayer(is5Layer ? 1.32 : 1.30, layers.foregroundFX);
      return c;
    },

    transitions: {
      // Mergulho exponencial orgânico (para entrar em corpo/cérebro)
      ZoomDiveTransition(g, W, H, T, tCut, opts = {}) {
        const pre = opts.preDur ?? 0.26;
        const post = opts.postDur ?? 0.20;
        const dt = T - tCut;
        if (dt < -pre || dt > post) return 0;
        const p = dt < 0 ? 1 - Math.abs(dt) / pre : 1 - dt / post;
        const e = M.ease.inOutCubic(M.clamp(p));
        const fx = opts.fx ?? W * 0.48;
        const fy = opts.fy ?? H * 0.48;
        const col = opts.color || '#22d3ee';

        g.save();
        const gr = g.createRadialGradient(fx, fy, 40 * (1 - e), fx, fy, Math.hypot(W, H) * 0.62);
        gr.addColorStop(0, M.rgba('#ffffff', e * 0.28));
        gr.addColorStop(0.38, M.rgba(col, e * 0.22));
        gr.addColorStop(1, `rgba(11, 15, 38, ${e * 0.88})`);
        g.fillStyle = gr;
        g.fillRect(-100, -100, W + 200, H + 200);

        // Anéis de profundidade expansivos (orgânicos)
        for (let i = 0; i < 4; i++) {
          const rp = ((1 - e) * 0.6 + i * 0.25) % 1;
          const r = 90 + rp * Math.max(W, H) * 0.72;
          g.strokeStyle = M.rgba(col, (1 - rp) * e * 0.55);
          g.lineWidth = 10 * (1 - rp) + 2;
          g.beginPath();
          g.arc(fx, fy, r, 0, M.TAU);
          g.stroke();
        }
        g.restore();
        return e;
      },

      // Whip-Pan com motion blur direcional em gradiente
      WhipPanTransition(g, W, H, T, tCut, opts = {}) {
        const half = (opts.dur ?? 0.24) * 0.5;
        const dt = T - tCut;
        if (Math.abs(dt) > half) return 0;
        const intensity = Math.sin((1 - Math.abs(dt) / half) * Math.PI * 0.5);
        const dir = opts.dir || 'left';
        const isVert = dir === 'up' || dir === 'down';
        const col = opts.color || '#bae6fd';

        g.save();
        g.globalAlpha = intensity * 0.58;
        const bands = 10;
        for (let i = 0; i < bands; i++) {
          const u = (i + 0.5) / bands;
          const wBand = (isVert ? W : H) / bands * 0.55;
          const shift = Math.sin(i * 1.9 + dt * 28) * 120;
          if (!isVert) {
            const yy = u * H;
            const gr = g.createLinearGradient(0, yy, W, yy);
            gr.addColorStop(0, M.rgba(col, 0));
            gr.addColorStop(0.5, M.rgba(col, 0.55));
            gr.addColorStop(1, M.rgba('#ffffff', 0));
            g.fillStyle = gr;
            g.fillRect(-160 + shift, yy - wBand * 0.5, W + 320, wBand);
          } else {
            const xx = u * W;
            const gr = g.createLinearGradient(xx, 0, xx, H);
            gr.addColorStop(0, M.rgba(col, 0));
            gr.addColorStop(0.5, M.rgba(col, 0.55));
            gr.addColorStop(1, M.rgba('#ffffff', 0));
            g.fillStyle = gr;
            g.fillRect(xx - wBand * 0.5, -160 + shift, wBand, H + 320);
          }
        }
        g.restore();
        return intensity;
      },

      // Íris orgânica com aro luminoso guiando o olhar para o próximo foco
      IrisReveal(g, W, H, T, tCut, opts = {}) {
        const pre = opts.preDur ?? 0.20;
        const post = opts.postDur ?? 0.24;
        const dt = T - tCut;
        if (dt < -pre || dt > post) return 0;
        const maxR = Math.hypot(W, H) * 0.68;
        const k = dt < 0
          ? 1 - M.ease.inCubic(1 + dt / pre)
          : M.spring(dt, 180, 14, 1.0);
        const r = Math.max(24, maxR * M.clamp(k, 0.02, 1.1));
        if (r >= maxR * 0.99) return 0;

        const fx = opts.fx ?? W * 0.48;
        const fy = opts.fy ?? H * 0.48;
        g.save();
        g.fillStyle = opts.bg || '#090d1e';
        g.beginPath();
        g.rect(-100, -100, W + 200, H + 200);
        g.arc(fx, fy, r, 0, M.TAU, true);
        g.fill();
        g.strokeStyle = opts.ringColor || '#38bdf8';
        g.lineWidth = 8;
        g.beginPath();
        g.arc(fx, fy, r, 0, M.TAU);
        g.stroke();
        g.restore();
        return 1 - M.clamp(k);
      }
    },

    // Câmera Lenta Analítica Studio V2 ("Freeze & Bullet-Time": congela o mundo dessaturado enquanto a Lua analisa em 60fps vivo)
    bulletTime(g, W, H, T, tFreezeStart, tFreezeEnd, opts = {}) {
      const enterDur = opts.enterDur ?? 0.14;
      const releaseDur = opts.releaseDur ?? 0.20;
      const slowFactor = opts.slowFactor ?? 0.035; // 3.5% bullet-time (quase estático, partículas suspensas no ar)

      if (T < tFreezeStart || T > tFreezeEnd + releaseDur) {
        if (typeof opts.drawWorld === 'function') {
          opts.drawWorld(g, T, { frozen: false, blend: 0 });
        }
        return { active: false, blend: 0, tWorld: T };
      }

      const inRelease = T > tFreezeEnd;
      const blend = !inRelease
        ? M.ease.outCubic(M.clamp((T - tFreezeStart) / Math.max(0.02, enterDur)))
        : 1 - M.ease.inOutCubic(M.clamp((T - tFreezeEnd) / Math.max(0.02, releaseDur)));
      const tFrozen = tFreezeStart + (Math.min(T, tFreezeEnd) - tFreezeStart) * slowFactor
        + (inRelease ? (T - tFreezeEnd) : 0);

      // Renderiza o mundo congelado/bullet-time (em canvas offscreen para aplicar filtro analítico azulado/dessaturado)
      const off = ensureOffscreen(W, H);
      if (off && typeof opts.drawWorld === 'function') {
        const og = off.getContext('2d');
        og.setTransform(1, 0, 0, 1, 0, 0);
        og.clearRect(0, 0, W, H);
        og.save();
        opts.drawWorld(og, tFrozen, { frozen: true, blend });
        og.restore();

        g.save();
        // Leve punch de escala na entrada/saída do bullet-time
        const zPunch = 1 + 0.035 * Math.sin(blend * Math.PI * 0.5);
        const fx = opts.focusX ?? W * 0.42;
        const fy = opts.focusY ?? H * 0.50;
        g.translate(fx, fy);
        g.scale(zPunch, zPunch);
        g.translate(-fx, -fy);
        g.drawImage(off, 0, 0, W, H);

        // Dessaturação fria + escurecimento radial fora do ponto focal
        g.globalCompositeOperation = 'saturation';
        g.fillStyle = `rgba(128, 128, 128, ${(opts.desat ?? 0.72) * blend})`;
        g.fillRect(-60, -60, W + 120, H + 120);
        g.globalCompositeOperation = 'source-over';

        const spotR = opts.spotRadius ?? Math.min(W, H) * 0.44;
        const gr = g.createRadialGradient(fx, fy, spotR * 0.25, fx, fy, Math.hypot(W, H) * 0.65);
        gr.addColorStop(0, `rgba(11, 18, 42, ${0.12 * blend})`);
        gr.addColorStop(0.55, `rgba(9, 14, 34, ${(opts.dimAlpha ?? 0.52) * blend})`);
        gr.addColorStop(1, `rgba(6, 9, 24, ${(opts.edgeAlpha ?? 0.78) * blend})`);
        g.fillStyle = gr;
        g.fillRect(-60, -60, W + 120, H + 120);

        // Ondas concêntricas sutis de tempo suspenso ao redor do alvo congelado
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const rp = ((T - tFreezeStart) * 0.45 + rIdx * 0.5) % 1;
          const rr = spotR * (0.42 + rp * 0.68);
          g.strokeStyle = M.rgba(opts.ringColor || '#38bdf8', (1 - rp) * 0.34 * blend);
          g.lineWidth = 3.5;
          g.beginPath();
          g.arc(fx, fy, rr, 0, M.TAU);
          g.stroke();
        }
        g.restore();
      } else if (typeof opts.drawWorld === 'function') {
        opts.drawWorld(g, tFrozen, { frozen: true, blend });
      }

      // Analista (Lua + callout) em cores vivas a 60fps por cima do mundo congelado
      if (typeof opts.drawAnalyst === 'function' && blend > 0.02) {
        g.save();
        g.globalAlpha = M.clamp(blend * 1.15, 0, 1);
        opts.drawAnalyst(g, T, blend);
        g.restore();
      }

      return { active: true, blend, tWorld: tFrozen };
    },

    // Integra Film.cut + SFX automático sincronizado com a transição escolhida
    cueTransition(Film, tCut, kind = 'whip', opts = {}) {
      if (!Film) return;
      Film.cut(tCut);
      if (kind === 'dive' || kind === 'ZoomDiveTransition') {
        Film.cue(Math.max(0.01, tCut - (opts.preLap ?? 0.14)), opts.sfx || 'zoom_tunnel', { gain: opts.gain ?? 0.92, pan: opts.pan || 0 });
      } else if (kind === 'bullet_in' || kind === 'freeze') {
        Film.cue(Math.max(0.01, tCut - 0.03), opts.sfx || 'record_scratch', { gain: opts.gain ?? 0.90, pan: opts.pan || 0 });
        Film.cue(Math.max(0.01, tCut), 'sub_drop_bed', { gain: 0.72 });
      } else if (kind === 'bullet_out' || kind === 'unfreeze') {
        Film.cue(Math.max(0.01, tCut - 0.06), opts.sfx || 'whoosh', { gain: opts.gain ?? 0.88, pan: opts.pan || 0 });
        Film.cue(Math.max(0.01, tCut), 'thump', { gain: 0.85 });
      } else if (kind === 'iris' || kind === 'IrisReveal') {
        Film.cue(Math.max(0.01, tCut - (opts.preLap ?? 0.06)), opts.sfx || 'swish', { gain: opts.gain ?? 0.85, pan: opts.pan || 0 });
      } else {
        Film.cue(Math.max(0.01, tCut - (opts.preLap ?? 0.08)), opts.sfx || 'whoosh', { gain: opts.gain ?? 0.88, pan: opts.pan || 0 });
      }
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CameraRig;
  root.CameraRig = CameraRig;
})(typeof globalThis !== 'undefined' ? globalThis : this);
