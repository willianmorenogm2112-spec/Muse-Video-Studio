/* bugui_presets.js — Presets de Câmera Viva & Movimento Físico (window.BP).
 * Depende de: motion.js (M) e draw.js (D).
 * Garante Padrão V6 (câmera sempre viva, cortes motivados, zero holds, zero bordas pretas).
 */
(function (root) {
  'use strict';
  const M = root.M || require('./motion.js');
  const D = root.D || require('./draw.js');
  const BP = {};

  BP.cam = {
    // Transformação segura com target no centro + delta relativo + zoom mínimo seguro para overscan
    delta(g, W, H, opts = {}) {
      const zoom = opts.zoom == null ? 1 : opts.zoom;
      const dx = opts.dx || 0;
      const dy = opts.dy || 0;
      const rot = opts.rot || 0;
      D.cam(g, W, H, { zoom, x: W / 2 + dx, y: H / 2 + dy, rot });
    },

    // Câmera viva bi-harmônica (nunca estática por > 0.3s; deriva orgânica + zoom lento)
    live(g, W, H, t, dur, opts = {}) {
      const p = M.clamp(dur > 0 ? t / dur : 0);
      const z0 = opts.zoomFrom == null ? 1.01 : opts.zoomFrom;
      const z1 = opts.zoomTo == null ? 1.06 : opts.zoomTo;
      const baseZ = M.lerp(z0, z1, M.ease.inOutCubic(p));
      const ampX = opts.ampX == null ? 11 : opts.ampX;
      const ampY = opts.ampY == null ? 8 : opts.ampY;
      const dx = (Math.sin(t * 2.1) * 0.65 + Math.cos(t * 1.1) * 0.35) * ampX + (opts.dx || 0);
      const dy = (Math.cos(t * 1.8) * 0.65 + Math.sin(t * 0.9) * 0.35) * ampY + (opts.dy || 0);
      const zoom = baseZ + (opts.punch || 0);
      const fx = opts.fx != null ? opts.fx : W / 2;
      const fy = opts.fy != null ? opts.fy : H / 2;
      D.cam(g, W, H, { zoom, x: fx + dx, y: fy + dy, rot: opts.rot || 0 });
    },

    // Presets formais de Enquadramento V6/V9:
    // wide | medium | close_face | insert_object | low_angle | dutch | ecu_eyes | macro_prop | ots
    shot(g, W, H, type, focus = {}, t = 0, dur = 3.0) {
      const fx = focus.x != null ? focus.x : W / 2;
      const fy = focus.y != null ? focus.y : H / 2;
      const driftX = Math.sin(t * 2.2) * 8 + Math.cos(t * 1.1) * 4;
      const driftY = Math.cos(t * 1.9) * 6;
      const p = M.clamp(dur > 0 ? t / dur : 0);

      let zoom = 1.02, tx = W / 2, ty = H / 2, rot = 0;
      switch (type) {
        case 'wide':
          zoom = M.lerp(1.00, 1.04, p);
          tx = W / 2 + driftX;
          ty = H / 2 + driftY;
          break;
        case 'medium':
          zoom = M.lerp(1.12, 1.17, p);
          tx = M.lerp(W / 2, fx, 0.55) + driftX * 0.8;
          ty = M.lerp(H / 2, fy, 0.55) + driftY * 0.8;
          break;
        case 'close_face':
        case 'closeup':
          zoom = M.lerp(1.36, 1.44, M.ease.outCubic(p));
          tx = fx + driftX * 0.4;
          ty = fy + driftY * 0.4;
          break;
        case 'extremeCloseup':
        case 'ecu_eyes': {
          const sh = focus.trauma ? M.traumaShake(t, focus.traumaStart ?? 0, focus.trauma, { seed: 31 }) : (focus.shake ? M.shake(t, focus.shake, 34, 31) : { x: 0, y: 0, rot: 0 });
          zoom = M.lerp(focus.zoomFrom ?? 1.78, focus.zoomTo ?? 1.90, M.ease.outCubic(p));
          tx = fx + driftX * 0.2 + sh.x;
          ty = fy + driftY * 0.2 + sh.y;
          rot = (focus.rot ?? 0.014 * Math.sin(t * 2.6)) + (sh.rot || 0);
          break;
        }
        case 'macro_prop':
          zoom = M.lerp(focus.zoomFrom ?? 1.62, focus.zoomTo ?? 1.74, M.ease.outCubic(p));
          tx = fx + driftX * 0.22;
          ty = fy + driftY * 0.22;
          rot = focus.rot ?? -0.015;
          break;
        case 'ots':
          zoom = M.lerp(focus.zoomFrom ?? 1.16, focus.zoomTo ?? 1.25, p);
          tx = M.lerp(W / 2, fx, 0.6) + driftX * 0.65;
          ty = M.lerp(H / 2, fy, 0.6) + driftY * 0.65;
          rot = focus.rot ?? -0.018;
          break;
        case 'insert_object':
          zoom = M.lerp(1.48, 1.56, M.ease.outCubic(p));
          tx = fx + driftX * 0.25;
          ty = fy + driftY * 0.25;
          break;
        case 'low_angle':
          zoom = M.lerp(1.16, 1.22, p);
          tx = fx * 0.4 + W * 0.3 + driftX;
          ty = fy * 0.4 + H * 0.38;
          rot = -0.025;
          break;
        case 'dutchPanic':
        case 'dutch': {
          const sh = focus.trauma ? M.traumaShake(t, focus.traumaStart ?? 0, focus.trauma, { seed: 47 }) : { x: 0, y: 0, rot: 0 };
          zoom = M.lerp(focus.zoomFrom ?? 1.24, focus.zoomTo ?? 1.32, p);
          tx = fx + driftX * 0.5 + sh.x;
          ty = fy + driftY * 0.5 + sh.y;
          rot = ((focus.tiltSign ?? 1) >= 0 ? 1 : -1) * (0.072 + Math.sin(t * 2.1) * 0.018) + (sh.rot || 0);
          break;
        }
        case 'comedyPop': {
          const punch = M.impulse(t, 0, 0.025, 13) * 0.14;
          zoom = M.lerp(focus.zoomFrom ?? 1.18, focus.zoomTo ?? 1.28, M.ease.outCubic(p)) + punch;
          tx = fx + driftX * 0.6;
          ty = fy + driftY * 0.6;
          rot = Math.sin(t * 2.8) * 0.022;
          break;
        }
        case 'whipZoom': {
          const snap = M.ease.outBack(M.clamp(t / Math.min(0.28, Math.max(0.08, dur * 0.25))));
          zoom = M.lerp(focus.zoomFrom ?? 1.04, focus.zoomTo ?? 1.46, snap);
          tx = M.lerp(W * 0.5, fx, snap) + driftX * 0.35;
          ty = M.lerp(H * 0.5, fy, snap) + driftY * 0.35;
          rot = focus.rot ?? 0;
          break;
        }
        case 'hookFace': {
          // V9 Frame 0 Capa no Feed: rosto gigante imediato (33-45% altura) sem fade-in
          const snap = M.ease.outBack(M.clamp(t / 0.14));
          zoom = M.lerp(focus.zoomFrom ?? 2.32, focus.zoomTo ?? 2.14, snap) + Math.sin(t * 8) * 0.015;
          tx = fx + driftX * 0.18;
          ty = fy + driftY * 0.16;
          rot = focus.rot ?? (Math.sin(t * 3.1) * 0.016);
          break;
        }
      }
      // Limitar centro da câmera para nunca expor área fora do overscan (-300..W+300)
      const safeMarginX = Math.max(0, (W - W / zoom) * 0.5 + 220);
      const safeMarginY = Math.max(0, (H - H / zoom) * 0.5 + 220);
      tx = M.clamp(tx, W / 2 - safeMarginX, W / 2 + safeMarginX);
      ty = M.clamp(ty, H / 2 - safeMarginY, H / 2 + safeMarginY);
      D.cam(g, W, H, { zoom, x: tx, y: ty, rot });
    },

    // Presets Widescreen 16:9 V15 (1920x1080, floorY = 860):
    // wide_arena | two_shot | ots_lua | ots_bugui | close_bugui | macro_cutaway | split_showdown
    shot16x9(g, W, H, type, focus = {}, t = 0, dur = 3.5) {
      const fx = focus.x != null ? focus.x : W * 0.50;
      const fy = focus.y != null ? focus.y : H * 0.50;
      const driftX = Math.sin(t * 2.1) * 9 + Math.cos(t * 1.1) * 5;
      const driftY = Math.cos(t * 1.7) * 6;
      const p = M.clamp(dur > 0 ? t / dur : 0);

      let zoom = 1.02, tx = W * 0.50, ty = H * 0.50, rot = 0;
      switch (type) {
        case 'wide_arena':
          zoom = M.lerp(1.00, 1.05, p);
          tx = W * 0.50 + driftX;
          ty = H * 0.50 + driftY;
          break;
        case 'two_shot':
          zoom = M.lerp(1.12, 1.18, p);
          tx = W * 0.50 + driftX * 0.8;
          ty = H * 0.52 + driftY * 0.8;
          break;
        case 'ots_lua':
          zoom = M.lerp(1.24, 1.32, p);
          tx = (focus.x != null ? fx : W * 0.36) + driftX * 0.55;
          ty = (focus.y != null ? fy : H * 0.54) + driftY * 0.55;
          rot = focus.rot ?? -0.012;
          break;
        case 'ots_bugui':
          zoom = M.lerp(1.24, 1.32, p);
          tx = (focus.x != null ? fx : W * 0.64) + driftX * 0.55;
          ty = (focus.y != null ? fy : H * 0.52) + driftY * 0.55;
          rot = focus.rot ?? 0.012;
          break;
        case 'close_bugui':
          zoom = M.lerp(1.48, 1.60, M.ease.outCubic(p));
          tx = (focus.x != null ? fx : W * 0.38) + driftX * 0.35;
          ty = (focus.y != null ? fy : 470) + driftY * 0.35;
          break;
        case 'macro_cutaway':
          zoom = M.lerp(1.32, 1.46, M.ease.outCubic(p));
          tx = (focus.x != null ? fx : W * 0.50) + driftX * 0.30;
          ty = (focus.y != null ? fy : 520) + driftY * 0.30;
          break;
        case 'split_showdown':
          zoom = M.lerp(1.01, 1.05, p);
          tx = W * 0.50 + driftX * 0.45;
          ty = H * 0.50 + driftY * 0.45;
          break;
        case 'hookFace': {
          const snap = M.ease.outBack(M.clamp(t / 0.14));
          zoom = M.lerp(focus.zoomFrom ?? 1.72, focus.zoomTo ?? 1.58, snap);
          tx = (focus.x != null ? fx : W * 0.50) + driftX * 0.24;
          ty = (focus.y != null ? fy : H * 0.45) + driftY * 0.22;
          rot = focus.rot ?? (Math.sin(t * 3.1) * 0.014);
          break;
        }
      }
      const safeMarginX = Math.max(0, (W - W / zoom) * 0.5 + 160);
      const safeMarginY = Math.max(0, (H - H / zoom) * 0.5 + 160);
      tx = M.clamp(tx, W * 0.50 - safeMarginX, W * 0.50 + safeMarginX);
      ty = M.clamp(ty, H * 0.50 - safeMarginY, H * 0.50 + safeMarginY);
      D.cam(g, W, H, { zoom, x: tx, y: ty, rot });
    },

    // Punch-in + Tremor com decaimento em impactos
    punch(g, W, H, t, tHit, opts = {}) {
      const dt = t - tHit;
      if (dt < 0) {
        BP.cam.live(g, W, H, t, opts.dur || 3, opts);
        return;
      }
      const pIn = M.sp(dt, 'slam');
      const settle = M.clamp(1 - dt / (opts.releaseDur || 1.2));
      const zoom = 1.02 + (opts.zoomAdd || 0.22) * pIn * (0.4 + 0.6 * settle);
      const shakeAmp = (opts.shake || 18) * Math.max(0, 1 - dt / (opts.shakeDur || 0.45));
      const sh = shakeAmp > 0.2 ? M.shake(dt, shakeAmp, 36, opts.seed || 77) : { x: 0, y: 0 };
      const fx = opts.fx != null ? opts.fx : W / 2;
      const fy = opts.fy != null ? opts.fy : H / 2;
      D.cam(g, W, H, {
        zoom,
        x: M.lerp(W / 2, fx, pIn * 0.7) + sh.x,
        y: M.lerp(H / 2, fy, pIn * 0.7) + sh.y
      });
    },

    // Snap Zoom elástico em palavras/números chocantes (Meta V7)
    snapZoom(g, W, H, t, tHit = 0, opts = {}) {
      const dt = t - tHit;
      const zFrom = opts.fromZoom ?? 1.03;
      const zTo = opts.toZoom ?? 1.32;
      const fx = opts.fx ?? W / 2;
      const fy = opts.fy ?? H / 2;
      const p = dt >= 0 ? M.sp(dt, opts.spring || 'slam') : 0;
      const zoom = M.lerp(zFrom, zTo, p);
      const driftX = Math.sin(t * 2.4) * 5 + Math.cos(t * 1.2) * 3;
      const driftY = Math.cos(t * 2.0) * 4;
      const safeX = Math.max(0, (W - W / zoom) * 0.5 + 220);
      const safeY = Math.max(0, (H - H / zoom) * 0.5 + 220);
      D.cam(g, W, H, {
        zoom,
        x: M.clamp(M.lerp(W / 2, fx, p * 0.85) + driftX, W / 2 - safeX, W / 2 + safeX),
        y: M.clamp(M.lerp(H / 2, fy, p * 0.85) + driftY, H / 2 - safeY, H / 2 + safeY),
        rot: (opts.rot || 0) * p
      });
    },

    // Dolly / Push-In contínuo entre dois focos reais da cena
    dolly(g, W, H, t, dur = 3.0, from = {}, to = {}) {
      const p = M.ease.inOutCubic(M.clamp(dur > 0 ? t / dur : 0));
      const zoom = M.lerp(from.zoom ?? 1.02, to.zoom ?? 1.24, p);
      const safeX = Math.max(0, (W - W / zoom) * 0.5 + 220);
      const safeY = Math.max(0, (H - H / zoom) * 0.5 + 220);
      const tx = M.lerp(from.x ?? W / 2, to.x ?? W / 2, p) + Math.sin(t * 2.1) * 5;
      const ty = M.lerp(from.y ?? H / 2, to.y ?? H / 2, p) + Math.cos(t * 1.7) * 4;
      const rot = M.lerp(from.rot ?? 0, to.rot ?? 0, p);
      D.cam(g, W, H, {
        zoom,
        x: M.clamp(tx, W / 2 - safeX, W / 2 + safeX),
        y: M.clamp(ty, H / 2 - safeY, H / 2 + safeY),
        rot
      });
    },

    // Whip-Pan cinético em torno de um corte planejado (empurra para o plano seguinte)
    whipPan(g, W, H, T, tCut, opts = {}) {
      const half = (opts.dur || 0.24) * 0.5;
      const dt = T - tCut;
      const zoom = opts.zoom ?? 1.05;
      const dir = opts.dir || 'left';
      const driftX = Math.sin(T * 2.3) * 6;
      const driftY = Math.cos(T * 1.8) * 5;
      let ox = 0, oy = 0;
      if (Math.abs(dt) <= half) {
        const s = dt < 0 ? M.ease.inCubic(1 + dt / half) : -M.ease.outCubic(1 - dt / half);
        const span = opts.span ?? 180;
        if (dir === 'left') ox = s * span;
        else if (dir === 'right') ox = -s * span;
        else if (dir === 'up') oy = s * span;
        else if (dir === 'down') oy = -s * span;
      }
      D.cam(g, W, H, { zoom, x: (opts.fx ?? W / 2) + ox + driftX, y: (opts.fy ?? H / 2) + oy + driftY, rot: opts.rot || 0 });
    },

    // Crash-Zoom V17 com micro-antecipação antes de tHit e estalo direto em foco (olhos, prop, choque)
    crashZoom(g, W, H, t, tHit = 0, opts = {}) {
      const zFrom = opts.fromZoom ?? 1.04;
      const zTo = opts.toZoom ?? 1.62;
      const fx = opts.fx ?? W * 0.5;
      const fy = opts.fy ?? H * 0.48;
      const k = M.anticipation(t, tHit, opts.antDur ?? 0.09, opts.actDur ?? 0.16, opts.recoil ?? 0.14);
      const zoom = Math.max(0.94, M.lerp(zFrom, zTo, k));
      const shAmp = opts.shake ? opts.shake * M.impulse(t, tHit, 0.02, 12) : 0;
      const sh = shAmp > 0.2 ? M.shake(t, shAmp, 38, opts.seed || 41) : { x: 0, y: 0 };
      const driftX = M.noise(t * 0.85, 13) * 6;
      const driftY = M.noise(t * 0.72, 29) * 5;
      const safeX = Math.max(0, (W - W / zoom) * 0.5 + 220);
      const safeY = Math.max(0, (H - H / zoom) * 0.5 + 220);
      D.cam(g, W, H, {
        zoom,
        x: M.clamp(M.lerp(W * 0.5, fx, M.clamp(k)) + driftX + sh.x, W * 0.5 - safeX, W * 0.5 + safeX),
        y: M.clamp(M.lerp(H * 0.5, fy, M.clamp(k)) + driftY + sh.y, H * 0.5 - safeY, H * 0.5 + safeY),
        rot: (opts.rot || 0) * M.clamp(k) + M.impulse(t, tHit, 0.02, 11) * (opts.rotPunch || 0)
      });
    },

    // Zoom-Through V17: mergulha exponencialmente para dentro do corpo/objeto nos últimos 0.30s da cena
    zoomThrough(g, W, H, t, dur, opts = {}) {
      const diveDur = opts.diveDur ?? 0.32;
      const baseZ = opts.baseZoom ?? 1.06;
      const toZ = opts.toZoom ?? 3.1;
      const fx = opts.fx ?? W * 0.5;
      const fy = opts.fy ?? H * 0.48;
      const tDive = Math.max(0, dur - diveDur);
      let zoom = baseZ;
      let tx = W * 0.5 + M.noise(t * 0.8, 7) * 7;
      let ty = H * 0.5 + M.noise(t * 0.7, 19) * 5;
      let rot = 0;
      if (t >= tDive - 0.10) {
        const pull = (t < tDive) ? -0.05 * M.ease.outCubic((t - (tDive - 0.10)) / 0.10) : 0;
        const dp = t >= tDive ? M.clamp((t - tDive) / diveDur) : 0;
        const e = dp * dp * dp;
        zoom = M.lerp(baseZ + pull, toZ, e);
        tx = M.lerp(tx, fx, M.ease.inOutCubic(dp));
        ty = M.lerp(ty, fy, M.ease.inOutCubic(dp));
        rot = (opts.rot ?? 0.08) * e;
      }
      D.cam(g, W, H, { zoom, x: tx, y: ty, rot });
      return t >= tDive ? M.clamp((t - tDive) / diveDur) : 0;
    },

    // Câmera Orgânica Seguindo Alvo V17 (deriva handheld suave sem senoide mecânica)
    follow(g, W, H, fx, fy, t, opts = {}) {
      const zoom = opts.zoom ?? 1.14;
      const lagX = M.noise(t * 0.75, 31) * (opts.ampX ?? 9);
      const lagY = M.noise(t * 0.68, 67) * (opts.ampY ?? 7);
      const pull = opts.pull ?? 0.58;
      const safeX = Math.max(0, (W - W / zoom) * 0.5 + 220);
      const safeY = Math.max(0, (H - H / zoom) * 0.5 + 220);
      const tx = M.clamp(M.lerp(W * 0.5, fx, pull) + lagX, W * 0.5 - safeX, W * 0.5 + safeX);
      const ty = M.clamp(M.lerp(H * 0.5, fy, pull) + lagY, H * 0.5 - safeY, H * 0.5 + safeY);
      D.cam(g, W, H, { zoom, x: tx, y: ty, rot: (opts.rot || 0) + M.noise(t * 0.5, 91) * 0.008 });
    }
  };

  BP.motion = {
    // Antecipação (recua ~0.12s antes) -> Estalo com mola -> Squash & Stretch -> Assenta em 1.0
    anticipateSquash(t, t0, opts = {}) {
      const ant = opts.antDur || 0.12;
      const dt = t - (t0 - ant);
      if (dt < 0) return { s: 0, sx: 0, sy: 0, yOff: opts.startOffset || 60 };
      if (dt < ant) {
        const k = dt / ant;
        return {
          s: 1,
          sx: 1 + 0.14 * Math.sin(k * Math.PI),
          sy: 1 - 0.12 * Math.sin(k * Math.PI),
          yOff: (opts.startOffset || 40) * (1 - k) + 12 * Math.sin(k * Math.PI)
        };
      }
      const after = dt - ant;
      const p = M.sp(after, opts.spring || 'playful');
      const vib = Math.exp(-after * 8) * Math.sin(after * 24) * 0.12;
      return {
        s: p,
        sx: Math.max(0.2, p * (1 - vib)),
        sy: Math.max(0.2, p * (1 + vib)),
        yOff: (1 - p) * -20
      };
    },

    // Overlay Wipe Splat rápido para cortes planejados entre grandes blocos (0.2s entra / 0.2s sai)
    wipeSplat(g, W, H, T, tCut, color = '#ffffff', seed = 9) {
      const dt = T - tCut;
      if (dt < -0.22 || dt > 0.22) return;
      const p = dt < 0 ? 1 - Math.abs(dt) / 0.22 : 1 - dt / 0.22;
      D.splat(g, W, H, M.clamp(p), color, seed);
    },

    // Feixe de motion blur direcional sobre corte whipPan (use com Film.cut(tCut))
    whipStreak(g, W, H, T, tCut, opts = {}) {
      const half = (opts.dur || 0.22) * 0.5;
      const dt = T - tCut;
      if (Math.abs(dt) > half) return;
      const a = 1 - Math.abs(dt) / half;
      const col = opts.color || 'rgba(255,255,255,0.45)';
      g.save();
      g.globalAlpha = a * 0.65;
      for (let i = 0; i < 18; i++) {
        const yy = (i * (H / 18)) + ((i % 3) * 19);
        const len = 340 + (i % 5) * 140;
        const xx = ((dt * 3600 + i * 190) % (W + 400)) - 200;
        D.line(g, xx, yy, xx + len, yy, col, 6 + (i % 4) * 3);
      }
      g.restore();
    },

    // Arco de Smear Cartoon V17 entre dois pontos durante golpes/alcances rápidos
    smearArc(g, x1, y1, x2, y2, strength = 1, color = 'rgba(255, 255, 255, 0.55)') {
      if (strength <= 0.05) return;
      const mx = (x1 + x2) * 0.5 - (y2 - y1) * 0.22;
      const my = (y1 + y2) * 0.5 + (x2 - x1) * 0.22;
      g.save();
      g.globalAlpha = M.clamp(strength, 0, 1);
      g.lineCap = 'round';
      g.strokeStyle = color;
      g.lineWidth = 14 * strength;
      g.beginPath();
      g.moveTo(x1, y1);
      g.quadraticCurveTo(mx, my, x2, y2);
      g.stroke();
      g.lineWidth = 5 * strength;
      g.strokeStyle = '#ffd23f';
      g.beginPath();
      g.moveTo(x1 * 0.8 + x2 * 0.2, y1 * 0.8 + y2 * 0.2);
      g.quadraticCurveTo(mx, my, x2, y2);
      g.stroke();
      g.restore();
    }
  };

  if (root.CameraRig) {
    BP.CameraRig = root.CameraRig;
    BP.transitions = root.CameraRig.transitions;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = BP;
  root.BP = BP;
})(typeof globalThis !== 'undefined' ? globalThis : this);
