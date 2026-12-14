/* bugui_scenes.js — Biblioteca de Cenários Multi-Camadas, Materiais & Props Físicos (window.BS).
 * Depende de: motion.js (M), draw.js (D) e bugui_rig.js (B).
 * Todos os cenários possuem overscan (-300..W+600) para evitar bordas pretas em câmeras vivas.
 */
(function (root) {
  'use strict';
  const M = root.M || require('./motion.js');
  const D = root.D || require('./draw.js');
  const B = root.B || require('./bugui_rig.js');
  const P = B.PALETTE;
  const F = D.FONT;
  const BS = { env: {}, props: {}, mats: {} };

  // =========================================================================
  // 1. MATERIAIS E ACABAMENTOS REUTILIZÁVEIS
  // =========================================================================
  BS.mats = {
    glassSheen(g, x, y, w, h) {
      g.save();
      D.rr(g, x + 18, y + 24, 14, Math.max(20, h - 48), 7, 'rgba(255,255,255,0.22)');
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.beginPath(); g.moveTo(x + w * 0.2, y); g.lineTo(x + w * 0.48, y); g.lineTo(x + w * 0.18, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
      g.restore();
    },

    frostOverlay(g, W, H, amount, t) {
      const a = M.clamp(amount);
      if (a <= 0.02) return;
      g.save();
      g.globalAlpha = a * 0.45;
      const gr = g.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55);
      gr.addColorStop(0, 'rgba(186,230,253,0)');
      gr.addColorStop(1, 'rgba(56,189,248,0.85)');
      g.fillStyle = gr;
      g.fillRect(-200, -200, W + 400, H + 400);
      for (let i = 0; i < 16; i++) {
        const r = M.rng(i * 19 + 4);
        const cx = r() * W, cy = (r() * H + t * 45) % H;
        D.line(g, cx - 10, cy, cx + 10, cy, '#ffffff', 3);
        D.line(g, cx, cy - 10, cx, cy + 10, '#ffffff', 3);
      }
      g.restore();
    },

    scanlineLaser(g, x, y, w, h, prog, t) {
      if (prog <= 0 || prog >= 1) return;
      const sy = y + h * prog;
      D.line(g, x, sy, x + w, sy, P.green, 6);
      D.glow(g, x + w / 2 + Math.sin(t * 6) * 40, sy, 140, P.cyan, 0.35);
    },

    gridFloor(g, W, H, opts = {}) {
      const y0 = opts.y ?? 1445;
      const fill = opts.fill || '#334155';
      const line = opts.line || '#475569';
      const step = opts.step || 110;
      D.rr(g, -300, y0, W + 600, H - y0 + 300, 0, fill, P.outline, 7);
      for (let i = -2; i <= 14; i++) {
        const bx = i * step + (opts.offsetX || 0);
        D.line(g, bx, y0, bx + (bx - W / 2) * 0.45, H + 250, line, 4);
      }
      for (let r = 1; r <= 5; r++) {
        const yy = y0 + r * r * 18;
        D.line(g, -300, yy, W + 300, yy, line, 4);
      }
    },

    // Partículas/poeira em primeiro plano (velocidade 2x para sensação real de profundidade 3D)
    parallaxDust(g, W, H, t, opts = {}) {
      const count = opts.count ?? 18;
      const col = opts.color || 'rgba(255,255,255,0.28)';
      const speedX = opts.speedX ?? 160;
      const speedY = opts.speedY ?? -45;
      g.save();
      for (let i = 0; i < count; i++) {
        const r = M.rng(i * 37 + (opts.seed || 7));
        const px = ((r() * (W + 300) + t * speedX * (0.7 + r() * 0.9)) % (W + 300)) - 150;
        const py = ((r() * (H + 200) + t * speedY * (0.6 + r() * 0.8) + H * 10) % (H + 200)) - 100;
        const rad = (opts.size || 6) * (0.5 + r() * 1.1);
        D.circle(g, px, py, rad, col);
      }
      g.restore();
    },

    // Silhuetas escuras nas extremidades em primeiro plano (criam profundidade sem tampar o centro)
    foregroundSilhouette(g, W, H, t, opts = {}) {
      const col = opts.color || 'rgba(9, 12, 29, 0.55)';
      const sway = Math.sin(t * (opts.speed || 2.1)) * (opts.amp || 18);
      const wSide = opts.width || 56;
      g.save();
      D.poly(g, [[-120 + sway, -100], [wSide + sway, -100], [wSide * 0.55 + sway, H + 100], [-120 + sway, H + 100]], col);
      D.poly(g, [[W - wSide + sway * 0.8, -100], [W + 120 + sway * 0.8, -100], [W + 120 + sway * 0.8, H + 100], [W - wSide * 0.55 + sway * 0.8, H + 100]], col);
      g.restore();
    },

    // Vigas/rajadas em paralaxe rápida nas bordas V8 (mantém variação contínua a 60 FPS mesmo em diálogos calmos)
    foregroundBeams(g, W, H, t, opts = {}) {
      const dir = opts.dir || 'horizontal'; // horizontal|vertical
      const speed = opts.speed ?? (dir === 'vertical' ? 1150 : 880);
      const count = opts.count ?? 4;
      const col = opts.color || 'rgba(9, 12, 29, 0.36)';
      const rim = opts.rimColor || 'rgba(34, 211, 238, 0.16)';
      g.save();
      if (dir === 'vertical') {
        const span = 520;
        const off = (t * speed) % span;
        for (let i = -1; i <= count; i++) {
          const yy = off + i * span - span;
          D.rr(g, -40, yy, 68, 22, 6, col);
          D.rr(g, W - 28, yy + 140, 68, 22, 6, col);
          D.line(g, -40, yy + 22, 28, yy + 22, rim, 3);
        }
      } else {
        const span = 760;
        const off = (t * speed) % span;
        for (let i = -1; i <= count; i++) {
          const xx = W + 240 - (off + i * span);
          if (xx > -160 && xx < W + 160) {
            D.poly(g, [[xx, -120], [xx + 44, -120], [xx - 16, H + 120], [xx - 60, H + 120]], col);
            D.line(g, xx + 44, -120, xx - 16, H + 120, rim, 3);
          }
        }
      }
      // Micro feixes de ar em profundidade fora do centro
      for (let k = 0; k < 6; k++) {
        const isLeft = k % 2 === 0;
        const rx = isLeft ? (35 + (k * 23) % 90) : (W - 35 - (k * 29) % 90);
        const ry = ((t * (280 + k * 55) + k * 290) % (H + 200)) - 100;
        D.line(g, rx, ry, rx, ry + 75, 'rgba(255,255,255,0.16)', 4);
      }
      g.restore();
    }
  };

  // =========================================================================
  // 2. CENÁRIOS MULTI-CAMADAS COM OVERSCAN COMPLETO
  // =========================================================================
  BS.env.gym = function (g, W, H, t, opts = {}) {
    g.save();
    g.fillStyle = '#131836'; g.fillRect(-300, -300, W + 600, H + 600);
    D.sky(g, W + 600, 1420, [[0, '#131836'], [0.6, '#1e2752'], [1, '#2d2a5c']], -300, 1420);
    g.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = -3; i < 15; i++) g.fillRect(i * 95 + 15, -200, 36, 1620);

    const wx = 80, wy = 340, ww = 920, wh = 620;
    g.save(); D.rrPath(g, wx, wy, ww, wh, 20); g.clip();
    D.sky(g, W, wh, [[0, '#312e81'], [0.45, '#be185d'], [0.85, '#f97316'], [1, '#fde047']], wy, wy + wh);
    const cloudX = (t * 22) % (ww + 400);
    D.cumulus(g, wx + ww - cloudX, wy + 180, 0.9, { seed: 1, light: '#fed7aa', shade: '#fb923c' });
    D.cumulus(g, wx + ww - ((cloudX + 520) % (ww + 400)), wy + 250, 0.7, { seed: 2, light: '#fde68a', shade: '#f97316' });
    g.fillStyle = '#1e1b4b';
    [80, 210, 360, 520, 690, 840].forEach((bx, idx) => {
      const bh = 180 + (idx % 3) * 70;
      g.fillRect(bx, wy + wh - bh, 110, bh);
    });
    g.fillStyle = 'rgba(253, 224, 71, 0.12)';
    g.beginPath(); g.moveTo(wx + 120, wy); g.lineTo(wx + 420, wy); g.lineTo(wx + 740, wy + wh); g.lineTo(wx + 240, wy + wh); g.fill();
    g.restore();

    D.rr(g, wx, wy, ww, wh, 20, null, '#0f172a', 12);
    D.line(g, wx + ww / 2, wy, wx + ww / 2, wy + wh, '#0f172a', 10);
    D.line(g, wx, wy + wh * 0.52, wx + ww, wy + wh * 0.52, '#0f172a', 8);

    // Relógio e ventilador
    g.save(); g.translate(185, 225);
    D.circle(g, 0, 0, 58, '#f8fafc', P.outline, 7);
    D.line(g, 0, 0, Math.cos(t * 2) * 34, Math.sin(t * 2) * 34, P.outline, 6);
    D.line(g, 0, 0, Math.cos(t * 14) * 44, Math.sin(t * 14) * 44, P.red, 4);
    D.circle(g, 0, 0, 6, P.outline); g.restore();

    g.save(); g.translate(910, 225);
    D.circle(g, 0, 0, 56, '#1e293b', P.outline, 6);
    for (let b = 0; b < 4; b++) {
      g.save(); g.rotate(t * 18 + (b * Math.PI) / 2); D.rr(g, -10, -44, 20, 44, 8, P.cyan); g.restore();
    }
    D.circle(g, 0, 0, 12, '#94a3b8', P.outline, 3); g.restore();

    D.rr(g, -300, 1380, W + 600, 32, 0, '#334155', P.outline, 6);
    D.rr(g, -300, 1412, W + 600, H - 1412 + 340, 0, '#1e293b');
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 3;
    for (let lx = -180; lx <= W + 180; lx += 180) {
      g.beginPath(); g.moveTo(lx, 1412); g.lineTo(lx + (lx - W / 2) * 0.4, H + 200); g.stroke();
    }

    if (opts.showTreadmill) {
      const tx = 140, ty = 1440, tw = 520;
      D.line(g, tx + 420, ty, tx + 445, ty - 260, '#475569', 18);
      D.line(g, tx + 420, ty, tx + 445, ty - 260, P.outline, 5);
      B.card(g, tx + 350, ty - 330, 180, 95, { r: 16, fill: '#0f172a', stroke: P.outline, lw: 5 });
      D.text(g, opts.treadmillLabel || '03:00h', tx + 440, ty - 292, { size: 22, weight: 900, family: F.mono, fill: P.green, align: 'center' });
      D.text(g, 'CORRENDO', tx + 440, ty - 260, { size: 17, weight: 800, family: F.mono, fill: P.cyan, align: 'center' });
      D.rr(g, tx, ty - 28, tw, 46, 22, '#334155', P.outline, 6);
      g.save(); D.rrPath(g, tx + 8, ty - 22, tw - 16, 32, 16); g.clip();
      g.fillStyle = '#0f172a'; g.fillRect(tx, ty - 28, tw, 46);
      const beltOff = (t * 480) % 56; g.fillStyle = '#475569';
      for (let sx = -56; sx < tw + 56; sx += 56) g.fillRect(tx + sx - beltOff, ty - 22, 14, 34);
      g.restore();
    }
    g.restore();
  };

  BS.env.livingRoom = function (g, W, H, t, opts = {}) {
    g.save();
    g.fillStyle = '#162038'; g.fillRect(-300, -300, W + 600, H + 600);
    D.sky(g, W + 600, 1410, [[0, '#162038'], [1, '#233154']], -300, 1410);
    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = -3; i < 15; i++) g.fillRect(i * 95, -200, 40, 1610);
    D.rr(g, -300, 1385, W + 600, 28, 0, '#473366', P.outline, 5);
    D.rr(g, -300, 1413, W + 600, H - 1413 + 340, 0, '#312147');

    const tvPulse = 0.08 + 0.07 * Math.sin(t * 9.5) + 0.04 * Math.cos(t * 17);
    D.glow(g, 160, 1280, 420, P.cyan, tvPulse);

    D.rr(g, 110, 390, 260, 360, 16, '#0b0e29', '#78350f', 12);
    [[175, 465], [290, 510], [220, 560], [310, 440], [160, 620]].forEach(([sx, sy], idx) => {
      D.circle(g, sx, sy, 2.5 + 1.2 * Math.sin(t * 5 + idx), M.rgba(P.white, 0.5 + 0.5 * Math.sin(t * 5 + idx)));
    });
    const curtainSway = Math.sin(t * 2.2) * 14;
    g.fillStyle = '#475569'; g.strokeStyle = P.outline; g.lineWidth = 4;
    g.beginPath(); g.moveTo(105, 385); g.quadraticCurveTo(155 + curtainSway, 570, 145 + curtainSway, 755); g.lineTo(105, 755); g.closePath(); g.fill(); g.stroke();

    // Abajur quente
    D.line(g, 890, 1413, 890, 890, '#475569', 14);
    D.rr(g, 835, 1395, 110, 22, 8, '#334155', P.outline, 5);
    g.fillStyle = `rgba(253, 224, 71, ${0.15 + 0.04 * Math.sin(t * 4)})`;
    g.beginPath(); g.moveTo(845, 890); g.lineTo(935, 890); g.lineTo(1060, 1413); g.lineTo(720, 1413); g.closePath(); g.fill();
    g.fillStyle = '#fbbf24'; g.strokeStyle = P.outline; g.lineWidth = 5;
    g.beginPath(); g.moveTo(845, 825); g.lineTo(935, 825); g.lineTo(960, 895); g.lineTo(820, 895); g.closePath(); g.fill(); g.stroke();

    if (opts.showSofa !== false) {
      g.fillStyle = '#4c1d95'; g.strokeStyle = P.outline; g.lineWidth = 5;
      g.beginPath(); g.ellipse(W / 2, 1525, 420, 60, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      D.rr(g, 220, 1140, 640, 220, 32, '#1e293b', P.outline, 7);
      D.rr(g, 190, 1255, 700, 165, 28, '#334155', P.outline, 7);
      D.rr(g, 175, 1210, 95, 210, 26, '#475569', P.outline, 6);
      D.rr(g, 810, 1210, 95, 210, 26, '#475569', P.outline, 6);
    }
    g.restore();
  };

  BS.env.cityStreet = function (g, W, H, t, opts = {}) {
    const f = M.clamp(opts.freezeLevel || 0);
    const skyTop = M.mix('#0284c7', '#0f172a', f);
    const skyBot = M.mix('#7dd3fc', '#334155', f);
    const hy = opts.horizonY || 1240;
    const cloudShift = (1 - f) * t * 24;

    g.save();
    g.fillStyle = skyBot; g.fillRect(-300, -300, W + 600, H + 600);
    D.sky(g, W + 600, hy + 100, [[0, skyTop], [1, skyBot]], -300, hy + 100);

    D.circle(g, 180, 340, 56, M.mix('#facc15', '#cbd5e1', f), P.outline, 5);
    D.cumulus(g, 820 - (cloudShift % 900), 420, 110, { light: M.mix('#ffffff', '#94a3b8', f), shade: '#64748b' });

    // Prédios
    [[-40, 520, 220, 440], [210, 450, 240, 510], [480, 540, 210, 420], [720, 470, 260, 490], [1000, 510, 200, 450]].forEach(([bx, by, bw, bh], i) => {
      const bCol = i % 2 ? M.mix('#334155', '#0f172a', f) : M.mix('#475569', '#1e293b', f);
      D.rr(g, bx, hy - bh, bw, bh, 8, bCol, P.outline, 5);
    });

    // Calçada & Rua com overscan
    D.rr(g, -300, hy, W + 600, 80, 0, M.mix('#94a3b8', '#475569', f), P.outline, 6);
    D.rr(g, -300, hy + 80, W + 600, H - hy + 300, 0, M.mix('#334155', '#1e293b', f), P.outline, 6);
    for (let i = -1; i < 6; i++) {
      D.rr(g, i * 240 - ((1 - f) * ((t * 140) % 240)), hy + 220, 120, 22, 6, M.mix('#facc15', '#64748b', f));
    }
    g.restore();
  };

  BS.env.bloodstream = function (g, W, H, t) {
    g.save();
    g.fillStyle = '#2a0618'; g.fillRect(-300, -300, W + 600, H + 600);
    D.sky(g, W + 600, H + 600, [[0, '#2a0618'], [0.5, '#190826'], [1, '#260619']], -300, H + 300);
    for (let i = 0; i < 18; i++) {
      const layer = i % 3, speed = 90 + layer * 130, r = M.rng(i * 31.7);
      const rx = ((r() * (W + 300) + t * speed) % (W + 300)) - 150;
      const ry = 220 + r() * 1350 + Math.sin(t * 2 + i) * 28;
      const rad = 22 + layer * 18;
      g.save(); g.translate(rx, ry); g.rotate(t * (0.4 + r() * 0.8));
      g.fillStyle = `rgba(220,38,38,${0.22 + layer * 0.16})`; g.strokeStyle = `rgba(127,29,29,${0.35 + layer * 0.2})`; g.lineWidth = 4;
      g.beginPath(); g.ellipse(0, 0, rad, rad * 0.68, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    }
    const drawVesselWall = (yBase, isTop) => {
      g.fillStyle = '#4c0519'; g.strokeStyle = P.outline; g.lineWidth = 6;
      g.beginPath(); g.moveTo(-300, isTop ? -300 : H + 300);
      for (let vx = -300; vx <= W + 360; vx += 60) g.lineTo(vx, yBase + Math.sin(vx * 0.01 + t * 3) * 18);
      g.lineTo(W + 300, isTop ? -300 : H + 300); g.closePath(); g.fill(); g.stroke();
    };
    drawVesselWall(115, true); drawVesselWall(1485, false);
    g.restore();
  };

  BS.env.microLab = function (g, W, H, t, opts = {}) {
    g.save();
    g.fillStyle = '#070b1e'; g.fillRect(-300, -300, W + 600, H + 600);
    g.strokeStyle = 'rgba(56, 189, 248, 0.12)'; g.lineWidth = 2;
    for (let y = 0; y <= H; y += 160) D.line(g, -200, y, W + 200, y, 'rgba(56,189,248,0.1)', 2);
    for (let x = 0; x <= W; x += 160) D.line(g, x, -200, x, H + 200, 'rgba(56,189,248,0.1)', 2);

    const particle = opts.particleLabel || 'O₂';
    for (let i = 0; i < 16; i++) {
      const r = M.rng(i * 11.4);
      const px = ((r() * W + t * 90) % (W + 100)) - 50;
      const py = 180 + r() * 1300 + Math.sin(t * 2 + i) * 20;
      D.circle(g, px, py, 16 + r() * 8, 'rgba(34,211,238,0.2)', P.cyan, 2.5);
      D.text(g, particle, px, py + 5, { size: 15, weight: 900, family: F.mono, fill: P.cyan, align: 'center' });
    }
    D.rr(g, -300, 1410, W + 600, H - 1410 + 300, 0, '#0f172a', P.cyan, 4);
    g.restore();
  };

  BS.env.rooftopOverlay = function (g, W, H, img, t) {
    g.save();
    if (img && img.complete && img.naturalWidth > 0) {
      g.drawImage(img, -120, -120, W + 240, H + 240);
    } else {
      g.fillStyle = '#312e81'; g.fillRect(-300, -300, W + 600, H + 600);
      D.sky(g, W + 600, H + 600, [[0, '#312e81'], [0.6, '#be185d'], [1, '#f97316']], -300, H + 300);
    }
    [[520, 1085], [595, 1105], [670, 1105], [750, 1085], [825, 1095], [900, 1100], [975, 1085]].forEach(([bx, by], idx) => {
      D.glow(g, bx, by, 52, '#fef08a', 0.35 + 0.35 * Math.sin(t * 4.5 + idx * 1.1));
    });
    for (let i = 0; i < 20; i++) {
      const r = M.rng(i * 17.9);
      const px = (r() * W + t * (28 + r() * 20)) % W;
      const py = H - ((r() * H + t * (18 + r() * 14)) % H);
      D.circle(g, px, py, 3.5 + r() * 5, M.rgba('#fde047', 0.25 + 0.35 * Math.sin(t * 3 + i)));
    }
    g.restore();
  };

  // =========================================================================
  // 3. PROPS CIENTÍFICOS & GRÁFICOS ANIMADOS REUTILIZÁVEIS
  // =========================================================================
  BS.props.glassTank = function (g, o) {
    const tx = o.x, tw = o.w || 380, th = o.h || 700, ty = (o.baseY || 1090) - th;
    const pct = M.clamp(o.pct || 0), val = Math.round(o.value ?? pct * 100);
    const col = o.color || P.purple, t = o.t || 0;
    D.rr(g, tx, ty, tw, th, 32, 'rgba(15, 23, 42, 0.88)', P.outline, 7);
    g.save(); D.rrPath(g, tx + 6, ty + 6, tw - 12, th - 12, 26); g.clip();
    const levelH = (th - 12) * pct, topY = ty + th - 6 - levelH;
    g.fillStyle = col; g.beginPath(); g.moveTo(tx, topY);
    for (let wx = 0; wx <= tw; wx += 20) g.lineTo(tx + wx, topY + Math.sin(t * 6 + wx * 0.05) * 9);
    g.lineTo(tx + tw, ty + th); g.lineTo(tx, ty + th); g.closePath(); g.fill();
    for (let b = 0; b < 8; b++) {
      const br = M.rng(b * 7 + tx), bProg = ((t * 0.9 + br()) % 1);
      D.circle(g, tx + 35 + br() * (tw - 70), ty + th - 20 - bProg * levelH, 7 + br() * 8, 'rgba(255,255,255,0.45)');
    }
    g.restore();
    BS.mats.glassSheen(g, tx, ty, tw, th);
    D.text(g, val + (o.unit || '%'), tx + tw / 2, ty + 140, { size: 70, weight: 900, family: F.display, fill: P.white, stroke: P.outline, strokeW: 10, align: 'center' });
    if (o.label) D.text(g, o.label, tx + tw / 2, ty + 210, { size: 26, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 6, align: 'center' });
    if (o.sublabel) D.text(g, o.sublabel, tx + tw / 2, ty + th - 45, { size: 23, weight: 800, family: F.ui, fill: P.white, stroke: P.outline, strokeW: 5, align: 'center' });
  };

  BS.props.scale = function (g, o) {
    const cx = o.x || 540, cy = o.y || 740, beamRot = o.tilt || 0, pLoad = M.clamp(o.rightProg ?? 1);
    g.save(); g.translate(cx, cy); g.scale(o.scale || 1, o.scale || 1);
    D.poly(g, [[-120, 210], [120, 210], [0, 10]], '#475569', P.outline, 7);
    g.save(); g.rotate(beamRot);
    D.line(g, -350, 0, 350, 0, '#94a3b8', 18); D.line(g, -350, 0, 350, 0, P.outline, 6);
    D.circle(g, 0, 0, 24, P.yellow, P.outline, 6);

    g.save(); g.translate(-270, 0); g.rotate(-beamRot);
    B.card(g, -135, -195, 270, 180, { fill: o.leftBg || '#ff9f1c', stroke: P.outline, lw: 6 });
    D.text(g, o.leftVal || '10 kg', 0, -105, { size: 54, weight: 900, family: F.display, fill: P.white, stroke: P.outline, strokeW: 8, align: 'center' });
    D.text(g, o.leftLabel || 'GORDURA', 0, -50, { size: 24, weight: 900, family: F.display, fill: P.outline, align: 'center' });
    g.restore();

    g.save(); g.translate(270, M.lerp(-480, 0, pLoad)); g.rotate(-beamRot);
    B.card(g, -125, -245, 250, 230, { r: 36, fill: o.rightBg || P.cyan, stroke: P.outline, lw: 6 });
    D.text(g, o.rightVal || '29 kg', 0, -130, { size: 54, weight: 900, family: F.display, fill: P.outline, align: 'center' });
    D.text(g, o.rightLabel || 'OXIGÊNIO', 0, -70, { size: 22, weight: 900, family: F.display, fill: P.outline, align: 'center' });
    g.restore();
    g.restore(); g.restore();
  };

  BS.props.gaugeBar = function (g, o) {
    const cx = o.x || 540, cy = o.y || 380, w = o.w || 640;
    const pct = M.clamp(o.pct != null ? o.pct : (o.value != null && o.max ? o.value / o.max : 1));
    const col = o.color || (pct < 0.3 ? P.red : P.cyan);
    const valStr = o.displayVal != null ? String(o.displayVal) : (o.value != null ? Math.round(o.value) + (o.unit || '') : Math.round(pct * 100) + (o.unit || '%'));
    g.save(); g.translate(cx, cy);
    B.card(g, -w / 2, -48, w, 96, { r: 20, fill: '#090c1d', stroke: col, lw: 5 });
    D.text(g, o.label || 'NÍVEL', -w / 2 + 28, -10, { size: 21, weight: 900, family: F.display, fill: P.white });
    D.text(g, valStr, w / 2 - 28, -10, { size: 25, weight: 900, family: F.display, fill: col, align: 'right' });
    D.rr(g, -w / 2 + 28, 10, w - 56, 22, 11, '#1e293b');
    D.rr(g, -w / 2 + 28, 10, Math.max(16, (w - 56) * pct), 22, 11, col);
    g.restore();
  };

  BS.props.thermometer = function (g, o) {
    const cx = o.x || 200, cy = o.y || 820, tempC = o.temp ?? 25, minT = o.min ?? -273, maxT = o.max ?? 50;
    const pct = M.clamp((tempC - minT) / Math.max(1, maxT - minT));
    const col = tempC < 0 ? P.blue : P.red;
    g.save(); g.translate(cx, cy);
    D.rr(g, -42, -260, 84, 500, 42, '#f8fafc', P.outline, 7);
    D.circle(g, 0, 260, 64, col, P.outline, 7);
    D.rr(g, -18, 210 - pct * 430, 36, Math.max(30, pct * 430 + 40), 18, col);
    B.card(g, 110, -110, 290, 110, { r: 20, fill: '#090c1d', stroke: col, lw: 5 });
    D.text(g, o.label || 'TEMPERATURA', 255, -68, { size: 19, weight: 800, family: F.ui, fill: '#bae6fd', align: 'center' });
    D.text(g, `${Math.round(tempC)} °C`, 255, -18, { size: 42, weight: 900, family: F.display, fill: col, align: 'center' });
    g.restore();
  };

  // -------------------------------------------------------------------------
  // 5. CENÁRIO DE POÇO E CABINE DE ELEVADOR (Parallax Vertical + Alarme)
  // -------------------------------------------------------------------------
  BS.env.elevatorShaft = function (g, W, H, t, o = {}) {
    const fallSpeed = o.fallSpeed ?? 1200;
    const scrollY = (o.scrollY ?? t * fallSpeed);
    const alarm = o.alarm ?? 0;
    const floorNum = o.floorNum ?? Math.max(1, Math.round(40 - (scrollY / 380) % 40));
    const topGap = o.topGap ?? 220;
    const floorY = o.floorY ?? 1445;

    // Fundo metálico do poço com overscan
    g.save(); g.translate(-250, 0);
    D.sky(g, W + 500, H, [[0, o.bgTop || '#070a1c'], [1, o.bgBot || '#131b36']], -250, H + 250);
    g.restore();

    // Vigas verticais passando no fundo do poço (movimento vertical real!)
    const span = 380;
    const baseOff = scrollY % span;
    for (let i = -2; i <= 7; i++) {
      const by = baseOff + i * span - span;
      D.rr(g, -220, by, W + 440, 24, 0, '#1e293b', P.outline, 4);
      D.rr(g, 64, by - 140, 28, span, 0, '#0f172a', P.outline, 4);
      D.rr(g, W - 92, by - 140, 28, span, 0, '#0f172a', P.outline, 4);
      const fl = Math.max(0, floorNum + (4 - i));
      D.text(g, `${fl}º`, W - 135, by - 55, {
        size: 46, weight: 900, family: F.display, fill: 'rgba(148,163,184,0.28)', align: 'right'
      });
    }

    // Trilhos-guia metálicos
    [118, W - 118].forEach((rx) => {
      D.rr(g, rx - 14, -240, 28, H + 480, 4, '#334155', P.outline, 5);
      D.rr(g, rx - 4, -240, 8, H + 480, 0, '#64748b');
    });

    // Linhas de velocidade verticais em queda
    if (fallSpeed > 250) {
      for (let i = 0; i < 12; i++) {
        const lx = 155 + ((i * 83) % (W - 310));
        const ly = ((scrollY * 1.35 + i * 270) % (H + 400)) - 200;
        D.line(g, lx, ly, lx, ly + 150, 'rgba(56,189,248,0.25)', 4);
      }
    }

    // Cabine interna do elevador
    if (o.interior !== false) {
      D.rr(g, -200, -200, 278, H + 400, 0, '#1e293b', P.outline, 7);
      D.rr(g, W - 78, -200, 278, H + 400, 0, '#1e293b', P.outline, 7);
      D.rr(g, 78, topGap, W - 156, floorY - topGap, 16, 'rgba(15, 23, 42, 0.56)', P.outline, 7);
      D.rr(g, 82, floorY - 380, W - 164, 22, 10, '#94a3b8', P.outline, 5);
      D.rr(g, 40, -180, W - 80, topGap + 180, 0, '#293548', P.outline, 7);
      D.rr(g, W / 2 - 210, topGap - 28, 420, 24, 8, alarm > 0.3 ? P.red : '#e0f2fe', P.outline, 5);
      if (o.ceilingCrack > 0.05) {
        const cx = o.crackX ?? W / 2;
        D.poly(g, [[cx - 54, topGap], [cx - 22, topGap - 26], [cx + 6, topGap - 18], [cx + 42, topGap]], '#090c1d', P.outline, 4);
        D.line(g, cx - 22, topGap - 26, cx - 68, topGap - 52, P.outline, 5);
        D.line(g, cx + 6, topGap - 18, cx + 56, topGap - 46, P.outline, 5);
      }
      BS.mats.gridFloor(g, W, H, { y: floorY, fill: '#334155', line: '#475569', step: 110, offsetX: 0 });
    }

    // Alarme vermelho pulsante
    if (alarm > 0.05) {
      const pulse = (0.5 + 0.5 * Math.sin(t * 14)) * alarm;
      D.glow(g, W / 2, topGap + 20, 440, P.red, 0.34 * pulse);
      D.circle(g, W / 2, topGap + 12, 24, P.red, P.outline, 5);
    }
  };

  // -------------------------------------------------------------------------
  // 6. HORIZONTE ART DECO 1945 (Empire State + Holofotes)
  // -------------------------------------------------------------------------
  BS.env.historicSkyline1945 = function (g, W, H, t, o = {}) {
    g.save(); g.translate(-250, 0);
    D.sky(g, W + 500, H, [[0, o.top || '#13162d'], [1, o.bot || '#29254a']], -250, H + 250);
    g.restore();
    for (let i = 0; i < 2; i++) {
      const bx = i === 0 ? 180 : W - 180;
      const ang = Math.sin(t * 1.4 + i * 2) * 0.25 + (i === 0 ? 0.3 : -0.3);
      g.save();
      g.translate(bx, H - 300);
      g.rotate(ang);
      g.fillStyle = 'rgba(254, 240, 138, 0.12)';
      g.beginPath(); g.moveTo(-24, 0); g.lineTo(-220, -1500); g.lineTo(220, -1500); g.lineTo(24, 0); g.closePath(); g.fill();
      g.restore();
    }
    const blds = [
      [-140, 740, 260, 1200], [90, 620, 220, 1320], [280, 520, 210, 1420],
      [430, 320, 240, 1620],
      [660, 580, 220, 1360], [840, 680, 280, 1260]
    ];
    blds.forEach(([bx, by, bw, bh], idx) => {
      D.rr(g, bx, by, bw, bh, 8, idx === 3 ? '#1e293b' : '#0f172a', P.outline, 6);
      if (idx === 3) {
        D.rr(g, bx + 48, by - 95, bw - 96, 100, 6, '#1e293b', P.outline, 6);
        D.line(g, bx + bw / 2, by - 95, bx + bw / 2, by - 230, '#cbd5e1', 8);
        D.circle(g, bx + bw / 2, by - 234, 12, P.red, P.outline, 4);
      }
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 3; c++) {
          const on = ((idx * 17 + r * 11 + c * 7) % 3) !== 0;
          if (!on) continue;
          D.rr(g, bx + 28 + c * ((bw - 76) / 2.2), by + 48 + r * 54, 26, 30, 3, 'rgba(251, 191, 36, 0.45)');
        }
      }
    });
  };

  // -------------------------------------------------------------------------
  // 7. VETORES COMPARATIVOS DE VELOCIDADE (-85 vs +5 = -80 km/h)
  // -------------------------------------------------------------------------
  BS.props.velocityComparison = function (g, o = {}) {
    const cx = o.x ?? 540, cy = o.y ?? 620;
    const vDown = o.vDown ?? 85, vUp = o.vUp ?? 5, vNet = o.vNet ?? (vDown - vUp);
    const t = o.t ?? 0;
    const showNet = o.showNet ?? true;
    g.save();
    g.translate(cx, cy);
    g.scale(o.scale ?? 1, o.scale ?? 1);
    B.card(g, -430, -200, 860, 390, { r: 28, fill: '#0b0e29', stroke: P.cyan, lw: 6 });

    D.arrow(g, -295, -135, -295, 95, { color: P.red, stroke: P.outline, lw: 16, head: 34 });
    D.text(g, `-${Math.round(vDown)} km/h`, -295, 145, {
      size: 38, weight: 900, family: F.display, fill: P.coral, stroke: P.outline, strokeW: 6, align: 'center'
    });
    D.text(g, 'ELEVADOR', -295, -158, { size: 22, weight: 900, family: F.ui, fill: '#fca5a5', align: 'center' });

    D.text(g, '+', -165, 5, { size: 54, weight: 900, family: F.display, fill: P.white, align: 'center' });

    const upLen = Math.max(36, Math.min(180, (vUp / 85) * 230));
    D.arrow(g, -40, 35, -40, 35 - upLen, { color: P.cyan, stroke: P.outline, lw: 12, head: 24 });
    D.text(g, `+${Math.round(vUp)} km/h`, -40, 145, {
      size: 38, weight: 900, family: F.display, fill: P.cyan, stroke: P.outline, strokeW: 6, align: 'center'
    });
    D.text(g, 'SEU PULO', -40, -158, { size: 22, weight: 900, family: F.ui, fill: '#bae6fd', align: 'center' });

    D.text(g, '=', 100, 5, { size: 54, weight: 900, family: F.display, fill: P.white, align: 'center' });

    if (showNet) {
      const pulse = 1 + Math.sin(t * 12) * 0.05;
      g.save();
      g.translate(265, 0);
      g.scale(pulse, pulse);
      D.rr(g, -135, -135, 270, 270, 24, '#450a0a', P.red, 6);
      D.arrow(g, 0, -95, 0, 55, { color: P.yellow, stroke: P.outline, lw: 16, head: 34 });
      D.text(g, `${Math.round(vNet)} km/h`, 0, 108, {
        size: 40, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 6, align: 'center'
      });
      g.restore();
    }
    g.restore();
  };

  // -------------------------------------------------------------------------
  // 8. CABOS DE AÇO ENROLADOS (MOLA AMORTECEDORA)
  // -------------------------------------------------------------------------
  BS.props.springCables = function (g, o = {}) {
    const cx = o.x ?? 540, baseY = o.y ?? 1445, w = o.w ?? 380;
    const compress = M.clamp(o.compress ?? 0, 0, 0.72);
    const coils = o.coils ?? 7;
    const totalH = (o.h ?? 260) * (1 - compress);
    const step = totalH / coils;

    g.save();
    g.translate(cx, baseY);
    D.rr(g, -w * 0.65, 0, w * 1.3, 44, 10, '#475569', P.outline, 6);
    for (let i = 0; i < coils; i++) {
      const y1 = -i * step;
      const y2 = -(i + 0.5) * step;
      const y3 = -(i + 1) * step;
      const dx = w * (0.45 - i * 0.02);
      D.line(g, -dx, y1, dx, y2, P.outline, 24);
      D.line(g, -dx, y1, dx, y2, '#94a3b8', 14);
      D.line(g, dx, y2, -dx, y3, P.outline, 24);
      D.line(g, dx, y2, -dx, y3, '#cbd5e1', 14);
    }
    g.restore();
  };

  // -------------------------------------------------------------------------
  // 9. ONDA DE DISTRIBUIÇÃO DE FORÇA G NO CHÃO
  // -------------------------------------------------------------------------
  BS.props.gForceWave = function (g, cx, cy, w, t, o = {}) {
    const col = o.color || P.lime;
    const n = o.arrows ?? 6;
    g.save();
    g.translate(cx, cy);
    for (let i = 0; i < n; i++) {
      const ax = M.lerp(-w * 0.45, w * 0.45, i / Math.max(1, n - 1));
      const bob = Math.sin(t * 9 + i * 0.6) * 8;
      D.arrow(g, ax, -52 + bob, ax, 6 + bob, { color: col, stroke: P.outline, lw: 9, head: 18 });
    }
    for (let r = 0; r < 2; r++) {
      const u = (t * 1.2 + r * 0.5) % 1;
      g.strokeStyle = col;
      g.lineWidth = 5 * (1 - u);
      g.beginPath();
      g.ellipse(0, 12, M.lerp(40, w * 0.65, u), M.lerp(8, 28, u), 0, 0, M.TAU);
      g.stroke();
    }
    g.restore();
  };

  // =========================================================================
  // 10. MATERIAIS CINEMATOGRÁFICOS V2 (SOMBRAS DE CONTATO + LUZ VOLUMÉTRICA)
  // =========================================================================
  BS.mats.contactShadow = function (g, x, y, rx = 95, ry = 24, alpha = 0.42) {
    g.save();
    const gr = g.createRadialGradient(x, y, rx * 0.1, x, y, rx);
    gr.addColorStop(0, `rgba(4, 7, 20, ${alpha})`);
    gr.addColorStop(0.65, `rgba(4, 7, 20, ${alpha * 0.45})`);
    gr.addColorStop(1, 'rgba(4, 7, 20, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, M.TAU);
    g.fill();
    g.restore();
  };

  BS.mats.volumetricBeam = function (g, x1, y1, x2, y2, w1 = 60, w2 = 240, color = '255, 220, 140', alpha = 0.16) {
    g.save();
    const gr = g.createLinearGradient(x1, y1, x2, y2);
    gr.addColorStop(0, `rgba(${color}, ${alpha})`);
    gr.addColorStop(1, `rgba(${color}, 0)`);
    g.fillStyle = gr;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    g.beginPath();
    g.moveTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5);
    g.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5);
    g.lineTo(x2 - nx * w2 * 0.5, y2 - ny * w2 * 0.5);
    g.lineTo(x2 + nx * w2 * 0.5, y2 + ny * w2 * 0.5);
    g.closePath();
    g.fill();
    g.restore();
  };

  // Cache offscreen estático determinístico para acelerar renders em CPU
  const _envCache = new Map();
  function getEnvLayer(key, w, h, drawFn) {
    if (typeof document === 'undefined') return null;
    if (_envCache.has(key)) return _envCache.get(key);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const og = cv.getContext('2d');
    drawFn(og);
    _envCache.set(key, cv);
    return cv;
  }

  // =========================================================================
  // 11. CENÁRIO V2: CABINE DE AVIÃO EM 3 CAMADAS COM PROFUNDIDADE & LUZ (CACHEADA)
  // =========================================================================
  BS.env.airplaneCabin = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1445;
    const redAlert = opts.redAlert ?? false;
    const frost = M.clamp(opts.frost ?? 0, 0, 1);
    const windSpeed = opts.windSpeed ?? 380;
    const doorPull = opts.doorPull ?? 0; // 0..1 puxando alavanca
    const windowCrack = opts.windowCrack ?? 0; // 0..1 rachadura na janela
    const showDoor = opts.showDoor ?? true;
    const showMasks = opts.showMasks ?? false;

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`cabBack_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      D.sky(og, W + 600, H + 600, [
        [0, '#090f24'],
        [0.35, '#131f42'],
        [0.72, '#1c2b54'],
        [1, '#0b1229']
      ], -300, H + 300);
      for (let i = -2; i <= 10; i++) {
        const rx = i * 165;
        og.fillStyle = 'rgba(255,255,255,0.03)';
        og.fillRect(rx, -200, 18, floorY + 200);
        og.fillStyle = 'rgba(0,0,0,0.22)';
        og.fillRect(rx + 18, -200, 8, floorY + 200);
      }
      D.rr(og, -280, -180, W + 560, 440, 36, '#1e293b', P.outline, 8);
      D.rr(og, -260, 195, W + 520, 62, 16, '#334155', P.outline, 6);
      og.restore();
    });

    const frontLayer = getEnvLayer(`cabFront_${W}_${H}_${floorY}_${showDoor ? 1 : 0}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      if (showDoor) {
        const dx = 695, dy = 345, dw = 335, dh = 975;
        D.rr(og, dx - 16, dy - 16, dw + 32, dh + 32, 34, '#0f172a', P.outline, 8);
        D.rr(og, dx, dy, dw, dh, 26, '#475569', P.outline, 8);
        D.rr(og, dx + 22, dy + 22, dw - 44, dh - 44, 18, '#64748b', '#334155', 5);
        D.rr(og, dx + 55, dy - 64, 225, 48, 10, '#7f1d1d', P.outline, 5);
        D.text(og, 'SAÍDA / EXIT', dx + 167, dy - 39, { size: 22, weight: 900, family: F.ui, fill: '#fef2f2', align: 'center' });
        D.rr(og, dx + 102, dy + 115, 130, 180, 56, null, '#0f172a', 10);
        D.rr(og, dx + 68, dy + 540, 200, 74, 10, '#facc15', P.outline, 5);
        D.text(og, 'PUXE PARA ABRIR', dx + 168, dy + 577, { size: 17, weight: 900, family: F.ui, fill: P.outline, align: 'center' });
      }
      const seatXs = showDoor ? [80, 280, 480] : [120, 380, 640, 880];
      seatXs.forEach((sx) => {
        D.rr(og, sx, floorY - 355, 155, 290, 26, '#1e3a8a', P.outline, 7);
        D.rr(og, sx + 18, floorY - 340, 119, 64, 16, '#2563eb', P.outline, 4);
        D.rr(og, sx - 10, floorY - 115, 175, 115, 18, '#172554', P.outline, 6);
      });
      BS.mats.gridFloor(og, W, H, { y: floorY, fill: '#1e293b', line: '#334155', step: 130 });
      D.rr(og, 360, floorY, 360, H - floorY + 250, 0, '#0f172a', '#38bdf8', 4);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Faixa LED de teto animada
    const ledCol = redAlert ? (Math.sin(t * 14) > 0 ? '#ef4444' : '#7f1d1d') : '#38bdf8';
    D.rr(g, -260, 260, W + 520, 14, 7, ledCol);
    D.glow(g, W * 0.5, 267, redAlert ? 420 : 280, ledCol, redAlert ? 0.36 : 0.18);

    // Janelas ovais com Céu Exterior a 10.600m + Nuvens em alta velocidade
    const winPositions = showDoor ? [150, 430] : [160, 470, 780];
    winPositions.forEach((wx, idx) => {
      const wy = 460, ww = 185, wh = 265;
      g.save();
      D.rrPath(g, wx, wy, ww, wh, 82);
      g.clip();
      D.sky(g, ww + 20, wh + 20, [
        [0, '#020617'],
        [0.45, '#0f172a'],
        [0.8, '#0284c7'],
        [1, '#7dd3fc']
      ], wy, wy + wh);
      const cxOff = ((t * windSpeed + idx * 140) % (ww + 260));
      D.cumulus(g, wx + ww - cxOff + 60, wy + 185, 78, { seed: idx + 3, light: '#f8fafc', shade: '#94a3b8' });
      BS.mats.glassSheen(g, wx, wy, ww, wh);
      if (windowCrack > 0.05) {
        g.strokeStyle = '#e0f2fe';
        g.lineWidth = 4;
        const cx = wx + ww * 0.5, cy = wy + wh * 0.5;
        for (let k = 0; k < 7; k++) {
          const ang = k * 0.9 + 0.3;
          const len = (30 + (k % 3) * 28) * windowCrack;
          g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len); g.stroke();
        }
      }
      g.restore();
      D.rr(g, wx, wy, ww, wh, 82, null, '#0f172a', 12);
      D.rr(g, wx + 8, wy + 8, ww - 16, wh - 16, 74, null, '#64748b', 4);
      BS.mats.volumetricBeam(g, wx + ww * 0.5, wy + wh * 0.6, wx + ww * 0.5 + 160, floorY + 80, 120, 320, redAlert ? '248, 113, 113' : '125, 211, 252', 0.12);
    });

    // Visor da porta (céu animado antes da camada estática da porta/poltronas)
    if (showDoor) {
      const dx = 695, dy = 345;
      g.save();
      D.rrPath(g, dx + 102, dy + 115, 130, 180, 56);
      g.clip();
      D.sky(g, 140, 190, [[0, '#020617'], [0.6, '#0369a1'], [1, '#bae6fd']], dy + 115, dy + 295);
      const vx = (t * windSpeed * 0.9) % 180;
      D.cumulus(g, dx + 220 - vx, dy + 250, 56, { seed: 9, light: '#f8fafc', shade: '#94a3b8' });
      BS.mats.glassSheen(g, dx + 102, dy + 115, 130, 180);
      g.restore();
    }

    if (frontLayer) g.drawImage(frontLayer, -300, -300);

    // Alavanca vermelha da porta (rotaciona dinamicamente com doorPull)
    if (showDoor) {
      const dx = 695, dy = 345;
      g.save();
      g.translate(dx + 167, dy + 425);
      D.rr(g, -92, -38, 184, 76, 14, '#1e293b', P.outline, 6);
      g.rotate(-doorPull * 0.75);
      D.rr(g, -68, -18, 136, 36, 10, '#ef4444', P.outline, 5);
      D.circle(g, -42, 0, 10, '#fef2f2', P.outline, 3);
      g.restore();
    }

    if (showMasks) {
      [210, 510, 810].forEach((mx, i) => {
        BS.props.oxygenMask(g, mx, 275, t + i * 0.7, { swing: 0.35 + i * 0.1 });
      });
    }

    if (frost > 0.02) {
      BS.mats.frostOverlay(g, W, H, frost, t);
    }

    const vig = g.createRadialGradient(W * 0.5, H * 0.45, W * 0.32, W * 0.5, H * 0.5, W * 0.85);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,23,0.52)');
    g.fillStyle = vig;
    g.fillRect(-300, -300, W + 600, H + 600);

    g.restore();
  };

  // =========================================================================
  // 12. CENÁRIO V2: RAIO-X DA PORTA PLUGUE (11 TONELADAS DE PRESSÃO)
  // =========================================================================
  BS.env.airplaneCrossSection = function (g, W, H, t, opts = {}) {
    g.save();
    D.sky(g, W + 600, H + 600, [[0, '#020617'], [0.5, '#0b1120'], [1, '#1e1b4b']], -300, H + 300);

    // Lado Esquerdo: INTERIOR (Cabine Pressurizada 11 PSI)
    // Lado Direito: EXTERIOR (3.5 PSI, -50°C)
    const splitX = 580;
    D.rr(g, -300, -200, splitX + 300, H + 400, 0, 'rgba(14, 165, 233, 0.12)');
    D.rr(g, splitX, -200, W - splitX + 300, H + 400, 0, 'rgba(2, 6, 23, 0.72)');

    // Parede da Fuselagem com vão em cunha (Plug Door)
    D.rr(g, splitX - 36, -200, 72, 620, 12, '#475569', P.outline, 7);
    D.rr(g, splitX - 36, 1090, 72, H - 800, 12, '#475569', P.outline, 7);

    // A Porta em Cunha (mais larga por dentro que o buraco!)
    const shake = Math.sin(t * 28) * (opts.pullForce ? 3.5 : 0);
    g.save();
    g.translate(splitX + shake, 755);
    g.fillStyle = '#facc15';
    g.strokeStyle = P.outline;
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(-64, -365);
    g.lineTo(38, -320);
    g.lineTo(38, 320);
    g.lineTo(-64, 365);
    g.closePath();
    g.fill();
    g.stroke();
    D.text(g, 'PORTA PLUGUE', -12, 0, { size: 22, weight: 900, family: F.ui, fill: P.outline, align: 'center', rotate: -Math.PI / 2 });
    g.restore();

    // Setas de Pressão Interna (11 TONELADAS empurrando pra fora)
    for (let i = 0; i < 5; i++) {
      const ay = 470 + i * 140;
      const pulse = Math.sin(t * 8 + i) * 14;
      D.arrow(g, 250 + pulse, ay, 480 + pulse, ay, P.outline, 20, 34);
      D.arrow(g, 254 + pulse, ay, 474 + pulse, ay, P.cyan, 12, 26);
    }
    D.text(g, 'PRESSÃO INTERNA: 11 PSI', 270, 360, { size: 26, weight: 900, family: F.display, fill: P.cyan, stroke: P.outline, strokeW: 6, align: 'center' });
    D.text(g, 'EXTERIOR: 3.5 PSI', 840, 360, { size: 26, weight: 900, family: F.display, fill: '#94a3b8', stroke: P.outline, strokeW: 6, align: 'center' });

    // Medidor Gigante de Força Total (posicionado acima da zona de legenda mesmo com zoom)
    B.card(g, 80, 1010, 920, 160, { r: 24, fill: '#1e1b4b', stroke: P.yellow, lw: 6 });
    D.text(g, 'FORÇA TRAVANDO A PORTA: +11 TONELADAS!', 540, 1068, { size: 32, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 7, align: 'center' });
    D.text(g, '(Equivalente a 2 elefantes sentados em cima da maçaneta)', 540, 1124, { size: 22, weight: 800, family: F.ui, fill: P.white, align: 'center' });

    g.restore();
  };

  // =========================================================================
  // 13. CENÁRIO V2: PISTA DE POUSO (CASO REAL 2023 - 200m DE ALTITUDE)
  // =========================================================================
  BS.env.runwayLanding = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1445;
    g.save();
    D.sky(g, W + 600, floorY + 250, [[0, '#0f172a'], [0.45, '#1e3a8a'], [0.85, '#f97316'], [1, '#fde047']], -250, floorY);
    // Horizonte da cidade
    g.fillStyle = '#0f172a';
    for (let i = -2; i < 14; i++) {
      const bh = 90 + ((i * 53) % 130);
      g.fillRect(i * 110, floorY - bh, 96, bh);
    }
    // Pista de pouso com luzes de aproximação passando rápido
    D.rr(g, -300, floorY, W + 600, H - floorY + 300, 0, '#1e293b', P.outline, 7);
    const dashOff = (t * 950) % 240;
    for (let i = -1; i < 8; i++) {
      const x = i * 240 - dashOff;
      D.rr(g, x, floorY + 120, 130, 22, 6, '#f8fafc');
      D.circle(g, x + 65, floorY + 38, 12, '#22c55e', P.outline, 3);
      D.glow(g, x + 65, floorY + 38, 45, '#22c55e', 0.5);
    }
    g.restore();
  };

  // =========================================================================
  // 14. PROPS V2: MÁSCARA DE OXIGÊNIO & CRONÔMETRO DE HIPÓXIA
  // =========================================================================
  BS.props.oxygenMask = function (g, x, y, t, opts = {}) {
    const swing = Math.sin(t * 4.5) * (opts.swing ?? 0.25);
    const len = opts.len ?? 240;
    g.save();
    g.translate(x, y);
    g.rotate(swing);
    D.line(g, 0, 0, 0, len, '#e2e8f0', 7);
    D.line(g, 0, 0, 0, len, '#94a3b8', 3);
    // Copinho amarelo
    g.beginPath();
    g.moveTo(-26, len);
    g.lineTo(26, len);
    g.lineTo(18, len + 48);
    g.lineTo(-18, len + 48);
    g.closePath();
    g.fillStyle = '#facc15';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = P.outline;
    g.stroke();
    // Saco reservatório plástico
    D.rr(g, -14, len + 48, 28, 52, 12, 'rgba(248,250,252,0.55)', '#cbd5e1', 3);
    g.restore();
  };

  BS.props.hypoxiaTimer = function (g, x, y, secsLeft, t) {
    g.save();
    g.translate(x, y);
    const pulse = 1 + Math.sin(t * 14) * 0.04;
    g.scale(pulse, pulse);
    B.card(g, -175, -90, 350, 180, { r: 24, fill: '#450a0a', stroke: P.red, lw: 6 });
    D.text(g, 'CONSCIÊNCIA ÚTIL', 0, -50, { size: 20, weight: 900, family: F.ui, fill: '#fca5a5', align: 'center' });
    D.text(g, `${Math.max(0, Math.ceil(secsLeft))}s`, 0, 22, { size: 74, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 8, align: 'center' });
    g.restore();
  };

  // =========================================================================
  // 15. CENÁRIO V6: CLOSE EXTREMO DA ALAVANCA & TRAVA PNEUMÁTICA (ECU)
  // =========================================================================
  BS.env.airplaneHandleCloseUp = function (g, W, H, t, opts = {}) {
    const pull = M.clamp(opts.pull ?? 0.5, 0, 1);
    const tremor = Math.sin(t * 36) * (0.04 + pull * 0.08);
    const showHands = opts.showHands !== false;
    const redAlert = opts.redAlert ?? false;

    g.save();
    D.sky(g, W + 400, H + 400, [[0, '#1e293b'], [0.5, '#334155'], [1, '#0f172a']], -200, H + 200);

    // Painel metálico gigante da porta com rebites
    D.rr(g, 45, 290, W - 90, H - 640, 44, '#475569', P.outline, 10);
    D.rr(g, 82, 330, W - 164, H - 720, 30, '#64748b', '#1e293b', 6);
    [[120, 370], [W - 120, 370], [120, H - 430], [W - 120, H - 430]].forEach(([rx, ry]) => {
      D.circle(g, rx, ry, 14, '#cbd5e1', P.outline, 4);
    });

    // Faixa de perigo amarelo/preto no topo da porta
    g.save();
    D.rrPath(g, 110, 355, W - 220, 74, 14);
    g.clip();
    D.rr(g, 110, 355, W - 220, 74, 0, '#facc15');
    g.fillStyle = '#090c1d';
    const stripeOff = (t * 45) % 64;
    for (let sx = 40; sx < W; sx += 64) {
      g.beginPath();
      g.moveTo(sx + stripeOff, 355);
      g.lineTo(sx + stripeOff + 28, 355);
      g.lineTo(sx + stripeOff - 10, 429);
      g.lineTo(sx + stripeOff - 38, 429);
      g.closePath();
      g.fill();
    }
    g.restore();
    D.rr(g, 110, 355, W - 220, 74, 14, null, P.outline, 6);

    // Manômetro gigante de pressão diferencial (canto direito)
    g.save();
    g.translate(825, 585);
    D.circle(g, 0, 0, 128, '#0f172a', P.outline, 8);
    D.circle(g, 0, 0, 106, '#f8fafc', P.outline, 5);
    g.lineCap = 'round';
    g.lineWidth = 16;
    g.strokeStyle = '#22c55e';
    g.beginPath(); g.arc(0, 0, 82, Math.PI * 0.85, Math.PI * 1.4); g.stroke();
    g.strokeStyle = '#ef4444';
    g.beginPath(); g.arc(0, 0, 82, Math.PI * 1.4, Math.PI * 2.15); g.stroke();
    const needleAng = Math.PI * 2.02 + Math.sin(t * 28) * 0.09;
    D.line(g, 0, 0, Math.cos(needleAng) * 74, Math.sin(needleAng) * 74, '#ef4444', 8);
    D.circle(g, 0, 0, 15, P.outline);
    D.text(g, '8.5 PSI', 0, 44, { size: 22, weight: 900, family: F.ui, fill: '#b91c1c', align: 'center' });
    g.restore();

    // Fluxo de pressão ciano bloqueando a porta por dentro
    for (let i = 0; i < 4; i++) {
      const ay = 680 + i * 115;
      const push = Math.sin(t * 10 + i * 0.8) * 16;
      D.arrow(g, 130 + push, ay, 360 + push, ay, P.outline, 20, 32);
      D.arrow(g, 134 + push, ay, 354 + push, ay, P.cyan, 12, 24);
    }
    D.text(g, '+11 TONELADAS', 245, 615, { size: 30, weight: 900, family: F.display, fill: P.cyan, stroke: P.outline, strokeW: 6, align: 'center' });

    // Caixa central da alavanca vermelha gigante
    const cx = 560, cy = 890;
    D.rr(g, cx - 220, cy - 110, 440, 220, 32, '#0f172a', P.outline, 8);
    D.rr(g, cx - 195, cy - 85, 390, 170, 22, redAlert ? '#450a0a' : '#1e293b', '#334155', 5);

    // Alavanca vermelha em close + tremor de força impossível
    g.save();
    g.translate(cx - 105, cy);
    g.rotate(-pull * 0.22 + tremor);
    D.circle(g, 0, 0, 48, '#cbd5e1', P.outline, 7);
    D.rr(g, -18, -32, 340, 64, 24, '#ef4444', P.outline, 8);
    D.rr(g, 18, -16, 260, 14, 7, '#fca5a5');
    D.text(g, 'TRAVADA!', 170, 10, { size: 28, weight: 900, family: F.display, fill: P.white, stroke: P.outline, strokeW: 5, align: 'center' });

    // Mãos do Bugui segurando e puxando a alavanca em close!
    if (showHands) {
      const gripY = 12 + Math.sin(t * 32) * 5;
      // Manga do moletom azul saindo de baixo
      D.line(g, 175, gripY + 40, 220, gripY + 320, '#0b7dff', 86);
      D.line(g, 175, gripY + 40, 220, gripY + 320, P.outline, 96);
      D.line(g, 175, gripY + 40, 220, gripY + 320, '#0b7dff', 80);
      // Dedos agarrados na barra
      for (let f = 0; f < 4; f++) {
        D.rr(g, 105 + f * 36, gripY - 38, 32, 74, 14, P.skin, P.outline, 6);
      }
      // Gotas de suor voando do esforço
      const sw = (t * 2.4) % 1;
      [[-40, -110], [280, -90], [320, -40]].forEach(([sx, sy], i) => {
        const dropY = sy - Math.sin((sw + i * 0.3) % 1 * Math.PI) * 55;
        D.circle(g, sx + sw * 30, dropY, 10, P.cyan, P.outline, 3.5);
      });
    }
    g.restore();

    g.restore();
  };

  // =========================================================================
  // 16. CENÁRIO V6: VISÃO EXTERNA DO AVIÃO A 10.600M DE ALTITUDE
  // =========================================================================
  BS.env.airplaneExterior = function (g, W, H, t, opts = {}) {
    const doorOpen = opts.doorOpen ?? false;
    const shakeY = Math.sin(t * 7.5) * 14 + Math.cos(t * 4.2) * 8;
    const roll = Math.sin(t * 2.6) * 0.025;

    g.save();
    D.sky(g, W + 600, H + 600, [[0, '#020617'], [0.42, '#0c4a6e'], [0.78, '#0284c7'], [1, '#e0f2fe']], -300, H + 300);

    // Linhas de vento estratosférico em altíssima velocidade
    for (let i = 0; i < 14; i++) {
      const speed = 1350 + (i % 4) * 320;
      const lx = W + 250 - ((t * speed + i * 240) % (W + 700));
      const ly = 260 + (i * 117) % (H - 420);
      const len = 140 + (i % 3) * 110;
      D.line(g, lx, ly, lx + len, ly, 'rgba(224,242,254,0.34)', 4);
    }

    // Camada de nuvens distante
    for (let i = 0; i < 6; i++) {
      const nx = W + 300 - ((t * 280 + i * 280) % (W + 650));
      D.cumulus(g, nx, 1260 + (i % 2) * 85, 130, { seed: i + 10, light: '#f8fafc', shade: '#94a3b8' });
    }

    // Jato Comercial (visão lateral estilizada em 3D cartoon)
    g.save();
    g.translate(W * 0.52, 860 + shakeY);
    g.rotate(roll);

    // Cauda vertical (Leme)
    D.poly(g, [[260, -110], [420, -330], [505, -330], [425, -90]], '#0284c7', P.outline, 8);
    // Rastros brancos do motor (Contrails)
    for (let r = 0; r < 5; r++) {
      const off = ((t * 9 + r * 0.4) % 2);
      D.circle(g, 190 + off * 280, 125 + Math.sin(t * 14 + r) * 8, 22 - off * 8, 'rgba(248,250,252,0.55)');
    }

    // Fuselagem principal
    g.beginPath();
    g.moveTo(-460, 20);
    g.quadraticCurveTo(-455, -95, -240, -110);
    g.lineTo(440, -105);
    g.quadraticCurveTo(510, -70, 500, 35);
    g.lineTo(420, 72);
    g.lineTo(-270, 82);
    g.quadraticCurveTo(-445, 76, -460, 20);
    g.closePath();
    g.fillStyle = '#f8fafc';
    g.fill();
    g.lineWidth = 9;
    g.strokeStyle = P.outline;
    g.stroke();

    // Faixa lateral azul
    D.rr(g, -330, 8, 760, 28, 8, '#0284c7');
    // Para-brisa do cockpit
    D.poly(g, [[-415, -22], [-345, -72], [-275, -72], [-290, -18]], '#0f172a', P.outline, 6);

    // Fileira de janelinhas brilhantes
    for (let w = -210; w <= 310; w += 42) {
      D.rr(g, w, -56, 20, 30, 8, '#fde047', P.outline, 3.5);
    }

    // Porta aberta explodindo se doorOpen === true!
    if (doorOpen) {
      D.rr(g, -95, -80, 74, 140, 12, '#020617', P.red, 6);
      for (let k = 0; k < 5; k++) {
        const sp = ((t * 4 + k * 0.2) % 1);
        D.circle(g, -60 + sp * 220, -10 + Math.sin(sp * 9) * 35, 24 * (1 - sp * 0.5), `rgba(224,242,254,${0.85 * (1 - sp)})`);
      }
    }

    // Asa + Turbina gigante em primeiro plano
    D.poly(g, [[-40, 42], [180, 42], [295, 215], [75, 215]], '#cbd5e1', P.outline, 8);
    D.rr(g, -90, 74, 175, 92, 42, '#475569', P.outline, 8);
    D.circle(g, -82, 120, 44, '#0f172a', P.outline, 6);
    D.circle(g, -84, 120, 14, '#cbd5e1', P.outline, 3);
    const fanA = (t * 28) % Math.PI;
    D.line(g, -84 + Math.cos(fanA) * 32, 120 + Math.sin(fanA) * 32, -84 - Math.cos(fanA) * 32, 120 - Math.sin(fanA) * 32, '#94a3b8', 5);
    g.restore();

    // Camada de nuvens rápida em primeiro plano
    for (let i = 0; i < 4; i++) {
      const fx = W + 380 - ((t * 880 + i * 420) % (W + 850));
      D.cumulus(g, fx, 1480 + (i % 2) * 50, 175, { seed: i + 25, light: '#ffffff', shade: '#cbd5e1' });
    }

    // Medidor de Altitude HUD limpo (canto superior direito com margem segura para zoom)
    B.card(g, W - 405, 315, 310, 118, { r: 20, fill: 'rgba(11,14,41,0.88)', stroke: P.cyan, lw: 5 });
    D.text(g, 'ALTITUDE DE CRUZEIRO', W - 250, 355, { size: 17, weight: 900, family: F.ui, fill: P.cyan, align: 'center' });
    D.text(g, '10.600 m  |  850 km/h', W - 250, 400, { size: 22, weight: 900, family: F.display, fill: P.yellow, align: 'center' });

    g.restore();
  };

  // =========================================================================
  // 17. CENÁRIO V6: TELA DIVIDIDA COMIC (BUGUI VS LUA — DISPUTA RÁPIDA)
  // =========================================================================
  BS.env.splitBanter = function (g, W, H, t, opts = {}) {
    const topBg = opts.topBg || '#1e1b4b';
    const botBg = opts.botBg || '#0c4a6e';
    const boltCol = opts.boltCol || P.yellow;
    const splitY = H * 0.49;

    g.save();
    // Painel superior (diagonal)
    g.beginPath();
    g.moveTo(-100, -100);
    g.lineTo(W + 100, -100);
    g.lineTo(W + 100, splitY - 120);
    g.lineTo(-100, splitY + 120);
    g.closePath();
    g.fillStyle = topBg;
    g.fill();

    // Listras cinéticas animadas no painel superior
    g.save();
    g.clip();
    const sTop = (t * 240) % 120;
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let sx = -240; sx < W + 240; sx += 120) {
      g.fillRect(sx + sTop, -100, 44, splitY + 300);
    }
    g.restore();

    // Painel inferior (diagonal)
    g.beginPath();
    g.moveTo(-100, splitY + 120);
    g.lineTo(W + 100, splitY - 120);
    g.lineTo(W + 100, H + 100);
    g.lineTo(-100, H + 100);
    g.closePath();
    g.fillStyle = botBg;
    g.fill();

    g.save();
    g.clip();
    const sBot = (t * 260) % 120;
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (let sx = -240; sx < W + 240; sx += 120) {
      g.fillRect(sx - sBot, splitY - 140, 44, H - splitY + 300);
    }
    g.restore();

    // Raio divisor neon entre Bugui e Lua
    g.strokeStyle = P.outline;
    g.lineWidth = 24;
    g.beginPath(); g.moveTo(-40, splitY + 120); g.lineTo(W + 40, splitY - 120); g.stroke();
    g.strokeStyle = boltCol;
    g.lineWidth = 10 + Math.sin(t * 24) * 3;
    g.beginPath(); g.moveTo(-40, splitY + 120); g.lineTo(W + 40, splitY - 120); g.stroke();
    g.restore();
  };

  // =========================================================================
  // 18. CENÁRIO V6: CONTRA-PLANO BAIXO — TETO E MÁSCARAS DE OXIGÊNIO
  // =========================================================================
  BS.env.cabinCeilingLowAngle = function (g, W, H, t, opts = {}) {
    const redAlert = opts.redAlert ?? true;
    const frost = M.clamp(opts.frost ?? 0.6, 0, 1);

    g.save();
    D.sky(g, W + 400, H + 400, [[0, '#020617'], [0.45, '#0f172a'], [1, '#1e3a8a']], -200, H + 200);

    // Painéis do teto em perspectiva dramática olhando para cima
    D.poly(g, [[-120, 0], [340, 0], [220, H], [-120, H]], '#1e293b', P.outline, 8);
    D.poly(g, [[W - 340, 0], [W + 120, 0], [W + 120, H], [W - 220, H]], '#1e293b', P.outline, 8);

    // Estroboscópio de emergência no centro do teto
    const alertPulse = 0.55 + 0.45 * Math.sin(t * 16);
    const strobeCol = redAlert ? '#ef4444' : '#38bdf8';
    D.glow(g, W * 0.5, 290, 560, strobeCol, 0.25 + alertPulse * 0.35);

    // Escotilhas abertas no teto soltando as máscaras
    [220, 540, 860].forEach((hx, i) => {
      D.rr(g, hx - 75, 220, 150, 54, 10, '#090c1d', P.outline, 5);
      BS.props.oxygenMask(g, hx, 250, t * 1.4 + i * 0.8, { len: 310 + (i === 1 ? 90 : 0), swing: 0.42 });
    });

    // Máscaras extras maiores em primeiro plano (paralaxe rápida)
    BS.props.oxygenMask(g, 130, 140, t * 1.8 + 0.4, { len: 560, swing: 0.52 });
    BS.props.oxygenMask(g, W - 130, 160, t * 1.7 + 1.2, { len: 520, swing: 0.48 });

    // Vento gelado -50°C varrendo horizontalmente
    for (let i = 0; i < 10; i++) {
      const mx = W + 240 - ((t * 920 + i * 210) % (W + 480));
      const my = 440 + (i * 93) % 720;
      D.line(g, mx, my, mx + 220, my + 24, `rgba(224,242,254,${0.25 + frost * 0.35})`, 10);
    }

    if (frost > 0.02) BS.mats.frostOverlay(g, W, H, frost, t);
    g.restore();
  };

  // =========================================================================
  // 19. BLOCOS UNIVERSAIS META V7 (COMPARAÇÃO DE ESCALA, TELEMETRIA & RAIO-X)
  // =========================================================================
  BS.props.scaleCompare = function (g, x, y, w = 880, h = 250, t = 0, opts = {}) {
    const enter = M.sp(t - (opts.t0 || 0), 'playful');
    if (enter <= 0.01) return;
    const labelA = opts.labelA || 'NORMAL';
    const valA = opts.valA || '1x';
    const pctA = M.clamp(opts.pctA ?? 0.14);
    const colA = opts.colA || P.cyan;

    const labelB = opts.labelB || 'NO LIMITE';
    const valB = opts.valB || '100x';
    const pctB = M.clamp(opts.pctB ?? 0.96);
    const colB = opts.colB || P.yellow;

    const verdict = opts.verdict || '';
    const grow = M.ease.outCubic(M.clamp((t - (opts.t0 || 0)) / 0.65));

    g.save();
    g.translate(x, y);
    g.scale(enter, enter);
    B.card(g, -w / 2, -h / 2, w, h, { r: 28, fill: '#0b0f26f2', stroke: opts.stroke || P.yellow, lw: 6 });

    const pad = 34;
    const halfW = w * 0.5 - pad - 44;
    const drawSide = (cx, lbl, val, pct, col) => {
      const bx = cx - halfW / 2;
      D.text(g, lbl, cx, -h * 0.28, {
        size: D.fit(g, lbl, halfW, { size: 22, weight: 900, family: F.ui, min: 14 }),
        weight: 900, family: F.ui, fill: '#cbd5e1', align: 'center'
      });
      D.text(g, val, cx, -h * 0.02, {
        size: D.fit(g, val, halfW, { size: 40, weight: 900, family: F.display, min: 20 }),
        weight: 900, family: F.display, fill: col, stroke: P.outline, strokeW: 6, align: 'center'
      });
      D.rr(g, bx, h * 0.12, halfW, 24, 12, '#1e293b', P.outline, 4);
      D.rr(g, bx + 4, h * 0.12 + 4, Math.max(16, (halfW - 8) * pct * grow), 16, 8, col);
    };

    drawSide(-w * 0.27, labelA, valA, pctA, colA);
    drawSide(w * 0.27, labelB, valB, pctB, colB);

    // Medalha VS central pulsante
    const vsS = 1 + Math.sin(t * 10) * 0.06;
    g.save(); g.scale(vsS, vsS);
    D.circle(g, 0, -6, 36, P.coral, P.outline, 6);
    D.text(g, 'VS', 0, 4, { size: 26, weight: 900, family: F.display, fill: P.white, align: 'center' });
    g.restore();

    if (verdict) {
      D.text(g, verdict, 0, h * 0.39, {
        size: D.fit(g, verdict, w - 60, { size: 22, weight: 900, family: F.head, min: 14 }),
        weight: 900, family: F.head, fill: P.yellow, align: 'center'
      });
    }
    g.restore();
  };

  BS.props.bodyVitalHUD = function (g, x, y, t = 0, opts = {}) {
    const w = opts.w || 390, h = opts.h || 200;
    const bpm = Math.round(opts.bpm ?? 148);
    const o2 = Math.round(opts.o2 ?? 74);
    const title = opts.title || 'MONITOR VITAL';
    const critical = opts.critical ?? (o2 < 85 || bpm > 135);
    const col = critical ? P.red : P.green;
    const pulse = critical ? 1 + Math.sin(t * 12) * 0.025 : 1;

    g.save();
    g.translate(x, y);
    g.scale(pulse, pulse);
    B.card(g, -w / 2, -h / 2, w, h, { r: 22, fill: critical ? '#2a070cf2' : '#090f24f2', stroke: col, lw: 5 });

    D.text(g, title, -w / 2 + 22, -h / 2 + 34, { size: 18, weight: 900, family: F.ui, fill: col });
    D.circle(g, w / 2 - 28, -h / 2 + 28, 8, critical && Math.sin(t * 16) > 0 ? P.yellow : col);

    // Onda ECG em movimento contínuo
    const ecgX0 = -w / 2 + 20, ecgW = w - 40, ecgY = -4;
    g.save();
    D.rr(g, ecgX0, ecgY - 34, ecgW, 68, 10, '#020617', '#1e293b', 3);
    D.rrPath(g, ecgX0, ecgY - 34, ecgW, 68, 10);
    g.clip();
    g.strokeStyle = col;
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.beginPath();
    const rate = Math.max(1, bpm / 60);
    for (let i = 0; i <= 48; i++) {
      const px = ecgX0 + (i / 48) * ecgW;
      const rawPh = (i / 48) * 2.2 - t * rate * 1.4;
      const ph = ((rawPh % 1) + 1) % 1;
      let amp = 0;
      if (ph > 0.36 && ph < 0.42) amp = -8;
      else if (ph >= 0.42 && ph < 0.47) amp = 27;
      else if (ph >= 0.47 && ph < 0.52) amp = -29;
      else if (ph >= 0.52 && ph < 0.58) amp = 11;
      const py = ecgY - amp;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    g.restore();

    D.text(g, `${bpm} BPM`, -w / 4, h / 2 - 24, { size: 28, weight: 900, family: F.display, fill: P.yellow, align: 'center' });
    D.text(g, opts.rightMetric || `O₂ ${o2}%`, w / 4, h / 2 - 24, { size: 28, weight: 900, family: F.display, fill: critical ? P.coral : P.cyan, align: 'center' });
    g.restore();
  };

  BS.props.xrayLens = function (g, cx, cy, r = 180, t = 0, innerDrawFn = null, opts = {}) {
    const sc = opts.scale == null ? 1 : opts.scale;
    if (sc <= 0.02) return;
    const rimCol = opts.color || P.cyan;

    g.save();
    g.translate(cx, cy);
    g.scale(sc, sc);
    D.circle(g, 6, 10, r + 10, 'rgba(0,0,0,0.45)');
    D.circle(g, 0, 0, r, opts.bg || '#020617');

    g.save();
    g.beginPath(); g.arc(0, 0, r - 4, 0, M.TAU); g.clip();
    if (typeof innerDrawFn === 'function') innerDrawFn(g, r, t);
    // Grade e linha de varredura tipo Raio-X
    g.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    g.lineWidth = 2;
    for (let gx = -r; gx <= r; gx += 36) {
      g.beginPath(); g.moveTo(gx, -r); g.lineTo(gx, r); g.stroke();
      g.beginPath(); g.moveTo(-r, gx); g.lineTo(r, gx); g.stroke();
    }
    const scanY = M.lerp(-r, r, (t * 0.85) % 1);
    D.line(g, -r, scanY, r, scanY, rimCol, 5);
    g.restore();

    D.circle(g, 0, 0, r, null, P.outline, 14);
    D.circle(g, 0, 0, r, null, rimCol, 6);
    if (opts.label) {
      B.tag(g, 0, -r - 22, opts.label, { bg: P.yellow, color: P.outline, size: 22, h: 46, maxWidth: r * 2.2 });
    }
    g.restore();
  };

  // =========================================================================
  // 20. PROPS DIEGÉTICOS V8 (PESO ESMAGADOR & COTA DE ENGENHARIA NA CENA)
  // =========================================================================
  BS.props.crushingWeight = function (g, x, y, t = 0, opts = {}) {
    const dt = t - (opts.t0 || 0);
    if (dt < 0) return;
    const dropP = M.sp(dt, 'slam');
    const w = opts.w || 300, h = opts.h || 175;
    const startDrop = opts.dropHeight ?? 480;
    const curY = M.lerp(y - startDrop, y, dropP);
    const hitSquash = dropP > 0.88 && dt < 0.7 ? Math.sin((dt - 0.14) * 28) * Math.exp(-(dt - 0.14) * 7) * 0.14 : 0;
    const col = opts.color || '#334155';
    const colHi = opts.badgeColor || P.red;
    const label = opts.label || '11 TONELADAS';
    const sublabel = opts.sublabel || 'FORÇA REAL';

    g.save();
    // Sombra no ponto de contato
    D.shadowEllipse(g, x, y + 6, w * (0.32 + 0.22 * dropP), 16, 0.45 * dropP);

    // Ondas e rachaduras ao bater em y
    if (dropP > 0.85) {
      const imp = M.clamp((dt - 0.12) / 0.45);
      if (imp > 0 && imp < 1) {
        D.shock(g, x, y, imp, { r: w * 0.85, color: P.yellow, w: 12, squash: 0.25 });
        D.sparks(g, x, y, imp, { n: 14, r: w * 0.65, color: P.yellow, seed: opts.seed || 31 });
      }
      D.line(g, x - w * 0.45, y + 4, x + w * 0.45, y + 4, P.outline, 6);
      D.line(g, x - 45, y + 4, x - 95, y + 26, P.outline, 4);
      D.line(g, x + 38, y + 4, x + 82, y + 28, P.outline, 4);
    }

    // Bloco metálico / Bigorna física
    g.save();
    g.translate(x, curY);
    g.scale(1 + hitSquash, 1 - hitSquash);
    // Argola superior
    D.circle(g, 0, -h - 14, 24, null, '#94a3b8', 10);
    D.circle(g, 0, -h - 14, 24, null, P.outline, 3);
    // Corpo trapezoidal pesado
    D.poly(g, [[-w * 0.42, -h], [w * 0.42, -h], [w * 0.50, 0], [-w * 0.50, 0]], col, P.outline, 8);
    D.poly(g, [[-w * 0.36, -h + 14], [w * 0.36, -h + 14], [w * 0.42, -16], [-w * 0.42, -16]], '#1e293b');
    // Faixa de perigo no topo do peso
    D.rr(g, -w * 0.38, -h + 18, w * 0.76, 36, 10, colHi, P.outline, 4);
    D.text(g, sublabel, 0, -h + 43, {
      size: D.fit(g, sublabel, w * 0.70, { size: 20, weight: 900, family: F.ui, min: 13 }),
      weight: 900, family: F.ui, fill: P.white, align: 'center'
    });
    // Número gigante estampado no bloco
    D.text(g, label, 0, -h * 0.34, {
      size: D.fit(g, label, w * 0.80, { size: 42, weight: 900, family: F.display, min: 18 }),
      weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 7, align: 'center'
    });
    g.restore();

    // Vetores de força descendo sobre o peso
    const arrY = curY - h - 75 + Math.sin(t * 14) * 9;
    D.arrow(g, x - 68, arrY - 58, x - 68, arrY, { color: P.yellow, stroke: P.outline, lw: 9, head: 22 });
    D.arrow(g, x + 68, arrY - 58, x + 68, arrY, { color: P.yellow, stroke: P.outline, lw: 9, head: 22 });
    g.restore();
  };

  BS.props.dimensionRuler = function (g, x1, y1, x2, y2, label, t = 0, opts = {}) {
    const sc = opts.scale == null ? 1 : opts.scale;
    if (sc <= 0.02) return;
    const col = opts.color || P.yellow;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    const tick = opts.tick || 16;
    const mx = (x1 + x2) * 0.5 + (opts.offsetX || 0);
    const my = (y1 + y2) * 0.5 + (opts.offsetY || 0);

    g.save();
    // Contorno + linha tracejada animada conectando os dois objetos reais da cena
    g.strokeStyle = P.outline; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.save();
    g.strokeStyle = col; g.lineWidth = 5;
    g.setLineDash([16, 12]);
    g.lineDashOffset = -t * 70;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.restore();

    // Marcadores perpendiculares e pontos pulsantes nas pontas
    [[x1, y1], [x2, y2]].forEach(([px, py]) => {
      D.line(g, px - nx * tick, py - ny * tick, px + nx * tick, py + ny * tick, P.outline, 9);
      D.line(g, px - nx * tick, py - ny * tick, px + nx * tick, py + ny * tick, col, 4.5);
      D.circle(g, px, py, 8 + Math.sin(t * 10) * 2, col, P.outline, 3.5);
    });

    if (label) {
      B.tag(g, mx, my, label, {
        bg: opts.bg || col,
        color: opts.textColor || P.outline,
        size: opts.size || 24,
        h: opts.h || 48,
        scale: sc,
        maxWidth: opts.maxWidth || 440
      });
    }
    g.restore();
  };

  // =========================================================================
  // 15. TEMPESTADE, PNEU, CARRO & GAIOLA DE FARADAY (METAS V7 — DETERMINÍSTICO)
  // =========================================================================
  function drawStormRain(g, W, H, t, count = 44, slant = -140, speed = 1550) {
    g.save();
    g.strokeStyle = 'rgba(186, 230, 253, 0.34)';
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const r = M.rng(i * 41 + 9);
      const sp = speed * (0.75 + r() * 0.65);
      const px = ((r() * (W + 500) + t * slant * (0.8 + r() * 0.4) + W * 8) % (W + 500)) - 250;
      const py = ((r() * (H + 400) + t * sp) % (H + 400)) - 200;
      const len = 36 + r() * 44;
      g.lineWidth = 2 + r() * 2.5;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + slant * (len / sp), py + len);
      g.stroke();
    }
    g.restore();
  }

  function drawWheel(g, cx, cy, r, rot, opts = {}) {
    g.save();
    g.translate(cx, cy);
    const blown = opts.blown ?? false;
    const rx = blown ? r * 1.12 : r;
    const ry = blown ? r * 0.72 : r;
    // Pneu de borracha
    g.save();
    g.scale(rx / r, ry / r);
    D.circle(g, 0, 0, r, '#111827', P.outline, 7);
    D.circle(g, 0, 0, r * 0.84, '#1f2937', '#090d16', 4);
    // Ranhuras giratórias na banda de rodagem
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      D.line(g, Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, '#334155', 5);
    }
    // Calota / aro metálico
    D.circle(g, 0, 0, r * 0.56, '#cbd5e1', P.outline, 6);
    D.circle(g, 0, 0, r * 0.44, '#94a3b8');
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * Math.PI * 2) / 5;
      D.line(g, 0, 0, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, '#475569', 6);
    }
    D.circle(g, 0, 0, r * 0.14, '#e2e8f0', P.outline, 4);
    g.restore();
    g.restore();
  }

  BS.env.stormCarHighway = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const roadSpeed = opts.roadSpeed ?? 220;
    const flash = M.clamp(opts.flash ?? 0, 0, 1);
    const showCar = opts.showCar !== false;
    const carX = opts.carX ?? W * 0.56;
    const carScale = opts.carScale ?? 1.05;
    const strikeT = opts.strikeT ?? 0; // 0..1 raio caindo no carro

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`stormHwy_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY + 350, [
        [0, '#070b1e'],
        [0.45, '#111936'],
        [0.82, '#1e293b'],
        [1, '#334155']
      ], -300, floorY + 50);
      og.restore();
      // Horizonte urbano distante
      const bHeights = [190, 270, 150, 320, 210, 250, 175, 295, 220, 180];
      bHeights.forEach((bh, idx) => {
        const bx = -180 + idx * 145;
        D.rr(og, bx, floorY - bh - 45, 130, bh + 50, 6, '#0d142b', P.outline, 4);
      });
      // Asfalto molhado + acostamento
      D.rr(og, -300, floorY - 52, W + 600, 62, 0, '#1e293b', P.outline, 5);
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#111827', P.outline, 7);
      // Poça reflexiva fixa na pista
      D.rr(og, -260, floorY + 85, W + 520, H - floorY + 200, 0, '#090d1a');
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Nuvens carregadas de tempestade em movimento contínuo
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 280 + t * 42) % (W + 650)) - 320;
      const cy = 120 + (i % 3) * 72 + Math.sin(t * 1.4 + i) * 8;
      D.cumulus(g, cx, cy, 175 + (i % 2) * 35, { shade: '#0f172a', light: '#334155', hi: '#64748b', seed: i + 3 });
    }
    if (flash > 0.02) {
      g.save();
      g.translate(-300, -300);
      D.flash(g, W + 600, H + 600, flash * 0.42, '#bae6fd');
      g.restore();
    }

    // Faixas da estrada passando
    const dashStep = 220;
    const dashOff = (t * roadSpeed) % dashStep;
    for (let dx = -300 - dashOff; dx < W + 400; dx += dashStep) {
      D.rr(g, dx, floorY + 95, 115, 22, 6, P.yellow, P.outline, 3);
    }

    // Carro sedã metálico
    if (showCar) {
      const bounce = Math.sin(t * 9) * (roadSpeed > 10 ? 3.5 : 1.5);
      const wheelRot = roadSpeed > 10 ? t * (roadSpeed * 0.045) : 0;
      g.save();
      g.translate(carX, floorY + bounce);
      g.scale(carScale, carScale);
      D.shadowEllipse(g, 0, 12, 265, 28, 0.48);
      // Teto e carroceria metálica
      D.poly(g, [[-175, -135], [-105, -245], [85, -245], [168, -140], [260, -125], [272, -32], [-265, -32], [-252, -122]], P.teal, P.outline, 8);
      // Vidros
      D.poly(g, [[-155, -135], [-98, -225], [75, -225], [142, -135]], '#1e293b', P.outline, 6);
      D.line(g, -12, -225, -12, -135, P.outline, 7);
      // Brilho metálico no teto + farol
      D.rr(g, -92, -240, 165, 12, 6, '#99f6e4');
      D.rr(g, 232, -108, 36, 40, 10, P.yellow, P.outline, 5);
      D.glow(g, 330, -88, 170, '#fde047', 0.25);
      // 2 rodas grandes
      drawWheel(g, -152, -24, 58, wheelRot);
      drawWheel(g, 152, -24, 58, wheelRot);
      g.restore();
    }

    // Raio caindo no carro
    if (strikeT > 0.01) {
      const targetY = carX ? (floorY - 225 * carScale) : floorY;
      D.lightning(g, carX - 70, -240, carX, targetY, Math.floor(t * 24) + 7, { w: 12, branches: 4, glow: P.cyan, mid: '#e0f2fe', core: '#fff' });
      D.shock(g, carX, targetY, strikeT, { r: 220, color: P.yellow, w: 16 });
      D.sparks(g, carX, targetY, strikeT, { n: 22, r: 190, color: P.yellow, seed: Math.floor(t * 20) + 1 });
    }

    drawStormRain(g, W, H, t, 46, -155, 1750);
    g.restore();
  };

  BS.env.tireRainCloseUp = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1380;
    const spin = opts.spin ?? 11;
    const arcFlash = opts.arcFlash ?? false;
    const blown = opts.blown ?? false;
    const puddle = opts.puddle !== false;

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`tireRain_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY, [
        [0, '#090e24'],
        [0.55, '#131d42'],
        [1, '#1e293b']
      ], -300, floorY);
      og.restore();
      // Caixa de roda / para-lama metálico gigante no canto superior direito
      D.rr(og, -120, 480, 960, 560, 120, '#0f172a', P.outline, 10);
      D.poly(og, [[-260, 440], [W + 260, 440], [W + 260, 700], [660, 700], [500, 520], [120, 520], [-20, 740], [-260, 740]], P.tealDark, P.outline, 9);
      // Asfalto molhado em macro
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#0f172a', P.outline, 8);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Poça de água azulada embaixo do pneu
    if (puddle) {
      g.save();
      g.fillStyle = 'rgba(56, 189, 248, 0.34)';
      g.beginPath();
      g.ellipse(W * 0.45, floorY + 28, 390 + Math.sin(t * 6) * 14, 42, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Pneu gigante ECU
    const tx = W * 0.42, ty = floorY - (blown ? 168 : 240);
    D.shadowEllipse(g, tx, floorY + 14, blown ? 280 : 250, 32, 0.55);
    drawWheel(g, tx, ty, 255, blown ? 0.3 : t * spin, { blown });

    // Respingos e fumaça se estourado
    if (blown) {
      for (let i = 0; i < 6; i++) {
        const p = (t * 0.8 + i * 0.16) % 1;
        D.circle(g, tx - 110 + i * 48 + Math.sin(t * 4 + i) * 20, ty - 70 - p * 260, 36 + p * 44, `rgba(148, 163, 184, ${(1 - p) * 0.48})`);
      }
      D.glow(g, tx, ty + 80, 260, P.coral, 0.35);
    }

    // Arco voltaico contornando a borracha molhada pelo lado de fora direto pro asfalto!
    if (arcFlash) {
      const seed = Math.floor(t * 20) + 11;
      D.lightning(g, tx - 40, ty - 340, tx - 265, ty + 20, seed, { w: 11, branches: 2, glow: P.cyan, mid: '#e0f2fe', core: '#fff' });
      D.lightning(g, tx - 265, ty + 20, tx - 180, floorY + 18, seed + 5, { w: 12, branches: 2, glow: P.yellow, mid: '#fef08a', core: '#fff' });
      D.glow(g, tx - 180, floorY + 18, 160, P.cyan, 0.42);
      D.sparks(g, tx - 180, floorY + 18, (t * 2.5) % 1, { n: 18, r: 165, color: P.yellow, seed });
    }

    drawStormRain(g, W, H, t, 36, -110, 1650);
    g.restore();
  };

  BS.env.stormCloudArc = function (g, W, H, t, opts = {}) {
    const boltProg = M.clamp(opts.boltProg ?? 1, 0, 1);
    const floorY = opts.floorY ?? 1380;

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`cloudArc_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY + 300, [
        [0, '#040614'],
        [0.45, '#0f172a'],
        [0.85, '#1e293b'],
        [1, '#090d16']
      ], -300, floorY + 300);
      og.restore();
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#0f172a', P.outline, 7);
      // Régua vertical de altitude (0m .. 3.000m)
      D.line(og, 105, 290, 105, floorY - 20, 'rgba(148,163,184,0.45)', 5);
      ['3 KM', '2 KM', '1 KM', '10 CM'].forEach((lbl, idx) => {
        const yy = 340 + idx * ((floorY - 410) / 3);
        D.line(og, 85, yy, 130, yy, P.cyan, 5);
        D.text(og, lbl, 146, yy + 8, { size: 22, weight: 900, family: F.mono, fill: idx === 3 ? P.yellow : '#94a3b8' });
      });
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);
    for (let i = 0; i < 5; i++) {
      D.cumulus(g, 180 + i * 210 + Math.sin(t * 2 + i) * 20, 235 + (i % 2) * 32, 165, { shade: '#090d16', light: '#1e293b', hi: '#475569', seed: i + 15 });
    }
    const yEnd = M.lerp(280, floorY - 80, M.ease.outCubic(boltProg));
    D.lightning(g, W * 0.56, 260, W * 0.54, yEnd, Math.floor(t * 22) + 3, { w: 14, branches: 5, glow: P.cyan, mid: '#e0f2fe', core: '#fff' });
    D.glow(g, W * 0.54, yEnd, 220, P.yellow, 0.35);
    drawStormRain(g, W, H, t, 34, -95, 1600);
    g.restore();
  };

  BS.env.motoStormOpen = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const mode = opts.mode || 'moto'; // 'moto' | 'convertible'
    const speed = opts.speed ?? 620;
    const fry = M.clamp(opts.fry ?? 0, 0, 1);

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`motoOpen_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY, [
        [0, '#070b1e'],
        [0.55, '#131d42'],
        [1, '#1e293b']
      ], -300, floorY);
      og.restore();
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#111827', P.outline, 8);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Postes & linhas de alta velocidade passando atrás
    const postStep = 480;
    const postOff = (t * speed * 0.6) % postStep;
    for (let px = -300 - postOff; px < W + 450; px += postStep) {
      D.rr(g, px, floorY - 560, 18, 560, 4, '#1e293b', P.outline, 3);
      D.glow(g, px + 9, floorY - 540, 120, '#38bdf8', 0.16);
    }
    const dashStep = 240;
    const dashOff = (t * speed) % dashStep;
    for (let dx = -300 - dashOff; dx < W + 400; dx += dashStep) {
      D.rr(g, dx, floorY + 85, 125, 22, 6, P.yellow, P.outline, 3);
    }

    const vx = W * 0.48, vib = Math.sin(t * 28) * 3.5;
    g.save();
    g.translate(vx, floorY + vib);
    if (mode === 'moto') {
      D.shadowEllipse(g, 0, 10, 210, 22, 0.45);
      // Chassi da moto vermelha sem teto
      drawWheel(g, -135, -52, 62, t * 18);
      drawWheel(g, 135, -52, 62, t * 18);
      D.poly(g, [[-120, -90], [-15, -145], [85, -140], [115, -75], [-65, -60]], P.red, P.outline, 8);
      D.line(g, 60, -145, 135, -52, '#cbd5e1', 12);
      D.line(g, 60, -145, 36, -185, P.outline, 10);
      D.circle(g, 118, -140, 22, P.yellow, P.outline, 5);
    } else {
      D.shadowEllipse(g, 0, 10, 275, 26, 0.48);
      // Conversível aberto sem teto!
      D.poly(g, [[-260, -34], [-252, -132], [-95, -138], [-55, -205], [-38, -205], [-72, -132], [110, -132], [258, -118], [268, -34]], P.red, P.outline, 8);
      D.rr(g, -55, -165, 145, 38, 12, '#0f172a', P.outline, 5);
      drawWheel(g, -155, -28, 60, t * 16);
      drawWheel(g, 155, -28, 60, t * 16);
    }
    g.restore();

    if (fry > 0.05) {
      D.lightning(g, vx + 10, -180, vx - 10, floorY - 195, Math.floor(t * 25) + 2, { w: 13, branches: 4, glow: P.yellow, mid: '#fef08a', core: '#fff' });
      D.glow(g, vx, floorY - 210, 240, P.yellow, fry * 0.55);
      D.sparks(g, vx, floorY - 210, (t * 4) % 1, { n: 24, r: 220, color: P.yellow, seed: Math.floor(t * 24) + 5 });
    }

    drawStormRain(g, W, H, t, 42, -240, 1800);
    g.restore();
  };

  BS.env.carFaradayXray = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const discharge = M.clamp(opts.discharge ?? 1, 0, 1);

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`faraday_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY, [
        [0, '#04081a'],
        [0.6, '#0b1437'],
        [1, '#111d4a']
      ], -300, floorY);
      og.restore();
      // Grade científica sutil de laboratório/tempestade
      for (let gx = -240; gx <= W + 240; gx += 90) {
        D.line(og, gx, -200, gx, floorY, 'rgba(34,211,238,0.06)', 2);
      }
      for (let gy = 0; gy <= floorY; gy += 90) {
        D.line(og, -240, gy, W + 240, gy, 'rgba(34,211,238,0.06)', 2);
      }
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#0b1024', P.cyan, 5);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    const cx = W * 0.50, cy = floorY;
    // Silhueta X-Ray da Gaiola de Faraday (teto alto protegendo 100% o Bugui interno!)
    g.save();
    g.translate(cx, cy);
    D.shadowEllipse(g, 0, 14, 375, 34, 0.52);
    // Cabine interna calma e segura com teto reforçado acima da cabeça
    D.poly(g, [[-235, -185], [-145, -395], [135, -395], [225, -185], [350, -168], [362, -40], [-360, -40], [-345, -165]], '#172554', P.cyan, 10);
    // Janela corte X-Ray ampla
    D.poly(g, [[-198, -190], [-125, -365], [115, -365], [192, -190]], '#0f172a', P.outline, 5);
    D.glow(g, 0, -255, 190, '#10b981', 0.24);
    drawWheel(g, -210, -28, 74, 0);
    drawWheel(g, 210, -28, 74, 0);

    // Raio entrando no topo da lataria metálica (acima da cabine!)
    const pulse = 0.5 + 0.5 * Math.sin(t * 22);
    D.lightning(g, -15, -640, 0, -398, Math.floor(t * 20) + 1, { w: 12, branches: 3, glow: P.cyan, mid: '#e0f2fe', core: '#fff' });
    // Corrente contornando APENAS pela lataria externa direto pro chão!
    D.arrow(g, -25, -408, -148, -372, { color: P.yellow, stroke: P.outline, lw: 9, head: 22 });
    D.arrow(g, -172, -320, -242, -180, { color: P.yellow, stroke: P.outline, lw: 9, head: 22 });
    D.arrow(g, 25, -408, 148, -372, { color: P.yellow, stroke: P.outline, lw: 9, head: 22 });
    D.arrow(g, 172, -320, 242, -180, { color: P.yellow, stroke: P.outline, lw: 9, head: 22 });
    // Arco final do aro metálico ao solo (30 mil amperes!)
    if (discharge > 0.05) {
      D.lightning(g, -210, -82, -265, 18, Math.floor(t * 24) + 8, { w: 9, branches: 1, glow: P.yellow, mid: '#fef08a', core: '#fff' });
      D.lightning(g, 210, -82, 265, 18, Math.floor(t * 24) + 12, { w: 9, branches: 1, glow: P.yellow, mid: '#fef08a', core: '#fff' });
      D.glow(g, -265, 18, 125 * (0.8 + pulse * 0.3), P.yellow, 0.45);
      D.glow(g, 265, 18, 125 * (0.8 + pulse * 0.3), P.yellow, 0.45);
    }
    g.restore();

    BS.mats.parallaxDust(g, W, H, t, { count: 16, speedX: 85, speedY: -90, color: 'rgba(34,211,238,0.28)' });
    g.restore();
  };

  BS.env.carCockpitStorm = function (g, W, H, t, opts = {}) {
    const shockMetal = M.clamp(opts.shockMetal ?? 0, 0, 1);
    const outFlash = M.clamp(opts.outFlash ?? 0, 0, 1);

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`cockpit_${W}_${H}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      // Moldura opaca da cabine (deixando o vidro transparente para a chuva passar atrás!)
      D.rr(og, -300, -300, W + 600, 560, 0, '#0f172a', P.outline, 8);
      D.poly(og, [[-300, 260], [185, 260], [140, 1020], [-300, 1020]], '#1e293b', P.outline, 8);
      D.poly(og, [[W - 140, 260], [W + 300, 260], [W + 300, 1020], [W - 95, 1020]], '#1e293b', P.outline, 8);
      // Porta lateral esquerda com maçaneta metálica
      D.rr(og, -260, 880, 490, 920, 28, '#1e293b', P.outline, 8);
      // Painel inferior com rádio metálico à direita
      D.rr(og, 210, 960, W + 160, 920, 42, '#0f172a', P.outline, 8);
      // Rádio metálico no painel
      D.rr(og, 680, 1030, 310, 150, 18, '#334155', P.outline, 6);
      D.rr(og, 710, 1058, 175, 58, 10, '#0ea5e9', P.outline, 4);
      D.circle(og, 935, 1105, 26, '#cbd5e1', P.outline, 5);
      // Maçaneta cromada na porta esquerda
      D.rr(og, 45, 1045, 155, 52, 16, '#e2e8f0', P.outline, 6);
      og.restore();
    });

    g.save();
    // Céu + relâmpago + chuva atrás do vidro da cabine
    g.save();
    g.translate(-300, -300);
    D.sky(g, W + 600, 1450, [[0, '#070b1e'], [1, '#1e293b']], 0, 1450);
    if (outFlash > 0.02) D.flash(g, W + 600, 1450, outFlash * 0.55, '#bae6fd');
    g.restore();
    drawStormRain(g, W, 1120, t, 42, -180, 1700);
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Choque azulado na maçaneta metálica e no rádio
    if (shockMetal > 0.05) {
      const seed = Math.floor(t * 24) + 5;
      D.glow(g, 145, 1070, 160, P.cyan, 0.55 * shockMetal);
      D.lightning(g, 145, 1070, 340, 1020, seed, { w: 9, branches: 2, glow: P.cyan, mid: '#fff' });
      D.glow(g, 835, 1105, 170, P.cyan, 0.55 * shockMetal);
      D.lightning(g, 835, 1105, 620, 1040, seed + 7, { w: 9, branches: 2, glow: P.yellow, mid: '#fff' });
    }
    g.restore();
  };

  // =========================================================================
  // 21. CENÁRIOS & PROPS V8: MOEDA DO 100º ANDAR (DETERMINÍSTICOS & CACHEADOS)
  // =========================================================================
  BS.env.skyscraperVertigo = function (g, W, H, t, opts = {}) {
    const fallSpeed = opts.fallSpeed ?? 520;
    const mode = opts.mode || 'facade'; // facade|topdown
    const altitudeM = opts.altitudeM ?? 400;
    const cW = W + 600, cH = H + 600;

    const backLayer = getEnvLayer(`skyVertigo_${W}_${H}_${mode}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, H + 600, [
        [0, '#070b1e'],
        [0.42, '#0c4a6e'],
        [0.78, '#0284c7'],
        [1, '#bae6fd']
      ], -300, H + 300);
      og.restore();

      if (mode === 'topdown') {
        // Rua vertiginosa lá embaixo (400m de distância em perspectiva)
        D.rr(og, -300, -300, W + 600, H + 600, 0, '#1e293b');
        D.rr(og, 140, -300, W - 280, H + 600, 0, '#0f172a', '#475569', 6);
        for (let gy = -240; gy < H + 300; gy += 150) {
          D.rr(og, W * 0.5 - 12, gy, 24, 86, 6, P.yellow);
        }
        // Parapeito de concreto do 100º andar à esquerda
        D.rr(og, -300, -300, 370, H + 600, 0, '#334155', P.outline, 10);
        D.rr(og, 42, -300, 34, H + 600, 0, '#facc15', P.outline, 6);
        // Edifícios vizinhos vistos de cima
        D.rr(og, W - 260, -240, 420, 760, 12, '#1e1b4b', P.outline, 8);
        D.rr(og, W - 230, 620, 380, 920, 12, '#0f172a', P.outline, 8);
      } else {
        // Fachada gigante do arranha-céu em ângulo vertical dramático
        D.rr(og, -300, 1410, W + 600, H - 1410 + 300, 0, '#0f172a', P.outline, 8);
        D.rr(og, -260, 1345, W + 520, 72, 0, '#334155', P.outline, 6);
        // Torres vizinhas mais distantes
        D.rr(og, 760, 380, 360, 1000, 8, '#0f172a', P.outline, 6);
        D.rr(og, 820, 520, 320, 860, 8, '#172554', P.outline, 5);
        // Fachada principal do prédio de 100 andares à esquerda/centro
        D.poly(og, [[-260, -280], [640, -280], [560, 1345], [-260, 1345]], '#1e293b', P.outline, 10);
        D.line(og, 640, -280, 560, 1345, '#38bdf8', 6);
      }
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Nuvens em altura média passando atrás em alta velocidade relativa
    for (let i = 0; i < 5; i++) {
      const ny = ((i * 420 - t * Math.max(40, fallSpeed * 0.25)) % (H + 500) + H + 500) % (H + 500) - 250;
      const nx = mode === 'topdown' ? (420 + (i % 3) * 180) : (640 + (i % 3) * 170);
      D.cumulus(g, nx, ny, 95 + (i % 2) * 35, { seed: i + 17, light: 'rgba(248,250,252,0.82)', shade: 'rgba(148,163,184,0.65)' });
    }

    if (mode === 'facade') {
      // Colunas de janelas espelhadas deslizando rapidamente (dão sensação vertiginosa de altura/queda)
      const winStepY = 148;
      const scrollY = (t * fallSpeed) % winStepY;
      for (let wy = -320 - scrollY; wy < 1260; wy += winStepY) {
        for (let col = 0; col < 4; col++) {
          const wx = 18 + col * 134;
          if (wy + 105 > 1320) continue;
          const glint = ((col + Math.floor((wy + t * fallSpeed) / winStepY)) % 3 === 0);
          D.rr(g, wx, wy, 102, 106, 10, glint ? '#38bdf8' : '#0ea5e9', '#090c1d', 5);
          D.poly(g, [[wx + 12, wy + 8], [wx + 52, wy + 8], [wx + 24, wy + 98], [wx + 8, wy + 98]], 'rgba(255,255,255,0.22)');
        }
      }
      // Laje/Viga de aço horizontal marcada "100º ANDAR" (apenas quando solicitado via showRoofBadge)
      if (opts.showRoofBadge) {
        D.rr(g, -220, 210, 880, 44, 8, '#334155', P.outline, 6);
        D.rr(g, 395, 216, 240, 32, 6, P.yellow, P.outline, 4);
        D.text(g, `${altitudeM}m · 100º ANDAR`, 515, 238, { size: 17, weight: 900, family: F.ui, fill: P.outline, align: 'center' });
      }

      // Faixas da rua na base
      const roadOff = (t * 260) % 220;
      for (let rx = -240 - roadOff; rx < W + 300; rx += 220) {
        D.rr(g, rx, 1455, 115, 18, 6, P.yellow, P.outline, 3);
      }
    } else {
      // Vista top-down: ondas de ar e parapeito vibrando + alvo na calçada lá embaixo
      for (let i = 0; i < 6; i++) {
        const wy = ((t * 1400 + i * 320) % (H + 300)) - 150;
        const wx = 260 + (i * 137) % (W - 460);
        D.line(g, wx, wy, wx, wy + 135, 'rgba(224,242,254,0.35)', 5);
      }
    }

    if (opts.showBeams !== false) {
      BS.mats.foregroundBeams(g, W, H, t, { dir: 'vertical', speed: Math.max(480, fallSpeed * 1.4), color: 'rgba(15,23,42,0.42)', rimColor: 'rgba(56,189,248,0.22)' });
    }
    g.restore();
  };

  BS.env.windTunnelCoin = function (g, W, H, t, opts = {}) {
    const airSpeed = opts.airSpeed ?? 80;
    const stopMarkY = opts.stopMarkY ?? 880;
    const cW = W + 600, cH = H + 600;

    const showMarkers = opts.showMarkers !== false;
    const backLayer = getEnvLayer(`windTunnel_${W}_${H}_${stopMarkY}_${showMarkers ? 1 : 0}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, H + 600, [[0, '#020617'], [0.5, '#0b1437'], [1, '#090d16']], -300, H + 300);
      og.restore();
      // Grade científica azulada
      for (let gx = -240; gx <= W + 240; gx += 90) {
        D.line(og, gx, -240, gx, H + 240, 'rgba(56,189,248,0.08)', 2);
      }
      for (let gy = -240; gy <= H + 240; gy += 90) {
        D.line(og, -240, gy, W + 240, gy, 'rgba(56,189,248,0.08)', 2);
      }
      // Paredes laterais do túnel de vento aerodinâmico
      D.rr(og, -220, -240, 340, H + 480, 0, '#1e293b', P.outline, 9);
      D.rr(og, W - 120, -240, 340, H + 480, 0, '#1e293b', P.outline, 9);
      D.rr(og, 105, -240, 26, H + 480, 0, '#475569', P.outline, 5);
      D.rr(og, W - 131, -240, 26, H + 480, 0, '#475569', P.outline, 5);

      // Marcadores de distância de queda à esquerda (0m -> 15m TRAVA) quando ativados
      if (opts.showMarkers !== false) {
        [
          [340, '0m · SOLTOU'],
          [610, '7m · ACELERA'],
          [stopMarkY, '15m · TRAVA!']
        ].forEach(([my, lbl], idx) => {
          D.line(og, 130, my, 275, my, idx === 2 ? P.yellow : P.cyan, 4);
          D.text(og, lbl, 145, my - 12, { size: 19, weight: 900, family: F.mono, fill: idx === 2 ? P.yellow : '#bae6fd' });
        });
      }

      // Bocal da turbina na base
      D.rr(og, 130, 1280, W - 260, 150, 20, '#0f172a', P.outline, 8);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Linhas de fluxo de ar ASCENDENTES (resistência do ar segurando a moeda!)
    for (let i = 0; i < 16; i++) {
      const lx = 180 + (i / 15) * (W - 360);
      const sp = 920 + (i % 4) * 180;
      const ly = 1300 - ((t * sp + i * 195) % 1180);
      const len = 110 + (i % 3) * 55;
      const wave = Math.sin(t * 9 + i) * 16;
      g.strokeStyle = (i % 3 === 0) ? 'rgba(34,211,238,0.45)' : 'rgba(186,230,253,0.26)';
      g.lineWidth = (i % 2 === 0) ? 5 : 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(lx, ly + len);
      g.quadraticCurveTo(lx + wave, ly + len * 0.5, lx, ly);
      g.stroke();
    }

    // Setas grandes de empuxo do ar empurrando para CIMA na cota de 15m
    for (let k = -1; k <= 1; k += 2) {
      const ax = W * 0.5 + k * 210;
      const pulse = Math.sin(t * 10 + k) * 18;
      D.arrow(g, ax, 1140 + pulse, ax, 955 + pulse, { color: P.cyan, stroke: P.outline, lw: 10, head: 24 });
    }

    // Pás giratórias da turbina inferior
    const rot = t * 14;
    for (let i = 0; i < 5; i++) {
      const bx = 220 + i * 160;
      const wBlade = 34 + Math.cos(rot + i) * 28;
      D.rr(g, bx - Math.abs(wBlade), 1320, Math.abs(wBlade) * 2, 26, 8, '#38bdf8', P.outline, 4);
    }

    // Selo técnico de velocidade terminal no túnel (apenas quando showCard !== false)
    if (opts.showCard !== false) {
      B.card(g, W - 470, 315, 345, 118, { r: 18, fill: 'rgba(9,12,29,0.90)', stroke: P.cyan, lw: 5 });
      D.text(g, 'VELOCIDADE TERMINAL', W - 297, 355, { size: 18, weight: 900, family: F.ui, fill: P.cyan, align: 'center' });
      D.text(g, `${airSpeed} KM/H (TETO)`, W - 297, 402, { size: 28, weight: 900, family: F.display, fill: P.yellow, align: 'center' });
    }
    g.restore();
  };

  BS.env.vacuumVsAirSplit = function (g, W, H, t, opts = {}) {
    const midX = opts.splitX ?? W * 0.5;
    const floorY = opts.floorY ?? 1320;
    const focusSide = opts.focusSide || 'both'; // both|vacuum|air
    const cW = W + 600, cH = H + 600;

    const backLayer = getEnvLayer(`vacSplit_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      // Lado Esquerdo: CÂMARA DE VÁCUO (0 AR)
      D.rr(og, -300, -300, midX + 300, H + 600, 0, '#1e0b16');
      for (let gx = 40; gx < midX; gx += 75) {
        D.line(og, gx, -200, gx, floorY, 'rgba(239,68,68,0.10)', 2);
      }
      // Tubo acrílico de vácuo
      D.rr(og, 75, 290, midX - 115, 975, 28, 'rgba(2,6,23,0.72)', '#ef4444', 7);
      // Lado Direito: ATMOSFERA 1 ATM (COM AR)
      D.rr(og, midX, -300, W - midX + 300, H + 600, 0, '#091a32');
      for (let gx = midX + 40; gx < W + 200; gx += 75) {
        D.line(og, gx, -200, gx, floorY, 'rgba(56,189,248,0.11)', 2);
      }
      // Tubo atmosférico
      D.rr(og, midX + 40, 290, midX - 115, 975, 28, 'rgba(12,74,110,0.45)', '#38bdf8', 7);

      // Divisória central blindada + base do laboratório
      D.rr(og, midX - 16, -260, 32, floorY + 260, 8, '#334155', P.outline, 7);
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#111827', P.outline, 8);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Linhas de gravidade no Vácuo (caindo livre)
    for (let i = 0; i < 8; i++) {
      const vx = 115 + (i * 48) % (midX - 170);
      const vy = 320 + ((t * 980 + i * 160) % 880);
      D.line(g, vx, vy, vx, vy + 75, 'rgba(248,113,113,0.42)', 4);
    }

    // Turbilhão de ar azul no tubo direito (subindo para frear ou sendo cortado)
    for (let i = 0; i < 10; i++) {
      const ax = midX + 80 + (i * 42) % (midX - 170);
      const ay = 1220 - ((t * 760 + i * 130) % 860);
      D.line(g, ax, ay + 65, ax + Math.sin(t * 8 + i) * 14, ay, 'rgba(56,189,248,0.48)', 4);
    }

    BS.mats.glassSheen(g, 75, 290, midX - 115, 975);
    BS.mats.glassSheen(g, midX + 40, 290, midX - 115, 975);

    // Alerta pulsante no lado ativo
    const pulse = 0.5 + 0.5 * Math.sin(t * 14);
    if (focusSide !== 'air') D.glow(g, midX * 0.5, 420, 220, P.red, 0.14 + pulse * 0.14);
    if (focusSide !== 'vacuum') D.glow(g, midX * 1.5, 420, 220, P.cyan, 0.14 + pulse * 0.14);

    // Selos fixos no topo das câmaras
    B.tag(g, midX * 0.5 + 15, 345, 'VÁCUO · 0 AR', { bg: P.red, color: P.white, size: 22, h: 46, maxWidth: 360 });
    B.tag(g, midX * 1.5 - 15, 345, 'AR · 1 ATM', { bg: P.cyan, color: P.outline, size: 22, h: 46, maxWidth: 360 });
    g.restore();
  };

  BS.env.constructionStreetSite = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const alertPulse = 0.5 + 0.5 * Math.sin(t * 12);
    const cW = W + 600, cH = H + 600;

    const backLayer = getEnvLayer(`constSite_${W}_${H}_${floorY}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY + 120, [
        [0, '#0284c7'],
        [0.52, '#38bdf8'],
        [1, '#fde68a']
      ], -300, floorY + 120);
      og.restore();

      // Silhueta distante da cidade
      [190, 290, 160, 340, 240, 310, 210].forEach((bh, idx) => {
        D.rr(og, -140 + idx * 185, floorY - bh - 55, 165, bh + 60, 6, '#1e3a8a', P.outline, 5);
      });

      // Prédio em construção à esquerda com andaimes amarelo/preto
      D.rr(og, -220, -240, 420, floorY + 240, 4, '#334155', P.outline, 8);
      for (let fy = 40; fy < floorY - 120; fy += 180) {
        D.rr(og, -170, fy, 330, 120, 6, '#1e293b', '#475569', 4);
      }
      // Andaime metálico lateral
      for (let ay = 180; ay < floorY; ay += 160) {
        D.line(og, 195, ay, 340, ay, P.yellow, 10);
        D.line(og, 195, ay, 340, ay + 160, P.outline, 6);
        D.line(og, 340, ay, 195, ay + 160, P.outline, 6);
      }
      D.line(og, 340, 150, 340, floorY, '#475569', 12);

      // Poste de rua à direita + placa "OBRA" posicionada dentro da margem segura
      D.line(og, 885, 440, 885, floorY, '#1e293b', 18);
      D.rr(og, 800, 420, 120, 30, 10, '#475569', P.outline, 5);
      D.poly(og, [[830, 760], [940, 760], [885, 655]], P.yellow, P.outline, 7);
      D.text(og, 'OBRA', 885, 742, { size: 21, weight: 900, family: F.display, fill: P.outline, align: 'center' });

      // Tapume amarelo/preto + Calçada e Asfalto em floorY
      D.rr(og, -300, floorY - 95, 460, 95, 8, P.yellow, P.outline, 6);
      for (let sx = -260; sx < 130; sx += 70) {
        D.poly(og, [[sx, floorY - 95], [sx + 32, floorY - 95], [sx + 6, floorY], [sx - 26, floorY]], P.outline);
      }
      D.rr(og, -300, floorY - 22, W + 600, 32, 0, '#94a3b8', P.outline, 5);
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#1e293b', P.outline, 7);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Nuvens em movimento suave no céu
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 380 + t * 48) % (W + 650)) - 260;
      D.cumulus(g, cx, 240 + (i % 2) * 85, 92, { seed: i + 31 });
    }

    // Luz laranja de alerta do guindaste + giroflex no tapume
    const craneX = 520 + Math.sin(t * 1.4) * 35;
    D.line(g, 195, 110, craneX + 120, 110, P.yellow, 14);
    D.line(g, craneX, 110, craneX, 240, '#94a3b8', 6);
    D.circle(g, craneX, 244, 14, P.coral, P.outline, 4);
    D.circle(g, 800, 452, 16, P.yellow, P.outline, 4);
    D.glow(g, 800, 452, 90, P.yellow, 0.25 + alertPulse * 0.25);

    // Faixa de asfalto em movimento sutil (evita frame morto)
    const stOff = (t * 45) % 240;
    for (let sx = -240; sx < W + 240; sx += 240) {
      D.rr(g, sx - stOff * 0.15, floorY + 92, 110, 18, 6, 'rgba(255,210,63,0.65)');
    }

    BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 90, speedY: -25, color: 'rgba(254,240,138,0.30)' });
    g.restore();
  };

  BS.props.spinningCoin = function (g, x, y, t = 0, opts = {}) {
    const sc = opts.scale ?? 1;
    if (sc <= 0.02) return;
    const spinSpeed = opts.spinSpeed ?? 12;
    const tiltX = Math.cos(t * spinSpeed);
    const tiltY = opts.tumble ? (0.45 + 0.55 * Math.abs(Math.sin(t * (spinSpeed * 0.55)))) : 1;
    const r = opts.r ?? 44;

    g.save();
    g.translate(x, y);
    g.scale(sc, sc);

    // Rastro aerodinâmico e turbilhão abaixo da moeda
    if (opts.dragWake) {
      for (let i = 0; i < 4; i++) {
        const dy = 34 + i * 28 + Math.sin(t * 22 + i) * 6;
        const w = r * (0.9 + i * 0.32);
        D.line(g, -w, dy, w, dy, i % 2 ? P.cyan : 'rgba(224,242,254,0.65)', 5 - i * 0.8);
      }
    }
    if (opts.speedTrail) {
      for (let i = -1; i <= 1; i++) {
        D.line(g, i * r * 0.45, -r * 0.8, i * r * 0.45, -r * 3.8, 'rgba(255,210,63,0.45)', 6);
      }
    }

    D.glow(g, 0, 0, r * 1.9, opts.glowColor || P.yellow, 0.34);

    const wEllipse = Math.max(8, Math.abs(tiltX) * r);
    const hEllipse = Math.max(10, tiltY * r);
    // Borda 3D da moeda (espessura)
    g.fillStyle = '#b45309';
    g.strokeStyle = P.outline;
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(tiltX >= 0 ? -5 : 5, 4, wEllipse, hEllipse, opts.rot || 0, 0, M.TAU);
    g.fill();
    g.stroke();

    // Face dourada/cobre brilhante
    g.fillStyle = opts.color || P.yellow;
    g.beginPath();
    g.ellipse(0, 0, wEllipse, hEllipse, opts.rot || 0, 0, M.TAU);
    g.fill();
    g.stroke();

    // Miolo interno & reflexo
    if (wEllipse > 16) {
      g.strokeStyle = '#f59e0b';
      g.lineWidth = 3.5;
      g.beginPath();
      g.ellipse(0, 0, wEllipse * 0.72, hEllipse * 0.72, opts.rot || 0, 0, M.TAU);
      g.stroke();
      D.text(g, opts.symbol || '1', 0, 2, {
        size: Math.max(14, Math.round(r * 0.72)),
        weight: 900,
        family: F.display,
        fill: '#92400e',
        align: 'center',
        base: 'middle'
      });
    }

    if (opts.label) {
      B.tag(g, 0, r + 42, opts.label, {
        bg: opts.labelBg || P.yellow,
        color: opts.labelColor || P.outline,
        size: 20,
        h: 40,
        maxWidth: 320
      });
    }
    g.restore();
  };

  BS.props.fallingBolt = function (g, x, y, t = 0, opts = {}) {
    const sc = opts.scale ?? 1;
    if (sc <= 0.02) return;
    const isPen = opts.mode === 'pen';
    const len = opts.len ?? 150;

    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    if (opts.rot) g.rotate(opts.rot);

    // Cone de choque aerodinâmico vermelho/branco cortando o vento para baixo!
    if (opts.sonicCone !== false) {
      const pulse = Math.sin(t * 26) * 6;
      g.strokeStyle = 'rgba(239,68,68,0.75)';
      g.lineWidth = 7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-62 - pulse, -len * 0.35);
      g.lineTo(0, len * 0.62);
      g.lineTo(62 + pulse, -len * 0.35);
      g.stroke();

      for (let i = -1; i <= 1; i++) {
        const sy = -len * (0.8 + ((t * 5 + i * 0.2) % 1) * 0.9);
        D.line(g, i * 24, sy, i * 24, sy - 65, 'rgba(255,210,63,0.6)', 4.5);
      }
    }

    D.glow(g, 0, len * 0.25, 95, P.red, 0.32);

    if (isPen) {
      // Caneta metálica afiada apontada pra baixo
      D.rr(g, -13, -len * 0.55, 26, len * 0.85, 8, '#cbd5e1', P.outline, 6);
      D.rr(g, -13, -len * 0.55, 26, 26, 6, P.coral, P.outline, 5);
      D.poly(g, [[-13, len * 0.30], [13, len * 0.30], [0, len * 0.60]], '#fde047', P.outline, 6);
      D.circle(g, 0, len * 0.58, 4, P.outline);
    } else {
      // Parafuso pesado de obra / aço sextavado
      D.rr(g, -34, -len * 0.55, 68, 34, 8, '#64748b', P.outline, 6);
      D.line(g, -12, -len * 0.55, -12, -len * 0.55 + 34, P.outline, 4);
      D.line(g, 12, -len * 0.55, 12, -len * 0.55 + 34, P.outline, 4);
      D.rr(g, -18, -len * 0.55 + 34, 36, len * 0.72, 4, '#94a3b8', P.outline, 6);
      // Roscas inclinadas do parafuso
      for (let ry = -len * 0.24; ry < len * 0.32; ry += 20) {
        D.line(g, -20, ry, 20, ry + 8, '#334155', 5);
      }
      D.poly(g, [[-18, len * 0.38], [18, len * 0.38], [0, len * 0.62]], '#cbd5e1', P.outline, 6);
    }

    if (opts.label) {
      B.tag(g, 0, -len * 0.82, opts.label, {
        bg: P.red,
        color: P.white,
        size: 21,
        h: 42,
        maxWidth: 340
      });
    }
    g.restore();
  };

  BS.props.safetyHelmet = function (g, x, y, t = 0, opts = {}) {
    const sc = opts.scale ?? 1;
    if (sc <= 0.02) return;
    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    if (opts.rot) g.rotate(opts.rot);

    // Casco amarelo de segurança de obra
    g.fillStyle = opts.color || '#facc15';
    g.strokeStyle = P.outline;
    g.lineWidth = 7;
    g.lineJoin = 'round';
    g.beginPath();
    g.arc(0, 6, 68, Math.PI, 0);
    g.lineTo(84, 14);
    g.quadraticCurveTo(0, 22, -84, 14);
    g.closePath();
    g.fill();
    g.stroke();

    // Crista central e brilho
    D.rr(g, -12, -62, 24, 58, 10, '#fde047', P.outline, 5);
    D.rr(g, -54, -36, 26, 12, 6, 'rgba(255,255,255,0.55)');
    // Aba reforçada
    D.rr(g, -86, 4, 172, 18, 9, '#eab308', P.outline, 5);
    g.restore();
  };

  // =========================================================================
  // 22. CENÁRIOS & PROPS EPISÓDIO "APAGÃO MUNDIAL / TEMPESTADE SOLAR"
  // =========================================================================
  BS.env.solarStormEarth = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const sunX = opts.sunX ?? 165;
    const sunY = opts.sunY ?? 510;
    const earthX = opts.earthX ?? 800;
    const earthY = opts.earthY ?? 555;
    const earthR = opts.earthR ?? 126;
    const stormPower = opts.stormPower ?? 1.0;
    const dayNightSplit = opts.dayNightSplit !== false;
    const inducedGrid = opts.inducedGrid === true;
    const showDeck = opts.showDeck !== false;
    const cW = W + 600, cH = H + 600;

    const cacheKey = `solarEarth_${W}_${H}_${floorY}_${sunX}_${earthX}_${dayNightSplit ? 1 : 0}_${inducedGrid ? 1 : 0}_${showDeck ? 1 : 0}`;
    const backLayer = getEnvLayer(cacheKey, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, H + 600, [
        [0, '#020617'],
        [0.45, '#0b102c'],
        [1, '#090c1d']
      ], -300, H + 300);
      og.restore();

      // Grade astrofísica sutil
      for (let gx = -240; gx <= W + 240; gx += 120) {
        D.line(og, gx, -240, gx, floorY, 'rgba(56,189,248,0.06)', 2);
      }
      for (let gy = -240; gy <= floorY; gy += 120) {
        D.line(og, -240, gy, W + 240, gy, 'rgba(56,189,248,0.06)', 2);
      }

      // Estrelas fixas de fundo
      const r = M.rng(913);
      for (let i = 0; i < 65; i++) {
        D.circle(og, -200 + r() * (W + 400), -180 + r() * (floorY + 120), 1.5 + r() * 2.5, 'rgba(226,232,240,0.68)');
      }

      if (showDeck) {
        D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#111827', P.outline, 7);
        D.rr(og, -300, floorY - 18, W + 600, 26, 0, '#334155', P.outline, 5);
        for (let sx = -260; sx < W + 280; sx += 90) {
          D.poly(og, [[sx, floorY - 18], [sx + 34, floorY - 18], [sx + 16, floorY + 8], [sx - 18, floorY + 8]], P.yellow);
        }
        if (inducedGrid) {
          // Cabos de longa distância sob a plataforma reagindo ao campo magnético
          D.rr(og, -220, floorY + 62, W + 440, 22, 10, '#7f1d1d', P.outline, 5);
        }
      }
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // 1. Vento solar & ejeção de massa coronal (CME) do Sol para a Terra
    const beamLen = Math.max(120, earthX - sunX);
    if (stormPower > 0.05) {
      D.glow(g, sunX, sunY, 290 * (0.75 + 0.35 * stormPower), P.orange, 0.42);
      for (let i = 0; i < 9; i++) {
        const u = ((t * (1.25 + (i % 3) * 0.25) + i * 0.13) % 1);
        const px = M.lerp(sunX + 95, earthX - earthR * 0.85, u);
        const fanY = (i - 4) * 32 * (0.4 + u * 0.9);
        const py = M.lerp(sunY, earthY, u) + fanY + Math.sin(t * 14 + i) * 14;
        const len = 38 + (i % 3) * 26;
        D.line(g, px - len, py, px, py, i % 2 ? P.yellow : '#fb923c', 6);
        D.circle(g, px, py, 6, '#fef08a');
      }
    }

    // 2. O Sol com erupções animadas
    g.save();
    g.translate(sunX, sunY);
    const sunPulse = 1 + Math.sin(t * 7.5) * 0.03 * stormPower;
    g.scale(sunPulse, sunPulse);
    // Proeminências solares girando/pulsar
    for (let f = 0; f < 6; f++) {
      const a = f * 0.85 - 1.1 + Math.sin(t * 4 + f) * 0.12;
      const rx = Math.cos(a) * 138, ry = Math.sin(a) * 138;
      D.circle(g, rx, ry, 28 + Math.sin(t * 11 + f) * 7, '#f97316', '#ea580c', 4);
    }
    const sunGrad = g.createRadialGradient(-25, -25, 18, 0, 0, 128);
    sunGrad.addColorStop(0, '#fef08a');
    sunGrad.addColorStop(0.55, '#f59e0b');
    sunGrad.addColorStop(1, '#dc2626');
    D.circle(g, 0, 0, 126, sunGrad, P.outline, 7);
    g.restore();

    // 3. Planeta Terra + Escudo da Magnetosfera defletindo a tempestade
    g.save();
    g.translate(earthX, earthY);
    // Arcos azuis da Magnetosfera
    const shieldAlpha = 0.45 + 0.25 * Math.sin(t * 9);
    for (let m = 0; m < 3; m++) {
      const mr = earthR + 36 + m * 24 + Math.sin(t * 8 + m) * 4;
      g.strokeStyle = `rgba(34, 211, 238, ${M.clamp(shieldAlpha - m * 0.1, 0.15, 0.9)})`;
      g.lineWidth = 6 - m * 1.2;
      g.beginPath();
      g.arc(-14, 0, mr, Math.PI * 0.58, Math.PI * 1.42);
      g.stroke();
      g.beginPath();
      g.ellipse(18, 0, mr * 1.12, mr * 0.84, 0, -Math.PI * 0.44, Math.PI * 0.44);
      g.stroke();
    }

    // Globo terrestre com recorte
    g.save();
    g.beginPath();
    g.arc(0, 0, earthR, 0, M.TAU);
    g.clip();
    D.circle(g, 0, 0, earthR, '#0284c7');
    // Continentes cartoon simplificados
    D.poly(g, [[-65, -40], [-15, -62], [18, -28], [-5, 12], [-48, 22]], '#22c55e', '#15803d', 3);
    D.poly(g, [[-38, 28], [6, 35], [22, 85], [-22, 92]], '#22c55e', '#15803d', 3);
    D.poly(g, [[42, -52], [98, -22], [85, 38], [45, 18]], '#22c55e', '#15803d', 3);
    if (dayNightSplit) {
      // Lado direito na SOMBRA DA NOITE com pontinhos de cidades acesas!
      g.fillStyle = 'rgba(2, 6, 23, 0.82)';
      g.fillRect(0, -earthR - 4, earthR + 4, earthR * 2 + 8);
      [[38, -28], [64, -8], [52, 26], [78, 42], [28, 52], [68, -48]].forEach(([cx, cy], idx) => {
        D.circle(g, cx, cy, 4 + Math.sin(t * 7 + idx) * 1.2, '#fde047');
      });
    }
    // Auroras nos polos quando a tempestade bate no escudo!
    if (stormPower > 0.15) {
      const aGlow = 0.55 + 0.35 * Math.sin(t * 14);
      g.strokeStyle = `rgba(16, 185, 129, ${aGlow})`;
      g.lineWidth = 10;
      g.beginPath();
      g.ellipse(0, -earthR + 24, 52, 16, 0, 0, M.TAU);
      g.stroke();
      g.beginPath();
      g.ellipse(0, earthR - 24, 48, 14, 0, 0, M.TAU);
      g.stroke();
    }
    g.restore();
    D.circle(g, 0, 0, earthR, null, P.outline, 7);

    // Corrente induzida pulsando na base caso inducedGrid ativo
    if (inducedGrid && showDeck) {
      const pulseX = -earthX + ((t * 520) % (W + 300)) - 150;
      g.restore();
      D.lightning(g, -120, floorY + 73, W + 120, floorY + 73, Math.floor(t * 20) + 5, {
        w: 5, branches: 0, glow: P.orange, mid: '#fef08a', core: '#ffffff'
      });
      D.circle(g, pulseX + earthX, floorY + 73, 14, P.yellow, P.outline, 4);
      g.save();
    } else {
      g.restore();
    }

    BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 190 * Math.max(0.3, stormPower), speedY: -18, color: 'rgba(253,224,71,0.28)' });
    g.restore();
  };

  BS.env.subseaCableOcean = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const cableY = opts.cableY ?? 1125;
    const repeaterOverload = opts.repeaterOverload ?? 0;
    const showDepthMarker = opts.showDepthMarker === true;
    const cW = W + 600, cH = H + 600;

    const backLayer = getEnvLayer(`subseaOcean_${W}_${H}_${floorY}_${cableY}_${showDepthMarker ? 1 : 0}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, H + 600, [
        [0, '#0c4a6e'],
        [0.16, '#075985'],
        [0.52, '#042f49'],
        [1, '#020617']
      ], -300, H + 300);
      og.restore();

      // Cadeia de montanhas submarinas ao fundo
      D.poly(og, [[-280, floorY], [60, floorY - 260], [320, floorY - 120], [580, floorY - 310], [890, floorY - 140], [1220, floorY - 240], [1360, floorY]], '#091f36', P.outline, 6);

      // Leito oceânico rochoso em floorY
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#0f172a', P.outline, 8);
      D.rr(og, -300, floorY - 14, W + 600, 28, 0, '#1e293b', P.outline, 6);

      // Blocos de lastro sustentando o cabo no fundo do mar
      [150, 930].forEach((bx) => {
        D.rr(og, bx - 44, cableY, 88, floorY - cableY + 8, 12, '#334155', P.outline, 6);
        D.rr(og, bx - 54, cableY - 14, 108, 28, 8, '#475569', P.outline, 5);
      });

      // Cabo submarino blindado estendido de ponta a ponta
      D.rr(og, -300, cableY - 22, W + 600, 44, 18, '#f59e0b', P.outline, 7);
      D.rr(og, -300, cableY - 8, W + 600, 16, 6, '#0c4a6e', P.outline, 4);

      if (showDepthMarker) {
        B.tag(og, 165, 290, '-4.000m · FUNDO DO MAR', { bg: '#0f172a', color: P.cyan, size: 18, h: 40, maxWidth: 280 });
      }
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Feixes de luz solar atravessando as águas profundas
    for (let i = 0; i < 5; i++) {
      const bx = 140 + i * 215 + Math.sin(t * 0.9 + i) * 35;
      g.fillStyle = 'rgba(56, 189, 248, 0.08)';
      g.beginPath();
      g.moveTo(bx - 55, -200);
      g.lineTo(bx + 55, -200);
      g.lineTo(bx + 185, floorY);
      g.lineTo(bx - 120, floorY);
      g.closePath();
      g.fill();
    }

    // Pulsos de luz laser trafegando na fibra óptica!
    const pulseSpeed = repeaterOverload > 0.5 ? 260 : 780;
    for (let i = 0; i < 6; i++) {
      const px = ((t * pulseSpeed + i * 240) % (W + 300)) - 150;
      const col = (repeaterOverload > 0.5 && px > W * 0.45) ? P.red : P.cyan;
      D.glow(g, px, cableY, 36, col, 0.55);
      D.rr(g, px - 28, cableY - 5, 56, 10, 5, '#ffffff');
    }

    // Cilindro REPETIDOR ELÉTRICO SUBMARINO central (x = 540, y = cableY)
    const rx = W * 0.50;
    const isOver = repeaterOverload > 0.2;
    D.glow(g, rx, cableY, 185, isOver ? P.red : P.cyan, 0.25 + (isOver ? 0.28 * Math.abs(Math.sin(t * 16)) : 0.08));
    D.rr(g, rx - 140, cableY - 54, 280, 108, 28, isOver ? '#991b1b' : '#b45309', P.outline, 7);
    D.rr(g, rx - 108, cableY - 36, 216, 72, 16, '#1e293b', P.outline, 5);
    // Anéis metálicos de vedação e visor de status
    D.rr(g, rx - 130, cableY - 60, 22, 120, 8, P.yellow, P.outline, 5);
    D.rr(g, rx + 108, cableY - 60, 22, 120, 8, P.yellow, P.outline, 5);
    D.text(g, isOver ? 'REPETIDOR · CURTO!' : 'REPETIDOR ELÉTRICO', rx, cableY - 6, {
      size: 19, weight: 900, family: F.ui, fill: isOver ? '#fecaca' : P.yellow, align: 'center', base: 'middle'
    });
    D.text(g, isOver ? 'TRAVADO!' : '80 KM · ALTA TENSÃO', rx, cableY + 20, {
      size: 16, weight: 800, family: F.mono, fill: isOver ? P.yellow : P.cyan, align: 'center', base: 'middle'
    });

    if (isOver) {
      D.lightning(g, rx - 120, cableY - 40, rx + 120, cableY + 35, Math.floor(t * 24) + 2, {
        w: 7, branches: 2, glow: P.red, mid: P.yellow, core: '#ffffff'
      });
      const spP = ((t * 2.2) % 1);
      D.sparks(g, rx, cableY, spP, { n: 18, r: 160, color: P.yellow, seed: Math.floor(t * 6) + 9 });
    }

    // Bolhas subindo continuamente
    for (let i = 0; i < 16; i++) {
      const r = M.rng(i * 41 + 13);
      const bx = 80 + r() * (W - 160) + Math.sin(t * 3 + i) * 14;
      const by = floorY - ((t * (110 + r() * 90) + r() * 1200) % 1150);
      D.circle(g, bx, by, 5 + r() * 11, 'rgba(186,230,253,0.28)', 'rgba(255,255,255,0.55)', 2);
    }

    BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 45, speedY: -65, color: 'rgba(125,211,252,0.25)' });
    g.restore();
  };

  BS.env.transformerSubstation = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const aurora = opts.aurora ?? 0.55;
    const overload = opts.overload ?? 0;
    const protectedMode = opts.protectedMode === true;
    const vintage1859 = opts.vintage1859 === true;
    const tx = opts.tx ?? 790;
    const cW = W + 600, cH = H + 600;

    const backLayer = getEnvLayer(`substation_${W}_${H}_${floorY}_${tx}_${vintage1859 ? 1 : 0}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      og.save(); og.translate(-300, 0);
      D.sky(og, W + 600, floorY + 120, vintage1859
        ? [[0, '#1e102f'], [0.55, '#431407'], [1, '#7c2d12']]
        : [[0, '#05081a'], [0.55, '#171c42'], [1, '#1e293b']], -300, floorY + 120);
      og.restore();

      // Torres de transmissão no horizonte
      [110, 410].forEach((px, idx) => {
        const th = idx === 0 ? 540 : 450;
        D.poly(og, [[px - 52, floorY], [px - 14, floorY - th], [px + 14, floorY - th], [px + 52, floorY]], null, '#334155', 6);
        D.line(og, px - 92, floorY - th + 65, px + 92, floorY - th + 65, '#475569', 8);
        D.line(og, px - 68, floorY - th + 150, px + 68, floorY - th + 150, '#475569', 7);
      });

      if (vintage1859) {
        // Estação telegráfica histórica de 1859
        D.rr(og, tx - 140, floorY - 250, 280, 250, 14, '#78350f', P.outline, 7);
        D.poly(og, [[tx - 165, floorY - 245], [tx, floorY - 340], [tx + 165, floorY - 245]], '#451a03', P.outline, 7);
        D.rr(og, tx - 90, floorY - 190, 180, 110, 10, '#fef3c7', P.outline, 5);
        D.text(og, 'TELÉGRAFO', tx, floorY - 138, { size: 22, weight: 900, family: F.display, fill: P.outline, align: 'center' });
        D.text(og, '1859', tx, floorY - 104, { size: 32, weight: 900, family: F.display, fill: P.red, align: 'center' });
      } else {
        // Grande Transformador Trifásico de 200T da subestação
        D.rr(og, tx - 155, floorY - 320, 310, 320, 18, '#334155', P.outline, 8);
        // Radiadores laterais de óleo
        for (let i = 0; i < 4; i++) {
          D.rr(og, tx - 145 + i * 26, floorY - 285, 16, 250, 4, '#1e293b', P.outline, 4);
        }
        // Buchas cerâmicas de ultra-alta tensão no topo
        [-65, 25, 105].forEach((bx) => {
          D.rr(og, tx + bx - 16, floorY - 430, 32, 110, 8, '#cbd5e1', P.outline, 6);
          D.rr(og, tx + bx - 24, floorY - 395, 48, 14, 5, P.coral, P.outline, 4);
          D.rr(og, tx + bx - 24, floorY - 360, 48, 14, 5, P.coral, P.outline, 4);
        });
        D.rr(og, tx - 10, floorY - 275, 138, 120, 12, '#0f172a', P.outline, 5);
        D.text(og, 'USINA 500 kV', tx + 59, floorY - 235, { size: 17, weight: 900, family: F.ui, fill: P.muted, align: 'center' });
      }

      // Chão industrial de brita/concreto
      D.rr(og, -300, floorY, W + 600, H - floorY + 300, 0, '#1e293b', P.outline, 7);
      D.rr(og, -300, floorY - 12, W + 600, 22, 0, '#475569', P.outline, 5);
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Aurora Boreal geomagnética ondulando no céu
    if (aurora > 0.05) {
      for (let band = 0; band < 2; band++) {
        const col = band === 0 ? `rgba(16, 185, 129, ${0.32 * aurora})` : `rgba(168, 85, 247, ${0.28 * aurora})`;
        g.strokeStyle = col;
        g.lineWidth = 42;
        g.lineCap = 'round';
        g.beginPath();
        for (let px = -120; px <= W + 120; px += 60) {
          const py = 240 + band * 95 + Math.sin(px * 0.008 + t * (2.2 + band)) * 48;
          if (px === -120) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke();
      }
    }

    // Cabos aéreos conectados das torres até as buchas
    const wireCol = overload > 0.35 ? P.red : (protectedMode ? P.green : '#94a3b8');
    [110, 410].forEach((px, idx) => {
      const yTop = floorY - (idx === 0 ? 475 : 385);
      g.strokeStyle = wireCol;
      g.lineWidth = overload > 0.35 ? 6 : 4;
      g.beginPath();
      g.moveTo(px, yTop);
      g.quadraticCurveTo((px + tx) * 0.5, yTop + 115, tx - 65 + idx * 90, vintage1859 ? floorY - 280 : floorY - 430);
      g.stroke();
    });

    // Estado dinâmico no painel do transformador + sobrecarga elétrica ou disjuntor salvo!
    if (!vintage1859) {
      if (protectedMode) {
        D.glow(g, tx + 59, floorY - 210, 175, P.green, 0.35);
        D.text(g, 'DESLIGADA', tx + 59, floorY - 196, { size: 20, weight: 900, family: F.display, fill: P.green, align: 'center' });
        D.text(g, 'PROTEGIDA!', tx + 59, floorY - 170, { size: 17, weight: 800, family: F.ui, fill: '#bbf7d0', align: 'center' });
      } else if (overload > 0.25) {
        D.glow(g, tx, floorY - 300, 240, P.red, 0.35 + 0.25 * Math.abs(Math.sin(t * 16)));
        D.text(g, 'DERRETENDO!', tx + 59, floorY - 196, { size: 19, weight: 900, family: F.display, fill: P.red, align: 'center' });
        D.text(g, 'GIC 950A!', tx + 59, floorY - 170, { size: 18, weight: 800, family: F.mono, fill: P.yellow, align: 'center' });
        D.lightning(g, tx - 70, floorY - 430, tx + 115, floorY - 315, Math.floor(t * 24) + 11, {
          w: 7, branches: 2, glow: P.orange, mid: P.yellow, core: '#ffffff'
        });
        D.sparks(g, tx + 20, floorY - 370, (t * 2.4) % 1, { n: 16, r: 170, color: P.yellow, seed: Math.floor(t * 5) + 7 });
      } else {
        D.text(g, 'NORMAL', tx + 59, floorY - 188, { size: 20, weight: 900, family: F.display, fill: P.cyan, align: 'center' });
      }
    } else if (overload > 0.25) {
      D.glow(g, tx, floorY - 200, 210, P.orange, 0.38);
      D.lightning(g, tx - 110, floorY - 260, tx + 110, floorY - 140, Math.floor(t * 22) + 4, {
        w: 6, branches: 2, glow: P.orange, mid: P.yellow, core: '#ffffff'
      });
    }

    BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 120, speedY: -40, color: overload > 0.3 ? 'rgba(251,146,60,0.34)' : 'rgba(56,189,248,0.22)' });
    g.restore();
  };

  BS.props.tinfoilHat = function (g, x, y, t = 0, opts = {}) {
    const sc = opts.scale ?? 1;
    if (sc <= 0.02) return;
    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    if (opts.rot) g.rotate(opts.rot);

    // Anteninha torta no topo do chapéu de alumínio
    const sway = Math.sin(t * 8) * 5;
    g.strokeStyle = P.outline; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -104); g.quadraticCurveTo(18 + sway, -135, 8 + sway, -158); g.stroke();
    g.strokeStyle = '#cbd5e1'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, -104); g.quadraticCurveTo(18 + sway, -135, 8 + sway, -158); g.stroke();
    D.circle(g, 8 + sway, -158, 10, '#e2e8f0', P.outline, 4);

    // Cone amassado de papel-alumínio
    D.poly(g, [[-76, 12], [-56, -42], [-18, -106], [16, -104], [60, -34], [78, 12]], '#cbd5e1', P.outline, 7);
    // Facetas com brilho metálico cartoon
    D.poly(g, [[-56, -42], [-18, -106], [-6, -24]], '#f8fafc');
    D.poly(g, [[-6, -24], [16, -104], [42, -16]], '#94a3b8');
    D.poly(g, [[-76, 12], [-34, -8], [28, -4], [78, 12]], '#e2e8f0', P.outline, 6);
    D.line(g, -42, -32, -8, -48, '#ffffff', 4);
    D.line(g, 14, -62, 42, -36, P.outline, 3.5);
    g.restore();
  };

  BS.props.subseaRepeaterCutaway = function (g, x, y, t = 0, opts = {}) {
    const w = opts.w ?? 880, h = opts.h ?? 215;
    const isOver = opts.alert !== false;
    g.save();
    g.translate(x - w * 0.5, y - h * 0.5);
    B.card(g, 0, 0, w, h, { r: 22, fill: 'rgba(9,12,29,0.92)', stroke: isOver ? P.orange : P.cyan, lw: 6 });

    // Caixa Esquerda: FIBRA ÓPTICA = VIDRO (LUZ)
    D.rr(g, 20, 20, w * 0.46, h - 40, 14, '#082f49', P.cyan, 4);
    D.text(g, 'FIBRA ÓPTICA (VIDRO)', 20 + w * 0.23, 52, { size: 19, weight: 900, family: F.ui, fill: P.cyan, align: 'center' });
    D.rr(g, 46, 88, w * 0.46 - 52, 26, 13, '#0e7490', P.outline, 4);
    const lx = 58 + ((t * 280) % (w * 0.46 - 90));
    D.glow(g, lx, 101, 28, P.cyan, 0.75);
    D.circle(g, lx, 101, 8, '#ffffff');
    D.text(g, 'NÃO CONDUZ · IMUNE!', 20 + w * 0.23, 152, { size: 18, weight: 900, family: F.display, fill: P.green, align: 'center' });

    // Caixa Direita: REPETIDOR ELÉTRICO A CADA 80 KM
    const rx = w * 0.52;
    D.rr(g, rx, 20, w * 0.46, h - 40, 14, isOver ? '#450a0a' : '#1e293b', isOver ? P.red : P.yellow, 4);
    D.text(g, 'REPETIDOR (A CADA 80 KM)', rx + w * 0.23, 52, { size: 19, weight: 900, family: F.ui, fill: P.yellow, align: 'center' });
    D.rr(g, rx + 28, 82, w * 0.46 - 56, 38, 10, '#d97706', P.outline, 4);
    if (isOver) {
      D.lightning(g, rx + 36, 98, rx + w * 0.46 - 36, 102, Math.floor(t * 24) + 3, { w: 4, branches: 1, glow: P.red, mid: P.yellow, core: '#fff' });
    }
    D.text(g, isOver ? 'ALVO DE CURTO-CIRCUITO!' : 'PROTEGIDO POR SATÉLITE', rx + w * 0.23, 152, {
      size: 18, weight: 900, family: F.display, fill: isOver ? P.red : P.green, align: 'center'
    });
    g.restore();
  };

  // =========================================================================
  // 23. CENÁRIOS & PROPS V9: "CELULAR DEBAIXO DO TRAVESSEIRO"
  // =========================================================================
  BS.env.bedroomNightBed = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1320;
    const bedX = opts.bedX ?? 710;
    const pillowBulge = M.clamp(opts.pillowBulge ?? 0, 0, 1);
    const heatGlow = M.clamp(opts.heatGlow ?? 0, 0, 1);
    const smokeLevel = M.clamp(opts.smokeLevel ?? 0, 0, 1);
    const fireJet = M.clamp(opts.fireJet ?? 0, 0, 1);
    const tileSafeMode = !!opts.tileSafeMode;

    const cW = W + 600, cH = H + 600;
    const backLayer = getEnvLayer(`bedNightV9_${W}_${H}_${floorY}_${tileSafeMode ? 1 : 0}`, cW, cH, (og) => {
      og.save();
      og.translate(300, 300);
      D.sky(og, W + 600, H + 600, [
        [0, '#05081a'],
        [0.45, '#0f1638'],
        [0.75, '#1a1f4b'],
        [1, '#090c1d']
      ], -300, H + 300);

      // Listras sutis do papel de parede noturno
      og.fillStyle = 'rgba(255,255,255,0.025)';
      for (let i = -2; i <= 14; i++) og.fillRect(i * 96, -240, 40, floorY + 240);

      // Janela com luar na esquerda
      D.rr(og, 85, 360, 270, 360, 18, '#070b22', '#334155', 12);
      D.line(og, 220, 360, 220, 720, '#334155', 10);
      D.line(og, 85, 540, 355, 540, '#334155', 10);
      og.fillStyle = 'rgba(56, 189, 248, 0.08)';
      og.beginPath(); og.moveTo(85, 360); og.lineTo(355, 720); og.lineTo(680, floorY); og.lineTo(140, floorY); og.closePath(); og.fill();

      // Piso do quarto (madeira escura ou cerâmica fria no modo seguro)
      D.rr(og, -300, floorY - 24, W + 600, 26, 0, tileSafeMode ? '#0f766e' : '#3b2654', P.outline, 6);
      D.rr(og, -300, floorY, W + 600, H - floorY + 340, 0, tileSafeMode ? '#0f2937' : '#1e1633', P.outline, 6);
      og.strokeStyle = tileSafeMode ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.06)';
      og.lineWidth = 4;
      for (let lx = -160; lx <= W + 160; lx += 160) {
        og.beginPath(); og.moveTo(lx, floorY); og.lineTo(lx + (lx - W * 0.5) * 0.35, H + 260); og.stroke();
      }
      if (tileSafeMode) {
        for (let gy = floorY + 75; gy < H + 220; gy += 110) {
          D.line(og, -300, gy, W + 300, gy, 'rgba(56,189,248,0.16)', 3.5);
        }
      }

      // Tomada na parede direita perto da cabeceira
      D.rr(og, bedX + 185, floorY - 355, 68, 96, 12, '#e2e8f0', P.outline, 5);
      D.circle(og, bedX + 219, floorY - 322, 12, '#0f172a');
      D.circle(og, bedX + 219, floorY - 288, 12, '#0f172a');
      og.restore();
    });

    g.save();
    if (backLayer) g.drawImage(backLayer, -300, -300);

    // Estrelas piscando na janela do quarto
    [[140, 430], [285, 465], [165, 620], [295, 650]].forEach(([sx, sy], idx) => {
      D.circle(g, sx, sy, 3 + Math.sin(t * 4 + idx) * 1.3, M.rgba('#bae6fd', 0.55 + 0.35 * Math.sin(t * 3 + idx)));
    });

    // Mesa de cabeceira com despertador 03:14 piscando
    if (!tileSafeMode) {
      const nsX = bedX + 210, nsY = floorY - 195;
      D.rr(g, nsX - 75, nsY, 150, 195, 16, '#473026', P.outline, 6);
      D.rr(g, nsX - 58, nsY + 26, 116, 48, 8, '#5c3d2e', P.outline, 4);
      D.rr(g, nsX - 52, nsY - 60, 104, 58, 10, '#090c1d', P.outline, 5);
      const colon = Math.floor(t * 2) % 2 === 0 ? ':' : ' ';
      D.text(g, `03${colon}14`, nsX, nsY - 30, { size: 28, weight: 900, family: F.mono, fill: heatGlow > 0.4 ? P.red : P.cyan, align: 'center', base: 'middle' });
    }

    // Cama com cabeceira, colchão, cobertor, cabo conectado e travesseiro
    if (opts.showBed !== false && !tileSafeMode) {
      const bw = 470, bx = bedX - bw * 0.5;
      // Cabeceira e pés
      D.rr(g, bx + bw - 34, floorY - 390, 38, 390, 12, '#78350f', P.outline, 6.5);
      D.rr(g, bx - 6, floorY - 220, 32, 220, 10, '#78350f', P.outline, 6.5);
      // Base e colchão
      D.rr(g, bx, floorY - 140, bw, 65, 14, '#5c3d2e', P.outline, 6.5);
      D.rr(g, bx + 8, floorY - 205, bw - 16, 76, 18, '#f8fafc', P.outline, 6.5);
      // Cobertor dobrado até metade do colchão
      D.rr(g, bx + 6, floorY - 212, bw * 0.62, 104, 20, '#1d4ed8', P.outline, 6.5);
      D.rr(g, bx + bw * 0.54, floorY - 215, 38, 102, 12, '#60a5fa', P.outline, 5);

      // Cabo do carregador saindo da tomada até debaixo do travesseiro
      const plugX = bedX + 219, plugY = floorY - 322;
      const pilX = bedX + 95, pilY = floorY - 232;
      D.rr(g, plugX - 18, plugY - 14, 28, 28, 6, '#ffffff', P.outline, 4);
      g.strokeStyle = heatGlow > 0.45 ? '#fb923c' : '#cbd5e1';
      g.lineWidth = 7;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(plugX - 18, plugY);
      g.bezierCurveTo(plugX - 55, plugY + 40, pilX + 95, pilY + 25, pilX + 12, pilY + 8);
      g.stroke();

      // Brilho térmico embaixo do travesseiro + celular superaquecido
      if (heatGlow > 0.05) {
        const pulse = 0.75 + 0.25 * Math.sin(t * 18);
        D.glow(g, pilX - 10, pilY - 6, 175 + heatGlow * 140, fireJet > 0.2 ? P.red : P.orange, heatGlow * 0.65 * pulse);
      }
      if (opts.showPhoneUnder !== false) {
        g.save();
        g.translate(pilX - 16, pilY + 4);
        D.rr(g, -34, -8, 68, 16, 6, heatGlow > 0.4 ? '#ef4444' : '#334155', P.outline, 4);
        D.circle(g, 0, 0, 5, heatGlow > 0.4 ? P.yellow : P.cyan);
        g.restore();
      }

      // Travesseiro que estufa e queima na borda conforme pillowBulge / heatGlow
      const swellY = pillowBulge * 28 + Math.sin(t * 22) * pillowBulge * 6;
      const swellX = pillowBulge * 16;
      g.save();
      g.translate(pilX - 10, pilY - 8 - swellY * 0.35);
      g.rotate(-0.08 - pillowBulge * 0.14);
      D.rr(g, -88 - swellX * 0.5, -30 - swellY * 0.5, 176 + swellX, 58 + swellY, 24, '#f1f5f9', P.outline, 6.5);
      D.rr(g, -70 - swellX * 0.4, -18 - swellY * 0.4, 140 + swellX * 0.8, 34 + swellY * 0.6, 16, '#dbeafe');
      if (heatGlow > 0.25) {
        g.fillStyle = `rgba(124, 45, 18, ${M.clamp((heatGlow - 0.2) * 0.95)})`;
        g.beginPath(); g.ellipse(-18, 12 + swellY * 0.2, 42 * heatGlow, 16 * heatGlow, 0, 0, M.TAU); g.fill();
      }
      g.restore();

      // Fumaça tóxica subindo do travesseiro
      if (smokeLevel > 0.05) {
        for (let s = 0; s < 7; s++) {
          const prog = (t * 0.85 + s * 0.14) % 1;
          const sx = pilX - 24 + Math.sin(t * 4 + s * 2) * (18 + prog * 45);
          const sy = pilY - 35 - prog * 310;
          const sr = 18 + prog * 44;
          const col = s % 2 === 0 ? `rgba(71,85,105,${smokeLevel * 0.72 * (1 - prog)})` : `rgba(251,146,60,${smokeLevel * 0.45 * (1 - prog)})`;
          D.circle(g, sx, sy, sr, col);
        }
      }

      // Jato de maçarico de íon-lítio explodindo da lateral do travesseiro!
      if (fireJet > 0.05) {
        const jLen = (230 + Math.sin(t * 36) * 45) * fireJet;
        g.save();
        g.translate(pilX - 38, pilY - 28);
        g.rotate(-0.62 + Math.sin(t * 28) * 0.06);
        D.poly(g, [[0, -18], [jLen * 0.5, -58 * fireJet], [jLen, 0], [jLen * 0.5, 58 * fireJet], [0, 18]], P.red, P.outline, 5);
        D.poly(g, [[4, -10], [jLen * 0.46, -34 * fireJet], [jLen * 0.84, 0], [jLen * 0.46, 34 * fireJet], [4, 10]], P.orange);
        D.poly(g, [[8, -5], [jLen * 0.35, -16 * fireJet], [jLen * 0.62, 0], [jLen * 0.35, 16 * fireJet], [8, 5]], '#fef08a');
        D.sparks(g, jLen * 0.4, 0, (t * 3.1) % 1, { n: 18, r: 195 * fireJet, color: P.yellow, seed: Math.floor(t * 6) + 3 });
        g.restore();
      }
    } else if (tileSafeMode) {
      // Base segura no piso frio / bancada ventilada com celular resfriando
      const padX = bedX + 10, padY = floorY - 22;
      D.glow(g, padX, padY - 30, 185, P.green, 0.28 + 0.08 * Math.sin(t * 4));
      D.rr(g, padX - 110, padY - 12, 220, 22, 8, '#1e293b', P.outline, 5);
      D.rr(g, padX - 42, padY - 30, 84, 22, 6, '#0f172a', P.outline, 4);
      D.rr(g, padX - 34, padY - 25, 68, 12, 3, P.green);
      for (let wv = 0; wv < 3; wv++) {
        const up = (t * 1.4 + wv * 0.33) % 1;
        g.strokeStyle = `rgba(34, 211, 238, ${0.7 * (1 - up)})`;
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(padX - 40 + wv * 40, padY - 40 - up * 95);
        g.quadraticCurveTo(padX - 28 + wv * 40, padY - 58 - up * 95, padX - 40 + wv * 40, padY - 76 - up * 95);
        g.stroke();
      }
      D.text(g, 'PISO FRIO · 32°C', padX, padY + 34, { size: 19, weight: 900, family: F.mono, fill: P.cyan, align: 'center' });
    }

    if (heatGlow > 0.35) {
      BS.mats.parallaxDust(g, W, H, t, { count: 16, speedX: 110, speedY: -120, color: 'rgba(251,146,60,0.42)' });
    } else {
      BS.mats.parallaxDust(g, W, H, t, { count: 12, speedX: 55, speedY: -35, color: 'rgba(186,230,253,0.22)' });
    }
    g.restore();
  };

  BS.env.bathroomShower9x16 = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1475;
    const cold = M.clamp(opts.cold ?? 0, 0, 1);
    const luke = M.clamp(opts.lukewarm ?? 0, 0, 1);
    const heat = M.clamp(opts.feverHeat ?? 0.35, 0, 1);
    const showerOn = opts.showerOn !== false;
    const stallX = opts.stallX ?? 420;
    const stallW = opts.stallW ?? 590;
    const wallTop = cold > 0.35
      ? M.mix('#0f172a', '#082f49', cold)
      : (luke > 0.35 ? '#0f293a' : M.mix('#1e1b4b', '#450a0a', heat * 0.65));
    const wallBot = cold > 0.35
      ? M.mix('#1e293b', '#0369a1', cold * 0.72)
      : (luke > 0.35 ? '#164e63' : M.mix('#312e81', '#7c2d12', heat * 0.55));

    g.save();
    D.sky(g, W + 520, H + 520, [[0, wallTop], [1, wallBot]], -260, H + 260);

    // Azulejos verticais em grade limpa
    g.strokeStyle = cold > 0.4 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(226, 232, 240, 0.10)';
    g.lineWidth = 3;
    for (let tx = -200; tx <= W + 200; tx += 120) D.line(g, tx, -200, tx, floorY, g.strokeStyle, 3);
    for (let ty = -100; ty <= floorY; ty += 110) D.line(g, -220, ty, W + 220, ty, g.strokeStyle, 3);
    D.rr(g, -240, floorY - 520, W + 480, 28, 0, cold > 0.4 ? '#0ea5e9' : (luke > 0.35 ? '#2dd4bf' : '#6366f1'), P.outline, 4);

    // Espelho de banheiro à esquerda (abaixo da zona segura ou abaixo do monitor)
    const mirX = opts.mirrorX ?? 68, mirY = opts.wallMonitor ? 555 : 430, mirW = 340, mirH = opts.wallMonitor ? 310 : 380;
    D.rr(g, mirX - 10, mirY - 10, mirW + 20, mirH + 20, 24, '#334155', P.outline, 5);
    D.rr(g, mirX, mirY, mirW, mirH, 18, cold > 0.4 ? '#0e7490' : '#1e3a5f', P.outline, 4);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.moveTo(mirX + 34, mirY + 18); g.lineTo(mirX + 115, mirY + 18);
    g.lineTo(mirX + 46, mirY + mirH - 18); g.lineTo(mirX + 18, mirY + mirH - 18);
    g.closePath(); g.fill();
    if (cold > 0.35) {
      for (let fc = 0; fc < 5; fc++) {
        D.circle(g, mirX + 28 + fc * 62, mirY + 26 + (fc % 2) * 14, 18 * cold, 'rgba(224,242,254,0.45)', null, 0);
      }
    }

    // Painel termômetro de parede à esquerda (100% fora do cano do box!)
    if (opts.wallMonitor) {
      const wm = opts.wallMonitor;
      const mx = wm.x ?? 62, my = wm.y ?? 340, mw = wm.w ?? 410, mh = 180;
      D.rr(g, mx, my, mw, mh, 20, 'rgba(9,13,30,0.92)', cold > 0.4 ? '#38bdf8' : (luke > 0.35 ? P.green : '#ef4444'), 5);
      D.text(g, wm.title || 'TERMÔMETRO', mx + mw * 0.5, my + 32, { size: 17, weight: 900, family: F.ui, fill: '#94a3b8', align: 'center', base: 'middle' });
      D.text(g, wm.core || 'NÚCLEO: 40.3°C', mx + mw * 0.5, my + 82, { size: D.fit(g, wm.core || '40.3°C', mw - 28, { size: 32, weight: 900, family: F.display, min: 18 }), weight: 900, family: F.display, fill: wm.coreCol || P.red, align: 'center', base: 'middle' });
      D.text(g, wm.skin || 'PELE: 18.0°C', mx + mw * 0.5, my + 134, { size: D.fit(g, wm.skin || '18.0°C', mw - 28, { size: 25, weight: 900, family: F.display, min: 15 }), weight: 900, family: F.display, fill: wm.skinCol || '#38bdf8', align: 'center', base: 'middle' });
    }

    // Box vertical e ducha de alta pressão
    const headX = stallX + stallW * 0.52, headY = 485;
    D.rr(g, stallX, 420, stallW, floorY - 420, 22, cold > 0.4 ? 'rgba(56,189,248,0.12)' : 'rgba(148,163,184,0.08)', '#bae6fd', 5);
    D.line(g, stallX + stallW - 22, 452, headX, 452, '#cbd5e1', 16);
    D.line(g, stallX + stallW - 22, 452, headX, 452, P.outline, 4);
    D.poly(g, [[headX - 48, headY], [headX + 48, headY], [headX + 20, headY - 32], [headX - 20, headY - 32]], '#e2e8f0', P.outline, 5);
    D.circle(g, stallX + stallW - 52, 870, 24, cold > 0.4 ? '#0284c7' : (luke > 0.35 ? '#14b8a6' : '#ef4444'), P.outline, 4);

    if (showerOn) {
      const jetCol = cold > 0.35 ? '#7dd3fc' : (luke > 0.35 ? '#99f6e4' : '#bae6fd');
      const speed = cold > 0.35 ? 1280 : 760;
      for (let col = -4; col <= 4; col++) {
        for (let drop = 0; drop < 7; drop++) {
          const p = ((t * (speed / 720) + drop * 0.145 + Math.abs(col) * 0.05) % 1);
          const sx = headX + col * (15 + p * 26);
          const sy = headY + 14 + p * (floorY - headY - 34);
          D.line(g, sx, sy, sx + col * 2, sy + (cold > 0.35 ? 42 : 28), jetCol, cold > 0.35 ? 5.5 : 4.5);
        }
      }
      for (let r = 0; r < 6; r++) {
        const rp = (t * 3.8 + r * 0.18) % 1;
        D.line(g, headX - 110 + r * 44 - rp * 24, floorY - 8, headX - 110 + r * 44 + rp * 24, floorY - 8 - Math.sin(rp * Math.PI) * 32, jetCol, 4.5);
      }
    }

    D.rr(g, stallX - 12, floorY - 26, stallW + 24, 34, 10, '#f1f5f9', P.outline, 5);
    BS.mats.gridFloor(g, W, H, {
      y: floorY,
      fill: cold > 0.4 ? '#0c4a6e' : (luke > 0.35 ? '#134e4a' : '#1e293b'),
      line: cold > 0.4 ? '#38bdf8' : (luke > 0.35 ? '#2dd4bf' : '#475569'),
      step: 140,
      offsetX: (t * 24) % 140
    });
    BS.mats.parallaxDust(g, W, H, t, {
      count: cold > 0.4 ? 26 : 16,
      speedX: cold > 0.4 ? 105 : 45,
      speedY: cold > 0.4 ? 36 : -50,
      color: cold > 0.4 ? 'rgba(186, 230, 253, 0.45)' : 'rgba(254, 240, 138, 0.25)',
      size: 7
    });
    g.restore();
  };

  BS.env.feverBrain9x16 = function (g, W, H, t, opts = {}) {
    const mode = opts.mode || 'fever_shield'; // fever_shield | vasoconstriction | shiver_furnace | alcohol_panic | tepid_relief
    const floorY = opts.floorY ?? 1500;
    const isPanic = mode === 'vasoconstriction' || mode === 'shiver_furnace' || mode === 'alcohol_panic';
    const isRelief = mode === 'tepid_relief';
    const coreTemp = opts.coreTemp ?? (mode === 'shiver_furnace' ? 40.3 : (isPanic ? 40.0 : (isRelief ? 37.8 : 39.5)));
    const skinTemp = opts.skinTemp ?? (isPanic ? 18.2 : (isRelief ? 34.0 : 38.6));

    const skyTop = isRelief ? '#0f172a' : (isPanic ? '#2b0917' : '#170d2e');
    const skyBot = isRelief ? '#134e4a' : (isPanic ? '#7f1d1d' : '#4c1d95');

    g.save();
    D.sky(g, W + 520, H + 520, [[0, skyTop], [1, skyBot]], -260, H + 260);

    // Axônios verticais pulsantes
    for (let i = 0; i < 6; i++) {
      const ax = 120 + i * 170;
      const pulseA = 0.16 + 0.14 * Math.sin(t * (isPanic ? 9 : 3.5) + i);
      g.strokeStyle = isPanic ? `rgba(248,113,113,${pulseA})` : (isRelief ? `rgba(45,212,191,${pulseA})` : `rgba(192,132,252,${pulseA})`);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(ax, -120);
      g.bezierCurveTo(ax + Math.sin(t * 2 + i) * 50, H * 0.3, ax - Math.cos(t * 2 + i) * 50, H * 0.6, ax + 20, floorY);
      g.stroke();
    }

    // TIER 1 (Topo): HIPOTÁLAMO CENTRAL
    const hx = W * 0.50, hy = 495, hr = 160;
    const hypoCol = isRelief ? '#2dd4bf' : (isPanic ? '#ef4444' : '#fb923c');
    D.glow(g, hx, hy, hr * 1.45, hypoCol, 0.30 + 0.12 * Math.sin(t * (isPanic ? 12 : 4)));
    D.circle(g, hx, hy, hr, '#0f172a', hypoCol, 8);
    D.circle(g, hx, hy, hr - 22, '#1e293b', P.outline, 4);

    g.strokeStyle = isRelief ? '#2dd4bf' : '#facc15';
    g.lineWidth = 14;
    g.beginPath();
    const needleAng = M.clamp((coreTemp - 36.0) / 5.5, 0.08, 0.95) * Math.PI * 1.25 + Math.PI * 0.875;
    g.arc(hx, hy, hr - 42, Math.PI * 0.875, needleAng);
    g.stroke();

    D.text(g, 'HIPOTÁLAMO (TERMOSTATO)', hx, hy - 72, { size: 16, weight: 900, family: F.ui, fill: '#94a3b8', align: 'center', base: 'middle' });
    D.text(g, `${coreTemp.toFixed(1)}°C`, hx, hy - 12, { size: 52, weight: 900, family: F.display, fill: isPanic ? P.red : (isRelief ? '#5eead4' : P.yellow), stroke: P.outline, strokeW: 8, align: 'center', base: 'middle' });
    const modeBadge = isRelief ? 'DESARMA ALARME SUAVE' : (isPanic ? 'ALARME FALSO: ESQUENTAR!' : 'ALVO TRAVADO P/ VÍRUS');
    D.rr(g, hx - 134, hy + 40, 268, 42, 14, isPanic ? '#991b1b' : (isRelief ? '#115e59' : '#78350f'), P.outline, 4);
    D.text(g, modeBadge, hx, hy + 61, { size: 16, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });

    if (isPanic) {
      D.lightning(g, hx - 45, hy + hr - 8, 280, 755, Math.floor(t * 24) + 1, { w: 7, branches: 2, glow: P.yellow, mid: '#fef08a', core: '#ffffff' });
      D.lightning(g, hx + 45, hy + hr - 8, 800, 755, Math.floor(t * 24) + 7, { w: 7, branches: 2, glow: P.red, mid: '#fca5a5', core: '#ffffff' });
    }

    // TIER 2 (Meio): VASOS DA PELE
    const vx = 70, vy = 755, vw = W - 140, vh = 198;
    D.rr(g, vx, vy, vw, vh, 24, 'rgba(9,13,30,0.92)', isPanic ? '#38bdf8' : '#fb7185', 5);
    D.text(g, isPanic ? 'VASOS DA PELE: FECHADOS (VASOCONSTRIÇÃO)' : 'VASOS DA PELE: ABERTOS LIBERANDO CALOR', vx + vw * 0.5, vy + 32, { size: 22, weight: 900, family: F.display, fill: isPanic ? '#7dd3fc' : '#86efac', align: 'center', base: 'middle' });

    const vesselR = isPanic ? 18 + Math.sin(t * 18) * 3 : 38;
    const vesselY = vy + 116;
    D.rr(g, vx + 45, vesselY - vesselR, vw - 90, vesselR * 2, vesselR, '#991b1b', '#fca5a5', 4);
    if (isPanic) {
      for (let b = 0; b < 5; b++) {
        const hx0 = vx + 130 + b * 165;
        const bounceY = vesselY + 24 + Math.abs(Math.sin(t * 7 + b)) * 22;
        D.circle(g, hx0, bounceY, 13, '#f97316', '#fde047', 3);
      }
      D.text(g, 'CALOR PRESO DENTRO DOS ÓRGÃOS!', vx + vw * 0.5, vy + 168, { size: 18, weight: 900, family: F.ui, fill: P.yellow, align: 'center', base: 'middle' });
    } else {
      for (let b = 0; b < 6; b++) {
        const ep = (t * 1.1 + b * 0.17) % 1;
        D.circle(g, vx + 110 + b * 140, vesselY - ep * 60, 11 * (1 - ep * 0.3), 'rgba(251,146,60,0.85)', null, 0);
      }
    }

    // TIER 3 (Inferior acima do floor): FORNALHA MUSCULAR
    const mx = 70, my = 980, mw = W - 140, mh = 215;
    D.rr(g, mx, my, mw, mh, 24, 'rgba(9,13,30,0.92)', mode === 'shiver_furnace' || isPanic ? P.red : '#34d399', 5);
    D.text(g, isPanic ? 'FORNALHA MUSCULAR: TREMOR PRODUZ MAIS CALOR!' : 'MÚSCULOS RELAXADOS (SEM TREMOR)', mx + mw * 0.5, my + 34, { size: 22, weight: 900, family: F.display, fill: isPanic ? P.yellow : '#6ee7b7', align: 'center', base: 'middle' });

    const vibAmp = mode === 'shiver_furnace' ? 18 : (isPanic ? 12 : 2);
    g.strokeStyle = isPanic ? '#f87171' : '#34d399';
    g.lineWidth = 8;
    for (let f = 0; f < 3; f++) {
      const fy = my + 95 + f * 38;
      g.beginPath();
      for (let step = 0; step <= 20; step++) {
        const px = mx + 52 + (step / 20) * (mw - 104);
        const py = fy + Math.sin(step * 1.7 + t * 38 + f) * vibAmp;
        if (step === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    D.text(g,
      isPanic ? `PELE: ${skinTemp.toFixed(1)}°C (GELADA!)   vs   NÚCLEO: ${coreTemp.toFixed(1)}°C (FERVENDO!)`
        : `PELE: ${skinTemp.toFixed(1)}°C   ·   QUEDA SEGURA DO NÚCLEO`,
      mx + mw * 0.5, my + 196,
      { size: 19, weight: 900, family: F.ui, fill: isPanic ? '#bae6fd' : '#a7f3d0', align: 'center', base: 'middle' }
    );

    BS.mats.gridFloor(g, W, H, {
      y: floorY,
      fill: isRelief ? '#0f293a' : (isPanic ? '#2c0b16' : '#1b1138'),
      line: isRelief ? '#2dd4bf' : (isPanic ? '#991b1b' : '#7c3aed'),
      step: 150,
      offsetX: (t * 32) % 150
    });
    BS.mats.parallaxDust(g, W, H, t, {
      count: 20, speedX: isPanic ? 110 : 50, speedY: isPanic ? -65 : -30,
      color: isPanic ? 'rgba(251, 146, 60, 0.36)' : 'rgba(94, 234, 212, 0.25)', size: 6
    });
    g.restore();
  };

  BS.props.lithiumBatteryCutaway = function (g, cx, cy, t = 0, opts = {}) {
    const w = opts.w ?? 860, h = opts.h ?? 236;
    const stage = opts.stage || 'normal'; // normal|trapped_heat|separator_melt|thermal_runaway
    const isHot = stage !== 'normal';
    const isMelt = stage === 'separator_melt' || stage === 'thermal_runaway';
    const isRunaway = stage === 'thermal_runaway';
    const swell = isRunaway ? 18 + Math.sin(t * 28) * 6 : (isMelt ? 8 : (isHot ? 3 : 0));
    const tempVal = isRunaway ? 618 : (isMelt ? 138 : (isHot ? 92 : 34));
    const accentCol = isRunaway ? P.red : (isMelt ? P.orange : (isHot ? P.yellow : P.cyan));

    g.save();
    g.translate(cx - w * 0.5, cy - h * 0.5);
    B.card(g, 0, 0, w, h, { r: 24, fill: 'rgba(9,12,29,0.93)', stroke: accentCol, lw: 6 });

    // Corpo da bateria em corte lateral (esquerda/centro)
    const bx = 30, by = 52 - swell * 0.4, bw = 610, bh = 148 + swell;
    if (isHot) D.glow(g, bx + bw * 0.5, by + bh * 0.5, 220, accentCol, 0.25 + 0.12 * Math.sin(t * 14));
    D.rr(g, bx, by, bw, bh, 18, '#0f172a', accentCol, 5);
    D.rr(g, bx + bw, by + bh * 0.34, 18, bh * 0.32, 6, '#94a3b8', P.outline, 4);

    // 3 camadas internas: Ânodo | Separador | Cátodo
    const anodeW = bw * 0.36;
    D.rr(g, bx + 14, by + 16, anodeW, bh - 32, 10, '#1e3a8a', P.blue, 3);
    D.text(g, 'ÂNODO (LÍTIO)', bx + 14 + anodeW * 0.5, by + bh * 0.5 + 4, { size: 19, weight: 900, family: F.ui, fill: '#bae6fd', align: 'center', base: 'middle' });

    const catX = bx + bw * 0.58, catW = bw * 0.38;
    D.rr(g, catX, by + 16, catW, bh - 32, 10, '#7f1d1d', P.coral, 3);
    D.text(g, 'CÁTODO + ELETRÓLITO', catX + catW * 0.5, by + bh * 0.5 + 4, { size: 18, weight: 900, family: F.ui, fill: '#fecaca', align: 'center', base: 'middle' });

    // Separador fino no meio (rasga a 130°C!)
    const sepX = bx + bw * 0.46;
    if (!isMelt) {
      D.rr(g, sepX, by + 14, 24, bh - 28, 6, '#fde047', P.outline, 3.5);
      D.text(g, 'SEPARADOR', sepX + 12, by - 12, { size: 16, weight: 900, family: F.ui, fill: P.yellow, align: 'center' });
    } else {
      D.rr(g, sepX, by + 14, 24, bh * 0.26, 4, '#fb923c', P.outline, 3);
      D.rr(g, sepX, by + bh * 0.72, 24, bh * 0.26 - 14, 4, '#fb923c', P.outline, 3);
      D.lightning(g, bx + anodeW, by + bh * 0.48, catX + 12, by + bh * 0.52, Math.floor(t * 26) + 5, {
        w: isRunaway ? 8 : 5, branches: 2, glow: P.red, mid: P.yellow, core: '#ffffff'
      });
      D.text(g, 'SEPARADOR ROMPIDO!', sepX + 12, by - 12, { size: 17, weight: 900, family: F.display, fill: P.red, align: 'center' });
    }

    if (isRunaway) {
      D.text(g, 'FUGA TÉRMICA + GÁS INFLAMÁVEL!', bx + bw * 0.5, by + bh + 18, { size: 18, weight: 900, family: F.display, fill: P.yellow, align: 'center' });
    } else if (stage === 'trapped_heat') {
      D.text(g, 'ESPUMA PRENDE O CALOR AQUI DENTRO!', bx + bw * 0.5, by + bh + 18, { size: 17, weight: 900, family: F.display, fill: P.orange, align: 'center' });
    }

    // Termômetro lateral diegético
    const tx = w - 125, ty = 32;
    D.rr(g, tx - 55, ty, 150, h - 64, 16, '#090c1d', accentCol, 4);
    D.text(g, 'BATERIA', tx + 20, ty + 28, { size: 17, weight: 900, family: F.ui, fill: P.muted, align: 'center' });
    D.text(g, `${tempVal}°C`, tx + 20, ty + 82, { size: 42, weight: 900, family: F.display, fill: accentCol, align: 'center', base: 'middle' });
    D.rr(g, tx - 32, ty + 114, 104, 18, 9, '#1e293b');
    const barFill = M.clamp(tempVal / 650, 0.08, 1);
    D.rr(g, tx - 30, ty + 116, 100 * barFill, 14, 7, accentCol);
    g.restore();
  };

  BS.props.waterOnLithiumReaction = function (g, cx, cy, t = 0, opts = {}) {
    const w = opts.w ?? 860, h = opts.h ?? 220;
    const dangerPulse = 0.7 + 0.3 * Math.sin(t * 16);
    g.save();
    g.translate(cx - w * 0.5, cy - h * 0.5);
    B.card(g, 0, 0, w, h, { r: 24, fill: 'rgba(9,12,29,0.93)', stroke: P.outline, lw: 6 });

    // Esquerda: ÁGUA + LÍTIO = GÁS H2 + EXPLOSÃO
    D.rr(g, 18, 18, w * 0.46, h - 36, 16, '#450a0a', P.red, 4);
    D.text(g, 'ÁGUA NO LÍTIO QUENTE', 18 + w * 0.23, 50, { size: 21, weight: 900, family: F.display, fill: P.yellow, align: 'center' });
    D.text(g, 'Li + H₂O → GÁS H₂ EXPLOSIVO!', 18 + w * 0.23, 98, { size: 20, weight: 900, family: F.mono, fill: P.white, align: 'center' });
    D.rr(g, 48, 128, w * 0.46 - 60, 46, 12, `rgba(239,68,68,${0.85 * dangerPulse})`, P.outline, 4);
    D.text(g, 'PIORA O FOGO + CHOQUE!', 18 + w * 0.23, 152, { size: 19, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });

    // Direita: PROTOCOLO CERTO
    const rx = w * 0.52;
    D.rr(g, rx, 18, w * 0.46, h - 36, 16, '#064e3b', P.green, 4);
    D.text(g, 'PROTOCOLO REAL', rx + w * 0.23, 50, { size: 21, weight: 900, family: F.display, fill: P.green, align: 'center' });
    D.text(g, '1. DESPLUGAR DA TOMADA', rx + w * 0.23, 98, { size: 19, weight: 900, family: F.ui, fill: P.white, align: 'center' });
    D.rr(g, rx + 30, 128, w * 0.46 - 60, 46, 12, P.green, P.outline, 4);
    D.text(g, '2. PISO FRIO E VENTILADO', rx + w * 0.23, 152, { size: 19, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
    g.restore();
  };

  // =========================================================================
  // 3. CENÁRIOS V15 (COZINHA MULTI-CAMADAS + CORTE MICROSCÓPICO DA LÍNGUA TRPV1)
  // =========================================================================
  BS.env.kitchenCounter = function (g, W, H, t, opts = {}) {
    const heat = M.clamp(opts.heat ?? 0.2, 0, 1);
    const cool = M.clamp(opts.cool ?? 0, 0, 1);
    const wallTop = cool > 0.3 ? '#0f172a' : (heat > 0.65 ? '#450a0a' : '#1e1b4b');
    const wallBot = cool > 0.3 ? '#1e3a8a' : (heat > 0.65 ? '#991b1b' : '#312e81');
    const counterY = opts.counterY ?? 1380;

    g.save();
    D.sky(g, W + 700, H + 700, [[0, wallTop], [1, wallBot]], -350, H + 350);

    // Azulejos de cozinha em perspectiva sutil (overscan completo)
    g.strokeStyle = cool > 0.3 ? 'rgba(186,230,253,0.10)' : 'rgba(255,255,255,0.07)';
    g.lineWidth = 3;
    for (let x = -240; x <= W + 240; x += 135) D.line(g, x, -200, x, counterY, g.strokeStyle, 3);
    for (let y = 120; y <= counterY; y += 135) D.line(g, -260, y, W + 260, y, g.strokeStyle, 3);

    // Janela lateral da cozinha (muda conforme o clima térmico)
    const wx = opts.winX ?? 680, wy = 310, ww = 310, wh = 360;
    D.rr(g, wx, wy, ww, wh, 20, cool > 0.3 ? '#0284c7' : (heat > 0.65 ? '#dc2626' : '#0f172a'), '#090c1d', 9);
    g.save(); D.rrPath(g, wx + 8, wy + 8, ww - 16, wh - 16, 14); g.clip();
    D.sky(g, ww, wh, heat > 0.65 ? [[0, '#7f1d1d'], [1, '#f97316']] : [[0, '#1e3a8a'], [1, '#38bdf8']], wy, wy + wh);
    D.line(g, wx + ww * 0.5, wy, wx + ww * 0.5, wy + wh, '#090c1d', 7);
    D.line(g, wx, wy + wh * 0.52, wx + ww, wy + wh * 0.52, '#090c1d', 7);
    g.restore();

    // Armário / Prateleira na esquerda (posicionada abaixo da Safe Zone superior y=520+)
    if (opts.shelf !== false) {
      D.rr(g, 60, 560, 440, 58, 14, '#334155', P.outline, 8);
      D.rr(g, 110, 498, 72, 62, 10, '#f8fafc', P.outline, 5); // pote
      D.rr(g, 206, 482, 56, 78, 12, '#ef4444', P.outline, 5); // molho pimenta
      D.text(g, 'SHU!', 234, 524, { size: 15, weight: 900, family: F.display, fill: P.yellow, align: 'center', base: 'middle' });
    }

    // Luz volumétrica de fogo/calor ou alívio frio
    if (heat > 0.25) D.glow(g, W * 0.50, 940, 540, heat > 0.7 ? '#ef4444' : '#f97316', 0.22 * heat);
    if (cool > 0.2) D.glow(g, W * 0.50, 940, 540, '#38bdf8', 0.26 * cool);

    // Bancada da cozinha em primeiro plano (overscan lateral e inferior)
    D.rr(g, -350, counterY, W + 700, 62, 12, '#475569', P.outline, 8);
    D.rr(g, -350, counterY + 56, W + 700, H - counterY + 350, 0, '#1e293b', P.outline, 8);

    // Prato com pimenta extra na bancada (visível se showTableProps !== false)
    if (opts.showTableProps !== false) {
      const px = opts.plateX ?? 830, py = counterY + 12;
      g.fillStyle = '#e2e8f0'; g.strokeStyle = P.outline; g.lineWidth = 5;
      g.beginPath(); g.ellipse(px, py, 95, 22, 0, 0, M.TAU); g.fill(); g.stroke();
      g.fillStyle = '#dc2626'; g.strokeStyle = P.outline; g.lineWidth = 4;
      g.beginPath(); g.ellipse(px - 8, py - 8, 34, 13, -0.18, 0, M.TAU); g.fill(); g.stroke();
    }

    if (heat > 0.45) {
      BS.mats.parallaxDust(g, W, H, t, { count: 18, speedX: 90, speedY: -180, color: 'rgba(251,146,60,0.48)', size: 7 });
    } else if (cool > 0.25) {
      BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 70, speedY: -90, color: 'rgba(224,242,254,0.45)', size: 6 });
    }
    g.restore();
  };

  BS.env.tongueMicro = function (g, W, H, t, opts = {}) {
    const mode = opts.mode || 'oil_single'; // oil_single|water_spread|soda_fizz|milk_casein
    const prog = M.clamp(opts.progress ?? 0.5, 0, 1);
    const calmMix = mode === 'milk_casein' ? M.clamp((prog - 0.30) / 0.45, 0, 1) : 0;
    const isCalm = calmMix > 0.55;

    g.save();
    const bg0 = M.mix('#2e0618', '#0f172a', calmMix);
    const bg1 = M.mix('#6b0f2b', '#1e3a8a', calmMix);
    const bg2 = M.mix('#450a0a', '#0284c7', calmMix);
    D.sky(g, W + 700, H + 700, [[0, bg0], [0.55, bg1], [1, bg2]], -350, H + 350);

    // Partículas celulares no fundo
    BS.mats.parallaxDust(g, W, H, t, {
      count: 16, speedX: 65, speedY: -40,
      color: isCalm ? 'rgba(224,242,254,0.28)' : 'rgba(251,113,133,0.25)', size: 8
    });

    // Tecido muscular da língua (terreno curvado em baixo)
    const baseY = 1040;
    g.fillStyle = isCalm ? '#9d174d' : '#be123c';
    g.strokeStyle = P.outline;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(-350, H + 350);
    g.lineTo(-350, baseY);
    for (let x = -300; x <= W + 300; x += 45) {
      const wave = Math.sin(x * 0.015 + t * 2) * 16 + Math.cos(x * 0.032) * 10;
      g.lineTo(x, baseY + wave);
    }
    g.lineTo(W + 350, H + 350);
    g.closePath();
    g.fill();
    g.stroke();

    // Fibras nervosas internas disparando dor
    for (let i = 0; i < 5; i++) {
      const rx = 180 + i * 180;
      const active = mode === 'water_spread' || mode === 'soda_fizz' || (mode === 'oil_single' && i === 2) || (mode === 'milk_casein' && prog < 0.5);
      const nerveCol = isCalm ? '#38bdf8' : (active ? '#facc15' : '#fda4af');
      g.strokeStyle = nerveCol;
      g.lineWidth = active && !isCalm ? 6 : 3.5;
      g.beginPath();
      g.moveTo(rx, baseY + 35);
      g.quadraticCurveTo(rx + Math.sin(t * 14 + i) * 24, baseY + 180, rx - 15, baseY + 380);
      g.stroke();

      // Domo do Receptor TRPV1 sobre cada papila
      const rY = baseY + Math.sin(rx * 0.015 + t * 2) * 16;
      if (active && !isCalm) D.glow(g, rx, rY - 22, 74 + Math.sin(t * 20 + i) * 14, mode === 'soda_fizz' ? '#facc15' : '#ef4444', 0.45);
      D.rr(g, rx - 34, rY - 52, 68, 56, 20, active && !isCalm ? '#ef4444' : '#38bdf8', P.outline, 5);
      D.text(g, 'TRPV1', rx, rY - 24, { size: 15, weight: 900, family: F.mono, fill: P.white, align: 'center', base: 'middle' });
    }

    // Efeitos moleculares específicos por modo
    if (mode === 'oil_single') {
      const oy = M.lerp(560, baseY - 92, M.ease.outCubic(Math.min(1, prog * 1.4)));
      D.glow(g, W * 0.5, oy, 110, '#f97316', 0.48);
      D.circle(g, W * 0.5, oy, 46, '#ef4444', P.outline, 6);
      D.circle(g, W * 0.5 - 14, oy - 14, 14, '#fde047');
      D.text(g, 'ÓLEO CAPSAICINA', W * 0.5, oy - 74, { size: 28, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 8, align: 'center' });
    } else if (mode === 'water_spread') {
      // Onda azul bate e NÃO dissolve o óleo — só arrasta gotas vermelhas para todos os receptores!
      const waveX = M.lerp(-180, W + 180, prog);
      D.glow(g, waveX, 740, 260, '#38bdf8', 0.35);
      for (let k = 0; k < 8; k++) {
        const dx = (W * 0.14) + k * 115 + Math.sin(t * 10 + k) * 16;
        const dy = 700 + Math.cos(t * 8 + k * 2) * 55;
        D.circle(g, dx, dy, 24, 'rgba(56,189,248,0.88)', P.outline, 4);
      }
      // Manchas de óleo espalhadas em TODOS os 5 TRPV1!
      for (let i = 0; i < 5; i++) {
        const spreadX = M.lerp(W * 0.5, 180 + i * 180, M.ease.outCubic(Math.min(1, prog * 1.5)));
        const spreadY = baseY - 82 + Math.sin(t * 16 + i) * 8;
        D.circle(g, spreadX, spreadY, 34, '#ef4444', P.outline, 5);
        D.circle(g, spreadX - 9, spreadY - 9, 10, '#fde047');
      }
      D.text(g, 'ÁGUA ESPALHA O ÓLEO 3X!', opts.titleX ?? W * 0.35, 655, { size: opts.titleSize ?? 34, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 10, align: 'center' });
    } else if (mode === 'soda_fizz') {
      // Bolhas de CO2 estourando nos nervos expostos!
      for (let i = 0; i < 14; i++) {
        const bx = 130 + ((i * 73) % 820) + Math.sin(t * 18 + i) * 14;
        const by = 690 + ((i * 97 + t * 220) % 290);
        const br = 16 + (i % 4) * 7 + Math.sin(t * 28 + i) * 4;
        D.circle(g, bx, by, br, 'rgba(186,230,253,0.75)', P.outline, 4);
      }
      for (let i = 0; i < 5; i++) {
        const rx = 180 + i * 180;
        D.lightning(g, rx, 665, rx, baseY - 52, Math.floor(t * 24) + i, { w: 6, glow: P.yellow, mid: '#fef08a', core: '#ffffff' });
      }
      D.text(g, 'GÁS ESTOURA NOS NERVOS!', W * 0.5, 615, { size: 42, weight: 900, family: F.display, fill: P.red, stroke: P.outline, strokeW: 11, align: 'center' });
    } else if (mode === 'milk_casein') {
      // Esferas brancas de caseína abraçam o óleo vermelho e levam embora!
      const liftY = M.lerp(baseY - 84, 520, M.clamp((prog - 0.35) / 0.65));
      for (let i = 0; i < 5; i++) {
        const cx = 180 + i * 180;
        D.circle(g, cx, liftY, 44, '#f8fafc', P.outline, 6);
        D.circle(g, cx, liftY, 22, '#ef4444', P.outline, 3.5);
      }
      D.text(g, 'CASEÍNA ENCAPSULA E LIMPA!', W * 0.5, 615, { size: 38, weight: 900, family: F.display, fill: '#f8fafc', stroke: P.outline, strokeW: 11, align: 'center' });
    }
    g.restore();
  };

  // =========================================================================
  // 3B. CENÁRIOS V17 ULTRA-FLUIDOS (PALETA VIBRANTE ALTO-CONTRASTE · ZERO FUNDO LODO)
  // =========================================================================
  BS.env.energyStore9x16 = function (g, W, H, t, opts = {}) {
    const heat = M.clamp(opts.heat ?? 0, 0, 1);
    const crash = M.clamp(opts.crash ?? 0, 0, 1);
    const cans = opts.cansOnTable ?? 0;
    const floorY = opts.floorY ?? 1365;
    // Paleta limpa estilo Kurzgesagt/Cartoon Network: Azul Cobalto->Turquesa vibrante (normal), Laranja/Carmesim energético (pico), Índigo->Violeta (crash)
    let bgTop = heat > 0.35 ? M.mix('#1e3a8a', '#9a3412', heat) : '#1e3a8a';
    let bgBot = heat > 0.35 ? M.mix('#0284c7', '#ef4444', heat) : '#0891b2';
    if (crash > 0.1) {
      bgTop = M.mix(bgTop, '#311068', crash);
      bgBot = M.mix(bgBot, '#6d28d9', crash);
    }

    g.save();
    D.sky(g, W + 700, H + 700, [[0, bgTop], [1, bgBot]], -350, H + 350);

    // Painéis verticais arquitetônicos e faixa neon para profundidade sem poluir
    g.fillStyle = 'rgba(255, 255, 255, 0.045)';
    for (let x = -220; x <= W + 220; x += 155) g.fillRect(x, -240, 54, floorY + 240);
    D.rr(g, -300, floorY - 460, W + 600, 14, 0, heat > 0.5 ? '#fde047' : '#67e8f9');

    // Geladeira Cooler Luminosa estilo Loja Moderna (corpo claro Frost-Silver para destacar o Bugui escuro na frente!)
    const fx = opts.fridgeX ?? 595, fy = 455, fw = 420, fh = 735;
    D.glow(g, fx + fw * 0.5, fy + fh * 0.45, 450, heat > 0.55 ? '#fb923c' : '#67e8f9', 0.34 + 0.08 * Math.sin(t * 7));
    D.rr(g, fx - 12, fy - 12, fw + 24, fh + 24, 30, '#e2e8f0', P.outline, 8);
    D.rr(g, fx, fy, fw, fh, 22, '#0c4a6e', '#bae6fd', 5);

    // Topo Luminoso do Cooler
    D.rr(g, fx + 18, fy + 16, fw - 36, 70, 14, '#0f172a', '#a3e635', 5);
    D.text(g, 'TURBO ENERGY', fx + fw * 0.5, fy + 52, { size: 30, weight: 900, family: F.display, fill: '#bef264', align: 'center', base: 'middle' });

    // Prateleiras iluminadas com latas neon contrastantes
    for (let row = 0; row < 4; row++) {
      const sy = fy + 190 + row * 130;
      D.rr(g, fx + 20, sy - 92, fw - 40, 92, 10, 'rgba(186, 230, 253, 0.14)');
      D.rr(g, fx + 24, sy, fw - 48, 12, 5, '#cbd5e1', P.outline, 3);
      for (let col = 0; col < 5; col++) {
        if (row === 1 && col === 2 && opts.missingOne) continue;
        const cx = fx + 60 + col * 75;
        const cy = sy - 36;
        const bodyCol = col % 3 === 0 ? '#0284c7' : (col % 3 === 1 ? '#65a30d' : '#db2777');
        D.rr(g, cx - 15, cy - 32, 30, 64, 7, '#0f172a', P.outline, 3.5);
        D.rr(g, cx - 13, cy - 16, 26, 36, 4, bodyCol);
        D.poly(g, [[cx + 3, cy - 12], [cx - 6, cy + 2], [cx + 1, cy + 2], [cx - 3, cy + 16], [cx + 7, cy - 1], [cx + 1, cy - 1]], '#fde047');
        D.rr(g, cx - 13, cy - 34, 26, 7, 3, '#f8fafc', P.outline, 2.5);
      }
    }
    BS.mats.glassSheen(g, fx, fy, fw, fh);

    // Janela ampla à esquerda com gradiente complementar vibrante (contraste Quente vs Frio!)
    if (opts.window !== false) {
      const wx = 82, wy = 470, ww = 395, wh = 430;
      D.rr(g, wx - 12, wy - 12, ww + 24, wh + 24, 26, '#f1f5f9', P.outline, 7);
      g.save();
      D.rrPath(g, wx, wy, ww, wh, 16);
      g.clip();
      const winStops = heat > 0.5
        ? [[0, '#7c2d12'], [0.55, '#ea580c'], [1, '#fde047']]
        : (crash > 0.2 ? [[0, '#2e1065'], [0.6, '#7e22ce'], [1, '#f472b6']] : [[0, '#312e81'], [0.5, '#c026d3'], [1, '#fb923c']]);
      D.sky(g, ww, wh, winStops, wy, wy + wh);
      [[140, 540], [290, 515], [385, 590], [210, 635]].forEach(([sx, sy], idx) => {
        D.circle(g, sx, sy, 2.8 + Math.sin(t * 5 + idx) * 1.1, 'rgba(255,255,255,0.78)');
      });
      g.fillStyle = heat > 0.5 ? '#431407' : '#1e1b4b';
      [0, 88, 178, 280].forEach((bx, bi) => {
        const bh = 120 + (bi % 3) * 45;
        g.fillRect(wx + bx + 8, wy + wh - bh, 76, bh);
      });
      g.restore();
      D.line(g, wx + ww * 0.5, wy, wx + ww * 0.5, wy + wh, P.outline, 7);
      D.line(g, wx, wy + wh * 0.54, wx + ww, wy + wh * 0.54, P.outline, 7);
    }

    // Luz suave de piso iluminando o Bugui por trás (separa silhueta escura do cabelo/calça!)
    D.glow(g, W * 0.45, floorY - 190, 440, heat > 0.5 ? '#fde047' : '#67e8f9', 0.28);

    // Piso limpo e rico (Azul Profundo Luminoso / Carmesim Quente)
    let floorFill = heat > 0.5 ? M.mix('#1e3a5f', '#7f1d1d', heat) : '#1e3a5f';
    let floorLine = heat > 0.5 ? '#fb923c' : '#38bdf8';
    if (crash > 0.2) {
      floorFill = M.mix(floorFill, '#2e1065', crash);
      floorLine = '#c084fc';
    }
    BS.mats.gridFloor(g, W, H, {
      y: floorY,
      fill: floorFill,
      line: floorLine,
      step: 130,
      offsetX: (t * 24) % 130
    });

    // Latas amassadas acumuladas no chão
    for (let k = 0; k < Math.min(6, cans); k++) {
      const lx = 140 + k * 74;
      const ly = floorY - 12 + (k % 2) * 8;
      g.save();
      g.translate(lx, ly);
      g.rotate((k % 2 === 0 ? -0.45 : 0.35));
      D.poly(g, [[-18, -24], [18, -24], [12, -8], [19, 8], [13, 24], [-13, 24], [-18, 6], [-10, -8]], '#0f172a', P.outline, 4);
      D.rr(g, -11, -6, 22, 14, 3, k % 2 === 0 ? '#38bdf8' : '#a3e635');
      g.restore();
    }

    BS.mats.parallaxDust(g, W, H, t, {
      count: heat > 0.5 ? 24 : 16,
      speedX: heat > 0.5 ? 160 : 55,
      speedY: -75,
      color: heat > 0.5 ? 'rgba(253, 224, 71, 0.55)' : 'rgba(186, 230, 253, 0.45)',
      size: 6
    });
    g.restore();
  };

  // Corte Macro Puro V17: Sinapse Cerebral (Bioluminescência Kurzgesagt — Violeta, Turquesa, Lima & Coral!)
  BS.env.adenosineSynapse9x16 = function (g, W, H, t, opts = {}) {
    const mode = opts.mode || 'caffeine_block'; // sleep | caffeine_block | crash_flood
    const prog = M.clamp(opts.progress ?? 0.65, 0, 1);
    const isCrash = mode === 'crash_flood';
    const isSleep = mode === 'sleep';

    g.save();
    const cTop = isCrash ? '#881337' : (isSleep ? '#311068' : '#0c4a6e');
    const cMid = isCrash ? '#581c87' : (isSleep ? '#5b21b6' : '#0e7490');
    const cBot = isCrash ? '#2e1065' : (isSleep ? '#1e1b4b' : '#134e4a');
    D.sky(g, W + 700, H + 700, [[0, cTop], [0.55, cMid], [1, cBot]], -350, H + 350);

    // Brilho central na fenda sináptica
    D.glow(g, W * 0.50, 740, 520, isSleep ? '#f472b6' : (isCrash ? '#e879f9' : '#2dd4bf'), 0.24);

    // Axônios e feixes neurais luminosos no fundo
    for (let i = 0; i < 6; i++) {
      const y0 = 260 + i * 210;
      const pulse = 0.22 + 0.18 * Math.sin(t * (isSleep ? 2.5 : 10) + i);
      g.strokeStyle = isSleep ? `rgba(244,114,182,${pulse})` : (isCrash ? `rgba(232,121,249,${pulse})` : `rgba(190,242,100,${pulse})`);
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(-220, y0);
      g.bezierCurveTo(W * 0.3, y0 - 45, W * 0.7, y0 + 45, W + 220, y0);
      g.stroke();
    }

    // Membrana Pós-Sináptica com alto contraste de cor + borda brilhante
    const memY = 1090;
    const memFill = isSleep ? '#831843' : (isCrash ? '#701a75' : '#0f766e');
    const memRim = isSleep ? '#f472b6' : (isCrash ? '#f0abfc' : '#5eead4');
    g.fillStyle = memFill;
    g.strokeStyle = P.outline;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(-300, H + 300);
    g.lineTo(-300, memY);
    const sockets = [215, 430, 650, 865];
    sockets.forEach((sx) => {
      g.lineTo(sx - 64, memY);
      g.quadraticCurveTo(sx - 48, memY + 95, sx, memY + 95);
      g.quadraticCurveTo(sx + 48, memY + 95, sx + 64, memY);
    });
    g.lineTo(W + 300, memY);
    g.lineTo(W + 300, H + 300);
    g.closePath();
    g.fill();
    g.stroke();

    // Linha superior brilhante na membrana
    g.strokeStyle = memRim;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-300, memY + 6);
    sockets.forEach((sx) => {
      g.lineTo(sx - 64, memY + 6);
      g.quadraticCurveTo(sx - 48, memY + 99, sx, memY + 99);
      g.quadraticCurveTo(sx + 48, memY + 99, sx + 64, memY + 6);
    });
    g.lineTo(W + 300, memY + 6);
    g.stroke();

    // Receptores A2A + Plugues Hexagonais Cafeína (#bef264) + Moléculas Sono (#f472b6/#c084fc)
    sockets.forEach((sx, idx) => {
      const st = M.clamp((prog * 1.4 - idx * 0.14), 0, 1);
      const sy = memY + 42;

      if (mode === 'caffeine_block') {
        const slam = M.anticipation(st, 0.35, 0.12, 0.24, 0.16);
        const cy = M.lerp(420, sy, M.clamp(slam, -0.2, 1.06));
        D.glow(g, sx, cy, 95, '#bef264', 0.42);
        const pts = [];
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3 + Math.PI / 6;
          pts.push([sx + Math.cos(ang) * 44, cy + Math.sin(ang) * 44]);
        }
        D.poly(g, pts, '#a3e635', P.outline, 6);
        D.text(g, 'CAF', sx, cy + 2, { size: 20, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });

        const bounce = Math.abs(Math.sin(t * 4.5 + idx * 1.2));
        const ay = 520 + bounce * 260;
        const ax = sx + Math.sin(t * 3 + idx) * 28;
        D.glow(g, ax, ay, 56, '#f472b6', 0.35);
        D.circle(g, ax, ay, 37, '#e879f9', P.outline, 5.5);
        D.circle(g, ax - 11, ay - 11, 9, '#fae8ff');
        D.text(g, 'SONO', ax, ay + 2, { size: 15, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
        if (ay > 720) D.shock(g, sx, sy - 46, (ay - 720) / 80, { r: 78, color: '#fde047', w: 6 });
      } else if (isCrash) {
        const popY = sy - st * 480;
        if (st < 0.75) {
          g.save();
          g.translate(sx + st * 95 * (idx % 2 ? 1 : -1), popY);
          g.rotate(st * 6);
          g.globalAlpha = 1 - st / 0.75;
          D.rr(g, -28, -28, 56, 56, 12, '#a3e635', P.outline, 4);
          g.restore();
        }
        for (let m = 0; m < 3; m++) {
          const my = M.lerp(240 + m * 120, sy - m * 58, M.ease.inCubic(st));
          const mx = sx + Math.sin(m * 2 + idx) * 24;
          D.glow(g, mx, my, 52, '#f0abfc', 0.32);
          D.circle(g, mx, my, 38, '#d946ef', P.outline, 5.5);
          D.circle(g, mx - 11, my - 11, 9, '#fae8ff');
          D.text(g, 'SONO', mx, my + 2, { size: 15, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });
        }
      } else {
        const ay = M.lerp(420, sy, M.ease.outCubic(st));
        D.glow(g, sx, ay, 65, '#f472b6', 0.35);
        D.circle(g, sx, ay, 41, '#e879f9', P.outline, 5.5);
        D.circle(g, sx - 12, ay - 12, 10, '#fae8ff');
        D.text(g, 'Zzz', sx, ay + 2, { size: 23, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
      }
      D.text(g, 'RECEPTOR A2A', sx, memY + 135, { size: 17, weight: 900, family: F.mono, fill: '#f8fafc', align: 'center' });
    });

    BS.mats.parallaxDust(g, W, H, t, {
      count: 22, speedX: 70, speedY: isCrash ? 140 : -55,
      color: isCrash ? 'rgba(240,171,252,0.52)' : 'rgba(190,242,100,0.45)', size: 7
    });
    g.restore();
  };

  // Corte Macro Puro V17: Bomba Cardíaca (Fundo Índigo-Púrpura Profundo × Coração Coral × ECG Ciano/Ouro!)
  BS.env.heartPumpMacro9x16 = function (g, W, H, t, opts = {}) {
    const bpm = opts.bpm ?? 168;
    const danger = M.clamp((bpm - 80) / 115, 0, 1);
    const beatHz = (bpm / 60) * M.TAU;
    const beatP = Math.pow(0.5 + 0.5 * Math.sin(t * beatHz), 5);
    const glitchBeat = danger > 0.72 && (Math.sin(t * 17) > 0.75);

    g.save();
    // Índigo-Vinho vibrante em vez de vermelho-lodo escuro: cria contraste complementar pro ECG Ciano e Coração Coral!
    D.sky(g, W + 700, H + 700, [
      [0, M.mix('#1e1b4b', '#500724', danger)],
      [0.52, M.mix('#312e81', '#881337', danger)],
      [1, M.mix('#0f172a', '#4c0519', danger)]
    ], -350, H + 350);

    // Vasos sanguíneos em profundidade
    for (let v = 0; v < 14; v++) {
      const rad = 18 + (v % 3) * 14;
      const spd = 240 + bpm * 2.5 + (v % 3) * 120;
      const px = ((v * 180 + t * spd) % (W + 400)) - 200;
      const py = 280 + (v * 95) % 980 + Math.sin(t * 5 + v) * 28;
      D.circle(g, px, py, rad, `rgba(251, 113, 133, ${0.26 + (v % 3) * 0.14})`, 'rgba(244, 63, 94, 0.50)', 3);
    }

    // Onda ECG Viva em Ciano Neon / Amarelo Ouro (nunca vermelho sobre vermelho!)
    const ecgY = opts.ecgY ?? 760;
    const ecgCol = danger > 0.70 ? '#fde047' : '#22d3ee';
    g.save();
    g.strokeStyle = M.rgba(ecgCol, 0.36);
    g.lineWidth = 20;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const drawEcgPath = () => {
      g.beginPath();
      for (let x = -120; x <= W + 120; x += 12) {
        const ph = ((x * 0.0045 - t * (bpm / 60)) % 1 + 1) % 1;
        let dy = 0;
        if (ph > 0.15 && ph < 0.22) dy = -22 * Math.sin(((ph - 0.15) / 0.07) * Math.PI);
        else if (ph >= 0.25 && ph < 0.29) dy = 42;
        else if (ph >= 0.29 && ph < 0.35) dy = -190 * Math.sin(((ph - 0.29) / 0.06) * Math.PI);
        else if (ph >= 0.35 && ph < 0.41) dy = 72 * (1 - (ph - 0.35) / 0.06);
        else if (ph > 0.52 && ph < 0.66) dy = -34 * Math.sin(((ph - 0.52) / 0.14) * Math.PI);
        if (glitchBeat && ph > 0.68 && ph < 0.74) dy -= 95;
        if (x === -120) g.moveTo(x, ecgY + dy);
        else g.lineTo(x, ecgY + dy);
      }
      g.stroke();
    };
    drawEcgPath();
    g.strokeStyle = ecgCol;
    g.lineWidth = 7;
    drawEcgPath();
    g.restore();

    // Coração Coral-Carmesim vibrante com artérias em contraste Azul Ciano vs Vermelho Vivo
    const hcx = opts.hx ?? W * 0.50, hcy = opts.hy ?? 785;
    const hsX = 1 + beatP * (0.14 + danger * 0.10) + (glitchBeat ? 0.08 : 0);
    const hsY = 1 + beatP * (0.12 + danger * 0.08) - (glitchBeat ? 0.06 : 0);
    D.glow(g, hcx, hcy, 360 + beatP * 95, '#fb7185', 0.38 + beatP * 0.26);

    g.save();
    g.translate(hcx, hcy);
    g.scale(hsX, hsY);
    if (glitchBeat) g.rotate(Math.sin(t * 72) * 0.07);

    D.rr(g, -46, -245, 58, 95, 18, '#38bdf8', P.outline, 7);
    D.rr(g, 18, -265, 68, 115, 22, '#fb7185', P.outline, 7);
    g.fillStyle = danger > 0.6 ? '#f43f5e' : '#fb7185';
    g.strokeStyle = P.outline;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(0, 200);
    g.bezierCurveTo(-240, 55, -240, -180, -85, -180);
    g.bezierCurveTo(-20, -180, 0, -110, 0, -110);
    g.bezierCurveTo(0, -110, 20, -180, 85, -180);
    g.bezierCurveTo(240, -180, 240, 55, 0, 200);
    g.closePath();
    g.fill();
    g.stroke();

    D.circle(g, -78, -82, 26, 'rgba(255,255,255,0.34)');
    D.circle(g, -96, -42, 12, 'rgba(255,255,255,0.28)');
    if (danger > 0.45) {
      for (let lk = 0; lk < 4; lk++) {
        D.lightning(g, -110 + lk * 75, -70, -70 + lk * 55, 95, Math.floor(t * 22) + lk, {
          w: 5, branches: 1, glow: '#fde047', mid: '#fef08a', core: '#ffffff'
        });
      }
    }
    g.restore();

    B.fx.floatingStat(g, hcx, hcy + 26, `${Math.round(bpm)} BPM`, danger > 0.72 ? 'TAQUICARDIA!' : 'FREQUÊNCIA CARDÍACA', t, {
      size: 62, color: '#fde047', labelBg: danger > 0.72 ? P.red : '#0f172a'
    });
    g.restore();
  };

  // Cozinha Brasileira Viva V8 (9:16 overscan completo, zero gridFloor, janelas vivas, geladeira e bancada)
  BS.env.kitchenBR = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1295;
    const panicMix = M.clamp(opts.panic ?? 0, 0, 1);
    const layer = opts.layer || 'all'; // all|bgSky|bgMid
    g.save();

    if (layer === 'all' || layer === 'bgSky') {
      D.sky(g, W + 700, H + 700, [
        [0, M.mix('#fef3c7', '#450a0a', panicMix * 0.7)],
        [0.55, M.mix('#fde68a', '#7f1d1d', panicMix * 0.7)],
        [1, M.mix('#fed7aa', '#451a03', panicMix * 0.5)]
      ], -320, floorY + 60);
    }

    if (layer === 'all' || layer === 'bgMid') {
      // Parede de azulejos quentes e faixa decorativa brasileira
      g.strokeStyle = 'rgba(180, 83, 9, 0.14)';
      g.lineWidth = 3;
      for (let tx = -260; tx <= W + 260; tx += 110) D.line(g, tx, 380, tx, floorY, g.strokeStyle, 3);
      for (let ty = 420; ty <= floorY; ty += 110) D.line(g, -260, ty, W + 260, ty, g.strokeStyle, 3);
      D.rr(g, -300, 620, W + 600, 32, 0, M.mix('#f59e0b', '#ef4444', panicMix), '#090c1d', 4);

      // Janela aberta com céu animado, nuvens passando e galho de mangueira lá fora!
      const wx = 120, wy = 240, ww = 420, wh = 340;
      g.save();
      D.rrPath(g, wx, wy, ww, wh, 22);
      g.clip();
      D.sky(g, ww + 40, wh + 40, [[0, '#0ea5e9'], [0.65, '#7dd3fc'], [1, '#e0f2fe']], wy, wy + wh);
      const cx = (t * 48) % (ww + 240);
      D.cumulus(g, wx + ww - cx, wy + 120, 0.75, { seed: 4, light: '#ffffff', shade: '#bae6fd' });
      D.cumulus(g, wx + ww - ((cx + 260) % (ww + 240)), wy + 200, 0.55, { seed: 9, light: '#ffffff', shade: '#bae6fd' });
      // Galho balançando do lado de fora
      const sway = Math.sin(t * 2.4) * 12;
      g.strokeStyle = '#78350f'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(wx - 20, wy + 110); g.quadraticCurveTo(wx + 90, wy + 90 + sway * 0.4, wx + 180, wy + 130 + sway); g.stroke();
      D.circle(g, wx + 140, wy + 110 + sway * 0.7, 42, '#16a34a', '#090c1d', 4);
      D.circle(g, wx + 185, wy + 125 + sway, 32, '#22c55e', '#090c1d', 4);
      D.circle(g, wx + 165, wy + 150 + sway, 16, '#f97316', '#090c1d', 3.5);
      g.restore();
      D.rr(g, wx, wy, ww, wh, 22, null, '#090c1d', 9);
      D.line(g, wx + ww * 0.5, wy, wx + ww * 0.5, wy + wh, '#090c1d', 6);
      D.line(g, wx, wy + wh * 0.5, wx + ww, wy + wh * 0.5, '#090c1d', 6);

      // Geladeira retrô creme à direita com ímãs e bilhetinho
      D.rr(g, 760, 420, 260, floorY - 420, 26, '#f8fafc', '#090c1d', 7);
      D.line(g, 764, 710, 1016, 710, '#090c1d', 6);
      D.rr(g, 784, 540, 14, 110, 6, '#94a3b8', '#090c1d', 4);
      D.rr(g, 784, 760, 14, 150, 6, '#94a3b8', '#090c1d', 4);
      D.rr(g, 835, 480, 64, 54, 6, '#fef08a', '#090c1d', 3);
      D.circle(g, 867, 476, 8, '#ef4444', '#090c1d', 3);

      // Bancada de cozinha no plano médio com fruteira e liquidificador
      const cy = floorY - 220;
      D.rr(g, -260, cy, 860, 230, 18, '#b45309', '#090c1d', 7);
      D.rr(g, -280, cy - 22, 900, 36, 12, '#e2e8f0', '#090c1d', 6);
      // Fruteira com mangas
      D.poly(g, [[120, cy - 22], [280, cy - 22], [250, cy - 68], [150, cy - 68]], '#f59e0b', '#090c1d', 5);
      D.circle(g, 185, cy - 82, 22, '#f97316', '#090c1d', 4);
      D.circle(g, 222, cy - 78, 20, '#facc15', '#090c1d', 4);

      // Piso de tábuas de madeira quente (zero gridFloor!)
      D.rr(g, -340, floorY, W + 680, H - floorY + 340, 0, '#92400e', '#090c1d', 8);
      for (let fy = floorY + 60; fy < H + 260; fy += 78) {
        D.line(g, -340, fy, W + 340, fy, '#78350f', 4.5);
      }
      // Poeira dourada da janela em movimento contínuo
      BS.mats.parallaxDust(g, W, H, t, { count: 16, color: 'rgba(254, 240, 138, 0.36)', speedX: 48, speedY: -22, size: 6.5, seed: 31 });
    }
    g.restore();
  };

  // Fazenda Antiga / Mangueiral Folclórico V8 (sépia dourada, mangueira balançando, folhas caindo, leite proibido!)
  BS.env.mangoFarm = function (g, W, H, t, opts = {}) {
    const floorY = opts.floorY ?? 1295;
    const layer = opts.layer || 'all';
    g.save();
    if (layer === 'all' || layer === 'bgSky') {
      D.sky(g, W + 700, floorY + 80, [[0, '#78350f'], [0.45, '#d97706'], [0.85, '#fcd34d'], [1, '#fef3c7']], -320, floorY + 80);
      const cOff = (t * 36) % (W + 500);
      D.cumulus(g, W + 200 - cOff, 420, 1.05, { seed: 12, light: '#fef3c7', shade: '#f59e0b' });
      D.cumulus(g, W + 200 - ((cOff + 560) % (W + 500)), 520, 0.85, { seed: 18, light: '#fde68a', shade: '#d97706' });
    }
    if (layer === 'all' || layer === 'bgMid') {
      // Colinas douradas de fundo
      g.fillStyle = '#a16207';
      g.beginPath(); g.moveTo(-340, floorY); g.quadraticCurveTo(220, floorY - 290, 680, floorY - 110); g.quadraticCurveTo(960, floorY - 240, W + 340, floorY - 40); g.lineTo(W + 340, floorY + 40); g.lineTo(-340, floorY + 40); g.closePath(); g.fill();
      // Cerca de madeira rústica
      for (let fx = -160; fx <= W + 160; fx += 190) {
        D.rr(g, fx, floorY - 220, 34, 230, 6, '#713f12', '#090c1d', 5.5);
      }
      D.rr(g, -280, floorY - 170, W + 560, 26, 5, '#854d0e', '#090c1d', 5);
      D.rr(g, -280, floorY - 95, W + 560, 26, 5, '#854d0e', '#090c1d', 5);

      // Mangueira gigante à esquerda com copa frondosa balançando e mangas maduras!
      const sway = Math.sin(t * 2.1) * 14;
      D.poly(g, [[-120, floorY], [-20, floorY - 780], [95, floorY - 760], [135, floorY]], '#451a03', '#090c1d', 8);
      D.circle(g, 90 + sway * 0.4, 460, 210, '#15803d', '#090c1d', 8);
      D.circle(g, 240 + sway * 0.6, 540, 165, '#16a34a', '#090c1d', 8);
      D.circle(g, -30 + sway * 0.3, 560, 155, '#166534', '#090c1d', 8);
      [[110, 560], [210, 620], [310, 595], [40, 635]].forEach(([mx, my], idx) => {
        const mb = Math.sin(t * 2.8 + idx) * 6;
        D.circle(g, mx + sway * 0.5 + mb, my, 24, idx % 2 ? '#f97316' : '#facc15', '#090c1d', 5);
      });

      // Chão de terra batida e grama dourada
      D.rr(g, -340, floorY, W + 680, H - floorY + 340, 0, '#92400e', '#090c1d', 8);
      for (let i = 0; i < 8; i++) {
        const lx = -160 + i * 190 + Math.sin(t * 3 + i) * 4;
        D.poly(g, [[lx, floorY], [lx - 18, floorY - 36], [lx + 4, floorY - 10], [lx + 18, floorY - 40], [lx + 24, floorY]], '#65a30d', '#090c1d', 4);
      }
      // Folhas caindo suavemente ao vento
      BS.mats.parallaxDust(g, W, H, t, { count: 14, color: 'rgba(250, 204, 21, 0.45)', speedX: 95, speedY: 62, size: 7.5, seed: 89 });
    }
    g.restore();
  };

  // =========================================================================
  // 4. CENÁRIOS WIDESCREEN 16:9 V15 (1920x1080 NATIVO · BS.env16x9)
  // =========================================================================
  BS.env16x9 = {
    testArenaLab(g, W, H, t, opts = {}) {
      const floorY = opts.floorY ?? 860;
      const alert = M.clamp(opts.alertLevel ?? 0, 0, 1);
      const wallTop = alert > 0.45 ? M.mix('#0b1024', '#3b0712', alert) : '#0b1024';
      const wallBot = alert > 0.45 ? M.mix('#182247', '#7f1d1d', alert) : '#182247';

      g.save();
      D.sky(g, W + 700, H + 700, [[0, wallTop], [1, wallBot]], -350, H + 350);

      // Painéis arquitetônicos sutis de parede no laboratório
      g.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      g.lineWidth = 3;
      for (let px = -240; px <= W + 240; px += 220) D.line(g, px, -200, px, floorY, g.strokeStyle, 3);
      for (let py = 140; py <= floorY; py += 180) D.line(g, -280, py, W + 280, py, g.strokeStyle, 3);

      // Luzes de alerta superiores
      [420, 1500].forEach((lx, idx) => {
        const pulse = alert > 0.35 ? (0.45 + 0.55 * Math.abs(Math.sin(t * 7 + idx * 1.4))) : 0.35;
        const lampCol = alert > 0.45 ? P.red : P.cyan;
        D.glow(g, lx, 125, 110, lampCol, 0.25 * pulse);
        D.rr(g, lx - 36, 98, 72, 24, 8, lampCol, P.outline, 4);
      });

      // Holofotes cônicos volumétricos (estilo Ifverse em 1920x1080)
      [520, 1400].forEach((sx, i) => {
        const sw = Math.sin(t * 0.9 + i) * 28;
        const beamCol = alert > 0.5 ? 'rgba(248, 113, 113, 0.14)' : 'rgba(254, 240, 138, 0.13)';
        g.fillStyle = beamCol;
        g.beginPath();
        g.moveTo(sx - 65, -180);
        g.lineTo(sx + 65, -180);
        g.lineTo(sx + 250 + sw, floorY);
        g.lineTo(sx - 250 + sw, floorY);
        g.closePath();
        g.fill();
        g.beginPath();
        g.ellipse(sx + sw, floorY, 245, 22, 0, 0, M.TAU);
        g.fill();
      });

      // Piso em perspectiva com grade contínua em floorY = 860
      BS.mats.gridFloor(g, W, H, {
        y: floorY,
        fill: alert > 0.55 ? '#1f1628' : '#1e293b',
        line: alert > 0.55 ? '#7f1d1d' : '#334155',
        step: 150,
        offsetX: (t * 28) % 150
      });

      // Telão diegético na parede do fundo (se fornecido)
      if (opts.screen) {
        const sc = opts.screen;
        B.long16x9.diegeticScreen(g, sc.x ?? W * 0.50, sc.y ?? 340, sc.w ?? 580, sc.h ?? 280, t, sc);
      }

      BS.mats.parallaxDust(g, W, H, t, {
        count: 20, speedX: 85, speedY: -40,
        color: alert > 0.5 ? 'rgba(251, 146, 60, 0.34)' : 'rgba(186, 230, 253, 0.25)', size: 6
      });
      g.restore();
    },

    kitchenWidescreen(g, W, H, t, opts = {}) {
      const heat = M.clamp(opts.heat ?? 0.2, 0, 1);
      const cool = M.clamp(opts.cool ?? 0, 0, 1);
      const counterY = opts.counterY ?? 815;
      const wallTop = cool > 0.3 ? '#0f172a' : (heat > 0.65 ? '#450a0a' : '#1e1b4b');
      const wallBot = cool > 0.3 ? '#1e3a8a' : (heat > 0.65 ? '#991b1b' : '#312e81');

      g.save();
      D.sky(g, W + 700, H + 700, [[0, wallTop], [1, wallBot]], -350, H + 350);

      // Azulejos horizontais panorâmicos
      g.strokeStyle = cool > 0.3 ? 'rgba(186,230,253,0.10)' : 'rgba(255,255,255,0.07)';
      g.lineWidth = 3;
      for (let x = -280; x <= W + 280; x += 160) D.line(g, x, -200, x, counterY, g.strokeStyle, 3);
      for (let y = 100; y <= counterY; y += 140) D.line(g, -280, y, W + 280, y, g.strokeStyle, 3);

      // Geladeira & Armário esquerdo panorâmico (x=110..560)
      if (opts.leftCabinets !== false) {
        D.rr(g, 110, 180, 220, counterY - 180, 18, '#334155', P.outline, 8);
        D.line(g, 118, 410, 322, 410, P.outline, 6);
        D.rr(g, 290, 270, 14, 70, 6, '#cbd5e1', P.outline, 3);
        D.rr(g, 290, 460, 14, 110, 6, '#cbd5e1', P.outline, 3);

        D.rr(g, 360, 290, 210, 44, 12, '#475569', P.outline, 7);
        D.rr(g, 390, 222, 62, 68, 10, '#f8fafc', P.outline, 4);
        D.rr(g, 474, 206, 54, 84, 12, '#ef4444', P.outline, 4);
        D.text(g, 'SHU', 501, 248, { size: 15, weight: 900, family: F.display, fill: P.yellow, align: 'center', base: 'middle' });
      }

      // Janela ampla à direita (x=1360, y=180, w=420, h=360)
      if (opts.window !== false) {
        const wx = opts.winX ?? 1360, wy = 180, ww = 420, wh = 360;
        D.rr(g, wx, wy, ww, wh, 22, cool > 0.3 ? '#0284c7' : (heat > 0.65 ? '#dc2626' : '#0f172a'), '#090c1d', 9);
        g.save(); D.rrPath(g, wx + 8, wy + 8, ww - 16, wh - 16, 15); g.clip();
        D.sky(g, ww, wh, heat > 0.65 ? [[0, '#7f1d1d'], [1, '#f97316']] : [[0, '#1e3a8a'], [1, '#38bdf8']], wy, wy + wh);
        D.line(g, wx + ww * 0.5, wy, wx + ww * 0.5, wy + wh, '#090c1d', 7);
        D.line(g, wx, wy + wh * 0.52, wx + ww, wy + wh * 0.52, '#090c1d', 7);
        g.restore();
      }

      if (heat > 0.25) D.glow(g, W * 0.50, 560, 620, heat > 0.7 ? '#ef4444' : '#f97316', 0.20 * heat);
      if (cool > 0.2) D.glow(g, W * 0.50, 560, 620, '#38bdf8', 0.24 * cool);

      // Bancada contínua panorâmica (counterY = 815)
      D.rr(g, -350, counterY, W + 700, 54, 10, '#475569', P.outline, 8);
      D.rr(g, -350, counterY + 48, W + 700, H - counterY + 350, 0, '#1e293b', P.outline, 8);

      if (opts.showTableProps !== false) {
        const px = opts.plateX ?? 1440, py = counterY + 10;
        g.fillStyle = '#e2e8f0'; g.strokeStyle = P.outline; g.lineWidth = 5;
        g.beginPath(); g.ellipse(px, py, 108, 22, 0, 0, M.TAU); g.fill(); g.stroke();
        g.fillStyle = '#dc2626'; g.strokeStyle = P.outline; g.lineWidth = 4;
        g.beginPath(); g.ellipse(px - 10, py - 8, 38, 14, -0.18, 0, M.TAU); g.fill(); g.stroke();
      }

      if (heat > 0.45) {
        BS.mats.parallaxDust(g, W, H, t, { count: 22, speedX: 110, speedY: -170, color: 'rgba(251,146,60,0.46)', size: 7 });
      } else if (cool > 0.25) {
        BS.mats.parallaxDust(g, W, H, t, { count: 16, speedX: 80, speedY: -90, color: 'rgba(224,242,254,0.42)', size: 6 });
      }
      g.restore();
    },

    bodyMicro16x9(g, W, H, t, opts = {}) {
      const mode = opts.mode || 'oil_single';
      const prog = M.clamp(opts.progress ?? 0.5, 0, 1);
      const calmMix = mode === 'milk_casein' ? M.clamp((prog - 0.30) / 0.45, 0, 1) : 0;
      const isCalm = calmMix > 0.55;
      const baseY = opts.baseY ?? 745;

      g.save();
      const bg0 = M.mix('#2e0618', '#0f172a', calmMix);
      const bg1 = M.mix('#6b0f2b', '#1e3a8a', calmMix);
      const bg2 = M.mix('#450a0a', '#0284c7', calmMix);
      D.sky(g, W + 700, H + 700, [[0, bg0], [0.55, bg1], [1, bg2]], -350, H + 350);

      BS.mats.parallaxDust(g, W, H, t, {
        count: 20, speedX: 80, speedY: -45,
        color: isCalm ? 'rgba(224,242,254,0.28)' : 'rgba(251,113,133,0.25)', size: 8
      });

      // Tecido muscular da língua atravessando todo o quadro 16:9
      g.fillStyle = isCalm ? '#9d174d' : '#be123c';
      g.strokeStyle = P.outline;
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(-350, H + 350);
      g.lineTo(-350, baseY);
      for (let x = -300; x <= W + 300; x += 60) {
        const wave = Math.sin(x * 0.012 + t * 2.1) * 14 + Math.cos(x * 0.025) * 8;
        g.lineTo(x, baseY + wave);
      }
      g.lineTo(W + 350, H + 350);
      g.closePath();
      g.fill();
      g.stroke();

      // 7 Receptores TRPV1 distribuídos de x=240 a x=1680
      const rxs = [];
      for (let i = 0; i < 7; i++) rxs.push(240 + i * 240);
      rxs.forEach((rx, i) => {
        const active = mode === 'water_spread' || mode === 'soda_fizz' || (mode === 'oil_single' && i === 3) || (mode === 'milk_casein' && !isCalm);
        const nerveCol = isCalm ? '#38bdf8' : (active ? '#facc15' : '#fda4af');
        g.strokeStyle = nerveCol;
        g.lineWidth = active && !isCalm ? 6 : 3.5;
        g.beginPath();
        g.moveTo(rx, baseY + 32);
        g.quadraticCurveTo(rx + Math.sin(t * 14 + i) * 26, baseY + 130, rx - 14, baseY + 260);
        g.stroke();

        const rY = baseY + Math.sin(rx * 0.012 + t * 2.1) * 14;
        if (active && !isCalm) D.glow(g, rx, rY - 22, 82 + Math.sin(t * 20 + i) * 14, mode === 'soda_fizz' ? '#facc15' : '#ef4444', 0.45);
        D.rr(g, rx - 38, rY - 52, 76, 56, 20, active && !isCalm ? '#ef4444' : '#38bdf8', P.outline, 5);
        D.text(g, 'TRPV1', rx, rY - 24, { size: 16, weight: 900, family: F.mono, fill: P.white, align: 'center', base: 'middle' });
      });

      if (mode === 'oil_single') {
        const oy = M.lerp(280, baseY - 94, M.ease.outCubic(Math.min(1, prog * 1.4)));
        D.glow(g, W * 0.5, oy, 120, '#f97316', 0.50);
        D.circle(g, W * 0.5, oy, 48, '#ef4444', P.outline, 6);
        D.circle(g, W * 0.5 - 15, oy - 15, 14, '#fde047');
        D.text(g, opts.titleText || 'ÓLEO CAPSAICINA (APOLAR)', opts.titleX ?? W * 0.5, oy - 74, { size: opts.titleSize ?? 32, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 9, align: 'center' });
      } else if (mode === 'water_spread') {
        const waveX = M.lerp(-200, W + 200, prog);
        D.glow(g, waveX, 430, 320, '#38bdf8', 0.35);
        for (let k = 0; k < 12; k++) {
          const dx = 180 + k * 140 + Math.sin(t * 10 + k) * 18;
          const dy = 410 + Math.cos(t * 8 + k * 2) * 48;
          D.circle(g, dx, dy, 24, 'rgba(56,189,248,0.88)', P.outline, 4);
        }
        rxs.forEach((rx, i) => {
          const sx = M.lerp(W * 0.5, rx, M.ease.outCubic(Math.min(1, prog * 1.5)));
          const sy = baseY - 84 + Math.sin(t * 16 + i) * 8;
          D.circle(g, sx, sy, 36, '#ef4444', P.outline, 5);
          D.circle(g, sx - 10, sy - 10, 10, '#fde047');
        });
        D.text(g, opts.titleText || 'ÁGUA ESPALHA O ÓLEO POR TODA A LÍNGUA!', opts.titleX ?? W * 0.5, 290, { size: opts.titleSize ?? 42, weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 11, align: 'center' });
      } else if (mode === 'soda_fizz') {
        for (let i = 0; i < 18; i++) {
          const bx = 180 + ((i * 97) % 1560) + Math.sin(t * 18 + i) * 16;
          const by = 360 + ((i * 83 + t * 220) % 280);
          const br = 16 + (i % 4) * 7 + Math.sin(t * 28 + i) * 4;
          D.circle(g, bx, by, br, 'rgba(186,230,253,0.78)', P.outline, 4);
        }
        rxs.forEach((rx, i) => {
          D.lightning(g, rx, 355, rx, baseY - 52, Math.floor(t * 24) + i, { w: 6, glow: P.yellow, mid: '#fef08a', core: '#ffffff' });
        });
        D.text(g, opts.titleText || 'GÁS CO₂ EXPLODE NOS NERVOS EXPOSTOS!', opts.titleX ?? W * 0.5, 275, { size: opts.titleSize ?? 42, weight: 900, family: F.display, fill: P.red, stroke: P.outline, strokeW: 11, align: 'center' });
      } else if (mode === 'milk_casein') {
        const liftY = M.lerp(baseY - 86, 360, M.clamp((prog - 0.35) / 0.65));
        rxs.forEach((cx) => {
          D.circle(g, cx, liftY, 44, '#f8fafc', P.outline, 6);
          D.circle(g, cx, liftY, 22, '#ef4444', P.outline, 3.5);
        });
        D.text(g, opts.titleText || 'CASEÍNA ENCAPSULA E ARRANCA O ÓLEO!', opts.titleX ?? W * 0.5, 255, { size: opts.titleSize ?? 40, weight: 900, family: F.display, fill: '#f8fafc', stroke: P.outline, strokeW: 11, align: 'center' });
      }
      g.restore();
    },

    splitShowdown16x9(g, W, H, t, opts = {}) {
      const topX = W * 0.5 + (opts.tilt ?? 70);
      const botX = W * 0.5 - (opts.tilt ?? 70);

      // Lado Esquerdo (0..centro): Causa / Teimosia do Bugui
      g.save();
      g.beginPath();
      g.moveTo(-400, -350);
      g.lineTo(topX, -350);
      g.lineTo(botX, H + 350);
      g.lineTo(-400, H + 350);
      g.closePath();
      g.clip();
      if (typeof opts.leftDraw === 'function') opts.leftDraw(g, W, H, t);
      g.restore();

      // Lado Direito (centro..W): Efeito interno em tempo real
      g.save();
      g.beginPath();
      g.moveTo(topX, -350);
      g.lineTo(W + 400, -350);
      g.lineTo(W + 400, H + 350);
      g.lineTo(botX, H + 350);
      g.closePath();
      g.clip();
      if (typeof opts.rightDraw === 'function') opts.rightDraw(g, W, H, t);
      g.restore();

      // Divisor diagonal elétrico central + badges
      g.save();
      D.line(g, topX, -280, botX, H + 280, P.outline, 20);
      D.line(g, topX, -280, botX, H + 280, opts.lineColor || P.yellow, 8);
      D.lightning(g, topX * 0.98 + botX * 0.02, 120, botX * 0.98 + topX * 0.02, H - 120, Math.floor(t * 20) + 5, {
        w: 5, branches: 1, glow: P.cyan, mid: '#e0f2fe', core: '#ffffff'
      });
      B.tag(g, W * 0.25, opts.tagY ?? 140, opts.leftLabel || 'CAUSA (TEIMOSIA)', { bg: P.cyan, color: P.outline, size: 24, h: 46 });
      B.tag(g, W * 0.75, opts.tagY ?? 140, opts.rightLabel || 'EFEITO INTERNO', { bg: P.red, color: P.white, size: 24, h: 46 });
      g.restore();
    },

    // Corte Transversal em 4 Camadas Empilhadas V15.2 (Superfície -> Sangue -> Nervos -> Núcleo Crítico)
    layeredCutaway16x9(g, W, H, t, opts = {}) {
      const active = M.clamp(Math.round(opts.activeLayer ?? 0), 0, 3);
      const strata = (opts.strata && opts.strata.length === 4) ? opts.strata : [
        { label: 'CAMADA 1 · SUPERFÍCIE / ENTRADA', detail: 'CONTATO INICIAL E FALSO ALÍVIO', col: '#0284c7' },
        { label: 'CAMADA 2 · CORRENTE SANGUÍNEA / PRESSÃO', detail: 'DISPERSÃO RÁPIDA E CHOQUE TÉRMICO', col: '#ea580c' },
        { label: 'CAMADA 3 · NERVOS & ÓRGÃOS INTERNOS', detail: 'DISPARO DE DOR E REAÇÃO DEFENSIVA', col: '#dc2626' },
        { label: 'CAMADA 4 · NÚCLEO CELULAR / CÉREBRO CRÍTICO', detail: 'ALARME SISTÊMICO E LIMITE DE ENERGIA', col: '#9333ea' }
      ];
      const sx = opts.x ?? 320, sw = opts.w ?? 1540;
      const topYs = [132, 298, 464, 630];
      const boxHs = [152, 152, 152, 172];

      g.save();
      D.sky(g, W + 700, H + 700, [[0, '#070b18'], [1, '#111827']], -350, H + 350);
      BS.mats.parallaxDust(g, W, H, t, { count: 18, speedX: 70, speedY: -35, color: 'rgba(148,163,184,0.22)', size: 6 });

      for (let i = 0; i < 4; i++) {
        const y0 = topYs[i], h0 = boxHs[i], st = strata[i];
        const isAct = i === active;
        const fill = isAct ? M.mix('#0f172a', st.col, 0.34) : 'rgba(15, 23, 42, 0.86)';
        const border = isAct ? '#ffd23f' : st.col;
        if (isAct) D.glow(g, sx + sw * 0.5, y0 + h0 * 0.5, 420, st.col, 0.24 + 0.08 * Math.sin(t * 8));

        D.rr(g, sx, y0, sw, h0, 20, fill, border, isAct ? 6 : 3.5);
        D.rr(g, sx + 18, y0 + 18, 44, h0 - 36, 12, st.col, P.outline, 3.5);
        D.text(g, `${i + 1}`, sx + 40, y0 + h0 * 0.5 + 2, { size: 28, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });

        const lFs = D.fit(g, st.label, sw - 460, { size: 28, weight: 900, family: F.display, min: 16 });
        D.text(g, st.label, sx + 84, y0 + 50, { size: lFs, weight: 900, family: F.display, fill: isAct ? P.yellow : P.white, base: 'middle' });
        const dFs = D.fit(g, st.detail, sw - 460, { size: 20, weight: 800, family: F.ui, min: 12 });
        D.text(g, st.detail, sx + 84, y0 + 98, { size: dFs, weight: 800, family: F.ui, fill: '#cbd5e1', base: 'middle' });

        // Fluxo de partículas horizontal dentro do estrato
        const pCount = isAct ? 8 : 3;
        for (let k = 0; k < pCount; k++) {
          const px = sx + sw - 330 + ((t * (isAct ? 140 : 45) + k * 42) % 290);
          const py = y0 + 44 + (k % 3) * 32 + Math.sin(t * 6 + k) * 6;
          D.circle(g, px, py, isAct ? 10 : 6, isAct ? P.yellow : st.col, P.outline, 2.5);
        }
      }

      // Pulso vertical conectando a camada anterior à camada ativa
      if (active > 0) {
        const pulseY = M.lerp(topYs[active - 1] + boxHs[active - 1], topYs[active], (t * 1.4) % 1);
        D.circle(g, sx + sw * 0.5, pulseY, 12, P.yellow, P.outline, 3.5);
      }
      g.restore();
    },

    // Palco de Escalada Temporal V15.2 (Estágios no tempo + Telemetria Multi-Métrica)
    timelineEscalation16x9(g, W, H, t, opts = {}) {
      const stages = (opts.stages && opts.stages.length) ? opts.stages : ['10 SEG', '5 MIN', '1 HORA', '12 HORAS', 'LIMITE CRÍTICO'];
      const sIdx = M.clamp(Math.round(opts.stageIdx ?? 0), 0, stages.length - 1);
      const heatRatio = sIdx / Math.max(1, stages.length - 1);
      const floorY = opts.floorY ?? 860;

      g.save();
      BS.env16x9.testArenaLab(g, W, H, t, { floorY, alertLevel: heatRatio });

      // Linha do tempo superior abaixo do progressHud (y = 104..174)
      const tlX = 320, tlW = 1480, tlY = 108, tlH = 62;
      D.rr(g, tlX, tlY, tlW, tlH, 16, 'rgba(9, 13, 30, 0.90)', P.cyan, 4);
      const segW = (tlW - 36) / stages.length;
      for (let i = 0; i < stages.length; i++) {
        const bx = tlX + 18 + i * segW;
        const isCur = i === sIdx;
        const isDone = i < sIdx;
        D.rr(g, bx + 4, tlY + 10, segW - 8, tlH - 20, 10, isCur ? P.red : (isDone ? '#0369a1' : '#1e293b'), isCur ? P.yellow : '#334155', isCur ? 3.5 : 2);
        const fs = D.fit(g, stages[i], segW - 22, { size: 17, weight: 900, family: F.display, min: 11 });
        D.text(g, stages[i], bx + segW * 0.5, tlY + tlH * 0.5 + 1, { size: fs, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });
      }

      // Painel lateral de Sinais Vitais Multi-Métrica
      const vitals = opts.vitals || [
        { k: 'BPM', v: `${Math.round(78 + heatRatio * 108)}` },
        { k: 'TEMP', v: `${(36.6 + heatRatio * 3.8).toFixed(1)}°C` },
        { k: 'ENERGIA ATP', v: `${Math.round(100 - heatRatio * 74)}%` },
        { k: 'RISCO', v: heatRatio > 0.7 ? 'CRÍTICO' : (heatRatio > 0.35 ? 'ALTO' : 'BAIXO') }
      ];
      const vx = 1320, vy = 225, vw = 490, vh = 320;
      D.rr(g, vx, vy, vw, vh, 20, 'rgba(9, 13, 30, 0.92)', heatRatio > 0.6 ? P.red : P.cyan, 5);
      D.text(g, 'SINAIS VITAIS EM TEMPO REAL', vx + vw * 0.5, vy + 34, { size: 18, weight: 900, family: F.ui, fill: P.cyan, align: 'center', base: 'middle' });
      const cw = (vw - 48) * 0.5, ch = 110;
      for (let i = 0; i < Math.min(4, vitals.length); i++) {
        const col = i % 2, row = Math.floor(i / 2);
        const cx0 = vx + 18 + col * (cw + 12), cy0 = vy + 64 + row * (ch + 12);
        D.rr(g, cx0, cy0, cw, ch, 14, '#0f172a', '#334155', 3);
        D.text(g, vitals[i].k, cx0 + cw * 0.5, cy0 + 28, { size: 15, weight: 900, family: F.ui, fill: '#94a3b8', align: 'center', base: 'middle' });
        const vFs = D.fit(g, vitals[i].v, cw - 20, { size: 32, weight: 900, family: F.display, min: 16 });
        D.text(g, vitals[i].v, cx0 + cw * 0.5, cy0 + 72, { size: vFs, weight: 900, family: F.display, fill: heatRatio > 0.6 ? P.yellow : P.white, align: 'center', base: 'middle' });
      }
      g.restore();
    },

    bathroomColdShower16x9(g, W, H, t, opts = {}) {
      const floorY = opts.floorY ?? 860;
      const cold = M.clamp(opts.cold ?? 0, 0, 1);
      const luke = M.clamp(opts.lukewarm ?? 0, 0, 1);
      const heat = M.clamp(opts.feverHeat ?? 0.35, 0, 1);
      const showerOn = opts.showerOn !== false;
      const stallX = opts.stallX ?? 1290;
      const stallW = opts.stallW ?? 470;
      const wallTop = cold > 0.35
        ? M.mix('#0f172a', '#082f49', cold)
        : (luke > 0.35 ? '#0f293a' : M.mix('#1e1b4b', '#450a0a', heat * 0.65));
      const wallBot = cold > 0.35
        ? M.mix('#1e293b', '#0369a1', cold * 0.72)
        : (luke > 0.35 ? '#164e63' : M.mix('#312e81', '#7c2d12', heat * 0.55));

      g.save();
      D.sky(g, W + 700, H + 700, [[0, wallTop], [1, wallBot]], -350, H + 350);

      // Azulejos de banheiro em grade limpa (toda a parede)
      g.strokeStyle = cold > 0.4 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(226, 232, 240, 0.10)';
      g.lineWidth = 3;
      for (let tx = -240; tx <= W + 240; tx += 120) D.line(g, tx, -200, tx, floorY, g.strokeStyle, 3);
      for (let ty = -80; ty <= floorY; ty += 95) D.line(g, -280, ty, W + 280, ty, g.strokeStyle, 3);

      // Faixa decorativa na meia parede
      D.rr(g, -300, floorY - 360, W + 600, 26, 0, cold > 0.4 ? '#0ea5e9' : (luke > 0.35 ? '#2dd4bf' : '#6366f1'), P.outline, 4);

      // Armário / Espelho na parede esquerda
      const mirX = opts.mirrorX ?? 260, mirY = 230, mirW = 360, mirH = 290;
      D.rr(g, mirX - 10, mirY - 10, mirW + 20, mirH + 20, 24, '#334155', P.outline, 5);
      D.rr(g, mirX, mirY, mirW, mirH, 18, cold > 0.4 ? '#0e7490' : '#1e3a5f', P.outline, 4);
      // Reflexo diagonal no espelho
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath();
      g.moveTo(mirX + 36, mirY + 18); g.lineTo(mirX + 125, mirY + 18);
      g.lineTo(mirX + 48, mirY + mirH - 18); g.lineTo(mirX + 18, mirY + mirH - 18);
      g.closePath(); g.fill();
      if (cold > 0.35) {
        // Cristais de geada nas bordas do espelho
        for (let fc = 0; fc < 6; fc++) {
          const fx = mirX + 26 + fc * 60;
          D.circle(g, fx, mirY + 26 + (fc % 2) * 14, 18 * cold, 'rgba(224,242,254,0.45)', null, 0);
        }
      }

      // Painel térmico de parede opcional (Núcleo vs Pele)
      if (opts.wallMonitor) {
        const wm = opts.wallMonitor;
        const mx = wm.x ?? 720, my = wm.y ?? 215, mw = 390, mh = 185;
        D.rr(g, mx, my, mw, mh, 20, 'rgba(9,13,30,0.92)', cold > 0.4 ? '#38bdf8' : '#ef4444', 5);
        D.text(g, wm.title || 'TERMÔMETRO CLÍNICO', mx + mw * 0.5, my + 34, { size: 17, weight: 900, family: F.ui, fill: '#94a3b8', align: 'center', base: 'middle' });
        D.text(g, wm.core || 'NÚCLEO: 39.5°C', mx + mw * 0.5, my + 86, { size: 32, weight: 900, family: F.display, fill: wm.coreCol || P.red, align: 'center', base: 'middle' });
        D.text(g, wm.skin || 'PELE: 19.0°C', mx + mw * 0.5, my + 138, { size: 26, weight: 900, family: F.display, fill: wm.skinCol || '#38bdf8', align: 'center', base: 'middle' });
      }

      // Box de vidro + Chuveiro (à direita ou configurável)
      const headX = stallX + stallW * 0.52, headY = 235;
      D.rr(g, stallX, 170, stallW, floorY - 170, 20, cold > 0.4 ? 'rgba(56,189,248,0.12)' : 'rgba(148,163,184,0.10)', '#bae6fd', 5);
      // Tubo e ducha
      D.line(g, stallX + stallW - 22, 205, headX, 205, '#cbd5e1', 16);
      D.line(g, stallX + stallW - 22, 205, headX, 205, P.outline, 4);
      D.poly(g, [[headX - 42, headY], [headX + 42, headY], [headX + 18, headY - 30], [headX - 18, headY - 30]], '#e2e8f0', P.outline, 5);

      // Registro azul/vermelho animado
      const knobCol = cold > 0.4 ? '#0284c7' : (luke > 0.35 ? '#14b8a6' : '#ef4444');
      D.circle(g, stallX + stallW - 48, 520, 22, knobCol, P.outline, 4);

      // Jatos de água animados (frio glaciar ou morno confortável)
      if (showerOn) {
        const jetCol = cold > 0.35 ? '#7dd3fc' : (luke > 0.35 ? '#99f6e4' : '#bae6fd');
        const speed = cold > 0.35 ? 1150 : 720;
        for (let col = -3; col <= 3; col++) {
          for (let drop = 0; drop < 6; drop++) {
            const p = ((t * (speed / 620) + drop * 0.165 + Math.abs(col) * 0.05) % 1);
            const sx = headX + col * (14 + p * 22);
            const sy = headY + 12 + p * (floorY - headY - 26);
            D.line(g, sx, sy, sx + col * 2, sy + (cold > 0.35 ? 36 : 24), jetCol, cold > 0.35 ? 5 : 4);
          }
        }
        // Respingos no ralo do box
        for (let r = 0; r < 5; r++) {
          const rp = (t * 3.5 + r * 0.2) % 1;
          D.line(g, headX - 90 + r * 45 - rp * 20, floorY - 6, headX - 90 + r * 45 + rp * 20, floorY - 6 - Math.sin(rp * Math.PI) * 26, jetCol, 4);
        }
      }

      // Base do box / borda branca no chão
      D.rr(g, stallX - 12, floorY - 26, stallW + 24, 32, 10, '#f1f5f9', P.outline, 5);

      // Piso cerâmico contínuo
      BS.mats.gridFloor(g, W, H, {
        y: floorY,
        fill: cold > 0.4 ? '#0c4a6e' : (luke > 0.35 ? '#134e4a' : '#1e293b'),
        line: cold > 0.4 ? '#38bdf8' : (luke > 0.35 ? '#2dd4bf' : '#475569'),
        step: 140,
        offsetX: (t * 22) % 140
      });

      // Partículas de névoa gelada ou vapor morno
      BS.mats.parallaxDust(g, W, H, t, {
        count: cold > 0.4 ? 26 : 16,
        speedX: cold > 0.4 ? 115 : 45,
        speedY: cold > 0.4 ? 32 : -55,
        color: cold > 0.4 ? 'rgba(186, 230, 253, 0.45)' : 'rgba(254, 240, 138, 0.24)',
        size: cold > 0.4 ? 7 : 5
      });

      if (opts.screen) {
        const sc = opts.screen;
        B.long16x9.diegeticScreen(g, sc.x ?? 880, sc.y ?? 300, sc.w ?? 520, sc.h ?? 250, t, sc);
      }
      g.restore();
    },

    brainThermostat16x9(g, W, H, t, opts = {}) {
      const mode = opts.mode || 'fever_shield'; // fever_shield | vasoconstriction | shiver_furnace | alcohol_panic | tepid_relief
      const floorY = opts.floorY ?? 885;
      const isPanic = mode === 'vasoconstriction' || mode === 'shiver_furnace' || mode === 'alcohol_panic';
      const isRelief = mode === 'tepid_relief';
      const coreTemp = opts.coreTemp ?? (mode === 'shiver_furnace' ? 40.3 : (isPanic ? 40.1 : (isRelief ? 38.0 : 39.5)));
      const skinTemp = opts.skinTemp ?? (isPanic ? 18.4 : (isRelief ? 33.8 : 38.6));

      const skyTop = isRelief ? '#0f172a' : (isPanic ? '#2b0917' : '#170d2e');
      const skyBot = isRelief ? '#134e4a' : (isPanic ? '#7f1d1d' : '#4c1d95');

      g.save();
      D.sky(g, W + 700, H + 700, [[0, skyTop], [1, skyBot]], -350, H + 350);

      // Axônios e rede neural de fundo pulsando em tempo real
      for (let i = 0; i < 6; i++) {
        const ay = 190 + i * 110;
        const pulseA = 0.16 + 0.14 * Math.sin(t * (isPanic ? 9 : 3.5) + i);
        g.strokeStyle = isPanic ? `rgba(248,113,113,${pulseA})` : (isRelief ? `rgba(45,212,191,${pulseA})` : `rgba(192,132,252,${pulseA})`);
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(-250, ay);
        g.bezierCurveTo(W * 0.3, ay + Math.sin(t * 2 + i) * 40, W * 0.65, ay - Math.cos(t * 2 + i) * 40, W + 250, ay + 25);
        g.stroke();
      }

      // 1) HIPOTÁLAMO CENTRAL (à esquerda/centro-esquerda)
      const hx = opts.hypoX ?? 530, hy = opts.hypoY ?? 465, hr = 188;
      const hypoCol = isRelief ? '#2dd4bf' : (isPanic ? '#ef4444' : '#fb923c');
      D.glow(g, hx, hy, hr * 1.45, hypoCol, 0.30 + 0.12 * Math.sin(t * (isPanic ? 12 : 4)));
      D.circle(g, hx, hy, hr, '#0f172a', hypoCol, 8);
      D.circle(g, hx, hy, hr - 24, '#1e293b', P.outline, 4);

      // Arco térmico graduado no mostrador do Hipotálamo
      g.strokeStyle = isRelief ? '#2dd4bf' : '#facc15';
      g.lineWidth = 14;
      g.beginPath();
      const needleAng = M.clamp((coreTemp - 36.0) / 5.5, 0.08, 0.95) * Math.PI * 1.25 + Math.PI * 0.875;
      g.arc(hx, hy, hr - 44, Math.PI * 0.875, needleAng);
      g.stroke();

      D.text(g, 'HIPOTÁLAMO (TERMOSTATO)', hx, hy - 84, { size: 17, weight: 900, family: F.ui, fill: '#94a3b8', align: 'center', base: 'middle' });
      D.text(g, `${coreTemp.toFixed(1)}°C`, hx, hy - 14, { size: 58, weight: 900, family: F.display, fill: isPanic ? P.red : (isRelief ? '#5eead4' : P.yellow), stroke: P.outline, strokeW: 8, align: 'center', base: 'middle' });
      const modeBadge = isRelief ? 'DESARMA ALARME SUAVE' : (isPanic ? 'ALARME FALSO: ESQUENTAR!' : 'ALVO TRAVADO P/ VÍRUS');
      D.rr(g, hx - 145, hy + 46, 290, 46, 14, isPanic ? '#991b1b' : (isRelief ? '#115e59' : '#78350f'), P.outline, 4);
      D.text(g, modeBadge, hx, hy + 69, { size: 18, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });

      // Disparo neural do Hipotálamo para os vasos/músculos
      if (isPanic) {
        D.lightning(g, hx + hr - 8, hy - 45, 975, 315, Math.floor(t * 24) + 2, { w: 7, branches: 2, glow: P.yellow, mid: '#fef08a', core: '#ffffff' });
        D.lightning(g, hx + hr - 8, hy + 45, 975, 600, Math.floor(t * 24) + 9, { w: 7, branches: 2, glow: P.red, mid: '#fca5a5', core: '#ffffff' });
      }

      // 2) VASOS DA PELE (topo direito: Vasodilatação vs Vasoconstrição)
      const vx = 970, vy = 215, vw = 680, vh = 205;
      D.rr(g, vx, vy, vw, vh, 24, 'rgba(9,13,30,0.92)', isPanic ? '#38bdf8' : '#fb7185', 5);
      D.text(g, isPanic ? 'VASOS DA PELE: FECHADOS (VASOCONSTRIÇÃO)' : 'VASOS DA PELE: ABERTOS LIBERANDO CALOR', vx + vw * 0.5, vy + 32, { size: 20, weight: 900, family: F.display, fill: isPanic ? '#7dd3fc' : '#86efac', align: 'center', base: 'middle' });

      const vesselR = isPanic ? 18 + Math.sin(t * 18) * 3 : 42;
      const vesselY = vy + 122;
      // Parede arterial fechando ou abrindo
      D.rr(g, vx + 45, vesselY - vesselR, vw - 90, vesselR * 2, vesselR, '#991b1b', '#fca5a5', 4);
      if (isPanic) {
        // Setas de calor tentando sair e ricocheteando de volta para dentro!
        for (let b = 0; b < 4; b++) {
          const hx0 = vx + 110 + b * 150;
          const bounceY = vesselY + 26 + Math.abs(Math.sin(t * 7 + b)) * 26;
          D.circle(g, hx0, bounceY, 13, '#f97316', '#fde047', 3);
        }
        D.text(g, 'CALOR PRESO NO CENTRO!', vx + vw * 0.5, vy + 172, { size: 17, weight: 900, family: F.ui, fill: P.yellow, align: 'center', base: 'middle' });
      } else {
        // Bolhas de calor saindo tranquilamente para a superfície
        for (let b = 0; b < 5; b++) {
          const ep = (t * 1.1 + b * 0.2) % 1;
          D.circle(g, vx + 100 + b * 120, vesselY - ep * 62, 11 * (1 - ep * 0.3), 'rgba(251,146,60,0.85)', null, 0);
        }
      }

      // 3) FORNALHA MUSCULAR (abaixo à direita: Tremor ATP vs Relaxado)
      const mx = 970, my = 470, mw = 680, mh = 225;
      D.rr(g, mx, my, mw, mh, 24, 'rgba(9,13,30,0.92)', mode === 'shiver_furnace' || isPanic ? P.red : '#34d399', 5);
      D.text(g, isPanic ? 'FORNALHA MUSCULAR: TREMOR PRODUZ MAIS CALOR!' : 'MÚSCULOS RELAXADOS (SEM TREMOR EXTRA)', mx + mw * 0.5, my + 34, { size: 20, weight: 900, family: F.display, fill: isPanic ? P.yellow : '#6ee7b7', align: 'center', base: 'middle' });

      // Fibras musculares vibrando com intensidade real quando em tremor
      const vibAmp = mode === 'shiver_furnace' ? 18 : (isPanic ? 12 : 2);
      g.strokeStyle = isPanic ? '#f87171' : '#34d399';
      g.lineWidth = 8;
      for (let f = 0; f < 3; f++) {
        const fy = my + 95 + f * 38;
        g.beginPath();
        for (let step = 0; step <= 18; step++) {
          const px = mx + 52 + (step / 18) * (mw - 104);
          const py = fy + Math.sin(step * 1.7 + t * 38 + f) * vibAmp;
          if (step === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();
      }
      if (isPanic) {
        D.text(g, `PELE: ${skinTemp.toFixed(1)}°C (GELADA!)   vs   NÚCLEO: ${coreTemp.toFixed(1)}°C (FERVENDO!)`, mx + mw * 0.5, my + 196, { size: 17, weight: 900, family: F.ui, fill: '#bae6fd', align: 'center', base: 'middle' });
      } else {
        D.text(g, `PELE: ${skinTemp.toFixed(1)}°C   ·   QUEDA SEGURA DO NÚCLEO`, mx + mw * 0.5, my + 196, { size: 17, weight: 900, family: F.ui, fill: '#a7f3d0', align: 'center', base: 'middle' });
      }

      // Piso biológico contínuo em floorY
      BS.mats.gridFloor(g, W, H, {
        y: floorY,
        fill: isRelief ? '#0f293a' : (isPanic ? '#2c0b16' : '#1b1138'),
        line: isRelief ? '#2dd4bf' : (isPanic ? '#991b1b' : '#7c3aed'),
        step: 150,
        offsetX: (t * 32) % 150
      });

      BS.mats.parallaxDust(g, W, H, t, {
        count: 22, speedX: isPanic ? 130 : 55, speedY: isPanic ? -65 : -30,
        color: isPanic ? 'rgba(251, 146, 60, 0.36)' : 'rgba(94, 234, 212, 0.25)', size: 6
      });
      g.restore();
    }
  };

  // =========================================================================
  // 5. STUDIO V2: CENÁRIOS MODULARES SEM GRID (<SceneEnvironment>) & PRIMITIVOS ORGÂNICOS (BS.science)
  // =========================================================================
  const dsStroke = (fill, k = 0.40) => (root.DS && root.DS.strokeColor ? root.DS.strokeColor(fill, k) : P.outline);

  // =========================================================================
  // STUDIO V3 (HÍBRIDA) — PROFUNDIDADE 2.5D REAL (Piso em Perspectiva & Primeiro Plano 1.42x)
  // =========================================================================
  BS.depth = {
    perspectiveFloor(g, W, H, floorY = 1295, cam = null, opts = {}) {
      const style = opts.style || 'wood'; // checker | wood | tile | asphalt | organic
      const pan = (cam && Number.isFinite(cam.panNormX)) ? cam.panNormX : 0;
      const vpX = W * 0.5 - pan * (opts.parallaxSpan ?? 260);
      const vpY = floorY - (opts.horizonDrop ?? 280);
      const botY = H + 340;
      const trimH = opts.trimH ?? 20;

      g.save();
      if (style === 'organic') {
        const wallCol = opts.topColor || '#881337';
        const deepCol = opts.bottomColor || '#4c0519';
        const gr = g.createLinearGradient(0, floorY, 0, botY);
        gr.addColorStop(0, wallCol);
        gr.addColorStop(1, deepCol);
        g.fillStyle = gr;
        g.fillRect(-380, floorY, W + 760, botY - floorY);
        const rows = 5;
        g.strokeStyle = opts.lineColor || 'rgba(253, 164, 175, 0.28)';
        g.lineWidth = 4;
        for (let r = 0; r < rows; r++) {
          const u = Math.pow((r + 0.5) / rows, 1.45);
          const yy = M.lerp(floorY + 24, botY - 40, u);
          g.beginPath();
          for (let x = -360; x <= W + 360; x += 54) {
            const wy = yy + Math.sin(x * 0.014 + (opts.t || 0) * 2.2 + r) * (10 + u * 8);
            if (x === -360) g.moveTo(x, wy); else g.lineTo(x, wy);
          }
          g.stroke();
        }
        g.restore();
        return;
      }

      const topC = opts.topColor || (style === 'checker' ? '#e2e8f0' : (style === 'asphalt' ? '#334155' : (style === 'tile' ? '#0f3c54' : '#452719')));
      const botC = opts.bottomColor || (style === 'checker' ? '#94a3b8' : (style === 'asphalt' ? '#1e293b' : (style === 'tile' ? '#082636' : '#27140d')));
      const fGr = g.createLinearGradient(0, floorY, 0, botY);
      fGr.addColorStop(0, topC);
      fGr.addColorStop(1, botC);
      g.fillStyle = fGr;
      g.fillRect(-420, floorY, W + 840, botY - floorY);

      const rows = opts.rows ?? 7;
      const colSpan = opts.colSpan ?? 210;
      const projX = (xAtFloor, yy) => vpX + (xAtFloor - vpX) * ((yy - vpY) / Math.max(1, floorY - vpY));

      if (style === 'checker') {
        const colA = opts.colA || '#f8fafc';
        const colB = opts.colB || '#1e293b';
        for (let r = 0; r < rows; r++) {
          const u0 = Math.pow(r / rows, 1.55);
          const u1 = Math.pow((r + 1) / rows, 1.55);
          const y0 = M.lerp(floorY, botY, u0);
          const y1 = M.lerp(floorY, botY, u1);
          for (let c = -7; c <= 6; c++) {
            const fx0 = W * 0.5 + c * colSpan;
            const fx1 = W * 0.5 + (c + 1) * colSpan;
            const tl = projX(fx0, y0), tr = projX(fx1, y0);
            const bl = projX(fx0, y1), br = projX(fx1, y1);
            const dark = ((r + c) & 1) === 0;
            g.fillStyle = dark ? colB : colA;
            g.beginPath();
            g.moveTo(tl, y0); g.lineTo(tr, y0); g.lineTo(br, y1); g.lineTo(bl, y1);
            g.closePath();
            g.fill();
          }
        }
      } else {
        const lineCol = opts.lineColor || (style === 'asphalt' ? 'rgba(248, 250, 252, 0.25)' : 'rgba(15, 23, 42, 0.42)');
        g.strokeStyle = lineCol;
        g.lineWidth = 3.5;
        for (let r = 1; r < rows; r++) {
          const yy = M.lerp(floorY, botY, Math.pow(r / rows, 1.5));
          D.line(g, -400, yy, W + 400, yy, lineCol, 2.5 + r * 0.4);
        }
        if (style === 'wood' || style === 'tile') {
          for (let c = -7; c <= 7; c++) {
            const fx = W * 0.5 + c * colSpan;
            D.line(g, fx, floorY, projX(fx, botY), botY, lineCol, 3);
          }
        } else if (style === 'asphalt') {
          for (let r = 0; r < 5; r++) {
            const u0 = Math.pow((r + 0.15) / 5, 1.45);
            const u1 = Math.pow((r + 0.6) / 5, 1.45);
            const y0 = M.lerp(floorY, botY, u0);
            const y1 = M.lerp(floorY, botY, u1);
            D.line(g, projX(W * 0.5, y0), y0, projX(W * 0.5, y1), y1, '#f8fafc', 12 + r * 4);
          }
        }
      }

      // Rodapé de profundidade marcando separação piso/fundo médio
      const trimCol = opts.trimColor || (style === 'checker' ? '#38bdf8' : (style === 'asphalt' ? '#e2e8f0' : '#92400e'));
      D.rr(g, -420, floorY - trimH, W + 840, trimH + 2, 0, trimCol, dsStroke(trimCol, 0.45), 5);
      g.restore();
    },

    fgFrameProp(g, W, H, t = 0, kind = 'plant_leaf', opts = {}) {
      const side = (opts.side ?? 1) >= 0 ? 1 : -1;
      const sway = Math.sin(t * 1.7 + (opts.seed || 1)) * 6;
      const sc = opts.scale ?? 1.0;
      g.save();
      if (kind === 'icecream_cup') {
        const bx = opts.x ?? (side > 0 ? W - 110 : 110);
        const by = opts.y ?? Math.round(H * 0.67);
        g.translate(bx, by + sway * 0.5);
        g.scale(sc, sc);
        D.poly(g, [[-44, -22], [44, -22], [28, 56], [-28, 56]], '#f43f5e', '#881337', 6);
        D.rr(g, -34, 52, 68, 16, 6, '#fda4af', '#881337', 5);
        D.circle(g, -22, -36, 30, '#f9a8d4', '#881337', 5.5);
        D.circle(g, 22, -36, 30, '#67e8f9', '#881337', 5.5);
        D.circle(g, 0, -64, 32, '#fef08a', '#881337', 5.5);
        D.circle(g, 6, -92, 12, '#ef4444', '#7f1d1d', 4);
        D.line(g, 22, -78, 54, -124, '#cbd5e1', 9);
      } else if (kind === 'cone_stand') {
        const bx = opts.x ?? (side > 0 ? W - 90 : 90);
        const by = opts.y ?? Math.round(H * 0.66);
        g.translate(bx, by);
        g.scale(sc, sc);
        D.rr(g, -64, 16, 128, 22, 8, '#38bdf8', '#0c4a6e', 5);
        [-32, 24].forEach((cx, ci) => {
          D.poly(g, [[cx - 20, -18], [cx + 20, -18], [cx, 44]], '#fbbf24', '#92400e', 5);
          D.circle(g, cx, -32, 24, ci === 0 ? '#f472b6' : '#34d399', '#831843', 5);
        });
      } else if (kind === 'lamp_pendant') {
        const bx = opts.x ?? (side > 0 ? W - 140 : 140);
        const swing = Math.sin(t * 1.45 + (opts.seed || 2)) * 0.05;
        g.translate(bx, -60);
        g.rotate(swing);
        g.scale(sc, sc);
        D.line(g, 0, 0, 0, 290, '#1e293b', 9);
        D.glow(g, 0, 325, 180, '#fde047', 0.34);
        D.poly(g, [[-75, 315], [75, 315], [34, 275], [-34, 275]], opts.color || '#2dd4bf', '#115e59', 6);
        D.circle(g, 0, 322, 22, '#fef08a');
      } else if (kind === 'coffee_mug') {
        const bx = opts.x ?? (side > 0 ? W - 115 : 115);
        const by = opts.y ?? Math.round(H * 0.69);
        g.translate(bx, by);
        g.scale(sc, sc);
        g.strokeStyle = '#94a3b8'; g.lineWidth = 10;
        g.beginPath(); g.arc(46, 0, 22, -Math.PI * 0.45, Math.PI * 0.45); g.stroke();
        D.rr(g, -46, -48, 92, 102, 16, '#f8fafc', '#334155', 6);
        D.circle(g, 0, -48, 44, '#451a03');
      } else if (kind === 'door_jamb') {
        const px = side < 0 ? -90 : W + 90;
        D.rr(g, px - 125, -220, 250, H + 440, 0, opts.color || '#0f172a', '#020617', 8);
      } else if (kind === 'plant_leaf') {
        const bx = opts.x ?? (side < 0 ? -10 : W + 10);
        const by = opts.y ?? Math.round(H * 0.72);
        g.translate(bx, by);
        g.scale(side < 0 ? sc : -sc, sc);
        g.rotate(sway * 0.015);
        D.poly(g, [[0, 60], [115, -45], [148, -110], [65, -75], [22, -16]], '#16a34a', '#052e16', 5);
        D.poly(g, [[0, 40], [135, 10], [156, -32], [80, -30], [14, -5]], '#22c55e', '#052e16', 5);
      } else if (kind === 'vessel_wall') {
        // Arcos orgânicos escuros em bokeh criando túnel anatômico 3D nas bordas
        g.fillStyle = opts.color || 'rgba(76, 5, 25, 0.78)';
        g.strokeStyle = 'rgba(244, 63, 94, 0.55)'; g.lineWidth = 7;
        g.beginPath();
        g.moveTo(-260, -240);
        g.quadraticCurveTo(105 + sway, H * 0.48, -260, H + 240);
        g.closePath(); g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(W + 260, -240);
        g.quadraticCurveTo(W - 105 - sway, H * 0.48, W + 260, H + 240);
        g.closePath(); g.fill(); g.stroke();
      } else if (kind === 'neuron_bokeh') {
        for (let b = 0; b < 4; b++) {
          const sx = b % 2 === 0 ? 55 + b * 18 : W - 55 - b * 18;
          const sy = 280 + b * 240 + Math.sin(t * 2 + b) * 18;
          D.glow(g, sx, sy, 95, b % 2 ? '#2dd4bf' : '#c084fc', 0.42);
        }
      }
      g.restore();
    }
  };

  BS.ENVIRONMENTS = {
    bedroomNight: {
      envTint: '#818cf8', envTintAmt: 0.14, rimLight: '#38bdf8', rimSide: -1, floorY: 1295, foleyLoop: 'room_night',
      bgSky(g, W, H, t) {
        D.sky(g, W + 700, H + 700, [[0, '#070b24'], [0.55, '#131942'], [1, '#1e1b4b']], -350, H + 350);
      },
      bgFar(g, W, H, t) {
        D.sky(g, W + 700, H + 700, [[0, '#0f163b'], [0.55, '#1e2559'], [1, '#262152']], -350, H + 350);
        // Luar distante atrás da janela
        const wx = 85, wy = 340, ww = 250, wh = 340;
        g.save(); D.rrPath(g, wx, wy, ww, wh, 18); g.clip();
        D.sky(g, ww, wh, [[0, '#08102e'], [1, '#1d356e']], wy, wy + wh);
        D.circle(g, wx + 175, wy + 95, 36, '#fef08a');
        D.circle(g, wx + 190, wy + 86, 32, '#0d1a40');
        [[wx + 60, wy + 90], [wx + 115, wy + 185], [wx + 205, wy + 240]].forEach(([sx, sy], i) => {
          D.circle(g, sx, sy, 3 + Math.sin(t * 3.5 + i) * 1.2, 'rgba(224,242,254,0.85)');
        });
        g.restore();
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const woodInk = dsStroke('#78350f', 0.42);
        // Parede com moldura da janela e feixe de luar suave
        D.rr(g, 85, 340, 250, 340, 18, null, '#475569', 10);
        D.line(g, 210, 340, 210, 680, '#475569', 8);
        D.line(g, 85, 510, 335, 510, '#475569', 8);
        g.fillStyle = 'rgba(125, 211, 252, 0.08)';
        g.beginPath(); g.moveTo(85, 340); g.lineTo(335, 680); g.lineTo(660, floorY); g.lineTo(130, floorY); g.closePath(); g.fill();
        // Cama à direita dentro da safe zone (x <= 865)
        const bx = 560, bw = 310;
        D.rr(g, bx + bw - 34, floorY - 310, 34, 310, 10, '#78350f', woodInk, 6);
        D.rr(g, bx, floorY - 125, bw, 58, 12, '#5c3d2e', woodInk, 6);
        D.rr(g, bx + 8, floorY - 178, bw - 16, 62, 16, '#f1f5f9', dsStroke('#cbd5e1', 0.40), 5.5);
        D.rr(g, bx + 6, floorY - 182, bw * 0.64, 86, 18, '#3b82f6', dsStroke('#3b82f6', 0.42), 5.5);
        D.rr(g, bx + bw - 115, floorY - 216, 95, 42, 16, '#e2e8f0', dsStroke('#cbd5e1', 0.40), 5);
        // Abajur quente no criado-mudo
        D.glow(g, 495, floorY - 235, 165, '#fbbf24', 0.24 + 0.04 * Math.sin(t * 2.5));
        D.rr(g, 455, floorY - 165, 86, 165, 12, '#6d4c3d', woodInk, 5.5);
        D.poly(g, [[468, floorY - 230], [528, floorY - 230], [540, floorY - 190], [456, floorY - 190]], '#fde047', dsStroke('#f59e0b', 0.42), 5);
        if (opts.v3Hybrid && opts.cam) {
          BS.depth.perspectiveFloor(g, W, H, floorY, opts.cam, { style: 'wood', trimColor: '#92400e', topColor: '#452719', bottomColor: '#27140d' });
        } else {
          // Piso em tábuas de madeira (ZERO grid quadriculado!)
          D.rr(g, -350, floorY - 18, W + 700, 20, 0, '#92400e', woodInk, 5);
          const fGr = g.createLinearGradient(0, floorY, 0, H + 300);
          fGr.addColorStop(0, '#452719'); fGr.addColorStop(1, '#27140d');
          g.fillStyle = fGr; g.fillRect(-350, floorY, W + 700, H - floorY + 350);
          for (let y = floorY + 46; y < H + 260; y += 54) {
            D.line(g, -320, y, W + 320, y, 'rgba(28, 14, 8, 0.55)', 3.5);
            const ox = ((y * 3.1) % 240) - 80;
            D.line(g, ox, y - 54, ox + 14, y, 'rgba(28, 14, 8, 0.42)', 3);
          }
        }
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'door_jamb', { side: -1 });
        BS.depth.fgFrameProp(g, W, H, t, 'lamp_pendant', { side: 1, color: '#818cf8' });
      },
      foregroundFX(g, W, H, t) {
        BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 42, speedY: -22, color: 'rgba(186,230,253,0.24)', size: 5.5 });
      }
    },

    bathroomSteam: {
      envTint: '#38bdf8', envTintAmt: 0.14, rimLight: '#bae6fd', rimSide: 1, floorY: 1295, foleyLoop: 'bathroom_steam',
      bgSky(g, W, H, t, opts = {}) {
        const hot = M.clamp(opts.heat ?? 0.25, 0, 1);
        D.sky(g, W + 700, H + 700, [[0, M.mix('#0c4a6e', '#7c2d12', hot * 0.45)], [1, M.mix('#0e7490', '#be185d', hot * 0.35)]], -350, H + 350);
      },
      bgFar(g, W, H, t, opts = {}) {
        const hot = M.clamp(opts.heat ?? 0.25, 0, 1);
        const top = M.mix('#0c4a6e', '#7c2d12', hot * 0.45);
        const bot = M.mix('#0e7490', '#be185d', hot * 0.35);
        D.sky(g, W + 700, H + 700, [[0, top], [0.6, '#155e75'], [1, bot]], -350, H + 350);
        // Luz suave de janela fosca ao fundo
        D.glow(g, 240, 480, 320, '#7dd3fc', 0.22);
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const showerOn = opts.showerOn !== false;
        const metalInk = dsStroke('#cbd5e1', 0.42);
        // Faixa cerâmica decorativa suave (sem grade apertada repetida)
        D.rr(g, -300, floorY - 430, W + 600, 26, 0, '#38bdf8', dsStroke('#0284c7', 0.40), 4.5);
        // Espelho arredondado à esquerda
        const mirX = 76, mirY = 440, mirW = 240, mirH = 310;
        D.rr(g, mirX - 10, mirY - 10, mirW + 20, mirH + 20, 44, '#94a3b8', metalInk, 6);
        D.rr(g, mirX, mirY, mirW, mirH, 36, '#1e3a5f', dsStroke('#0ea5e9', 0.40), 4);
        g.fillStyle = 'rgba(255,255,255,0.16)';
        g.beginPath(); g.moveTo(mirX + 34, mirY + 20); g.lineTo(mirX + 100, mirY + 20); g.lineTo(mirX + 40, mirY + mirH - 20); g.lineTo(mirX + 16, mirY + mirH - 20); g.closePath(); g.fill();
        // Box de vidro fosco dentro de SAFE_RIGHT (x = 430..860)
        const sx = 430, sw = 430;
        D.rr(g, sx, 400, sw, floorY - 400, 24, 'rgba(186,230,253,0.12)', '#bae6fd', 5);
        D.line(g, sx + sw - 18, 445, sx + sw * 0.55, 445, '#e2e8f0', 14);
        D.poly(g, [[sx + sw * 0.55 - 42, 476], [sx + sw * 0.55 + 42, 476], [sx + sw * 0.55 + 16, 446], [sx + sw * 0.55 - 16, 446]], '#f1f5f9', metalInk, 4.5);
        if (showerOn) {
          const hx = sx + sw * 0.55;
          for (let col = -3; col <= 3; col++) {
            for (let d = 0; d < 6; d++) {
              const dp = (t * 1.65 + d * 0.16 + Math.abs(col) * 0.05) % 1;
              const jx = hx + col * (14 + dp * 22);
              const jy = 490 + dp * (floorY - 510);
              D.line(g, jx, jy, jx + col * 1.5, jy + 32, 'rgba(186,230,253,0.82)', 4.5);
            }
          }
        }
        if (opts.v3Hybrid && opts.cam) {
          BS.depth.perspectiveFloor(g, W, H, floorY, opts.cam, { style: 'tile', trimColor: '#e2e8f0', topColor: '#0f3c54', bottomColor: '#082636' });
        } else {
          // Piso fosco de pedra com poças orgânicas (ZERO gridFloor!)
          D.rr(g, -350, floorY - 16, W + 700, 22, 0, '#e2e8f0', metalInk, 4.5);
          const pGr = g.createLinearGradient(0, floorY, 0, H + 300);
          pGr.addColorStop(0, '#0f3c54'); pGr.addColorStop(1, '#082636');
          g.fillStyle = pGr; g.fillRect(-350, floorY, W + 700, H - floorY + 350);
        }
        g.fillStyle = 'rgba(125, 211, 252, 0.18)';
        g.beginPath(); g.ellipse(620, floorY + 55, 195, 22, 0.04, 0, M.TAU); g.fill();
        g.beginPath(); g.ellipse(270, floorY + 115, 145, 16, -0.05, 0, M.TAU); g.fill();
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'plant_leaf', { side: -1 });
      },
      foregroundFX(g, W, H, t) {
        // Nuvens suaves de vapor orgânico em primeiro plano
        for (let i = 0; i < 6; i++) {
          const p = (t * 0.22 + i * 0.17) % 1;
          const cx = 140 + i * 145 + Math.sin(t * 1.2 + i) * 35;
          const cy = 1260 - p * 980;
          D.glow(g, cx, cy, 130 + p * 70, '#e0f2fe', 0.14 * Math.sin(p * Math.PI));
        }
      }
    },

    kitchen: {
      envTint: '#fb923c', envTintAmt: 0.12, rimLight: '#fde047', rimSide: 1, floorY: 1295, foleyLoop: 'kitchen_hum',
      bgSky(g, W, H) {
        D.sky(g, W + 700, H + 700, [[0, '#38bdf8'], [0.6, '#bae6fd'], [1, '#fef08a']], -350, H + 350);
      },
      bgFar(g, W, H, t, opts = {}) {
        const heat = M.clamp(opts.heat ?? 0.2, 0, 1);
        D.sky(g, W + 700, H + 700, [[0, M.mix('#0f766e', '#9a3412', heat)], [1, M.mix('#155e75', '#ea580c', heat)]], -350, H + 350);
        // Janela matinal ensolarada
        const wx = 590, wy = 320, ww = 270, wh = 340;
        g.save(); D.rrPath(g, wx, wy, ww, wh, 20); g.clip();
        D.sky(g, ww, wh, [[0, '#38bdf8'], [0.65, '#bae6fd'], [1, '#fef08a']], wy, wy + wh);
        D.circle(g, wx + 190, wy + 90, 38, '#fde047');
        g.restore();
        if (opts.v3Hybrid && root.DS && root.DS.lightShafts) {
          root.DS.lightShafts(g, W, H, t, { count: 3, angle: -0.24, color: '#fef08a', alpha: 0.14 });
        }
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const woodInk = dsStroke('#b45309', 0.42);
        // Janela e armário na área segura
        D.rr(g, 590, 320, 270, 340, 20, null, dsStroke('#f1f5f9', 0.42), 8);
        D.line(g, 725, 320, 725, 660, dsStroke('#f1f5f9', 0.42), 6);
        D.line(g, 590, 490, 860, 490, dsStroke('#f1f5f9', 0.42), 6);
        D.rr(g, 80, 520, 340, 40, 12, '#d97706', woodInk, 5.5);
        D.rr(g, 115, 456, 62, 64, 10, '#f8fafc', dsStroke('#cbd5e1', 0.40), 4.5);
        D.rr(g, 198, 444, 54, 76, 12, '#ef4444', dsStroke('#ef4444', 0.40), 4.5);
        if (opts.v3Hybrid && opts.cam) {
          BS.depth.perspectiveFloor(g, W, H, floorY, opts.cam, { style: 'wood', trimColor: '#f1f5f9', trimH: 34, topColor: '#78350f', bottomColor: '#451a03' });
        } else {
          // Bancada moderna quartz + piso de madeira clara
          const cy = floorY - 35;
          D.rr(g, -350, cy, W + 700, 38, 8, '#f1f5f9', dsStroke('#cbd5e1', 0.40), 6);
          D.rr(g, -350, cy + 34, W + 700, H - cy + 350, 0, '#78350f', woodInk, 6);
          for (let y = floorY + 40; y < H + 260; y += 52) {
            D.line(g, -320, y, W + 320, y, 'rgba(69, 26, 3, 0.45)', 3);
          }
        }
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'coffee_mug', { side: 1 });
        BS.depth.fgFrameProp(g, W, H, t, 'plant_leaf', { side: -1 });
      },
      foregroundFX(g, W, H, t) {
        BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 55, speedY: -65, color: 'rgba(254,240,138,0.34)', size: 5.5 });
      }
    },

    bodyInterior: {
      envTint: '#fb7185', envTintAmt: 0.16, rimLight: '#fde047', rimSide: 1, floorY: 1295, foleyLoop: 'body_pulse',
      bgSky(g, W, H) {
        D.sky(g, W + 700, H + 700, [[0, '#2a0419'], [1, '#4c0519']], -350, H + 350);
      },
      bgFar(g, W, H, t, opts = {}) {
        const bpm = opts.bpm ?? 92;
        const p = Math.pow(0.5 + 0.5 * Math.sin(t * (bpm / 60) * M.TAU), 4);
        D.sky(g, W + 700, H + 700, [[0, '#3b0724'], [0.55, '#6b1138'], [1, '#4c0519']], -350, H + 350);
        D.glow(g, 475, 760, 420 + p * 85, '#fb7185', 0.24 + p * 0.14);
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const bpm = opts.bpm ?? 92;
        const p = Math.pow(0.5 + 0.5 * Math.sin(t * (bpm / 60) * M.TAU), 4);
        const wallInk = dsStroke('#be123c', 0.42);
        // Paredes orgânicas laterais pulsantes
        g.fillStyle = '#881337'; g.strokeStyle = wallInk; g.lineWidth = 8;
        g.beginPath(); g.moveTo(-260, -200);
        for (let y = -200; y <= H + 200; y += 90) g.lineTo(75 + Math.sin(y * 0.008 + t * 2) * (18 + p * 12), y);
        g.lineTo(-260, H + 200); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(W + 260, -200);
        for (let y = -200; y <= H + 200; y += 90) g.lineTo(W - 75 - Math.cos(y * 0.008 + t * 2) * (18 + p * 12), y);
        g.lineTo(W + 260, H + 200); g.closePath(); g.fill(); g.stroke();
        // Tecido muscular curvo inferior (sem grid!)
        g.fillStyle = '#9f1239'; g.strokeStyle = wallInk; g.lineWidth = 8;
        g.beginPath(); g.moveTo(-300, H + 300); g.lineTo(-300, floorY);
        for (let x = -280; x <= W + 280; x += 48) g.lineTo(x, floorY + Math.sin(x * 0.014 + t * 2.5) * 14);
        g.lineTo(W + 300, H + 300); g.closePath(); g.fill(); g.stroke();
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'vessel_wall');
      },
      foregroundFX(g, W, H, t, opts = {}) {
        const speed = 150 + (opts.bpm ?? 92) * 1.4;
        for (let i = 0; i < 8; i++) {
          const px = ((i * 195 + t * speed) % (W + 320)) - 160;
          const py = 260 + (i * 135) % 980 + Math.sin(t * 3.5 + i) * 24;
          const r = 16 + (i % 3) * 8;
          D.circle(g, px, py, r, 'rgba(251, 113, 133, 0.55)', dsStroke('#f43f5e', 0.40), 3.5);
          D.circle(g, px - r * 0.28, py - r * 0.25, r * 0.28, 'rgba(255,228,230,0.45)');
        }
      }
    },

    brainNeural: {
      envTint: '#c084fc', envTintAmt: 0.16, rimLight: '#2dd4bf', rimSide: 1, floorY: 1295, foleyLoop: 'neural_hum',
      bgSky(g, W, H) {
        D.sky(g, W + 700, H + 700, [[0, '#13072e'], [1, '#1e1044']], -350, H + 350);
      },
      bgFar(g, W, H, t) {
        D.sky(g, W + 700, H + 700, [[0, '#1e1044'], [0.55, '#3b1764'], [1, '#164e63']], -350, H + 350);
        D.glow(g, 475, 680, 480, '#a855f7', 0.22);
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const memInk = dsStroke('#7c3aed', 0.42);
        // Axônios curvos bioluminescentes com sinal trafegando
        for (let i = 0; i < 5; i++) {
          const y0 = 310 + i * 195;
          const cp1 = [W * 0.32, y0 - 45 + Math.sin(t * 2 + i) * 16];
          const cp2 = [W * 0.68, y0 + 45 - Math.cos(t * 2 + i) * 16];
          g.strokeStyle = 'rgba(45, 212, 191, 0.34)'; g.lineWidth = 6;
          g.beginPath(); g.moveTo(-200, y0); g.bezierCurveTo(cp1[0], cp1[1], cp2[0], cp2[1], W + 200, y0); g.stroke();
          const u = (t * 0.55 + i * 0.21) % 1;
          const pt = M.bez([-200, y0], cp1, cp2, [W + 200, y0], u);
          D.glow(g, pt[0], pt[1], 36, '#5eead4', 0.55);
          D.circle(g, pt[0], pt[1], 8, '#f0fdfa');
        }
        // Membrana cortical ondulada na base
        g.fillStyle = '#4c1d95'; g.strokeStyle = memInk; g.lineWidth = 8;
        g.beginPath(); g.moveTo(-300, H + 300); g.lineTo(-300, floorY);
        for (let x = -280; x <= W + 280; x += 50) g.lineTo(x, floorY + Math.sin(x * 0.015 + t * 2) * 14);
        g.lineTo(W + 300, H + 300); g.closePath(); g.fill(); g.stroke();
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'neuron_bokeh');
      },
      foregroundFX(g, W, H, t) {
        BS.mats.parallaxDust(g, W, H, t, { count: 18, speedX: 60, speedY: -50, color: 'rgba(192,132,252,0.42)', size: 7 });
      }
    },

    streetDay: {
      envTint: '#38bdf8', envTintAmt: 0.10, rimLight: '#fde047', rimSide: -1, floorY: 1295, foleyLoop: 'street_air',
      bgSky(g, W, H, t) {
        D.sky(g, W + 700, H + 700, [[0, '#0284c7'], [0.55, '#38bdf8'], [1, '#e0f2fe']], -350, H + 350);
        const cx = ((t * 24) % (W + 400)) - 200;
        D.cumulus(g, cx, 360, 1.0, { seed: 4 });
        D.cumulus(g, (cx + 540) % (W + 400), 470, 0.78, { seed: 9 });
      },
      bgFar(g, W, H, t) {
        D.sky(g, W + 700, H + 700, [[0, '#0284c7'], [0.55, '#38bdf8'], [1, '#e0f2fe']], -350, H + 350);
        const cx = ((t * 24) % (W + 400)) - 200;
        D.cumulus(g, cx, 360, 1.0, { seed: 4 });
        D.cumulus(g, (cx + 540) % (W + 400), 470, 0.78, { seed: 9 });
        // Horizonte urbano limpo
        g.fillStyle = '#64748b';
        [40, 175, 310, 480, 660, 790].forEach((bx, i) => {
          const bh = 220 + (i % 3) * 85;
          g.fillRect(bx, 1180 - bh, 110, bh + 180);
        });
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const leafInk = dsStroke('#16a34a', 0.42);
        const roadInk = dsStroke('#475569', 0.42);
        // Copa de árvore orgânica e toldo urbano lateral
        D.circle(g, 145, 760, 130, '#22c55e', leafInk, 7);
        D.circle(g, 240, 810, 95, '#16a34a', leafInk, 6.5);
        D.rr(g, 128, 860, 34, floorY - 860, 8, '#78350f', dsStroke('#78350f', 0.40), 5.5);
        if (opts.v3Hybrid && opts.cam) {
          BS.depth.perspectiveFloor(g, W, H, floorY, opts.cam, { style: 'asphalt', trimColor: '#e2e8f0', trimH: 28, topColor: '#334155', bottomColor: '#1e293b' });
        } else {
          // Calçada concreta com meio-fio + asfalto liso (ZERO gridFloor!)
          D.rr(g, -350, floorY - 26, W + 700, 38, 6, '#e2e8f0', roadInk, 5.5);
          D.rr(g, -350, floorY + 12, W + 700, H - floorY + 340, 0, '#334155', roadInk, 5);
          for (let sx = -120; sx <= W + 200; sx += 220) {
            D.rr(g, sx, floorY + 75, 110, 22, 6, '#f8fafc');
          }
        }
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'plant_leaf', { side: 1 });
      },
      foregroundFX(g, W, H, t) {
        BS.mats.parallaxDust(g, W, H, t, { count: 14, speedX: 95, speedY: 20, color: 'rgba(254,240,138,0.38)', size: 6 });
      }
    },

    // STUDIO V3 2.5D #1 — Sorveteria Retrô em 5 Camadas Reais
    iceCreamParlor: {
      envTint: '#38bdf8', envTintAmt: 0.12, rimLight: '#fef08a', rimSide: -1, floorY: 1295, foleyLoop: 'street_air',
      bgSky(g, W, H, t) {
        D.sky(g, W + 700, H + 700, [[0, '#0284c7'], [0.48, '#7dd3fc'], [1, '#fef9c3']], -350, H + 350);
        const cx = ((t * 22) % (W + 460)) - 220;
        D.cumulus(g, cx, 390, 0.95, { seed: 11 });
        D.cumulus(g, (cx + 520) % (W + 460), 490, 0.72, { seed: 23 });
        // Prédios pastel da rua ao longe atrás da vitrine
        [80, 250, 560, 770].forEach((bx, bi) => {
          const bh = 250 + (bi % 2) * 90;
          D.rr(g, bx, 1080 - bh, 145, bh + 180, 10, bi % 2 ? '#fda4af' : '#a5f3fc');
        });
      },
      bgFar(g, W, H, t) {
        // Parede da sorveteria com grande vitrine vazada e letreiro néon
        const wallCol = '#0f3f5c';
        const trimInk = dsStroke('#2dd4bf', 0.42);
        D.sky(g, W + 700, H + 700, [[0, '#134e6f'], [0.6, '#0f3f5c'], [1, '#08263a']], -350, H + 350);
        // Vitrine de vidro mostrando céu e rua
        const vx = 105, vy = 320, vw = W - 210, vh = 460;
        g.save();
        D.rrPath(g, vx, vy, vw, vh, 26); g.clip();
        D.sky(g, vw, vh, [[0, '#38bdf8'], [0.68, '#bae6fd'], [1, '#fef08a']], vy, vy + vh);
        D.cumulus(g, vx + 160 + ((t * 16) % 520), vy + 110, 0.85, { seed: 7 });
        g.fillStyle = 'rgba(244, 114, 182, 0.35)';
        g.fillRect(vx, vy + vh - 120, vw, 130);
        // Toldo listrado retrô fora da vitrine
        for (let si = 0; si < 9; si++) {
          const sx = vx + si * (vw / 9);
          D.rr(g, sx, vy - 10, vw / 9 + 2, 74, 6, si % 2 ? '#f43f5e' : '#f8fafc');
        }
        // Brilho diagonal de vidro
        g.fillStyle = 'rgba(255,255,255,0.16)';
        g.beginPath(); g.moveTo(vx + 70, vy); g.lineTo(vx + 180, vy); g.lineTo(vx + 40, vy + vh); g.lineTo(vx - 30, vy + vh); g.closePath(); g.fill();
        g.restore();
        D.rr(g, vx, vy, vw, vh, 26, null, '#e2e8f0', 10);

        // Letreiro néon "GELATO 24H" na parede direita abaixo da vitrine (fora da faixa do HUD superior)
        const pulse = 0.72 + 0.28 * Math.sin(t * 5.2);
        D.glow(g, 745, 865, 195, '#f43f5e', 0.24 * pulse);
        D.rr(g, 620, 830, 250, 62, 18, '#090d1e', '#f43f5e', 5);
        D.text(g, 'GELATO 24H', 745, 863, { size: 30, weight: 900, family: F.display, fill: '#fef08a', stroke: '#be123c', strokeW: 3.5, align: 'center', base: 'middle' });

        // Prateleira de potes ao fundo (abaixo da vitrine, x esquerdo)
        D.rr(g, 115, 865, 250, 22, 8, '#f472b6', trimInk, 4.5);
        [155, 225, 295].forEach((px, pi) => {
          D.rr(g, px - 22, 815, 44, 52, 8, pi === 1 ? '#67e8f9' : '#fde047', '#0c4a6e', 3.5);
        });

        if (root.DS && root.DS.aerialHaze) root.DS.aerialHaze(g, W, H, { color: '#bae6fd', alpha: 0.20 });
        if (root.DS && root.DS.lightShafts) root.DS.lightShafts(g, W, H, t, { count: 4, angle: 0.26, color: '#fef08a', alpha: 0.16 });
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const cam = opts.cam || null;
        // Piso xadrez retrô em perspectiva 2.5D ligada ao ponto de fuga da câmera
        BS.depth.perspectiveFloor(g, W, H, floorY, cam, {
          style: 'checker', colA: '#f8fafc', colB: '#164e63', trimColor: '#2dd4bf', parallaxSpan: 280
        });
        // Balcão retrô lateral esquerdo com sabores atrás do vidro
        const cx = 36, cw = 260, cy = floorY - 215;
        if (root.DS && root.DS.projectedShadow) {
          root.DS.projectedShadow(g, cx + cw * 0.55, floorY + 26, 155, 24, { lightDir: -0.65, alpha: 0.34 });
        }
        D.rr(g, cx, cy, cw, 215, 16, '#f43f5e', '#881337', 6);
        D.rr(g, cx - 10, cy - 16, cw + 20, 28, 10, '#f8fafc', '#475569', 5.5);
        D.rr(g, cx + 16, cy - 108, cw - 32, 92, 12, 'rgba(186,230,253,0.42)', '#e0f2fe', 5);
        ['#f9a8d4', '#67e8f9', '#fef08a'].forEach((scCol, si) => {
          D.circle(g, cx + 56 + si * 72, cy - 30, 24, scCol, '#881337', 4);
        });
        // Banqueta cromada direita
        if (root.DS && root.DS.projectedShadow) {
          root.DS.projectedShadow(g, W - 150, floorY + 20, 72, 16, { lightDir: -0.65, alpha: 0.30 });
        }
        D.line(g, W - 150, floorY - 110, W - 150, floorY - 6, '#cbd5e1', 14);
        D.rr(g, W - 205, floorY - 128, 110, 28, 14, '#f43f5e', '#881337', 5);
      },
      fgProps(g, W, H, t, opts = {}) {
        BS.depth.fgFrameProp(g, W, H, t, 'lamp_pendant', { side: -1, color: '#f43f5e' });
        BS.depth.fgFrameProp(g, W, H, t, opts.fgKind || 'icecream_cup', { side: 1 });
        BS.depth.fgFrameProp(g, W, H, t, 'cone_stand', { side: -1, x: 78, y: Math.round(H * 0.67) });
      },
      foregroundFX(g, W, H, t) {
        BS.mats.parallaxDust(g, W, H, t, { count: 16, speedX: 65, speedY: -45, color: 'rgba(224,242,254,0.36)', size: 6 });
      }
    },

    // STUDIO V3 2.5D #2 — Túnel Anatômico 2.5D do Céu da Boca & Artérias Palatinas
    palateTunnel: {
      envTint: '#fb7185', envTintAmt: 0.14, rimLight: '#67e8f9', rimSide: 1, floorY: 1295, foleyLoop: 'body_pulse',
      bgSky(g, W, H, t) {
        const p = 0.5 + 0.5 * Math.sin(t * 5.2);
        D.sky(g, W + 700, H + 700, [[0, '#1b0416'], [0.55, '#4c0519'], [1, '#0c4a6e']], -350, H + 350);
        D.glow(g, W * 0.5, H * 0.45, 420 + p * 75, '#fb7185', 0.24 + p * 0.12);
      },
      bgFar(g, W, H, t, opts = {}) {
        const chill = M.clamp(opts.chill ?? 0.65, 0, 1);
        D.sky(g, W + 700, H + 700, [[0, M.mix('#3b0724', '#082f49', chill * 0.45)], [0.6, '#6b1138'], [1, '#311042']], -350, H + 350);
        // Arcos distantes da abóbada do céu da boca criando perspectiva de túnel
        for (let r = 0; r < 4; r++) {
          const rad = 520 - r * 88;
          g.strokeStyle = `rgba(251, 113, 133, ${0.22 + r * 0.08})`;
          g.lineWidth = 22 - r * 3;
          g.beginPath();
          g.arc(W * 0.5, 920 + r * 18, rad, Math.PI * 1.1, Math.PI * 1.9);
          g.stroke();
        }
        if (root.DS && root.DS.aerialHaze) root.DS.aerialHaze(g, W, H, { color: M.mix('#fb7185', '#67e8f9', chill), alpha: 0.22 });
      },
      bgMid(g, W, H, t, opts = {}) {
        const floorY = opts.floorY ?? 1295;
        const cam = opts.cam || null;
        const constrict = M.clamp(opts.constrict ?? 0, 0, 0.9);
        const dilate = M.clamp(opts.dilate ?? 0, 0, 1);
        const chill = M.clamp(opts.chill ?? 0.65, 0, 1);
        BS.depth.perspectiveFloor(g, W, H, floorY, cam, { style: 'organic', t, topColor: '#881337', bottomColor: '#4c0519' });

        // Feixe congelante subindo quando o sorvete encosta no palato
        if (chill > 0.15) {
          D.glow(g, W * 0.5, 940, 260, '#22d3ee', 0.34 * chill);
        }

        // Artérias palatinas orgânicas contraindo ou dilatando bruscamente em curva dupla
        const baseR = 54 * (1 - constrict * 0.62 + dilate * 0.55);
        const artCol = chill > 0.5 && dilate < 0.3 ? '#38bdf8' : '#fb7185';
        const leftPts = [[90, 980], [260, 740], [380, 560], [455, 390]];
        const rightPts = [[W - 90, 980], [W - 260, 740], [W - 380, 560], [W - 455, 390]];
        [leftPts, rightPts].forEach((pts) => {
          BS.science.organicVessel(g, pts, baseR, t, { color: artCol, bpm: dilate > 0.3 ? 148 : 86, squeeze: constrict });
          BS.science.particleFlow(g, pts, t, { color: dilate > 0.3 ? '#ef4444' : '#7dd3fc', speed: dilate > 0.3 ? 0.72 : 0.34, count: 10, radius: 14 });
        });

        // Tronco nervoso trigêmeo subindo até o cérebro com disparo elétrico dourado/ciano
        D.line(g, W * 0.5, 960, W * 0.5, 320, '#a855f7', 16);
        D.line(g, W * 0.5, 960, W * 0.5, 320, '#fef08a', 6);
        const sigU = (t * 1.45) % 1;
        const sigY = M.lerp(940, 320, sigU);
        D.glow(g, W * 0.5, sigY, 54, '#22d3ee', 0.78);
        D.circle(g, W * 0.5, sigY, 13, '#fef08a', '#ffffff', 3);
      },
      fgProps(g, W, H, t) {
        BS.depth.fgFrameProp(g, W, H, t, 'vessel_wall', { color: 'rgba(69, 10, 28, 0.84)' });
      },
      foregroundFX(g, W, H, t, opts = {}) {
        const chill = M.clamp(opts.chill ?? 0.65, 0, 1);
        BS.mats.parallaxDust(g, W, H, t, {
          count: 18, speedX: 48, speedY: -95,
          color: chill > 0.4 ? 'rgba(165,243,252,0.52)' : 'rgba(253,164,175,0.45)', size: 7
        });
      }
    }
  };

  BS.getEnvironmentMeta = (preset) => BS.ENVIRONMENTS[preset] || BS.ENVIRONMENTS.streetDay;

  BS.SceneEnvironment = function (g, W, H, t, opts = {}) {
    const preset = BS.ENVIRONMENTS[opts.preset] || BS.ENVIRONMENTS.streetDay;
    const layer = opts.layer || 'all';
    if ((layer === 'all' || layer === 'bgSky') && typeof preset.bgSky === 'function') preset.bgSky(g, W, H, t, opts);
    if ((layer === 'all' || layer === 'bgFar') && typeof preset.bgFar === 'function') preset.bgFar(g, W, H, t, opts);
    if ((layer === 'all' || layer === 'bgMid') && typeof preset.bgMid === 'function') preset.bgMid(g, W, H, t, opts);
    if ((layer === 'all' || layer === 'fgProps') && typeof preset.fgProps === 'function') preset.fgProps(g, W, H, t, opts);
    if ((layer === 'all' || layer === 'foregroundFX') && typeof preset.foregroundFX === 'function') preset.foregroundFX(g, W, H, t, opts);
  };

  // Primitivos Orgânicos para Explicações Científicas (tela cheia, pulsação por BPM, partículas em fluxo, glow)
  BS.science = {
    organicVessel(g, ctrlPts, baseRadius = 56, T = 0, opts = {}) {
      if (!Array.isArray(ctrlPts) || ctrlPts.length < 4) return;
      const [p0, p1, p2, p3] = ctrlPts;
      const bpm = opts.bpm ?? 72;
      const pulseAmp = opts.pulseAmp ?? 0.14;
      const baseCol = opts.color || '#fb7185';
      const wallInk = dsStroke(baseCol, 0.42);
      const steps = opts.steps ?? 26;
      const upper = [], lower = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const pt = M.bez(p0, p1, p2, p3, u);
        const nxt = M.bez(p0, p1, p2, p3, Math.min(1, u + 0.02));
        const dx = nxt[0] - pt[0], dy = nxt[1] - pt[1];
        const len = Math.max(1e-4, Math.hypot(dx, dy));
        const nx = -dy / len, ny = dx / len;
        const squeeze = opts.squeeze ? (1 - opts.squeeze * Math.exp(-Math.pow((u - 0.5) * 4.5, 2)) * 0.55) : 1;
        const r = baseRadius * squeeze * (1 + pulseAmp * Math.sin(T * (bpm / 60) * M.TAU - u * 4.2));
        upper.push([pt[0] + nx * r, pt[1] + ny * r]);
        lower.push([pt[0] - nx * r, pt[1] - ny * r]);
      }
      g.save();
      g.fillStyle = M.rgba(baseCol, 0.28);
      g.strokeStyle = wallInk;
      g.lineWidth = 7.5;
      g.lineJoin = 'round';
      g.beginPath();
      upper.forEach((pt, idx) => (idx ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1])));
      for (let i = lower.length - 1; i >= 0; i--) g.lineTo(lower[i][0], lower[i][1]);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    },

    particleFlow(g, ctrlPts, T = 0, opts = {}) {
      if (!Array.isArray(ctrlPts) || ctrlPts.length < 4) return;
      const [p0, p1, p2, p3] = ctrlPts;
      const count = opts.count ?? 14;
      const speed = opts.speed ?? 0.42;
      const col = opts.color || '#f43f5e';
      const ink = dsStroke(col, 0.40);
      const rBase = opts.radius ?? 18;
      g.save();
      for (let i = 0; i < count; i++) {
        const u = ((T * speed + i / count) % 1 + 1) % 1;
        const pt = M.bez(p0, p1, p2, p3, u);
        const lat = Math.sin(u * 11 + i * 1.9 + T * 3) * (opts.spread ?? 16);
        const r = rBase * (0.78 + 0.32 * Math.sin(i * 2.3 + u * 5));
        D.glow(g, pt[0], pt[1] + lat, r * 2.1, col, 0.28);
        D.circle(g, pt[0], pt[1] + lat, r, col, ink, 3.5);
        D.circle(g, pt[0] - r * 0.25, pt[1] + lat - r * 0.25, r * 0.28, 'rgba(255,255,255,0.45)');
      }
      g.restore();
    },

    bpmOrganPulse(g, cx, cy, radius = 150, bpm = 120, T = 0, opts = {}) {
      const freq = (bpm / 60) * M.TAU;
      const ph = ((T * bpm / 60) % 1 + 1) % 1;
      // Sístole + diástole orgânica
      const lub = Math.exp(-Math.pow((ph - 0.14) / 0.08, 2));
      const dub = 0.65 * Math.exp(-Math.pow((ph - 0.34) / 0.09, 2));
      const beatP = M.clamp(lub + dub, 0, 1);
      const col = opts.color || '#fb7185';
      const ink = dsStroke(col, 0.42);
      const sx = 1 + beatP * 0.14;
      const sy = 1 + beatP * 0.11;

      g.save();
      g.translate(cx, cy);
      D.glow(g, 0, 0, radius * 2.2, col, 0.28 + beatP * 0.24);
      // Ondas de pressão concêntricas suaves
      for (let w = 0; w < 2; w++) {
        const wp = (ph + w * 0.5) % 1;
        g.strokeStyle = M.rgba(opts.ringColor || '#fde047', (1 - wp) * 0.48);
        g.lineWidth = 6 * (1 - wp) + 2;
        g.beginPath(); g.arc(0, 0, radius * (0.9 + wp * 0.75), 0, M.TAU); g.stroke();
      }
      g.scale(sx, sy);
      const oGr = g.createRadialGradient(-radius * 0.25, -radius * 0.3, radius * 0.1, 0, 0, radius);
      oGr.addColorStop(0, '#fda4af');
      oGr.addColorStop(0.55, col);
      oGr.addColorStop(1, dsStroke(col, 0.35));
      g.fillStyle = oGr; g.strokeStyle = ink; g.lineWidth = 8;
      g.beginPath();
      for (let a = 0; a <= M.TAU + 0.1; a += 0.2) {
        const rr = radius * (1 + 0.05 * Math.sin(a * 3 + T * freq * 0.25));
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill(); g.stroke();
      g.restore();

      if (opts.label) {
        const valText = opts.label;
        D.text(g, valText, cx, cy, {
          size: opts.size || 56, weight: 900, family: F.display,
          fill: '#fde047', stroke: ink, strokeW: 12, align: 'center', base: 'middle'
        });
      }
      if (root.Layout) {
        root.Layout.registerElement('bpmOrganPulse', { x: cx - radius, y: cy - radius, w: radius * 2, h: radius * 2 }, { bpm });
      }
    },

    cellularMembrane(g, W, H, ySurface = 980, T = 0, opts = {}) {
      const col = opts.color || '#0f766e';
      const rimCol = opts.rimColor || '#5eead4';
      const ink = dsStroke(col, 0.42);
      const pockets = Array.isArray(opts.pockets) ? opts.pockets : [220, 475, 730];
      g.save();
      g.fillStyle = col; g.strokeStyle = ink; g.lineWidth = 8;
      g.beginPath();
      g.moveTo(-300, H + 300); g.lineTo(-300, ySurface);
      pockets.forEach((px) => {
        const wave = Math.sin(px * 0.015 + T * 2.2) * 8;
        g.lineTo(px - 62, ySurface + wave);
        g.quadraticCurveTo(px - 44, ySurface + 86 + wave, px, ySurface + 86 + wave);
        g.quadraticCurveTo(px + 44, ySurface + 86 + wave, px + 62, ySurface + wave);
      });
      g.lineTo(W + 300, ySurface); g.lineTo(W + 300, H + 300); g.closePath();
      g.fill(); g.stroke();
      g.strokeStyle = rimCol; g.lineWidth = 4.5;
      g.beginPath();
      pockets.forEach((px, idx) => {
        const wave = Math.sin(px * 0.015 + T * 2.2) * 8;
        if (idx === 0) g.moveTo(-300, ySurface + 6);
        g.lineTo(px - 62, ySurface + 6 + wave);
        g.quadraticCurveTo(px - 44, ySurface + 92 + wave, px, ySurface + 92 + wave);
        g.quadraticCurveTo(px + 44, ySurface + 92 + wave, px + 62, ySurface + 6 + wave);
      });
      g.lineTo(W + 300, ySurface + 6); g.stroke();
      g.restore();
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = BS;
  root.BS = BS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
