/* motion.js — matemática de movimento. TUDO aqui é função PURA do tempo.
 * Regras: sem Math.random, sem Date, sem estado entre frames.
 * Uso no HTML:  <script src="../../engine/runtime/motion.js"></script>  -> window.M
 */
(function (root) {
  'use strict';
  const M = {};

  // ---------- básicos ----------
  M.clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  M.lerp = (a, b, k) => a + (b - a) * k;
  M.inv = (a, b, x) => (b === a ? 0 : M.clamp((x - a) / (b - a)));          // progresso 0..1 de x entre a e b
  M.remap = (x, a, b, c, d) => M.lerp(c, d, M.inv(a, b, x));
  M.smooth = (x) => { x = M.clamp(x); return x * x * (3 - 2 * x); };
  M.loopT = (t, dur) => ((t % dur) + dur) % dur;                              // loop perfeito
  M.TAU = Math.PI * 2;

  // ---------- easings (use só quando mola não servir) ----------
  M.ease = {
    linear: (x) => x,
    inCubic: (x) => x * x * x,
    outCubic: (x) => 1 - Math.pow(1 - x, 3),
    inOutCubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
    inOutQuart: (x) => (x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2),
    outBack: (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
    outElastic: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (M.TAU / 3)) + 1),
    snap: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 5)),
  };

  // ---------- animacao V17 / Studio V2: antecipacao, impulso, sacadas, piscada, squash & trauma ----------
  // Puxa para tras antes de t0 (-recoil) e estala para 1.0 com overshoot de mola (zero movimento linear/robotico).
  M.anticipation = function (t, t0, antDur = 0.11, actDur = 0.24, recoil = 0.20, mass = 1.0) {
    if (t <= t0 - antDur) return 0;
    if (t < t0) {
      const u = (t - (t0 - antDur)) / Math.max(0.01, antDur);
      return -recoil * M.ease.outCubic(u);
    }
    const dt = t - t0;
    const stiffness = M.clamp(195 / Math.max(0.18, actDur * 3.8), 140, 240);
    const damping = M.clamp(stiffness * 0.08, 12, 18);
    const s = M.spring(dt, stiffness, damping, mass);
    return M.lerp(-recoil, 1, s);
  };

  // Pulso assimetrico agudo de impacto/recuo (sobe rapido ate 1 em attack, decai em cauda exponencial).
  M.impulse = function (t, tHit, attack = 0.035, decay = 9.0) {
    const dt = t - tHit;
    if (dt <= 0) return 0;
    if (dt < attack) return M.ease.outCubic(dt / Math.max(0.005, attack));
    return Math.exp(-(dt - attack) * decay);
  };

  // Preserva volume 2D/3D em squash & stretch (amount < 0 achata e alarga; amount > 0 estica e afina).
  M.squashStretch = function (amount = 0) {
    const sy = M.clamp(1 + amount, 0.58, 1.62);
    return { sx: 1 / Math.sqrt(sy), sy };
  };

  // Impulso elastico de squash & stretch para impactos, sustos e gritos.
  M.squashImpulse = function (t, tHit, strength = -0.24, opts = {}) {
    const dt = t - tHit;
    if (dt <= 0) return { sx: 1, sy: 1 };
    const env = M.impulse(t, tHit, opts.attack ?? 0.025, opts.decay ?? 6.8);
    const osc = Math.cos(dt * (opts.freq ?? 21));
    return M.squashStretch(strength * env * osc);
  };

  // Trauma shake procedural com ruido suavizado e decaimento exponencial (trauma^2) — nunca tremor linear.
  M.traumaShake = function (t, tStart, trauma = 0.75, opts = {}) {
    const dt = t - tStart;
    if (dt < 0) return { x: 0, y: 0, rot: 0, trauma: 0 };
    const decay = opts.decay ?? 3.4;
    const tr = M.clamp(trauma * Math.exp(-dt * decay), 0, 1);
    const mag = tr * tr;
    if (mag < 0.002) return { x: 0, y: 0, rot: 0, trauma: 0 };
    const freq = opts.freq ?? 22;
    const seed = opts.seed ?? 13;
    const nx = M.noise(t * freq, seed) * 0.72 + M.noise(t * freq * 2.1, seed + 17) * 0.28;
    const ny = M.noise(t * freq, seed + 77) * 0.72 + M.noise(t * freq * 2.1, seed + 93) * 0.28;
    const nr = M.noise(t * freq * 0.85, seed + 151) * 0.75 + M.noise(t * freq * 1.9, seed + 199) * 0.25;
    return {
      x: nx * (opts.maxX ?? 26) * mag,
      y: ny * (opts.maxY ?? 20) * mag,
      rot: nr * (opts.maxRot ?? 0.045) * mag,
      trauma: tr
    };
  };

  // Sacadas oculares reais: o olhar estala rapido (75ms) e fixa o alvo em vez de deslizar feito senoide robotica.
  M.saccade = function (t, seed = 1, rate = 1.65) {
    const u = Math.max(0, t) * rate;
    const idx = Math.floor(u);
    const frac = u - idx;
    const k = M.ease.outCubic(M.clamp(frac / 0.11));
    const x0 = (M.hash(idx - 1, seed * 17 + 3) - 0.5) * 2;
    const y0 = (M.hash(idx - 1, seed * 31 + 9) - 0.5) * 2;
    const x1 = (M.hash(idx, seed * 17 + 3) - 0.5) * 2;
    const y1 = (M.hash(idx, seed * 31 + 9) - 0.5) * 2;
    return {
      x: M.lerp(x0, x1, k),
      y: M.lerp(y0, y1, k),
      moving: frac < 0.12 ? 1 - frac / 0.12 : 0
    };
  };

  // Piscada natural assimetrica em intervalos irregulares garantidos entre 2.5s e 4.5s.
  M.blink = function (t, seed = 1, opts = {}) {
    const tt = Math.max(0, t);
    const minInt = opts.minInterval ?? 2.5;
    const maxInt = Math.max(minInt + 0.1, opts.maxInterval ?? 4.5);
    const closeDur = opts.closeDur ?? 0.045;
    const openDur = opts.openDur ?? 0.085;
    const dur = closeDur + openDur;
    let cursor = 0.55 + M.hash(0, seed * 53 + 11) * (maxInt - minInt) * 0.65;
    const maxSteps = Math.min(2000, Math.ceil(tt / Math.max(0.5, minInt)) + 2);
    for (let i = 0; i < maxSteps; i++) {
      const bt = tt - cursor;
      if (bt >= 0 && bt <= dur) {
        return bt < closeDur ? bt / closeDur : 1 - (bt - closeDur) / openDur;
      }
      if (cursor > tt) break;
      cursor += minInt + M.hash(i + 1, seed * 53 + 11) * (maxInt - minInt);
    }
    return 0;
  };

  // ---------- molas de forma fechada (0 -> 1) com stiffness, damping e mass ----------
  // k = stiffness, d = damping, m = mass. Com mass=1.0 mantém compatibilidade exata com chamadas legadas.
  M.spring = function (t, stiffness = 180, damping = 14, mass = 1.0) {
    if (t <= 0) return 0;
    const m = Math.max(0.05, mass);
    const w0 = Math.sqrt(stiffness / m);
    const z = damping / (2 * Math.sqrt(stiffness * m));
    if (z < 1 - 1e-6) {
      const wd = w0 * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
    }
    if (Math.abs(z - 1) <= 1e-6) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    const s = Math.sqrt(z * z - 1), r1 = -w0 * (z - s), r2 = -w0 * (z + s);
    return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
  };
  // presets: studioV2/pose/camera calibrados para damping 12-16, stiffness 140-220, mass 0.8-1.2
  M.SPR = {
    snappy: [320, 30, 1.0],
    default: [170, 26, 1.0],
    heavy: [90, 20, 1.0],
    playful: [220, 14, 1.0],
    soft: [120, 24, 1.0],
    slam: [400, 22, 1.0],
    studioV2: [180, 14, 1.0],
    pose: [168, 13.5, 0.95],
    camera: [150, 15, 1.1]
  };
  M.sp = function (t, spec = 'default') {
    if (spec && typeof spec === 'object' && !Array.isArray(spec)) {
      return M.spring(t, spec.stiffness ?? spec.k ?? 180, spec.damping ?? spec.d ?? 14, spec.mass ?? spec.m ?? 1.0);
    }
    const arr = Array.isArray(spec) ? spec : (M.SPR[spec] || M.SPR.default);
    return M.spring(t, arr[0], arr[1], arr[2] ?? 1.0);
  };

  // Valor com VÁRIOS alvos no tempo: soma uma mola por mudança (nunca reinicia a mola).
  // keys = [[tempo, valor], ...] ordenado por tempo. O primeiro é o valor inicial.
  M.track = function (t, keys, k = 170, d = 26) {
    let v = keys[0][1];
    for (let i = 1; i < keys.length; i++) v += (keys[i][1] - keys[i - 1][1]) * M.spring(t - keys[i][0], k, d);
    return v;
  };
  // Aresta "esticada": borda da frente rígida, de trás mole (indicadores de aba, barras)
  M.indicator = (t, stops, w) => {
    const a = M.track(t, stops, 320, 30), b = M.track(t, stops, 140, 22);
    return { left: Math.min(a, b), right: Math.max(a, b) + w };
  };

  // ---------- ruído determinístico ----------
  M.rng = function (seed) {                       // mulberry32 -> () => [0,1)
    let a = seed | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  M.hash = (i, seed = 0) => M.rng((i * 374761393 + seed * 668265263) | 0)();   // número "aleatório" fixo por índice
  M.noise = function (x, seed = 0) {              // ruído suave 1D em [-1,1]
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return (M.lerp(M.hash(i, seed), M.hash(i + 1, seed), u) - 0.5) * 2;
  };
  M.shake = (t, amp = 1, freq = 18, seed = 0) => ({ x: M.noise(t * freq, seed) * amp, y: M.noise(t * freq, seed + 77) * amp });

  // ---------- tempo "em dois/três" (animação desenhada à mão) ----------
  M.hold = (t, fps = 12) => Math.floor(t * fps + 1e-6) / fps;   // quantiza o tempo: 12fps = "on twos" em 24
  M.stagger = (t, i, gap = 0.06, start = 0) => t - start - i * gap;

  // ---------- batida / música ----------
  M.beat = (bpm, i = 1) => (60 / bpm) * i;                      // tempo (s) do beat i
  M.beatPhase = (t, bpm) => ((t * bpm) / 60) % 1;               // 0..1 dentro do beat
  M.onBeat = (t, bpm, decay = 8) => Math.exp(-M.beatPhase(t, bpm) * decay);  // pulso 1->0 a cada beat
  M.bar = (t, bpm, beats = 4) => Math.floor((t * bpm) / 60 / beats);

  // ---------- texto digitado / contadores ----------
  M.typeCount = (t, t0, cps = 28, len = 1e9) => Math.max(0, Math.min(len, Math.floor((t - t0) * cps)));
  M.counter = (t, t0, t1, a, b, ease = M.ease.outCubic) => M.lerp(a, b, ease(M.inv(t0, t1, t)));

  // ---------- cor ----------
  M.hex = (h) => {
    if (Array.isArray(h)) return h;
    if (typeof h === 'string' && h.startsWith('rgb')) {
      const m = h.match(/\d+(\.\d+)?/g);
      if (m && m.length >= 3) return [+m[0], +m[1], +m[2]];
    }
    h = String(h || '#000000').replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    if (!Number.isFinite(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  M.mix = (a, b, k) => { const t = M.clamp(k), A = M.hex(a), B = M.hex(b); return 'rgb(' + A.map((v, i) => Math.round(M.clamp(M.lerp(v, B[i], t), 0, 255))).join(',') + ')'; };
  M.rgba = (h, a = 1) => { const c = M.hex(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  M.shade = (h, k) => M.mix(h, k < 0 ? '#000000' : '#ffffff', Math.abs(k));   // clareia (k>0) ou escurece (k<0)

  // ---------- geometria ----------
  M.bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return [u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1]]; };
  M.dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // IK de 2 ossos: devolve [cotovelo] para ombro->alvo com ossos l1,l2. bend=±1 escolhe o lado.
  M.ik2 = function (sx, sy, tx, ty, l1, l2, bend = 1) {
    let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.001, min = Math.abs(l1 - l2) + 0.001;
    const dd = Math.min(max, Math.max(min, d));
    const a = Math.atan2(dy, dx);
    const cosA = (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd);
    const ang = Math.acos(M.clamp(cosA, -1, 1)) * bend;
    const ex = sx + Math.cos(a + ang) * l1, ey = sy + Math.sin(a + ang) * l1;
    const k = dd / (d || 1);
    return { ex, ey, hx: sx + dx * k, hy: sy + dy * k };         // cotovelo e mão (limitada ao alcance)
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  root.M = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
