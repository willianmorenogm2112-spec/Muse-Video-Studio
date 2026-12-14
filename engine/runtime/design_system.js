/* design_system.js — Studio V2 Design System, Safe Zones Invioláveis & Acabamento Global.
 * Expõe window.Layout e window.DS (compatível com CommonJS).
 * Depende de: motion.js (M) e draw.js (D).
 */
(function (root) {
  'use strict';
  const M = root.M || require('./motion.js');
  const D = root.D || require('./draw.js');

  const W = 1080;
  const H = 1920;
  const SAFE_TOP = 220;
  const SAFE_BOTTOM = 380;
  const SAFE_RIGHT = 190; // botões de curtir/comentar/compartilhar no Shorts/Reels/TikTok
  const SAFE_LEFT = 60;

  const SAFE_RECT = Object.freeze({
    left: SAFE_LEFT,
    top: SAFE_TOP,
    right: W - SAFE_RIGHT,     // 890
    bottom: H - SAFE_BOTTOM,   // 1540
    width: W - SAFE_RIGHT - SAFE_LEFT,   // 830
    height: H - SAFE_BOTTOM - SAFE_TOP,  // 1320
    centerX: Math.round((SAFE_LEFT + (W - SAFE_RIGHT)) * 0.5), // 475
    centerY: Math.round((SAFE_TOP + (H - SAFE_BOTTOM)) * 0.5)  // 880
  });

  const SUBTITLE_LANE = Object.freeze({
    top: 1320,
    bottom: 1460,
    centerY: 1390,
    height: 140,
    left: SAFE_LEFT,
    right: W - SAFE_RIGHT,
    maxWidth: 800,
    centerX: SAFE_RECT.centerX
  });

  // Safe Zones nativas Widescreen 16:9 (1920x1080 — Long-Form Studio V2)
  const W16 = 1920;
  const H16 = 1080;
  const SAFE_TOP_16X9 = 64;
  const SAFE_BOTTOM_16X9 = 136; // protege a SUBTITLE_LANE_16X9 (948..1044) e barra do player YouTube
  const SAFE_LEFT_16X9 = 84;
  const SAFE_RIGHT_16X9 = 84;

  const SAFE_16X9 = Object.freeze({
    left: SAFE_LEFT_16X9,
    top: SAFE_TOP_16X9,
    right: W16 - SAFE_RIGHT_16X9,       // 1836
    bottom: H16 - SAFE_BOTTOM_16X9,     // 944
    width: W16 - SAFE_LEFT_16X9 - SAFE_RIGHT_16X9,   // 1752
    height: H16 - SAFE_TOP_16X9 - SAFE_BOTTOM_16X9,  // 880
    centerX: 960,
    centerY: 504
  });

  const SUBTITLE_LANE_16X9 = Object.freeze({
    top: 948,
    bottom: 1044,
    centerY: 996,
    height: 96,
    left: 160,
    right: 1660, // deixa x > 1680 livre do relógio/engrenagem do player do YouTube
    maxWidth: 1460,
    centerX: 960
  });

  let v2Enabled = false;
  let v3HybridEnabled = false;
  let v4UltraEnabled = false;
  let curStageScale = 1;
  let curW = W;
  let curH = H;
  let curWidescreen = false;

  const Layout = {
    W,
    H,
    SAFE_TOP,
    SAFE_BOTTOM,
    SAFE_RIGHT,
    SAFE_LEFT,
    SAFE_MAX_X: W - SAFE_RIGHT,
    SAFE_MAX_Y: H - SAFE_BOTTOM,
    SAFE_RECT,
    SUBTITLE_LANE,
    SAFE_16X9,
    SUBTITLE_LANE_16X9,
    get ACTOR_FLOOR_MAX() {
      return curWidescreen ? (SUBTITLE_LANE_16X9.top - 14) : (SUBTITLE_LANE.top - 15);
    },

    isWidescreen() {
      return curWidescreen;
    },

    getBounds(w = curW, h = curH) {
      const wide = w > h;
      if (wide) {
        const sx = w / W16;
        const sy = h / H16;
        const left = Math.round(SAFE_LEFT_16X9 * sx);
        const right = Math.round((W16 - SAFE_RIGHT_16X9) * sx);
        const top = Math.round(SAFE_TOP_16X9 * sy);
        const bottom = Math.round((H16 - SAFE_BOTTOM_16X9) * sy);
        const subTop = Math.round(SUBTITLE_LANE_16X9.top * sy);
        const subBot = Math.round(SUBTITLE_LANE_16X9.bottom * sy);
        return {
          w,
          h,
          isWidescreen: true,
          safeLeft: left,
          safeTop: top,
          safeMaxX: right,
          safeMaxY: bottom,
          safeRect: { left, top, right, bottom, width: right - left, height: bottom - top, centerX: Math.round(w * 0.5), centerY: Math.round((top + bottom) * 0.5) },
          subtitleLane: {
            top: subTop,
            bottom: subBot,
            centerY: Math.round((subTop + subBot) * 0.5),
            height: subBot - subTop,
            left: Math.round(SUBTITLE_LANE_16X9.left * sx),
            right: Math.round(SUBTITLE_LANE_16X9.right * sx),
            maxWidth: Math.round(SUBTITLE_LANE_16X9.maxWidth * sx),
            centerX: Math.round(w * 0.5)
          },
          actorFloorMax: subTop - 14,
          maxCaptionWords: 5
        };
      }
      return {
        w,
        h,
        isWidescreen: false,
        safeLeft: SAFE_LEFT,
        safeTop: SAFE_TOP,
        safeMaxX: W - SAFE_RIGHT,
        safeMaxY: H - SAFE_BOTTOM,
        safeRect: SAFE_RECT,
        subtitleLane: SUBTITLE_LANE,
        actorFloorMax: SUBTITLE_LANE.top - 15,
        maxCaptionWords: 3
      };
    },

    enableV2(flag = true) {
      v2Enabled = !!flag;
      return Layout;
    },
    isV2() {
      return v2Enabled || v3HybridEnabled || !!(root.FILM && (root.FILM.studioV2 || root.FILM.v3Hybrid));
    },

    enableV3Hybrid(flag = true) {
      v3HybridEnabled = !!flag;
      if (v3HybridEnabled) v2Enabled = true;
      return Layout;
    },
    isV3Hybrid() {
      return v3HybridEnabled || v4UltraEnabled || !!(root.FILM && (root.FILM.v3Hybrid || root.FILM.v4Ultra));
    },

    enableV4Ultra(flag = true) {
      v4UltraEnabled = !!flag;
      if (v4UltraEnabled) {
        v3HybridEnabled = true;
        v2Enabled = true;
      }
      return Layout;
    },
    isV4Ultra() {
      return v4UltraEnabled || !!(root.FILM && root.FILM.v4Ultra);
    },

    beginFrame(t, w = W, h = H, v2 = null, stageScale = 1) {
      if (v2 !== null) v2Enabled = !!v2;
      curStageScale = stageScale || 1;
      curW = w || W;
      curH = h || H;
      curWidescreen = curW > curH;
      root.__QA_TELEMETRY__ = {
        t: +Number(t || 0).toFixed(4),
        w: curW,
        h: curH,
        isWidescreen: curWidescreen,
        stageScale: curStageScale,
        v2: Layout.isV2(),
        v3Hybrid: Layout.isV3Hybrid(),
        v4Ultra: Layout.isV4Ultra(),
        activeSpeaker: null,
        postProcess: false,
        elements: [],
        actors: [],
        captions: [],
        huds: [],
        violations: []
      };
      return root.__QA_TELEMETRY__;
    },

    transformBox(g, bbox) {
      if (!bbox) return null;
      const st = (root.__QA_TELEMETRY__ && root.__QA_TELEMETRY__.stageScale) || curStageScale || 1;
      if (!g || typeof g.getTransform !== 'function') {
        return { x: bbox.x, y: bbox.y, w: bbox.w, h: bbox.h, zoom: 1 };
      }
      const m = g.getTransform();
      const a = m.a / st, b = m.b / st, c = m.c / st, d = m.d / st, e = m.e / st, f = m.f / st;
      const pts = [
        [bbox.x, bbox.y],
        [bbox.x + bbox.w, bbox.y],
        [bbox.x, bbox.y + bbox.h],
        [bbox.x + bbox.w, bbox.y + bbox.h]
      ];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [px, py] of pts) {
        const sx = a * px + c * py + e;
        const sy = b * px + d * py + f;
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }
      return {
        x: Math.round(minX * 10) / 10,
        y: Math.round(minY * 10) / 10,
        w: Math.round((maxX - minX) * 10) / 10,
        h: Math.round((maxY - minY) * 10) / 10,
        zoom: Math.round(Math.hypot(a, b) * 1000) / 1000
      };
    },

    setActiveSpeaker(sp) {
      if (root.__QA_TELEMETRY__) root.__QA_TELEMETRY__.activeSpeaker = sp || null;
    },

    checkOverlap(a, b, pad = 0) {
      if (!a || !b) return false;
      return !(
        a.x + a.w + pad <= b.x ||
        b.x + b.w + pad <= a.x ||
        a.y + a.h + pad <= b.y ||
        b.y + b.h + pad <= a.y
      );
    },

    checkSafeBox(bbox, kind = 'element', opts = {}) {
      const issues = [];
      if (!bbox) return issues;
      const b = Layout.getBounds();
      if (bbox.x < b.safeLeft - 1) issues.push(`${kind}:x<SAFE_LEFT(${Math.round(bbox.x)}<${b.safeLeft})`);
      if (bbox.x + bbox.w > b.safeMaxX + 1) issues.push(`${kind}:x+w>SAFE_RIGHT(${Math.round(bbox.x + bbox.w)}>${b.safeMaxX})`);
      if (bbox.y < b.safeTop - 1) issues.push(`${kind}:y<SAFE_TOP(${Math.round(bbox.y)}<${b.safeTop})`);
      if (bbox.y + bbox.h > b.safeMaxY + 1) issues.push(`${kind}:y+h>SAFE_BOTTOM(${Math.round(bbox.y + bbox.h)}>${b.safeMaxY})`);
      if (!opts.allowSubtitleLane) {
        const subBox = { x: 0, y: b.subtitleLane.top, w: b.w, h: b.subtitleLane.height };
        if (Layout.checkOverlap(bbox, subBox, -2)) {
          issues.push(`${kind}:colide_SUBTITLE_LANE(${Math.round(bbox.y)}..${Math.round(bbox.y + bbox.h)})`);
        }
      }
      if (b.isWidescreen && !opts.allowPlayerCorner && kind.indexOf('actor:') !== 0) {
        const ytClock = { x: Math.round(b.w * 0.875), y: Math.round(b.h * 0.85), w: Math.round(b.w * 0.125), h: Math.round(b.h * 0.15) };
        if (Layout.checkOverlap(bbox, ytClock, -2)) {
          issues.push(`${kind}:colide_YT_CLOCK_CORNER(${Math.round(bbox.x + bbox.w)},${Math.round(bbox.y + bbox.h)})`);
        }
      }
      return issues;
    },

    clampBox(x, y, w, h, opts = {}) {
      const b = Layout.getBounds();
      const minX = b.safeLeft;
      const maxX = b.safeMaxX - w;
      const minY = b.safeTop;
      const maxY = opts.allowSubtitleLane ? (b.safeMaxY - h) : (b.subtitleLane.top - 10 - h);
      return {
        x: Math.round(M.clamp(x, minX, Math.max(minX, maxX))),
        y: Math.round(M.clamp(y, minY, Math.max(minY, maxY))),
        w,
        h
      };
    },

    avoidSubtitleLane(y, h, opts = {}) {
      const b = Layout.getBounds();
      const topLim = b.subtitleLane.top - (opts.gap ?? 12);
      const botLim = b.subtitleLane.bottom + (opts.gap ?? 12);
      if (y + h <= topLim || y >= botLim) return y;
      const aboveY = topLim - h;
      if (aboveY >= b.safeTop) return aboveY;
      return Math.min(b.safeMaxY - h, botLim);
    },

    clampActor(x, y, halfW = 135, topExtent = 430, bottomExtent = 12, opts = {}) {
      if (opts.allowBleed) return { x, y };
      const b = Layout.getBounds();
      const maxFloorY = opts.allowSubtitleLane ? (b.safeMaxY - bottomExtent) : (b.subtitleLane.top - 8 - bottomExtent);
      const minX = b.safeLeft + halfW;
      const maxX = b.safeMaxX - halfW;
      const minY = b.safeTop + topExtent;
      const cx = minX <= maxX ? M.clamp(x, minX, maxX) : b.safeRect.centerX;
      const cy = minY <= maxFloorY ? M.clamp(y, minY, maxFloorY) : maxFloorY;
      return { x: cx, y: cy };
    },

    clampActorInView(g, x, y, halfW = 135, topExtent = 430, bottomExtent = 12, opts = {}) {
      if (opts.allowBleed) return { x, y };
      if (!g || typeof g.getTransform !== 'function') {
        return Layout.clampActor(x, y, halfW, topExtent, bottomExtent, opts);
      }
      const bnd = Layout.getBounds();
      const st = (root.__QA_TELEMETRY__ && root.__QA_TELEMETRY__.stageScale) || curStageScale || 1;
      const m = g.getTransform();
      const a = m.a / st, b = m.b / st, c = m.c / st, d = m.d / st, e = m.e / st, f = m.f / st;
      const det = a * d - b * c;
      if (Math.abs(det) < 1e-6) return Layout.clampActor(x, y, halfW, topExtent, bottomExtent, opts);

      const zx = Math.hypot(a, b);
      const zy = Math.hypot(c, d);
      const isZoomed = !opts.floating && (zx >= 1.26 || (bnd.isWidescreen && topExtent * zy > bnd.safeRect.height * 0.72));
      const rotPadX = Math.abs(c) * (isZoomed ? Math.max(80, topExtent * 0.45) : topExtent * 0.55);
      const rotPadY = Math.abs(b) * halfW;
      const effHalfW = (isZoomed ? halfW * 0.88 * zx : halfW * zx) + rotPadX;

      let sx = a * x + c * y + e;
      let sy = b * x + d * y + f;
      const minSx = bnd.safeLeft + effHalfW;
      const maxSx = bnd.safeMaxX - effHalfW;
      sx = minSx <= maxSx ? M.clamp(sx, minSx, maxSx) : bnd.safeRect.centerX;

      if (isZoomed) {
        const headTop = opts.headTop ?? topExtent;
        const headChestFloor = opts.headChestFloor ?? Math.max(0, topExtent - 210);
        const minSy = bnd.safeTop + headTop * zy + rotPadY;
        const maxSy = (bnd.subtitleLane.top - 14 - rotPadY) + headChestFloor * zy;
        sy = minSy <= maxSy ? M.clamp(sy, minSy, maxSy) : minSy;
      } else {
        const maxScreenFloor = opts.allowSubtitleLane ? bnd.safeMaxY : (bnd.subtitleLane.top - 14 - rotPadY);
        const minSy = bnd.safeTop + topExtent * zy + rotPadY;
        const maxSy = maxScreenFloor - bottomExtent * Math.abs(d);
        sy = minSy <= maxSy ? M.clamp(sy, minSy, maxSy) : maxSy;
      }

      const dx = sx - e, dy = sy - f;
      return {
        x: (d * dx - c * dy) / det,
        y: (-b * dx + a * dy) / det
      };
    },

    registerElement(kind, bbox, meta = {}, g = null) {
      const tel = root.__QA_TELEMETRY__;
      if (!tel || !bbox) return;
      const screenBox = g ? Layout.transformBox(g, bbox) : bbox;
      if (!meta.allowBleed && !meta.allowOverlap) {
        for (const prev of tel.elements) {
          if (prev.allowBleed || prev.allowOverlap) continue;
          if (Layout.checkOverlap(screenBox, prev.screenBox || prev.bbox, -4)) {
            tel.violations.push(`hud_overlap:${kind}_vs_${prev.kind}`);
          }
        }
      }
      const entry = Object.assign({ kind, bbox, screenBox }, meta);
      tel.elements.push(entry);
      if (!meta.allowBleed) {
        const errs = Layout.checkSafeBox(screenBox, kind, { allowSubtitleLane: !!meta.allowSubtitleLane, allowPlayerCorner: !!meta.allowPlayerCorner });
        errs.forEach((msg) => tel.violations.push(msg));
      }
    },

    registerActor(info, g = null) {
      const tel = root.__QA_TELEMETRY__;
      if (!tel || !info) return;
      const bnd = Layout.getBounds();
      const screenBox = (info.bbox && g) ? Layout.transformBox(g, info.bbox) : info.bbox;
      const focusScreenBox = (info.headBox && g) ? Layout.transformBox(g, info.headBox) : null;
      const entry = Object.assign({}, info, { screenBox, focusScreenBox });
      tel.actors.push(entry);
      const useHeadBox = screenBox && focusScreenBox && (screenBox.zoom >= 1.26 || (bnd.isWidescreen && screenBox.h > bnd.safeRect.height * 0.85));
      const evalBox = useHeadBox ? focusScreenBox : screenBox;
      if (evalBox && !info.allowBleed) {
        const errs = Layout.checkSafeBox(evalBox, `actor:${info.id}`, { allowSubtitleLane: false });
        errs.forEach((msg) => tel.violations.push(msg));
      }
      if (info.mouthViolating) {
        tel.violations.push(`lipsync:${info.id}(open=${Number(info.mouthOpen || 0).toFixed(2)},active=${info.activeSpeaker})`);
      }
      if (info.eyeViolating) {
        tel.violations.push(`eye_enum:${info.id}(requested=${info.requestedEye},mood=${info.mood})`);
      }
    },

    registerCaption(bbox, meta = {}) {
      const tel = root.__QA_TELEMETRY__;
      if (!tel || !bbox) return;
      const bnd = Layout.getBounds();
      const entry = Object.assign({ bbox }, meta);
      tel.captions.push(entry);
      if (bbox.y < bnd.subtitleLane.top - 6 || bbox.y + bbox.h > bnd.subtitleLane.bottom + 6) {
        tel.violations.push(`caption_outside_lane(${Math.round(bbox.y)}..${Math.round(bbox.y + bbox.h)})`);
      }
      if (bbox.x < bnd.safeLeft - 4 || bbox.x + bbox.w > bnd.safeMaxX + 4) {
        tel.violations.push(`caption_safe_horiz(${Math.round(bbox.x)}..${Math.round(bbox.x + bbox.w)})`);
      }
      if (meta.wordCount > bnd.maxCaptionWords && tel.v2) {
        tel.violations.push(`caption_words>${bnd.maxCaptionWords}(${meta.wordCount})`);
      }
    }
  };

  // ---------- Design System Studio V2 ----------
  const toHex = (r, g, b) => '#' + [r, g, b].map((v) => M.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

  const DS = {
    STROKE: Object.freeze({
      silhouette: 7.5,
      primary: 5.5,
      detail: 3.0,
      fine: 1.8
    }),

    // Contorno escuro colorido: 40% mais escuro que a cor base (jamais #000000 chapado)
    strokeColor(fillColor, darken = 0.40) {
      const [r, g, b] = M.hex(fillColor || '#38bdf8');
      const k = M.clamp(1 - darken, 0.15, 0.92);
      // Preserva saturação levemente em canais dominantes enquanto reduz luminância em ~40%
      const maxC = Math.max(r, g, b, 1);
      const lift = (v) => v * k * (0.86 + 0.18 * (v / maxC));
      return toHex(lift(r), lift(g), lift(b));
    },

    contactShadow(g, x, y, rx = 80, ry = 18, baseColor = '#0f172a', alpha = 0.36) {
      g.save();
      g.translate(x, y);
      g.scale(1, Math.max(0.1, ry / Math.max(1, rx)));
      const gr = g.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
      gr.addColorStop(0, M.rgba(baseColor, alpha));
      gr.addColorStop(0.65, M.rgba(baseColor, alpha * 0.48));
      gr.addColorStop(1, M.rgba(baseColor, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rx, 0, M.TAU);
      g.fill();
      g.restore();
    },

    rimLight(g, drawFn, color = '#67e8f9', lw = 4.5, alpha = 0.85) {
      if (typeof drawFn !== 'function') return;
      g.save();
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.globalAlpha = alpha;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      drawFn(g);
      g.restore();
    },

    // <PostProcessOverlay /> global leve: grain 3–5% + vinheta radial suave + wash opcional
    PostProcessOverlay(g, w = W, h = H, T = 0, opts = {}) {
      const grainAmt = M.clamp(opts.grain ?? 0.038, 0.015, 0.065);
      const grainFps = opts.grainFps ?? 12;
      const vigAmt = M.clamp(opts.vignette ?? 0.24, 0, 0.55);
      const vigCol = opts.vignetteColor || '10, 14, 34';

      g.save();
      if (opts.washColor && opts.washAlpha > 0) {
        g.fillStyle = M.rgba(opts.washColor, opts.washAlpha);
        g.fillRect(-40, -40, w + 80, h + 80);
      }
      if (vigAmt > 0.01) {
        D.vignette(g, w, h, vigAmt, vigCol);
      }
      if (grainAmt > 0.005) {
        D.grain(g, w, h, T, grainAmt, grainFps);
      }
      g.restore();

      if (root.__QA_TELEMETRY__) {
        root.__QA_TELEMETRY__.postProcess = true;
      }
    },

    // Único texto curto por cena (2–4 palavras) respeitando Safe Zone e SUBTITLE_LANE
    focusBadge(g, cx, cy, text, opts = {}) {
      const words = String(text || '').trim().split(/\s+/).filter(Boolean);
      const maxWds = opts.maxWords ?? 4;
      const cleanTxt = (words.length > maxWds ? words.slice(0, maxWds).join(' ') : words.join(' ')).toUpperCase();
      if (!cleanTxt) return;

      const minFont = Math.max(28, opts.size ?? 44);
      const padX = Math.max(26, opts.padX ?? 34);
      const padY = Math.max(16, opts.padY ?? 20);
      const bnd = Layout.getBounds();
      const maxWidth = Math.min(bnd.safeRect.width - 20, opts.maxWidth ?? (bnd.isWidescreen ? 920 : 760));
      const fs = D.fit(g, cleanTxt, maxWidth - padX * 2, { size: minFont, weight: 900, family: D.FONT.display, min: 28 });
      const tw = D.measure(g, cleanTxt, { size: fs, weight: 900, family: D.FONT.display });
      const bw = Math.min(maxWidth, tw + padX * 2);
      const bh = Math.round(fs + padY * 2);
      const fill = opts.bg || '#0f172a';
      const accent = opts.accent || '#ffd23f';
      const stroke = DS.strokeColor(fill === '#0f172a' ? accent : fill, 0.40);

      const box = Layout.clampBox(cx - bw * 0.5, cy - bh * 0.5, bw, bh, { allowSubtitleLane: false });
      const sc = opts.t0 != null ? Math.max(0.01, M.sp((opts.T ?? 0) - opts.t0, 'playful')) : (opts.scale ?? 1);
      if (sc <= 0.02) return;

      g.save();
      g.translate(box.x + bw * 0.5, box.y + bh * 0.5);
      g.scale(sc, sc);
      if (opts.rot) g.rotate(opts.rot);
      DS.contactShadow(g, 0, bh * 0.5 + 8, bw * 0.44, 12, '#090c1d', 0.28);
      D.rr(g, -bw * 0.5, -bh * 0.5, bw, bh, 22, M.rgba(fill, 0.94), stroke, DS.STROKE.primary);
      D.line(g, -bw * 0.38, -bh * 0.5 + 7, bw * 0.38, -bh * 0.5 + 7, accent, 4);
      D.text(g, cleanTxt, 0, 2, {
        size: fs, weight: 900, family: D.FONT.display,
        fill: opts.color || '#ffffff', stroke, strokeW: 5,
        align: 'center', base: 'middle'
      });
      g.restore();

      Layout.registerElement('focusBadge', box, { text: cleanTxt, wordCount: words.length }, g);
    },

    // Medidor orgânico com margens automáticas e rótulo 100% externo (zero cruzamento com arco/ponteiro)
    organicGauge(g, cx, cy, pct, T = 0, opts = {}) {
      const p = M.clamp(pct ?? 0.65, 0, 1);
      const r = Math.max(88, opts.r ?? 108);
      const pad = 28;
      const lblText = opts.label ? String(opts.label).split(/\s+/).slice(0, 4).join(' ').toUpperCase() : '';
      const labelH = lblText ? 56 : 0;
      const baseCol = opts.color || (opts.invertColors
        ? (p < 0.35 ? '#ef4444' : (p < 0.65 ? '#f59e0b' : '#10b981'))
        : (p > 0.72 ? '#ef4444' : (p > 0.42 ? '#f59e0b' : '#10b981')));
      const ringStroke = DS.strokeColor(baseCol, 0.40);
      const bgFill = opts.bg || '#14183e';
      const lFs = lblText ? D.fit(g, lblText, (r + pad) * 2 - 36, { size: 28, weight: 900, family: D.FONT.display, min: 20 }) : 24;
      const lTw = lblText ? D.measure(g, lblText, { size: lFs, weight: 900, family: D.FONT.display }) : 0;
      const lW = lblText ? Math.max(150, lTw + 44) : 0;
      const boxW = Math.max((r + pad) * 2, lW + 12);
      const boxH = (r + pad) * 2 + labelH;
      const box = Layout.clampBox(cx - boxW * 0.5, cy - (r + pad), boxW, boxH, { allowSubtitleLane: false });
      const drawCx = box.x + boxW * 0.5;
      const drawCy = box.y + r + pad;
      const startA = Math.PI * 0.78;
      const spanA = Math.PI * 1.44;
      const needleA = startA + spanA * p + Math.sin(T * (p > 0.7 ? 28 : 5)) * (p > 0.7 ? 0.04 : 0.012);

      g.save();
      g.translate(drawCx, drawCy);
      DS.contactShadow(g, 0, r + 14, r * 0.9, 14, '#090c1d', 0.32);
      D.circle(g, 0, 0, r + 12, bgFill, DS.strokeColor(bgFill, 0.40), DS.STROKE.silhouette);

      const arcR = r - 18;
      g.lineCap = 'round';
      g.lineWidth = 18;
      g.strokeStyle = '#1e293b';
      g.beginPath();
      g.arc(0, 0, arcR, startA, startA + spanA);
      g.stroke();

      g.strokeStyle = baseCol;
      g.beginPath();
      g.arc(0, 0, arcR, startA, startA + spanA * p);
      g.stroke();

      // Ponteiro limitado a r * 0.64 (sem nunca invadir números ou bordas externas)
      g.save();
      g.rotate(needleA);
      D.poly(g, [[-10, -6], [r * 0.62, 0], [-10, 6]], '#ffffff', ringStroke, 4);
      g.restore();
      D.circle(g, 0, 0, 14, baseCol, ringStroke, 4);

      const valText = opts.valText || `${Math.round(p * 100)}%`;
      D.text(g, valText, 0, r * 0.52, {
        size: Math.max(28, D.fit(g, valText, r * 1.15, { size: 34, weight: 900, family: D.FONT.display, min: 28 })),
        weight: 900, family: D.FONT.display, fill: baseCol, stroke: ringStroke, strokeW: 5, align: 'center', base: 'middle'
      });

      if (lblText) {
        D.rr(g, -lW * 0.5, r + 20, lW, 48, 15, baseCol, ringStroke, 4);
        D.text(g, lblText, 0, r + 45, {
          size: lFs, weight: 900, family: D.FONT.display, fill: '#ffffff', align: 'center', base: 'middle'
        });
      }
      g.restore();

      Layout.registerElement('organicGauge', box, { valText, pct: p }, g);
    },

    // Tela Dividida Orgânica Studio V2 ("Expectativa vs. Realidade" — 16:9 vertical, 9:16 horizontal automático)
    splitScreenVS(g, w = W, h = H, T = 0, opts = {}) {
      const bnd = Layout.getBounds(w, h);
      const isWide = bnd.isWidescreen;
      const ori = opts.orientation || 'auto';
      const isHoriz = ori === 'horizontal' || (ori === 'auto' && !isWide);
      const seamColor = opts.seamColor || '#ffd23f';
      const seamDark = DS.strokeColor(seamColor, 0.45);

      let leftTagX, leftTagY, rightTagX, rightTagY;

      if (isHoriz) {
        const splitRatio = M.clamp(opts.splitRatio ?? 0.48, 0.32, 0.68);
        const tilt = opts.tilt ?? 40;
        const splitY = bnd.safeTop + (bnd.subtitleLane.top - bnd.safeTop) * splitRatio;
        const yLeft = splitY - tilt;
        const yRight = splitY + tilt;
        const drawTop = opts.leftDraw || opts.topDraw;
        const drawBot = opts.rightDraw || opts.bottomDraw;

        if (typeof drawTop === 'function') {
          g.save();
          g.beginPath();
          g.moveTo(-40, -40);
          g.lineTo(w + 40, -40);
          g.lineTo(w + 40, yRight);
          g.lineTo(-40, yLeft);
          g.closePath();
          g.clip();
          drawTop(g, { side: 'top', centerY: Math.round((bnd.safeTop + splitY) * 0.5), splitY });
          g.restore();
        }

        if (typeof drawBot === 'function') {
          g.save();
          g.beginPath();
          g.moveTo(-40, yLeft);
          g.lineTo(w + 40, yRight);
          g.lineTo(w + 40, h + 40);
          g.lineTo(-40, h + 40);
          g.closePath();
          g.clip();
          drawBot(g, { side: 'bottom', centerY: Math.round((splitY + bnd.subtitleLane.top) * 0.5), splitY });
          g.restore();
        }

        g.save();
        D.line(g, -40, yLeft, w + 40, yRight, seamDark, 14);
        D.line(g, -40, yLeft, w + 40, yRight, seamColor, 5.5);
        const sparkX = ((T * 260) % (w + 120)) - 60;
        const sparkU = (sparkX + 40) / (w + 80);
        const sparkY = M.lerp(yLeft, yRight, sparkU);
        D.glow(g, sparkX, sparkY, 34, '#ffffff', 0.45);
        g.restore();

        leftTagX = opts.leftTagX ?? bnd.safeRect.centerX;
        leftTagY = opts.leftTagY ?? (bnd.safeTop + 34);
        rightTagX = opts.rightTagX ?? bnd.safeRect.centerX;
        rightTagY = opts.rightTagY ?? Math.round(splitY + 52);
      } else {
        const splitRatio = M.clamp(opts.splitRatio ?? 0.50, 0.32, 0.68);
        const tilt = opts.tilt ?? (isWide ? -54 : -90);
        const xTop = w * splitRatio - tilt;
        const xBot = w * splitRatio + tilt;

        // Painel esquerdo (Expectativa / Mito / Tentativa)
        if (typeof opts.leftDraw === 'function') {
          g.save();
          g.beginPath();
          g.moveTo(-40, -40);
          g.lineTo(xTop, -40);
          g.lineTo(xBot, h + 40);
          g.lineTo(-40, h + 40);
          g.closePath();
          g.clip();
          opts.leftDraw(g, { side: 'left', centerX: Math.round(w * splitRatio * 0.5) });
          g.restore();
        }

        // Painel direito (Realidade Física / Consequência Interna)
        if (typeof opts.rightDraw === 'function') {
          g.save();
          g.beginPath();
          g.moveTo(xTop, -40);
          g.lineTo(w + 40, -40);
          g.lineTo(w + 40, h + 40);
          g.lineTo(xBot, h + 40);
          g.closePath();
          g.clip();
          opts.rightDraw(g, { side: 'right', centerX: Math.round(w * (splitRatio + (1 - splitRatio) * 0.5)) });
          g.restore();
        }

        // Costura orgânica luminosa com pulso sutil (sem moldura pesada de dashboard)
        g.save();
        D.line(g, xTop, -20, xBot, h + 20, seamDark, 14);
        D.line(g, xTop, -20, xBot, h + 20, seamColor, 5.5);
        const sparkY = ((T * 260) % (h + 120)) - 60;
        const sparkU = (sparkY + 20) / (h + 40);
        const sparkX = M.lerp(xTop, xBot, sparkU);
        D.glow(g, sparkX, sparkY, 34, '#ffffff', 0.45);
        g.restore();

        const tagY = bnd.safeTop + 34;
        leftTagX = opts.leftTagX ?? (isWide ? Math.round(w * splitRatio - 230) : (bnd.safeLeft + 195));
        leftTagY = opts.leftTagY ?? (isWide ? (bnd.safeTop + 38) : tagY);
        rightTagX = opts.rightTagX ?? (bnd.safeMaxX - (isWide ? 240 : 195));
        rightTagY = opts.rightTagY ?? tagY;
      }

      if (opts.leftTag) {
        DS.focusBadge(g, leftTagX, leftTagY, opts.leftTag, {
          size: 28, padX: 24, padY: 12, maxWords: 3,
          bg: opts.leftBg || '#0f172a', accent: opts.leftAccent || '#38bdf8', T, t0: opts.t0
        });
      }
      if (opts.rightTag) {
        DS.focusBadge(g, rightTagX, rightTagY, opts.rightTag, {
          size: 28, padX: 24, padY: 12, maxWords: 3,
          bg: opts.rightBg || '#1e1024', accent: opts.rightAccent || '#ef4444', T, t0: opts.t0
        });
      }
    },

    // Véu de perspectiva aérea entre fundo distante e plano médio (Studio V3 2.5D)
    aerialHaze(g, w = W, h = H, opts = {}) {
      const yTop = opts.yTop ?? -240;
      const yBot = opts.yBot ?? h + 240;
      const col = opts.color || '#bae6fd';
      const alpha = M.clamp(opts.alpha ?? 0.22, 0, 0.85);
      if (alpha <= 0.005) return;
      g.save();
      const gr = g.createLinearGradient(0, yTop, 0, yBot);
      gr.addColorStop(0, M.rgba(col, alpha * 0.28));
      gr.addColorStop(opts.midStop ?? 0.56, M.rgba(col, alpha));
      gr.addColorStop(1, M.rgba(col, alpha * 0.14));
      g.fillStyle = gr;
      g.fillRect(-360, yTop, w + 720, yBot - yTop);
      g.restore();
    },

    // Feixes volumétricos diagonais de luz com deriva sutil (entre bgFar e bgMid)
    lightShafts(g, w = W, h = H, t = 0, opts = {}) {
      const count = opts.count ?? 4;
      const angle = opts.angle ?? 0.28;
      const col = opts.color || '#fef08a';
      const alpha = M.clamp(opts.alpha ?? 0.14, 0, 0.65);
      const speed = opts.speed ?? 0.45;
      const startX = opts.startX ?? -w * 0.1;
      const spanX = opts.spanX ?? w * 1.25;
      const len = Math.hypot(w, h) * 1.45;

      g.save();
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        const bx = startX + u * spanX + Math.sin(t * speed + i * 1.7) * 32;
        const bw = (opts.width ?? 110) * (0.72 + (i % 3) * 0.24);
        const aLocal = alpha * (0.65 + 0.35 * Math.sin(t * (speed * 1.3) + i * 2.3));

        g.save();
        g.translate(bx, -260);
        g.rotate(angle);
        const gr = g.createLinearGradient(0, 0, 0, len);
        gr.addColorStop(0, M.rgba(col, aLocal));
        gr.addColorStop(0.55, M.rgba(col, aLocal * 0.48));
        gr.addColorStop(1, M.rgba(col, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(-bw * 0.42, 0);
        g.lineTo(bw * 0.42, 0);
        g.lineTo(bw * 1.05, len);
        g.lineTo(-bw * 1.05, len);
        g.closePath();
        g.fill();
        g.restore();
      }
      g.restore();
    },

    // Sombra projetada direcional no chão com inclinação física coerente à fonte de luz
    projectedShadow(g, x, y, rx = 80, ry = 18, opts = {}) {
      const lightDir = M.clamp(opts.lightDir ?? -0.65, -1, 1);
      const skew = opts.skew ?? (lightDir * 0.55);
      const stretch = opts.stretch ?? 1.25;
      const col = opts.color || '#090c1d';
      const alpha = M.clamp(opts.alpha ?? 0.34, 0, 0.85);
      g.save();
      g.translate(x + lightDir * rx * 0.28, y);
      g.transform(1, 0, skew, 1, 0, 0);
      g.scale(stretch, Math.max(0.12, ry / Math.max(1, rx)));
      const gr = g.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
      gr.addColorStop(0, M.rgba(col, alpha));
      gr.addColorStop(0.68, M.rgba(col, alpha * 0.44));
      gr.addColorStop(1, M.rgba(col, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rx, 0, M.TAU);
      g.fill();
      g.restore();
    },

    // Linhas radiais de ação cômica estilo V1 focadas na careta/ponto de impacto
    comicActionLines(g, w = W, h = H, t = 0, fx = W * 0.5, fy = H * 0.45, opts = {}) {
      const count = opts.count ?? 42;
      const innerR = opts.innerR ?? Math.min(w, h) * 0.26;
      const outerR = opts.outerR ?? Math.hypot(w, h) * 0.78;
      const col = opts.color || '#ffffff';
      const alpha = M.clamp(opts.alpha ?? 0.72, 0, 1);
      const spin = (opts.spin ?? 0.25) * t;
      const fpsStep = Math.floor(t * (opts.fps ?? 15));
      const jitAmt = opts.jitter ?? 0.28;
      const bnd = Layout.getBounds(w, h);

      g.save();
      if (opts.protectSubtitles !== false) {
        g.beginPath();
        g.rect(-120, -120, w + 240, bnd.subtitleLane.top + 110);
        g.clip();
      }
      g.globalAlpha = alpha;
      for (let i = 0; i < count; i++) {
        const h1 = M.hash(i * 13 + fpsStep * 7, opts.seed ?? 19);
        const h2 = M.hash(i * 29 + fpsStep * 11, (opts.seed ?? 19) + 5);
        const a = (i / count) * M.TAU + spin + (h1 - 0.5) * (M.TAU / count) * jitAmt;
        const r0 = innerR * (0.86 + h2 * 0.34);
        const r1 = outerR * (0.92 + h1 * 0.16);
        const halfW = (opts.width ?? 0.022) * (0.65 + h2 * 0.9);

        const gr = g.createLinearGradient(
          fx + Math.cos(a) * r0, fy + Math.sin(a) * r0,
          fx + Math.cos(a) * r1, fy + Math.sin(a) * r1
        );
        gr.addColorStop(0, M.rgba(col, 0));
        gr.addColorStop(0.22, M.rgba(col, 0.75));
        gr.addColorStop(1, M.rgba(col, 1));
        g.fillStyle = gr;

        g.beginPath();
        g.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0);
        g.lineTo(fx + Math.cos(a - halfW) * r1, fy + Math.sin(a - halfW) * r1);
        g.lineTo(fx + Math.cos(a + halfW) * r1, fy + Math.sin(a + halfW) * r1);
        g.closePath();
        g.fill();
      }
      g.restore();
    },

    // Gradiente direcional cinematográfico + partículas bokeh flutuantes (Cinema 2D V5)
    cinemaGrade(g, w = W, h = H, t = 0, opts = {}) {
      const keyCol = opts.keyColor || '#fef08a';
      const keyAlpha = M.clamp(opts.alpha ?? 0.22, 0, 0.7);
      const pos = opts.keyPos || 'topRight';
      const kx = pos === 'topLeft' ? w * 0.14 : (pos === 'bottom' ? w * 0.5 : w * 0.88);
      const ky = pos === 'bottom' ? h * 0.78 : h * 0.16;

      g.save();
      const gr = g.createRadialGradient(kx, ky, 30, kx, ky, Math.hypot(w, h) * 0.72);
      gr.addColorStop(0, M.rgba(keyCol, keyAlpha));
      gr.addColorStop(0.45, M.rgba(keyCol, keyAlpha * 0.35));
      gr.addColorStop(1, 'rgba(9, 12, 29, 0)');
      g.fillStyle = gr;
      g.fillRect(-80, -80, w + 160, h + 160);

      // Partículas bokeh orgânicas acima da faixa das legendas
      const bnd = Layout.getBounds(w, h);
      const bokehCount = opts.bokehCount ?? 10;
      for (let i = 0; i < bokehCount; i++) {
        const bx = (M.hash(i * 19 + 3, 71) * (w - 80) + 40 + Math.sin(t * 0.8 + i) * 28);
        const by = 220 + ((M.hash(i * 29 + 7, 37) * (bnd.subtitleLane.top - 260) - t * (18 + (i % 3) * 9)) % Math.max(120, bnd.subtitleLane.top - 260) + Math.max(120, bnd.subtitleLane.top - 260)) % Math.max(120, bnd.subtitleLane.top - 260);
        const br = 6 + (i % 4) * 5 + Math.sin(t * 2.2 + i) * 2;
        D.circle(g, bx, by, br, M.rgba(keyCol, 0.12 + (i % 3) * 0.04));
      }
      g.restore();
    },

    // Faixa diagonal anime em close extremo nos olhos (dopamina / choque extremo)
    dramaticEyeStrip(g, w = W, h = H, t = 0, opts = {}) {
      const LYT = Layout;
      const bnd = LYT.getBounds(w, h);
      const accent = opts.accent || '#ffd23f';
      const bg = opts.bg || '#1e1b4b';
      const cy = M.clamp(opts.y ?? 650, bnd.safeTop + 120, bnd.subtitleLane.top - 130);
      const stripH = opts.h ?? 176;
      const tilt = opts.tilt ?? -32;
      const sc = opts.t0 != null ? M.clamp(M.spring(t - opts.t0, 210, 14, 0.9), 0, 1.05) : 1;
      if (sc <= 0.03) return;

      g.save();
      g.translate(w * 0.5, cy);
      g.scale(1, sc);
      g.beginPath();
      g.moveTo(-w * 0.54, -stripH * 0.5 - tilt);
      g.lineTo(w * 0.54, -stripH * 0.5 + tilt);
      g.lineTo(w * 0.54, stripH * 0.5 + tilt);
      g.lineTo(-w * 0.54, stripH * 0.5 - tilt);
      g.closePath();

      g.save();
      g.clip();
      g.fillStyle = bg;
      g.fillRect(-w * 0.6, -stripH, w * 1.2, stripH * 2);
      DS.comicActionLines(g, w, h, t, 0, 0, { color: accent, alpha: 0.42, count: 28, innerR: 90, protectSubtitles: false });

      // Close extremo nos olhos com armação dos óculos do Bugui + pupilas estrela neon!
      const jitX = Math.sin(t * 42) * 3.5;
      const jitY = Math.cos(t * 38) * 2.5;
      [-108, 108].forEach((ex, idx) => {
        const ey = (idx === 0 ? -tilt : tilt) * 0.22;
        g.save();
        g.translate(ex + jitX, ey + jitY);
        D.circle(g, 0, 0, 74, '#f8fafc', '#090c1d', 9);
        const pul = 38 + Math.sin(t * 22 + idx) * 6;
        if (opts.mode === 'shock') {
          D.circle(g, 0, 0, 14, '#090c1d');
          D.circle(g, -4, -4, 4.5, '#ffffff');
        } else {
          D.circle(g, 0, 0, 42, '#0f172a');
          D.star(g, 0, 0, pul, 5, accent, t * 4.5 * (idx ? -1 : 1), 0.44);
          D.circle(g, -14, -14, 9, '#ffffff');
        }
        g.restore();
      });
      // Ponte dos óculos conectando as duas lentes
      D.line(g, -34 + jitX, -2 + jitY, 34 + jitX, -2 + jitY, '#090c1d', 12);
      g.restore();

      g.strokeStyle = '#090c1d'; g.lineWidth = 14; g.stroke();
      g.strokeStyle = accent; g.lineWidth = 5; g.stroke();
      g.restore();
    },

    // Carimbo cômico gigante batendo na tela com overshoot ("MENTIRA!", "MITO!", "FAZ ERRADO!")
    stampVerdict(g, w = W, h = H, t = 0, t0 = 0, text = 'MENTIRA!', opts = {}) {
      const dt = t - t0;
      if (dt < 0) return;
      const bnd = Layout.getBounds(w, h);
      const sp = M.spring(dt, 280, 12, 0.85);
      const sc = M.lerp(2.6, 1.0, Math.min(1.18, sp));
      const cy = M.clamp(opts.y ?? 420, bnd.safeTop + 70, bnd.subtitleLane.top - 95);
      const cx = M.clamp(opts.x ?? w * 0.46, bnd.safeLeft + 180, bnd.safeMaxX - 160);
      const rot = opts.rot ?? -0.11;
      const col = opts.color || '#ef4444';
      const fillBg = opts.bg || '#fef08a';

      g.save();
      g.translate(cx, cy);
      g.rotate(rot);
      g.scale(sc, sc);
      g.globalAlpha = M.clamp(dt / 0.06, 0, 1);
      D.setFont(g, { size: opts.size || 52, weight: 900, family: D.FONT.display });
      const tw = g.measureText(text).width;
      const bw = Math.max(240, tw + 74), bh = 88;
      D.rr(g, -bw * 0.5 + 8, -bh * 0.5 + 10, bw, bh, 18, 'rgba(9,12,29,0.52)');
      D.rr(g, -bw * 0.5, -bh * 0.5, bw, bh, 18, fillBg, '#090c1d', 9);
      D.rr(g, -bw * 0.5 + 8, -bh * 0.5 + 8, bw - 16, bh - 16, 12, null, col, 4.5);
      D.text(g, text, 0, 4, {
        size: opts.size || 52, weight: 900, family: D.FONT.display, fill: col,
        stroke: '#090c1d', strokeW: 7, align: 'center', base: 'middle'
      });
      g.restore();
    },

    // Linhas verticais anime de pavor/vergonha descendo no fundo
    doomLines(g, w = W, h = H, t = 0, opts = {}) {
      const alpha = M.clamp(opts.alpha ?? 0.45, 0, 0.9);
      const col = opts.color || '#0f172a';
      const step = Math.floor(t * (opts.fps ?? 15));
      g.save();
      const gr = g.createLinearGradient(0, 0, 0, h * 0.55);
      gr.addColorStop(0, M.rgba(col, alpha * 0.85));
      gr.addColorStop(1, M.rgba(col, 0));
      g.fillStyle = gr;
      g.fillRect(-100, -100, w + 200, h * 0.55);
      for (let i = 0; i < (opts.count ?? 22); i++) {
        const lx = (M.hash(i * 17 + step * 3, 91) * w);
        const lh = h * (0.28 + M.hash(i * 31, 47) * 0.34);
        D.line(g, lx, -40, lx, lh, M.rgba('#090c1d', alpha * 0.72), 4 + (i % 3) * 3);
      }
      g.restore();
    },

    // Balão pontiagudo HQ / Manga de Impacto ("RUGIU!", "PLAF!", "VIXE!") com Safe Zone garantida
    comicCallout(g, cx, cy, text = 'PLAF!', t = 0, t0 = 0, opts = {}) {
      const dt = t - t0;
      if (dt < 0 || (opts.dur != null && dt > opts.dur)) return;
      const bnd = Layout.getBounds();
      const sc = M.clamp(M.spring(dt, 290, 11, 0.85), 0.01, 1.24);
      const exit = (opts.dur != null && dt > opts.dur - 0.14) ? M.clamp((opts.dur - dt) / 0.14) : 1;
      const size = opts.size || 46;
      const bg = opts.bg || '#fef08a';
      const fill = opts.color || '#dc2626';
      const ink = '#090c1d';

      D.setFont(g, { size, weight: 900, family: D.FONT.display });
      const tw = g.measureText(text).width;
      const rx = Math.max(128, tw * 0.72 + 52);
      const ry = Math.max(66, size * 0.96 + 26);
      const box = Layout.clampBox(cx - rx, cy - ry, rx * 2, ry * 2, { allowSubtitleLane: false });
      const drawCx = box.x + rx;
      const drawCy = box.y + ry;

      g.save();
      g.translate(drawCx, drawCy);
      g.scale(sc * exit, sc * exit);
      g.rotate(opts.rot ?? -0.07);
      const spikes = opts.spikes ?? 14;
      const pts = [];
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * M.TAU;
        const radScale = i % 2 === 0 ? 1.16 : 0.82;
        pts.push([Math.cos(a) * rx * radScale, Math.sin(a) * ry * radScale]);
      }
      D.poly(g, pts.map(([px, py]) => [px + 6, py + 8]), 'rgba(9,12,29,0.42)');
      D.poly(g, pts, bg, ink, 6.5);
      D.text(g, text, 0, 2, {
        size, weight: 900, family: D.FONT.display, fill,
        stroke: ink, strokeW: 6, align: 'center', base: 'middle'
      });
      g.restore();

      Layout.registerElement('comicCallout', box, { text, allowOverlap: true }, g);
    },

    // Filtro nostálgico de flashback (vinheta sépia + borda ondulada de memória antiga)
    flashbackGrade(g, w = W, h = H, T = 0, opts = {}) {
      const alpha = M.clamp(opts.alpha ?? 0.24, 0, 0.75);
      g.save();
      g.fillStyle = M.rgba('#d97706', alpha * 0.55);
      g.fillRect(-100, -100, w + 200, h + 200);
      const gr = g.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.24, w * 0.5, h * 0.45, Math.hypot(w, h) * 0.60);
      gr.addColorStop(0, 'rgba(120, 53, 15, 0)');
      gr.addColorStop(1, `rgba(69, 26, 3, ${Math.min(0.85, alpha * 2.4)})`);
      g.fillStyle = gr;
      g.fillRect(-100, -100, w + 200, h + 200);
      // Moldura ondulada periférica fora da zona de legenda
      g.strokeStyle = M.rgba('#fef3c7', 0.46);
      g.lineWidth = 7;
      for (let i = 0; i < 8; i++) {
        const rx = i * 155 + Math.sin(T * 2 + i) * 14;
        D.circle(g, rx, 198, 42, 'rgba(254, 243, 199, 0.08)');
      }
      g.restore();
    },

    // Riscos periféricos de movimento contínuo nas bordas (V8)
    motionWindStreaks(g, w = W, h = H, T = 0, opts = {}) {
      const count = opts.count ?? 12;
      const speed = opts.speed ?? 1280;
      const col = opts.color || 'rgba(255,255,255,0.45)';
      const dir = opts.dir ?? -1; // -1 esq->dir ou baixo->cima
      const vert = !!opts.vertical;
      g.save();
      for (let i = 0; i < count; i++) {
        const r = M.rng(i * 43 + 13);
        const side = i % 2 === 0;
        if (vert) {
          const sx = side ? (24 + r() * 88) : (w - 24 - r() * 88);
          const sy = ((r() * (h + 400) + T * speed * (dir >= 0 ? 1 : -1) + h * 20) % (h + 400)) - 200;
          D.line(g, sx, sy, sx, sy + 70 + r() * 90, col, 3.5 + r() * 2.5);
        } else {
          const sy = 210 + r() * (h - 580);
          const sx = ((r() * (w + 400) + T * speed * (dir >= 0 ? 1 : -1) + w * 20) % (w + 400)) - 200;
          D.line(g, sx, sy, sx + 90 + r() * 110, sy, col, 3.2 + r() * 2.4);
        }
      }
      g.restore();
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = { Layout, DS };
  root.Layout = Layout;
  root.DS = DS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
