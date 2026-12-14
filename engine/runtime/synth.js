/* synth.js — som 100% sintetizado em código, determinístico (RNG com semente).
 * Roda igual no Node (render) e no navegador (preview). Sem arquivos de áudio, sem direitos autorais.
 *
 *   Synth.voices[tipo](sr, opts) -> Float32Array mono         (efeitos)
 *   Synth.music({bpm,bars,root,scale,style,seed}) -> {L,R}    (trilha)
 *   Synth.render({dur,cues,music},sr) -> {music:{L,R}, sfx:{L,R}}
 *   Synth.wav(L,R,sr) -> Uint8Array (WAV 16-bit estéreo)
 *
 * Tipos de efeito: click pop tick key thump hit boom whoosh swish ding chime sparkle riser drop zap
 *   glitch splash thunder creak whale charge stamp paper bell sub heartbeat bassDrop alarm crunch rewind
 */
(function (root) {
  'use strict';
  const S = { SR: 44100 };
  const TAU = Math.PI * 2;
  const rngF = (seed) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const buf = (sr, dur) => new Float32Array(Math.max(1, Math.floor(sr * dur)));
  const exp = (t, k) => Math.exp(-t * k);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ---------- filtros ----------
  function coef(type, f, q, sr) {
    f = Math.max(20, Math.min(sr * 0.45, f));
    const w = (TAU * f) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }                       // bp
    const a0 = 1 + al;
    return [b0 / a0, b1 / a0, b2 / a0, (-2 * c) / a0, (1 - al) / a0];
  }
  // filtro com frequência que varia no tempo: fn(i)->Hz
  function filt(x, type, fn, q, sr) {
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, c = coef(type, typeof fn === 'function' ? fn(0) : fn, q, sr);
    for (let i = 0; i < x.length; i++) {
      if (typeof fn === 'function' && (i & 31) === 0) c = coef(type, fn(i), q, sr);
      const o = c[0] * x[i] + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = o; y[i] = o;
    }
    return y;
  }
  S.filter = (x, type, f, q = 0.707, sr = S.SR) => filt(x, type, f, q, sr);

  function noise(n, rnd) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1; return x; }
  function norm(x, peak = 0.9) { let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; }
  function mixInto(dst, src, at = 0, g = 1) { for (let i = 0; i < src.length && at + i < dst.length; i++) if (at + i >= 0) dst[at + i] += src[i] * g; return dst; }

  // ---------- reverb (Schroeder) ----------
  S.reverb = function (x, sr, mix = 0.25, size = 1) {
    const sc = (sr / 44100) * size, out = new Float32Array(x.length);
    const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ d: Math.floor(d * sc), b: new Float32Array(Math.floor(d * sc)), i: 0, lp: 0 }));
    const aps = [225, 556].map((d) => ({ d: Math.floor(d * sc), b: new Float32Array(Math.floor(d * sc)), i: 0 }));
    for (let n = 0; n < x.length; n++) {
      let s = 0;
      for (const c of combs) { const y = c.b[c.i]; c.lp = y * 0.7 + c.lp * 0.3; c.b[c.i] = x[n] * 0.2 + c.lp * 0.82; c.i = (c.i + 1) % c.d; s += y; }
      s /= combs.length;
      for (const a of aps) { const y = a.b[a.i]; const o = -s + y; a.b[a.i] = s + y * 0.5; a.i = (a.i + 1) % a.d; s = o; }
      out[n] = x[n] * (1 - mix) + s * mix * 3;
    }
    return out;
  };

  // ---------- efeitos ----------
  const V = {};
  V.click = (sr, o) => { const x = buf(sr, 0.06), r = rngF(o.seed || 1); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = Math.sin(TAU * 1800 * t) * exp(t, 110) * 0.7 + (r() * 2 - 1) * exp(t, 300) * 0.3; } return x; };
  V.tick = (sr, o) => { const x = buf(sr, 0.05), r = rngF(o.seed || 2); const n = filt(noise(x.length, r), 'bp', 3200, 1.2, sr); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = n[i] * exp(t, 160) * 1.4 + Math.sin(TAU * 1250 * t) * exp(t, 220) * 0.35; } return x; };
  V.key = (sr, o) => V.tick(sr, { seed: (o.seed || 3) + 7 });
  V.pop = (sr) => { const x = buf(sr, 0.14); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 380 + 900 * exp(t, 38); ph += (TAU * f) / sr; x[i] = Math.sin(ph) * exp(t, 30) * 0.9; } return x; };
  V.thump = (sr) => { const x = buf(sr, 0.55); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 38 + 90 * exp(t, 28); ph += (TAU * f) / sr; x[i] = Math.sin(ph) * exp(t, 7) + (i < 400 ? 0.4 * (1 - i / 400) : 0); } return x; };
  V.stamp = (sr, o) => { const a = V.thump(sr), b = V.click(sr, o); return mixInto(a, b, 0, 0.8); };
  V.hit = (sr, o) => { const dur = 1.1, x = buf(sr, dur), r = rngF(o.seed || 5); const n = filt(noise(x.length, r), 'lp', 2200, 0.7, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 45 + 160 * exp(t, 20); ph += (TAU * f) / sr; x[i] = Math.sin(ph) * exp(t, 4.5) * 1.1 + n[i] * exp(t, 9) * 0.8; } return S.reverb(x, sr, 0.18); };
  V.boom = (sr, o) => { const dur = 2.8, x = buf(sr, dur), r = rngF(o.seed || 6); const n = filt(noise(x.length, r), 'lp', 260, 0.8, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 30 + 60 * exp(t, 9); ph += (TAU * f) / sr; x[i] = Math.sin(ph) * exp(t, 1.7) * 1.2 + n[i] * exp(t, 2.2) * 2.2 + (t < 0.02 ? (r() * 2 - 1) * 0.8 : 0); } return S.reverb(x, sr, 0.3, 1.4); };
  V.sub = (sr, o) => { const dur = o.dur || 1.5, x = buf(sr, dur); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = Math.sin(TAU * (o.f || 45) * t) * Math.min(1, t * 12) * exp(t, 2.4); } return x; };
  V.whoosh = (sr, o) => { const dur = o.dur || 0.55, x = buf(sr, dur), r = rngF(o.seed || 8), f0 = o.f0 || 300, f1 = o.f1 || 4200; const n = noise(x.length, r); const y = filt(n, 'bp', (i) => f0 * Math.pow(f1 / f0, i / x.length), 1.1, sr); for (let i = 0; i < y.length; i++) { const p = i / y.length; y[i] *= Math.sin(Math.PI * Math.pow(p, 0.7)) * 2.4; } return y; };
  V.swish = (sr, o) => V.whoosh(sr, { dur: 0.22, f0: 900, f1: 6500, seed: (o.seed || 9) });
  V.ding = (sr, o) => { const f = o.f || 1320, dur = o.dur || 1.1, x = buf(sr, dur); const P = [[1, 1, 5], [2.76, 0.4, 8], [5.4, 0.2, 14]]; for (let i = 0; i < x.length; i++) { const t = i / sr; let s = 0; for (const [m, g, k] of P) s += Math.sin(TAU * f * m * t) * g * exp(t, k); x[i] = s * 0.5 * Math.min(1, t * 400); } return x; };
  V.bell = (sr, o) => V.ding(sr, { f: o.f || 660, dur: 2.2 });
  V.chime = (sr, o) => { const x = buf(sr, 1.6), f = o.f || 880; [0, 4, 7, 12].forEach((s, i) => mixInto(x, V.ding(sr, { f: f * Math.pow(2, s / 12), dur: 1 }), Math.floor(i * 0.07 * sr), 0.7)); return x; };
  V.sparkle = (sr, o) => { const x = buf(sr, 0.9), r = rngF(o.seed || 11); for (let k = 0; k < 14; k++) { const at = r() * 0.55, f = 2200 + r() * 4200, d = 0.06 + r() * 0.1; const ns = Math.floor(d * sr); for (let i = 0; i < ns; i++) { const idx = Math.floor(at * sr) + i; if (idx < x.length) x[idx] += Math.sin(TAU * f * (i / sr)) * exp(i / sr, 38) * 0.25; } } return x; };
  V.riser = (sr, o) => { const dur = o.dur || 2, x = buf(sr, dur), r = rngF(o.seed || 12); const n = filt(noise(x.length, r), 'bp', (i) => 250 * Math.pow(18, i / x.length), 1.4, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const p = i / x.length; ph += (TAU * (110 * Math.pow(8, p))) / sr; x[i] = (n[i] * 2.2 + Math.sin(ph) * 0.25 + (((ph / TAU) % 1) * 2 - 1) * 0.12) * Math.pow(p, 2.2); } return x; };
  V.drop = (sr, o) => { const dur = o.dur || 0.9, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 40 + 600 * exp(t, 5); ph += (TAU * f) / sr; x[i] = Math.sin(ph) * exp(t, 3); } return x; };
  V.zap = (sr, o) => { const x = buf(sr, 0.35); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 90 + 2400 * exp(t, 22); ph += (TAU * f) / sr; x[i] = ((ph / TAU) % 1 * 2 - 1) * exp(t, 11) * 0.6; } return filt(x, 'lp', 5000, 0.7, sr); };
  V.glitch = (sr, o) => { const x = buf(sr, 0.25), r = rngF(o.seed || 14); let hold = 0, v = 0; for (let i = 0; i < x.length; i++) { if (i % 40 === 0 && r() > 0.4) { hold = Math.floor(r() * 4) * 40; v = (r() * 2 - 1); } x[i] = Math.round(v * 6) / 6 * (i % 7 < 4 ? 1 : 0.4) * exp(i / sr, 5); } return x; };
  V.splash = (sr, o) => { const x = buf(sr, 1.0), r = rngF(o.seed || 15); const n = filt(noise(x.length, r), 'lp', (i) => 5000 * exp(i / sr, 3) + 500, 0.7, sr); for (let i = 0; i < x.length; i++) n[i] *= exp(i / sr, 4.5) * (1 - exp(i / sr, 260)); return n; };
  V.thunder = (sr, o) => { const dur = o.dur || 3.4, x = buf(sr, dur), r = rngF(o.seed || 16); const n = filt(noise(x.length, r), 'lp', 240, 0.8, sr); for (let i = 0; i < x.length; i++) { const t = i / sr, crack = t < 0.15 ? (r() * 2 - 1) * exp(t, 20) : 0, roll = 0.6 + 0.4 * Math.sin(t * 9 + Math.sin(t * 3) * 2); x[i] = crack * 0.9 + n[i] * 2.6 * exp(t, 1.1) * roll * Math.min(1, t * 20); } return S.reverb(x, sr, 0.25, 1.6); };
  V.creak = (sr, o) => { const dur = o.dur || 1.2, x = buf(sr, dur), r = rngF(o.seed || 17); let ph = 0; const jit = []; for (let i = 0; i < 40; i++) jit.push(r()); for (let i = 0; i < x.length; i++) { const t = i / sr, f = 140 + t * 90 + Math.sin(t * 31) * 8 + jit[Math.floor(t * 30) % 40] * 20; ph += (TAU * f) / sr; x[i] = (((ph / TAU) % 1) * 2 - 1) * Math.sin(Math.PI * t / dur) * 0.5; } return filt(x, 'bp', (i) => 650 + 500 * Math.sin(i / sr * 5), 3, sr); };
  V.whale = (sr, o) => { const dur = o.dur || 4.5, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, p = t / dur, f = 170 + 130 * Math.sin(Math.PI * Math.pow(p, 0.8)) + 25 * Math.sin(t * 6) * p; ph += (TAU * f) / sr; const env = Math.sin(Math.PI * p) ** 1.4; x[i] = (Math.sin(ph) + 0.5 * Math.sin(2 * ph + 0.4) + 0.22 * Math.sin(3 * ph)) * env * 0.5; } return S.reverb(x, sr, 0.45, 1.8); };
  V.charge = (sr, o) => { const dur = o.dur || 2.2, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const p = i / x.length, f = 300 * Math.pow(12, p); ph += (TAU * f) / sr; x[i] = (Math.sin(ph) + 0.4 * Math.sin(ph * 2.01)) * Math.pow(p, 1.5) * 0.45; } return x; };
  V.paper = (sr, o) => { const x = buf(sr, 0.3), r = rngF(o.seed || 19); const n = filt(noise(x.length, r), 'bp', 4200, 0.7, sr); for (let i = 0; i < x.length; i++) n[i] *= (0.5 + 0.5 * Math.sin(i / sr * 90)) * exp(i / sr, 9); return n; };
  V.heartbeat = (sr, o) => { const dur = o.dur || 0.72, x = buf(sr, dur); const hitAt = (t0, f0, amp) => { const n = Math.floor(0.28 * sr), at = Math.floor(t0 * sr); let ph = 0; for (let i = 0; i < n && at + i < x.length; i++) { const t = i / sr, f = f0 * exp(t, 9) + 34; ph += (TAU * f) / sr; x[at + i] += Math.sin(ph) * Math.min(1, t * 80) * exp(t, 12) * amp; } }; hitAt(0, 88, 1.0); hitAt(0.19, 72, 0.72); return x; };
  V.bassDrop = (sr, o) => { const dur = o.dur || 1.6, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = 26 + 86 * exp(t, 7.5); ph += (TAU * f) / sr; x[i] = (Math.sin(ph) + 0.25 * Math.sin(ph * 2)) * Math.min(1, t * 140) * exp(t, 2.0); } return x; };
  V.alarm = (sr, o) => { const dur = o.dur || 0.42, x = buf(sr, dur); const beep = (t0, f) => { const at = Math.floor(t0 * sr), n = Math.floor(0.11 * sr); for (let i = 0; i < n && at + i < x.length; i++) { const t = i / sr; x[at + i] += (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2 * t)) * adsr(t, 0.11, 0.008, 0.025) * 0.45; } }; beep(0, o.f || 1760); beep(0.16, (o.f || 1760) * 1.18); return x; };
  V.crunch = (sr, o) => { const dur = o.dur || 0.38, x = buf(sr, dur), r = rngF(o.seed || 23); const n = filt(noise(x.length, r), 'bp', 950, 0.9, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, snap = (i % 97 < 12) ? 1.5 : 0.65; ph += (TAU * (75 + 140 * exp(t, 18))) / sr; x[i] = (n[i] * snap * 1.6 + Math.sin(ph) * 0.5) * exp(t, 9.5); } return x; };
  V.rewind = (sr, o) => { const dur = o.dur || 0.34, x = buf(sr, dur), r = rngF(o.seed || 29); const n = filt(noise(x.length, r), 'bp', (i) => 4200 * Math.pow(0.18, i / x.length), 1.3, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const p = i / x.length, f = 1400 * Math.pow(0.15, p); ph += (TAU * f) / sr; x[i] = (n[i] * 1.8 + Math.sin(ph) * 0.35) * Math.sin(Math.PI * p); } return x; };
  // ---------- efeitos táteis satisfatórios V17 ----------
  V.can_open = (sr, o) => { const dur = o.dur || 0.58, x = buf(sr, dur), r = rngF(o.seed || 31); const hiss = filt(noise(x.length, r), 'bp', (i) => 6800 * Math.exp(-(i / sr) * 2.2) + 2200, 1.05, sr); for (let i = 0; i < x.length; i++) { const t = i / sr; const snap = t < 0.045 ? (Math.sin(TAU * 2850 * t) * 0.55 + Math.sin(TAU * 4320 * t) * 0.35) * exp(t, 95) : 0; const pop2 = (t > 0.035 && t < 0.095) ? Math.sin(TAU * 1650 * (t - 0.035)) * exp(t - 0.035, 75) * 0.45 : 0; const fizzEnv = t > 0.045 ? Math.min(1, (t - 0.045) * 60) * exp(t - 0.045, 7.2) : 0; x[i] = snap + pop2 + hiss[i] * fizzEnv * 1.85; } return x; };
  V.gulp = (sr, o) => { const dur = o.dur || 0.36, x = buf(sr, dur); const note = (t0, f0, f1, gd) => { const at = Math.floor(t0 * sr), n = Math.floor(gd * sr); let ph = 0; for (let i = 0; i < n && at + i < x.length; i++) { const t = i / sr, p = t / gd, f = f0 + (f1 - f0) * (p * p); ph += (TAU * f) / sr; x[at + i] += Math.sin(ph) * Math.sin(Math.PI * p) * 0.8; } }; note(0.0, 210, 440, 0.11); note(0.11, 250, 560, 0.13); note(0.24, 340, 690, 0.10); return x; };
  V.fizz = (sr, o) => { const dur = o.dur || 0.85, x = buf(sr, dur), r = rngF(o.seed || 37); const n = filt(noise(x.length, r), 'hp', 4800, 0.9, sr); for (let i = 0; i < x.length; i++) { const t = i / sr; const crack = r() > 0.992 ? (r() * 2 - 1) * 0.9 : 0; x[i] = (n[i] * 0.6 + crack) * Math.min(1, t * 25) * exp(t, 2.2); } return x; };
  V.bubble_pop = (sr, o) => { const f0 = o.f || 523.25, dur = o.dur || 0.15, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, f = f0 * (0.65 + 0.85 * (1 - exp(t, 28))); ph += (TAU * f) / sr; x[i] = (Math.sin(ph) + 0.25 * Math.sin(ph * 2)) * exp(t, 24) * Math.min(1, t * 260); } return x; };
  V.count_tick = (sr, o) => { const f0 = o.f || 1680, dur = o.dur || 0.055, x = buf(sr, dur), r = rngF(o.seed || 41); const n = filt(noise(x.length, r), 'bp', f0 * 1.4, 2.2, sr); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = (Math.sin(TAU * f0 * t) * 0.55 + Math.sin(TAU * f0 * 2.1 * t) * 0.22 + n[i] * 0.9) * exp(t, 125); } return x; };
  V.smear_zip = (sr, o) => { const dur = o.dur || 0.22, x = buf(sr, dur), r = rngF(o.seed || 43); const n = filt(noise(x.length, r), 'bp', (i) => 1100 + 4800 * (i / x.length), 1.4, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const p = i / x.length; ph += (TAU * (240 + 1350 * p * p)) / sr; x[i] = (n[i] * 1.6 + Math.sin(ph) * 0.35) * Math.sin(Math.PI * p); } return x; };
  V.zoom_tunnel = (sr, o) => { const dur = o.dur || 0.42, x = buf(sr, dur), r = rngF(o.seed || 47); const n = filt(noise(x.length, r), 'bp', (i) => 380 * Math.pow(11, i / x.length), 1.2, sr); let ph = 0; for (let i = 0; i < x.length; i++) { const p = i / x.length; ph += (TAU * (65 + 420 * p * p)) / sr; x[i] = (n[i] * 1.9 + Math.sin(ph) * 0.45) * Math.pow(Math.sin(Math.PI * Math.pow(p, 0.7)), 1.2); } return S.reverb(x, sr, 0.16); };
  V.plug_snap = (sr, o) => { const dur = o.dur || 0.22, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; ph += (TAU * (90 + 360 * exp(t, 45))) / sr; const th = Math.sin(ph) * exp(t, 24) * 0.85; const pin = t > 0.02 ? (Math.sin(TAU * (o.f || 1320) * (t - 0.02)) * exp(t - 0.02, 16) * 0.42) : 0; x[i] = th + pin; } return x; };
  V.ecg_beep = (sr, o) => { const f0 = o.f || 1046.5, dur = o.dur || 0.14, x = buf(sr, dur); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = (Math.sin(TAU * f0 * t) + 0.15 * Math.sin(TAU * f0 * 2 * t)) * adsr(t, dur, 0.006, 0.03) * 0.55; } return x; };
  V.power_down = (sr, o) => { const dur = o.dur || 0.68, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, p = t / dur, f = 520 * Math.pow(0.10, p); ph += (TAU * f) / sr; x[i] = (Math.sin(ph) + 0.35 * Math.sin(ph * 2)) * (1 - p * 0.75) * Math.min(1, t * 60); } return x; };
  V.sub_drop_bed = (sr, o) => { const dur = o.dur || 0.48, f0 = o.freq || 56, f1 = o.endFreq || 34, x = buf(sr, dur); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr, p = t / dur, f = f0 + (f1 - f0) * Math.pow(p, 0.55); ph += (TAU * f) / sr; const env = Math.min(1, t * 45) * Math.exp(-2.2 * p); x[i] = (Math.sin(ph) * 0.85 + Math.sin(ph * 2) * 0.18) * env; } return x; };
  // ---------- efeitos Long-Form Studio V2 (Timing Cômico & Crise Marcha 3) ----------
  V.record_scratch = (sr, o) => {
    const dur = o.dur || 0.36, x = buf(sr, dur), r = rngF(o.seed || 59);
    const n = filt(noise(x.length, r), 'bp', (i) => 2600 * Math.pow(0.28, i / x.length) + 420, 1.8, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const p = i / x.length;
      const chirp = p < 0.28 ? (620 + 1450 * (p / 0.28)) : (2070 * Math.pow(0.09, (p - 0.28) / 0.72));
      ph += (TAU * chirp) / sr;
      const wobble = 0.65 + 0.35 * Math.sin(p * 42);
      const env = Math.min(1, p * 22) * (1 - Math.pow(p, 2.4));
      x[i] = ((((ph / TAU) % 1) * 2 - 1) * 0.52 + n[i] * 1.45) * wobble * env;
    }
    return x;
  };
  V.tinnitus = (sr, o) => {
    const dur = o.dur || 1.8, f0 = o.f || 3920, x = buf(sr, dur);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const env = Math.sin(Math.PI * Math.pow(p, 0.72)) * (0.85 + 0.15 * Math.sin(TAU * 4.2 * t));
      x[i] = (Math.sin(TAU * f0 * t) * 0.72 + Math.sin(TAU * (f0 * 1.004) * t) * 0.28) * env;
    }
    return x;
  };
  V.clock_tension = (sr, o) => {
    const dur = o.dur || 0.48, x = buf(sr, dur), r = rngF(o.seed || 67);
    const hit = (t0, f, amp) => {
      const at = Math.floor(t0 * sr), n = Math.floor(0.06 * sr);
      const ns = filt(noise(n, r), 'bp', f * 1.6, 2.4, sr);
      for (let i = 0; i < n && at + i < x.length; i++) {
        const t = i / sr;
        x[at + i] += (Math.sin(TAU * f * t) * 0.6 + ns[i] * 0.9) * exp(t, 130) * amp;
      }
    };
    hit(0.0, 1520, 1.0);
    hit(dur * 0.5, 1180, 0.78);
    return x;
  };
  // ---------- efeitos 2.5D Cinema & Foley Tátil ----------
  V.cabin_ding = (sr, o) => {
    const dur = o.dur || 1.25, x = buf(sr, dur);
    const tone = (t0, f, amp) => {
      const at = Math.floor(t0 * sr), n = Math.floor(0.75 * sr);
      for (let i = 0; i < n && at + i < x.length; i++) {
        const t = i / sr;
        const s = Math.sin(TAU * f * t) * 0.72 + Math.sin(TAU * f * 2.0 * t) * 0.22 * exp(t, 6.5) + Math.sin(TAU * f * 3.01 * t) * 0.08 * exp(t, 12);
        x[at + i] += s * Math.min(1, t * 280) * exp(t, 4.2) * amp;
      }
    };
    tone(0.00, o.f1 || 783.99, 0.95); // G5
    tone(0.32, o.f2 || 622.25, 0.90); // Eb5 (clássico DING-DONG de avião!)
    return S.reverb(x, sr, 0.22, 0.85);
  };
  V.bottle_crush = (sr, o) => {
    const dur = o.dur || 0.72, x = buf(sr, dur), r = rngF(o.seed || 73);
    const snaps = [0.00, 0.09, 0.17, 0.26, 0.39, 0.50];
    for (let k = 0; k < snaps.length; k++) {
      const at = Math.floor(snaps[k] * sr), n = Math.floor(0.095 * sr);
      const bn = filt(noise(n, r), 'bp', 2400 + k * 420, 1.6, sr);
      const hollow = filt(noise(n, r), 'bp', 480 + k * 70, 3.2, sr);
      const amp = k === 2 || k === 4 ? 1.15 : 0.78;
      for (let i = 0; i < n && at + i < x.length; i++) {
        const t = i / sr;
        x[at + i] += (bn[i] * 1.9 + hollow[i] * 1.1 + Math.sin(TAU * (310 + k * 45) * t) * 0.22) * exp(t, 38) * amp;
      }
    }
    return x;
  };
  V.elephant_stomp = (sr, o) => {
    const dur = o.dur || 0.75, x = buf(sr, dur), r = rngF(o.seed || 79);
    const n = filt(noise(x.length, r), 'lp', 220, 0.9, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, f = 32 + 95 * exp(t, 16);
      ph += (TAU * f) / sr;
      x[i] = (Math.sin(ph) * 1.15 + Math.sin(ph * 2) * 0.22) * exp(t, 5.2) + n[i] * exp(t, 6.5) * 1.65;
    }
    return S.reverb(x, sr, 0.22, 1.1);
  };
  V.inhale_gasp = (sr, o) => {
    const dur = o.dur || 0.42, x = buf(sr, dur), r = rngF(o.seed || 83);
    const n = filt(noise(x.length, r), 'bp', (i) => 750 + 2600 * (i / x.length), 1.5, sr);
    for (let i = 0; i < x.length; i++) {
      const p = i / x.length;
      const env = Math.sin(Math.PI * Math.pow(p, 0.75)) * (0.4 + 0.6 * p);
      x[i] = n[i] * env * 2.2;
    }
    return x;
  };
  V.cheek_inflate = (sr, o) => {
    const dur = o.dur || 1.9, x = buf(sr, dur), r = rngF(o.seed || 89);
    const hiss = filt(noise(x.length, r), 'bp', (i) => 2200 + 3600 * (i / x.length), 2.4, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = 190 + 520 * Math.pow(p, 1.4) + Math.sin(t * 28) * 14 * p;
      ph += (TAU * f) / sr;
      const creak = (Math.sin(ph) * 0.35 + Math.sin(ph * 1.98) * 0.16) * (0.5 + 0.5 * Math.sin(t * 16));
      x[i] = (creak + hiss[i] * 1.55 * p) * Math.pow(p, 0.8) * Math.min(1, (1 - p) * 18);
    }
    return x;
  };
  V.ear_pop = (sr, o) => {
    const dur = o.dur || 0.42, x = buf(sr, dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      const f = 155 + 780 * (1 - exp(t, 42)) * exp(t, 8);
      ph += (TAU * f) / sr;
      const thwop = Math.sin(ph) * exp(t, 22) * Math.min(1, t * 320) * 1.0;
      const shine = t > 0.03 ? (Math.sin(TAU * 1568 * (t - 0.03)) * 0.28 + Math.sin(TAU * 2349 * (t - 0.03)) * 0.16) * exp(t - 0.03, 9.5) : 0;
      x[i] = thwop + shine;
    }
    return S.reverb(x, sr, 0.18, 0.7);
  };
  V.gum_pop = (sr, o) => {
    const dur = o.dur || 0.18, x = buf(sr, dur), r = rngF(o.seed || 97);
    const snap = filt(noise(x.length, r), 'bp', 3400, 1.8, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, f = 460 + 1120 * (1 - exp(t, 52));
      ph += (TAU * f) / sr;
      x[i] = Math.sin(ph) * exp(t, 34) * 0.85 + snap[i] * exp(t, 65) * 1.3;
    }
    return x;
  };
  V.steam_hiss = (sr, o) => {
    const dur = o.dur || 0.65, x = buf(sr, dur), r = rngF(o.seed || 101);
    const n = filt(noise(x.length, r), 'bp', 4400, 1.4, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      x[i] = (n[i] * 1.6 + Math.sin(TAU * (2950 + 450 * p) * t) * 0.14) * Math.sin(Math.PI * p);
    }
    return x;
  };
  // ---------- efeitos Cinema 2D V5 ----------
  V.bottle_twist = (sr, o) => {
    const dur = o.dur || 0.56, x = buf(sr, dur), r = rngF(o.seed || 107);
    const hiss = filt(noise(x.length, r), 'bp', (i) => 5600 * Math.exp(-(i / sr) * 3.2) + 2100, 1.2, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      const crack1 = t < 0.03 ? Math.sin(TAU * 2200 * t) * exp(t, 120) * 0.65 : 0;
      const crack2 = (t > 0.045 && t < 0.085) ? Math.sin(TAU * 2850 * (t - 0.045)) * exp(t - 0.045, 110) * 0.55 : 0;
      const psst = t > 0.055 ? Math.min(1, (t - 0.055) * 45) * exp(t - 0.055, 6.2) : 0;
      x[i] = crack1 + crack2 + hiss[i] * psst * 1.85;
    }
    return x;
  };
  V.acid_sizzle = (sr, o) => {
    const dur = o.dur || 0.92, x = buf(sr, dur), r = rngF(o.seed || 113);
    const n = filt(noise(x.length, r), 'bp', 4800, 1.1, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const bubble = (i % 137 < 8) ? (r() * 2 - 1) * 0.85 : 0;
      const mod = 0.68 + 0.32 * Math.sin(TAU * 14 * t);
      x[i] = (n[i] * 1.45 + bubble * 0.55) * Math.sin(Math.PI * p) * mod;
    }
    return x;
  };
  V.stone_clink = (sr, o) => {
    const dur = o.dur || 0.44, x = buf(sr, dur), r = rngF(o.seed || 127);
    const dry = filt(noise(x.length, r), 'bp', 2600, 2.2, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      const ring = Math.sin(TAU * 1940 * t) * 0.62 * exp(t, 18) + Math.sin(TAU * 3120 * t) * 0.35 * exp(t, 26);
      const click = dry[i] * exp(t, 75) * 1.65;
      x[i] = (ring + click) * Math.min(1, t * 400);
    }
    return S.reverb(x, sr, 0.20, 0.75);
  };
  V.fridge_open = (sr, o) => {
    const dur = o.dur || 0.52, x = buf(sr, dur), r = rngF(o.seed || 131);
    const seal = filt(noise(x.length, r), 'bp', 920, 1.4, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, f = 58 + 90 * exp(t, 24);
      ph += (TAU * f) / sr;
      const thunk = (Math.sin(ph) * 0.8 + seal[i] * 1.4) * exp(t, 18);
      const hum = t > 0.08 ? (Math.sin(TAU * 440 * (t - 0.08)) * 0.14 + Math.sin(TAU * 660 * (t - 0.08)) * 0.10) * Math.min(1, (t - 0.08) * 18) * exp(t - 0.08, 3.8) : 0;
      x[i] = thunk + hum;
    }
    return x;
  };
  // ---------- efeitos Comédia / Meme Studio V6 ----------
  V.vine_boom = (sr, o) => {
    const dur = o.dur || 1.25, x = buf(sr, dur), r = rngF(o.seed || 149);
    const body = filt(noise(x.length, r), 'lp', 210, 0.9, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      const f = 32 + 108 * exp(t, 13.5);
      ph += (TAU * f) / sr;
      const thump = (Math.sin(ph) + 0.32 * Math.tanh(Math.sin(ph * 2) * 1.6)) * Math.min(1, t * 240) * exp(t, 2.8);
      x[i] = thump * 1.15 + body[i] * exp(t, 4.8) * 1.8;
    }
    return S.reverb(x, sr, 0.24, 1.15);
  };
  V.cartoon_boing = (sr, o) => {
    const dur = o.dur || 0.62, fBase = o.f || 210, x = buf(sr, dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = fBase * (1 + 0.95 * (1 - exp(t, 16))) * (1 + 0.22 * Math.sin(TAU * 16.5 * t) * (1 - p * 0.6));
      ph += (TAU * f) / sr;
      x[i] = (Math.sin(ph) * 0.78 + Math.sin(ph * 2) * 0.24) * Math.min(1, t * 180) * exp(t, 3.8);
    }
    return x;
  };
  V.slide_whistle_up = (sr, o) => {
    const dur = o.dur || 0.42, f0 = o.f0 || 390, f1 = o.f1 || 2150, x = buf(sr, dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = f0 * Math.pow(f1 / f0, Math.pow(p, 0.85)) * (1 + 0.018 * Math.sin(TAU * 19 * t));
      ph += (TAU * f) / sr;
      x[i] = (Math.sin(ph) * 0.82 + Math.sin(ph * 2) * 0.14) * Math.sin(Math.PI * Math.pow(p, 0.65));
    }
    return x;
  };
  V.slide_whistle_down = (sr, o) => {
    const dur = o.dur || 0.48, f0 = o.f0 || 1950, f1 = o.f1 || 250, x = buf(sr, dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = f0 * Math.pow(f1 / f0, Math.pow(p, 0.9)) * (1 + 0.025 * Math.sin(TAU * 15 * t));
      ph += (TAU * f) / sr;
      x[i] = (Math.sin(ph) * 0.82 + Math.sin(ph * 2) * 0.16) * Math.sin(Math.PI * Math.pow(p, 0.65));
    }
    return x;
  };
  V.bite_squish = (sr, o) => {
    const dur = o.dur || 0.34, x = buf(sr, dur), r = rngF(o.seed || 157);
    const snap = filt(noise(x.length, r), 'bp', 1850, 1.0, sr);
    const wet = filt(noise(x.length, r), 'bp', (i) => 620 + 1800 * Math.sin((i / x.length) * Math.PI), 2.1, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      const f = 140 + 360 * exp(t, 28);
      ph += (TAU * f) / sr;
      const crunch = t < 0.08 ? snap[i] * exp(t, 34) * 2.1 : 0;
      const juice = t > 0.04 ? (wet[i] * 1.9 + Math.sin(ph) * 0.35) * exp(t - 0.04, 12) : 0;
      x[i] = crunch + juice;
    }
    return x;
  };
  V.stomach_gurgle = (sr, o) => {
    const dur = o.dur || 0.88, x = buf(sr, dur), r = rngF(o.seed || 163);
    const sub = filt(noise(x.length, r), 'lp', 340, 1.2, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const wobble = 68 + 44 * Math.sin(TAU * 7.5 * t) + 28 * Math.sin(TAU * 17.2 * t);
      ph += (TAU * wobble) / sr;
      const glug = (Math.sin(ph) * 0.65 + Math.sin(ph * 1.52) * 0.28 + sub[i] * 1.4) * (0.55 + 0.45 * Math.sin(TAU * 5.2 * t));
      x[i] = glug * Math.sin(Math.PI * p);
    }
    return x;
  };
  V.slap_thwack = (sr, o) => {
    const dur = o.dur || 0.28, x = buf(sr, dur), r = rngF(o.seed || 167);
    const whip = filt(noise(x.length, r), 'bp', 2300, 0.9, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      ph += (TAU * (120 + 520 * exp(t, 45))) / sr;
      x[i] = (whip[i] * exp(t, 26) * 2.4 + Math.sin(ph) * exp(t, 22) * 0.85) * Math.min(1, t * 480);
    }
    return S.reverb(x, sr, 0.16, 0.6);
  };
  V.sad_trombone = (sr, o) => {
    const notes = [[0, 0.24, 311.13], [0.26, 0.24, 293.66], [0.52, 0.24, 277.18], [0.78, 0.68, 261.63]];
    const dur = 1.50, x = buf(sr, dur);
    for (let k = 0; k < notes.length; k++) {
      const [t0, nd, fBase] = notes[k];
      const at = Math.floor(t0 * sr), n = Math.floor(nd * sr);
      let ph = 0;
      for (let i = 0; i < n && at + i < x.length; i++) {
        const t = i / sr, p = t / nd;
        const droop = k === 3 ? (1 - 0.11 * p + 0.024 * Math.sin(TAU * 6.5 * t)) : 1;
        ph += (TAU * fBase * droop) / sr;
        const saw = ((ph / TAU) % 1) * 2 - 1;
        const horn = (Math.sin(ph) * 0.55 + saw * 0.35 + Math.sin(ph * 2) * 0.22);
        x[at + i] += horn * adsr(t, nd, 0.025, 0.08) * 0.72;
      }
    }
    return filt(x, 'lp', 1850, 0.85, sr);
  };
  V.milk_pour = (sr, o) => {
    const dur = o.dur || 0.75, x = buf(sr, dur), r = rngF(o.seed || 173);
    const stream = filt(noise(x.length, r), 'bp', (i) => 520 + 980 * (i / x.length), 1.6, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const bubble = Math.sin(TAU * (360 + 480 * p + Math.sin(t * 42) * 90) * t) * 0.26 * (0.4 + 0.6 * Math.sin(t * 28));
      x[i] = (stream[i] * 1.45 + bubble) * Math.sin(Math.PI * p);
    }
    return x;
  };
  V.record_stop = (sr, o) => {
    const dur = o.dur || 0.42, x = buf(sr, dur), r = rngF(o.seed || 181);
    const grit = filt(noise(x.length, r), 'bp', (i) => 2200 * Math.exp(-(i / sr) * 7.5) + 180, 1.5, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = 820 * Math.pow(0.09, Math.pow(p, 0.72));
      ph += (TAU * f) / sr;
      x[i] = (Math.sin(ph) * 0.55 + Math.sin(ph * 1.97) * 0.25 + grit[i] * 1.45) * (1 - Math.pow(p, 2.2));
    }
    return x;
  };
  V.gasp_shock = (sr, o) => {
    const dur = o.dur || 0.36, x = buf(sr, dur), r = rngF(o.seed || 191);
    const air = filt(noise(x.length, r), 'bp', (i) => 1100 + 2100 * (i / x.length), 1.4, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const vocal = Math.sin(TAU * (460 + 480 * p) * t) * 0.28 + Math.sin(TAU * (1280 + 520 * p) * t) * 0.14;
      x[i] = (air[i] * 1.85 + vocal) * Math.sin(Math.PI * Math.pow(p, 0.7)) * exp(t, 2.4);
    }
    return x;
  };
  V.chinelo_fly = (sr, o) => {
    const dur = o.dur || 0.46, x = buf(sr, dur), r = rngF(o.seed || 197);
    const air = filt(noise(x.length, r), 'bp', (i) => 550 + 1800 * Math.sin((i / x.length) * Math.PI), 1.2, sr);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const spinChop = 0.42 + 0.58 * Math.abs(Math.sin(TAU * 13.5 * t));
      const hum = Math.sin(TAU * (185 + 240 * Math.sin(Math.PI * p)) * t) * 0.34;
      x[i] = (air[i] * 1.9 + hum) * spinChop * Math.sin(Math.PI * p);
    }
    return x;
  };
  V.brass_sting = (sr, o) => {
    const notes = [[0, 0.13, 392.0], [0.14, 0.38, 523.25]];
    const dur = 0.56, x = buf(sr, dur);
    for (const [t0, nd, f0] of notes) {
      const at = Math.floor(t0 * sr), n = Math.floor(nd * sr);
      for (let i = 0; i < n && at + i < x.length; i++) {
        const t = i / sr;
        const p = TAU * f0 * t;
        const horn = Math.sin(p) * 0.55 + Math.sin(p * 2) * 0.32 + Math.sin(p * 3) * 0.18 + ((((f0 * t) % 1) * 2 - 1) * 0.22);
        x[at + i] += horn * adsr(t, nd, 0.015, 0.08);
      }
    }
    return S.reverb(filt(x, 'lp', 2800, 0.85, sr), sr, 0.20, 0.7);
  };
  V.ding_idea = (sr, o) => {
    const dur = o.dur || 0.75, f = o.f || 1318.5, x = buf(sr, dur);
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      x[i] = (Math.sin(TAU * f * t) * exp(t, 4.5) + Math.sin(TAU * f * 2 * t) * 0.36 * exp(t, 7.5) + Math.sin(TAU * f * 3.01 * t) * 0.18 * exp(t, 12)) * Math.min(1, t * 400);
    }
    return S.reverb(x, sr, 0.26, 0.9);
  };
  V.cartoon_slip = (sr, o) => {
    const dur = o.dur || 0.44, x = buf(sr, dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = p < 0.75 ? (420 + 1850 * Math.pow(p / 0.75, 1.3)) : 95 * Math.exp(-(t - dur * 0.75) * 18);
      ph += (TAU * f) / sr;
      const thud = p >= 0.74 ? Math.sin(TAU * 75 * (t - dur * 0.74)) * exp(t - dur * 0.74, 18) * 1.1 : 0;
      x[i] = Math.sin(ph) * 0.72 * Math.sin(Math.PI * p) + thud;
    }
    return x;
  };
  V.sweat_drip = (sr, o) => {
    const dur = o.dur || 0.19, x = buf(sr, dur);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr, p = t / dur;
      const f = 680 + 1150 * Math.pow(p, 1.45);
      ph += (TAU * f) / sr;
      x[i] = Math.sin(ph) * Math.sin(Math.PI * p) * exp(t, 8);
    }
    return S.reverb(x, sr, 0.25, 0.7);
  };
  V.chomp = (sr, o) => {
    const dur = o.dur || 0.18, x = buf(sr, dur), r = rngF(o.seed || 211);
    const snap = filt(noise(x.length, r), 'bp', 2400, 1.2, sr);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / sr;
      ph += (TAU * (260 + 480 * exp(t, 42))) / sr;
      x[i] = (snap[i] * 2.1 + Math.sin(ph) * 0.85) * exp(t, 28) * Math.min(1, t * 480);
    }
    return x;
  };
  S.voices = V;
  // Ambiência procedural (foleyLoop em -24dB): zero dependência de arquivos externos
  S.ambience = {
    room_night(sr, dur, seed = 11) {
      const x = buf(sr, dur);
      let lp = 0, s = (seed * 9301 + 49297) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp += 0.035 * (w - lp);
        const t = i / sr;
        x[i] = lp * 0.35 + Math.sin(TAU * 60 * t) * 0.04 + Math.sin(TAU * 120 * t) * 0.018;
      }
      return x;
    },
    bathroom_steam(sr, dur, seed = 23) {
      const x = buf(sr, dur);
      let lp = 0, hp = 0, prev = 0, s = (seed * 7919 + 1013) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp += 0.14 * (w - lp);
        hp = 0.92 * (hp + w - prev); prev = w;
        const t = i / sr, swell = 0.72 + 0.28 * Math.sin(TAU * 0.22 * t);
        x[i] = (lp * 0.55 + hp * 0.22) * swell * 0.45;
      }
      return x;
    },
    kitchen_hum(sr, dur, seed = 37) {
      const x = buf(sr, dur);
      let lp = 0, s = (seed * 4871 + 333) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp += 0.06 * (w - lp);
        const t = i / sr;
        x[i] = lp * 0.28 + Math.sin(TAU * 120 * t) * 0.11 + Math.sin(TAU * 180 * t) * 0.05;
      }
      return x;
    },
    body_pulse(sr, dur, seed = 53, bpm = 92) {
      const x = buf(sr, dur), period = 60 / Math.max(40, bpm);
      let lp = 0, s = (seed * 3571 + 919) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp += 0.05 * (w - lp);
        const t = i / sr, ph = (t % period) / period;
        const lub = ph < 0.16 ? Math.sin(TAU * 54 * (t % period)) * Math.exp(-26 * (t % period)) : 0;
        const dub = (ph >= 0.22 && ph < 0.36) ? Math.sin(TAU * 46 * (t % period)) * Math.exp(-30 * (ph - 0.22) * period) : 0;
        x[i] = lp * 0.32 + (lub + dub * 0.72) * 0.42;
      }
      return x;
    },
    neural_hum(sr, dur, seed = 71) {
      const x = buf(sr, dur);
      let lp = 0, s = (seed * 6131 + 17) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp += 0.08 * (w - lp);
        const t = i / sr;
        x[i] = lp * 0.26 + Math.sin(TAU * 140 * t) * 0.06 + Math.sin(TAU * 280 * t + Math.sin(TAU * 1.4 * t)) * 0.035;
      }
      return x;
    },
    street_air(sr, dur, seed = 89) {
      const x = buf(sr, dur);
      let lp = 0, s = (seed * 8209 + 41) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp += 0.12 * (w - lp);
        const t = i / sr, gust = 0.65 + 0.35 * Math.sin(TAU * 0.31 * t) * Math.cos(TAU * 0.17 * t);
        x[i] = lp * 0.42 * gust;
      }
      return x;
    },
    airplane_cabin(sr, dur, seed = 107) {
      const x = buf(sr, dur);
      let lp1 = 0, lp2 = 0, s = (seed * 6971 + 211) | 0;
      for (let i = 0; i < x.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const w = ((s >>> 16) / 65535 - 0.5) * 2;
        lp1 += 0.045 * (w - lp1);
        lp2 += 0.18 * (w - lp2);
        const t = i / sr;
        const swell = 0.84 + 0.16 * Math.sin(TAU * 0.25 * t);
        const turbine = Math.sin(TAU * 86 * t) * 0.09 + Math.sin(TAU * 129 * t) * 0.045;
        x[i] = (lp1 * 0.52 + lp2 * 0.16 + turbine) * swell;
      }
      return x;
    },
  };
  // volume padrão de cada efeito (depois de normalizar o pico). Cue pode multiplicar com {gain}.
  S.gains = { click: 0.45, tick: 0.4, key: 0.35, pop: 0.55, thump: 0.85, stamp: 0.8, hit: 0.95, boom: 1.0, sub: 0.7, whoosh: 0.6, swish: 0.4, ding: 0.5, bell: 0.45, chime: 0.45, sparkle: 0.35, riser: 0.6, drop: 0.7, zap: 0.5, glitch: 0.35, splash: 0.6, thunder: 0.85, creak: 0.55, whale: 0.5, charge: 0.5, paper: 0.4, heartbeat: 0.85, bassDrop: 0.95, alarm: 0.45, crunch: 0.8, rewind: 0.55, can_open: 0.82, gulp: 0.75, fizz: 0.48, bubble_pop: 0.68, count_tick: 0.58, smear_zip: 0.52, zoom_tunnel: 0.68, plug_snap: 0.72, ecg_beep: 0.46, power_down: 0.75, sub_drop_bed: 0.72, record_scratch: 0.74, tinnitus: 0.24, clock_tension: 0.52, cabin_ding: 0.66, bottle_crush: 0.80, elephant_stomp: 0.88, inhale_gasp: 0.64, cheek_inflate: 0.66, ear_pop: 0.84, gum_pop: 0.74, steam_hiss: 0.52, bottle_twist: 0.70, acid_sizzle: 0.54, stone_clink: 0.72, fridge_open: 0.68, vine_boom: 0.92, cartoon_boing: 0.76, slide_whistle_up: 0.64, slide_whistle_down: 0.64, bite_squish: 0.80, stomach_gurgle: 0.78, slap_thwack: 0.86, sad_trombone: 0.68, milk_pour: 0.70, record_stop: 0.78, gasp_shock: 0.68, chinelo_fly: 0.74, brass_sting: 0.76, ding_idea: 0.62, cartoon_slip: 0.72, sweat_drip: 0.56, chomp: 0.74 };

  // ---------- trilha ----------
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], pent: [0, 2, 4, 7, 9], phrygian: [0, 1, 3, 5, 7, 8, 10] };
  const PROG = { minor: [0, 5, 2, 6], major: [0, 4, 5, 3], dorian: [0, 3, 0, 6], pent: [0, 4, 5, 3], phrygian: [0, 1, 0, 6] };
  const deg = (sc, d) => { const n = sc.length, o = Math.floor(d / n); return sc[((d % n) + n) % n] + 12 * o; };

  const STYLES = {
    // kick, snare, hat: padrões em 16 passos (1 compasso). x = bate
    hype:          { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x.x.x.x.x.x.x.xx', arp: 1, pad: 1, pump: 0.45, swing: 0, padG: 0.5 },
    doc:           { kick: 'x.......x.......', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.....x.x.....x.', arp: 0, pluck: 1, pad: 1, pump: 0, swing: 0.1, padG: 0.4 },
    lofi:          { kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.....x...x.....', arp: 0, keys: 1, pad: 0, pump: 0, swing: 0.28, padG: 0.3 },
    playful:       { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x...x...x...x...', arp: 0, marimba: 1, pad: 0, pump: 0, swing: 0.12, padG: 0.25 },
    tension:       { kick: 'x...............', snare: '................', hat: '................', bass: 'x.x.x.x.x.x.x.x.', arp: 0, pad: 1, drone: 1, pump: 0, swing: 0, padG: 0.5, pulse: 1 },
    cinematic:     { kick: '................', snare: '................', hat: '................', bass: '................', arp: 0, pad: 1, drone: 1, brass: 1, choir: 1, timp: 1, pump: 0, swing: 0, padG: 0.55 },
    // Arco Musical de 3 Marchas (Long-Form Studio V2):
    gear1_curious: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x...x.x.x...x...', arp: 0, pluck: 1, marimba: 1, pad: 1, pump: 0, swing: 0.14, padG: 0.28 },
    gear2_tension: { kick: 'x...x...x...x...', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.x.x.x.x.x.x.x.', arp: 1, pad: 1, drone: 0, pump: 0.22, swing: 0, padG: 0.42, pulse: 1 },
    gear3_crisis:  { kick: 'x.......x.......', snare: '................', hat: '....x.......x...', bass: 'x...............', arp: 0, pad: 1, drone: 1, timp: 1, pump: 0, swing: 0, padG: 0.48, pulse: 1 },
    comedy_bounce: { kick: 'x.....x.x.......', snare: '....x.......x..x', hat: '..x...x...x...x.', bass: 'x..xx..xx..xx..x', pizz: 1, marimba: 1, perc: 1, fills: 1, pad: 0, pump: 0.16, swing: 0.18, padG: 0.20 },
    sneaky_tiptoe: { kick: 'x.......x.......', snare: '........x.......', hat: '....x.......x...', bass: 'x...x...x...x...', pizz: 1, perc: 1, fills: 1, pad: 0, pump: 0, swing: 0.22, padG: 0.15 },
    chaos_chase:   { kick: 'x...x...x...x...', snare: '..x...x...x...xx', hat: 'xxxxxxxxxxxxxxxx', bass: 'x.x.x.x.x.x.x.xx', arp: 1, marimba: 1, perc: 1, fills: 1, pad: 0, pump: 0.28, swing: 0.05, padG: 0.20 },
  };
  S.styles = Object.keys(STYLES);

  function adsr(t, dur, a, r) { return Math.min(1, t / a) * (t > dur - r ? Math.max(0, (dur - t) / r) : 1); }
  function addNote(L, at, f, dur, kind, g, sr, pan, rnd) {
    const n = Math.floor(dur * sr);
    for (let i = 0; i < n; i++) {
      const idx = at + i; if (idx >= L.length) break;
      const t = i / sr; let s = 0, env = 1;
      switch (kind) {
        case 'sine': env = adsr(t, dur, 0.01, 0.06); s = Math.sin(TAU * f * t); break;
        case 'pluck': env = exp(t, 7); s = Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t) * exp(t, 12) + 0.2 * Math.sin(TAU * 3 * f * t) * exp(t, 20); break;
        case 'pizz': env = exp(t, 14.5) * Math.min(1, t * 240); s = Math.sin(TAU * f * t) * 0.72 + Math.sin(TAU * 2 * f * t) * 0.36 * exp(t, 22) + Math.sin(TAU * 3 * f * t) * 0.15 * exp(t, 34); break;
        case 'marimba': env = exp(t, 10); s = Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 4 * f * t) * exp(t, 30); break;
        case 'keys': env = exp(t, 3.4) * Math.min(1, t * 120); s = Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * 2 * f * t + 0.3) * exp(t, 6) + 0.12 * Math.sin(TAU * 4 * f * t); break;
        case 'pad': { env = adsr(t, dur, Math.min(0.5, dur * 0.4), Math.min(0.6, dur * 0.4)); const d = 1.003; s = (((f * t) % 1) * 2 - 1) * 0.35 + (((f * d * t) % 1) * 2 - 1) * 0.35 + Math.sin(TAU * f * 0.5 * t) * 0.4; break; }
        case 'brass': { env = adsr(t, dur, Math.min(0.9, dur * 0.5), 0.5); const vib = 1 + Math.sin(t * 5.5) * 0.004 * Math.min(1, t); const ph = f * vib * t; s = (((ph % 1) * 2 - 1) + 0.5 * Math.sin(TAU * ph * 2)) * 0.5; break; }
        case 'choir': { env = adsr(t, dur, Math.min(1.2, dur * 0.5), 0.8); const vib = 1 + Math.sin(t * 5 + f) * 0.006; const ph = TAU * f * vib * t; s = Math.sin(ph) + 0.6 * Math.sin(2 * ph) * (0.6 + 0.4 * Math.sin(t * 0.7)) + 0.4 * Math.sin(3 * ph) + 0.15 * Math.sin(5 * ph); break; }
        case 'bass': env = adsr(t, dur, 0.008, 0.05); s = Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t) * exp(t, 4); break;
        case 'drone': env = adsr(t, dur, 1.5, 1.5); s = Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.005 * t) + 0.25 * Math.sin(TAU * 2 * f * t); break;
      }
      L[idx] += s * env * g;
    }
  }
  function drum(L, at, kind, sr, g, rnd) {
    let d;
    if (kind === 'kick') { d = buf(sr, 0.3); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = 45 + 110 * exp(t, 30); ph += (TAU * f) / sr; d[i] = Math.sin(ph) * exp(t, 11); } }
    else if (kind === 'snare') { d = buf(sr, 0.22); const n = filt(noise(d.length, rnd), 'bp', 2400, 0.8, sr); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = n[i] * exp(t, 20) * 1.2 + Math.sin(TAU * 190 * t) * exp(t, 25) * 0.5; } }
    else if (kind === 'hat') { d = buf(sr, 0.06); const n = filt(noise(d.length, rnd), 'hp', 7000, 0.7, sr); for (let i = 0; i < d.length; i++) d[i] = n[i] * exp(i / sr, 70) * 0.7; }
    else if (kind === 'wood') { d = buf(sr, 0.08); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.sin(TAU * 920 * t) * 0.75 + Math.sin(TAU * 1420 * t) * 0.28) * exp(t, 48); } }
    else if (kind === 'timp') { d = buf(sr, 2.2); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = 62 + 40 * exp(t, 12); ph += (TAU * f) / sr; d[i] = (Math.sin(ph) + 0.4 * Math.sin(ph * 1.5)) * exp(t, 2.2); } }
    mixInto(L, d, at, g);
  }

  S.music = function (o = {}) {
    const sr = o.sr || S.SR, bpm = o.bpm || 120, bars = o.bars || 8, style = STYLES[o.style || 'hype'] || STYLES.hype;
    const rnd = rngF(o.seed || 1), rootN = (NOTE[o.root || 'A'] || 9) + 48;
    const scName = o.scale || (['hype', 'cinematic', 'tension', 'gear2_tension', 'gear3_crisis', 'sneaky_tiptoe'].includes(o.style) ? 'minor' : (o.style === 'gear1_curious' ? 'dorian' : 'major'));
    const sc = SCALES[scName] || SCALES.minor, prog = PROG[scName] || PROG.minor;
    const stepS = 60 / bpm / 4, stepN = Math.floor(stepS * sr), totalN = Math.floor(bars * 16 * stepS * sr);
    const mk = () => new Float32Array(totalN);
    const dr = mk(), bs = mk(), pd = mk(), ld = mk(), pdR = mk();
    const barN = stepN * 16;
    for (let b = 0; b < bars; b++) {
      const cd = prog[b % prog.length] + (o.shift || 0);
      const chord = [0, 2, 4].map((k) => rootN + deg(sc, cd + k));
      const bassM = rootN - 24 + deg(sc, cd);
      const t0 = b * barN;
      const isFillBar = !!style.fills && (b % 4 === 3);
      // pad / acordes
      if (style.pad) chord.forEach((m, k) => { addNote(pd, t0, mtof(m), barN / sr * 1.02, 'pad', 0.11 * style.padG, sr, 0, rnd); addNote(pdR, t0 + Math.floor(0.012 * sr), mtof(m + (k ? 0 : 0.06)), barN / sr * 1.02, 'pad', 0.11 * style.padG, sr, 0, rnd); });
      if (style.drone) addNote(bs, t0, mtof(bassM - 12), barN / sr * 1.02, 'drone', 0.32, sr, 0, rnd);
      if (style.brass && b % 2 === 0) chord.forEach((m) => addNote(ld, t0, mtof(m - 12), barN / sr * 2, 'brass', 0.07, sr, 0, rnd));
      if (style.choir) chord.forEach((m) => addNote(ld, t0, mtof(m), barN / sr * 1.02, 'choir', 0.05, sr, 0, rnd));
      if (style.timp && b % 2 === 0) { drum(dr, t0, 'timp', sr, 0.7, rnd); drum(dr, t0 + stepN * 8, 'timp', sr, 0.45, rnd); }
      for (let s = 0; s < 16; s++) {
        const sw = s % 2 ? Math.floor(style.swing * stepN) : 0, at = t0 + s * stepN + sw;
        if (style.kick[s] === 'x') drum(dr, at, 'kick', sr, 0.85, rnd);
        if (style.snare[s] === 'x' || (isFillBar && s >= 12)) drum(dr, at, 'snare', sr, isFillBar && s >= 12 ? 0.38 + (s - 12) * 0.12 : 0.55, rnd);
        if (style.hat[s] === 'x') drum(dr, at, 'hat', sr, 0.32 + (s % 4 === 2 ? 0.1 : 0), rnd);
        if (style.perc && (s === 6 || s === 14)) drum(dr, at, 'wood', sr, 0.42, rnd);
        if (style.bass[s] === 'x' && !style.drone) addNote(bs, at, mtof(bassM + (style.pulse ? 0 : (s % 8 === 6 ? 12 : 0))), stepS * (style.pulse ? 0.8 : 1.8), 'bass', 0.4, sr, 0, rnd);
        if (style.pulse && s % 2 === 0) addNote(bs, at, mtof(bassM - 12), stepS * 1.6, 'bass', 0.35, sr, 0, rnd);
        if (style.arp) { const m = chord[s % 3] + (s % 6 < 3 ? 12 : 24); addNote(ld, at, mtof(m), stepS * 0.9, 'pluck', 0.12, sr, 0, rnd); }
        if (style.pizz && (s === 0 || s === 3 || s === 6 || s === 10 || s === 12)) addNote(ld, at, mtof(chord[(s + b) % 3] + (s === 6 ? 19 : 12)), stepS * 1.5, 'pizz', 0.24, sr, 0, rnd);
        if (style.pluck && (s === 0 || s === 6 || s === 10 || s === 12)) addNote(ld, at, mtof(chord[[0, 2, 1, 2][[0, 6, 10, 12].indexOf(s)]] + 12 + (b % 2 ? 7 : 0)), stepS * 3, 'pluck', 0.2, sr, 0, rnd);
        if (style.marimba && s % 2 === 0) addNote(ld, at, mtof(chord[(s / 2 + b) % 3] + 12), stepS * 1.5, 'marimba', 0.2, sr, 0, rnd);
        if (style.keys && (s === 0 || s === 6 || s === 10)) chord.forEach((m) => addNote(ld, at, mtof(m), stepS * 6, 'keys', 0.07, sr, 0, rnd));
      }
    }
    // bombeado (sidechain) para estilos de dance
    if (style.pump) { const pump = new Float32Array(totalN).fill(1); for (let b = 0; b < bars * 4; b++) { const at = b * stepN * 4; for (let i = 0; i < stepN * 3 && at + i < totalN; i++) pump[at + i] = 1 - style.pump * exp(i / sr, 9); } for (let i = 0; i < totalN; i++) { pd[i] *= pump[i]; pdR[i] *= pump[i]; bs[i] *= pump[i]; } }
    const padF = filt(pd, 'lp', 2400, 0.7, sr), padFR = filt(pdR, 'lp', 2400, 0.7, sr);
    const ldRv = S.reverb(ld, sr, o.style === 'cinematic' ? 0.5 : 0.18, 1.2);
    const L = new Float32Array(totalN), R = new Float32Array(totalN);
    for (let i = 0; i < totalN; i++) {
      L[i] = dr[i] * 0.9 + bs[i] + padF[i] + ldRv[i] * 0.95;
      R[i] = dr[i] * 0.9 + bs[i] + padFR[i] + ldRv[i] * 1.05;
    }
    const g = o.gain == null ? 1 : o.gain;
    for (let i = 0; i < totalN; i++) { L[i] = Math.tanh(L[i] * 0.9) * g; R[i] = Math.tanh(R[i] * 0.9) * g; }
    return { L, R, sr, len: totalN / sr };
  };

  // ---------- render completo ----------
  S.render = function (spec, sr = S.SR) {
    const N = Math.ceil(spec.dur * sr) + sr;
    const sL = new Float32Array(N), sR = new Float32Array(N), mL = new Float32Array(N), mR = new Float32Array(N);
    const aL = new Float32Array(N), aR = new Float32Array(N);
    let hasAmb = false;
    if (Array.isArray(spec.foleyLoops) && spec.foleyLoops.length) {
      for (const lp of spec.foleyLoops) {
        const gen = S.ambience && S.ambience[lp.type];
        if (!gen) continue;
        hasAmb = true;
        const t0 = Math.max(0, lp.t != null ? lp.t : (lp.from != null ? lp.from : 0));
        const endT = (lp.to != null && lp.to < 1e8) ? Math.min(spec.dur, lp.to) : spec.dur;
        const dur = Math.max(0.1, (lp.dur != null ? lp.dur : (endT - t0)));
        const loopBuf = gen(sr, dur, lp.seed || 17, lp.bpm || spec.bpm || 92);
        const g = Math.pow(10, ((lp.gainDb != null ? lp.gainDb : 0) / 20)) * (lp.gain != null ? lp.gain : 1);
        const s0 = Math.floor(t0 * sr);
        const fi = Math.min(Math.floor(loopBuf.length / 4), Math.floor((lp.fadeIn != null ? lp.fadeIn : 0.25) * sr));
        const fo = Math.min(Math.floor(loopBuf.length / 4), Math.floor((lp.fadeOut != null ? lp.fadeOut : 0.25) * sr));
        for (let i = 0; i < loopBuf.length; i++) {
          const j = s0 + i;
          if (j >= N) break;
          let env = 1;
          if (fi > 0 && i < fi) env *= i / fi;
          if (fo > 0 && i >= loopBuf.length - fo) env *= (loopBuf.length - 1 - i) / fo;
          const v = loopBuf[i] * g * Math.max(0, env);
          aL[j] += v;
          aR[j] += v;
        }
      }
    }
    if (Array.isArray(spec.musicTracks) && spec.musicTracks.length) {
      for (const tr of spec.musicTracks) {
        const t0 = Math.max(0, Number(tr.start ?? tr.from ?? 0));
        const t1 = Math.min(spec.dur, tr.end != null ? Number(tr.end) : (tr.to != null ? Number(tr.to) : spec.dur));
        if (t1 <= t0 + 0.05) continue;
        const segDur = t1 - t0;
        const bpmUse = tr.bpm || spec.bpm || 112;
        const m = S.music({
          sr,
          bpm: bpmUse,
          bars: Math.max(1, Math.ceil(segDur / ((60 / bpmUse) * 4))),
          style: tr.style || 'gear1_curious',
          root: tr.root || 'D',
          scale: tr.scale,
          gain: tr.gain == null ? 1 : tr.gain,
          seed: tr.seed || 7
        });
        const fi = Math.max(0.02, Number(tr.fadeIn ?? 0.35));
        const fo = Math.max(0.02, Number(tr.fadeOut ?? 0.45));
        const s0 = Math.floor(t0 * sr);
        const s1 = Math.min(N, Math.floor(t1 * sr));
        for (let i = 0; i < s1 - s0; i++) {
          const dt = i / sr;
          const env = (dt < fi ? dt / fi : 1) * ((segDur - dt) < fo ? Math.max(0, (segDur - dt) / fo) : 1);
          const j = i % m.L.length;
          mL[s0 + i] += m.L[j] * env;
          mR[s0 + i] += m.R[j] * env;
        }
      }
    } else if (spec.music) {
      const m = S.music(Object.assign({ sr }, spec.music));
      const fadeIn = spec.music.fadeIn || 0.0, fadeOut = spec.music.fadeOut == null ? 1.5 : spec.music.fadeOut, start = Math.floor((spec.music.start || 0) * sr);
      for (let i = 0; i + start < N; i++) {
        const t = (i + start) / sr; if (t > spec.dur) break;
        let f = 1; if (fadeIn && t < fadeIn) f = t / fadeIn; if (t > spec.dur - fadeOut) f *= Math.max(0, (spec.dur - t) / fadeOut);
        const j = i % m.L.length; mL[i + start] = m.L[j] * f; mR[i + start] = m.R[j] * f;
      }
    }
    const cache = {};
    for (const c of spec.cues || []) {
      const fn = V[c.type]; if (!fn) continue;
      const key = c.type + '|' + JSON.stringify([c.f, c.dur, c.f0, c.f1, c.seed]);
      const w = cache[key] || (cache[key] = norm(fn(sr, c), 0.85));
      const pan = c.pan || 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4), g = (c.gain == null ? 1 : c.gain) * (S.gains[c.type] == null ? 0.7 : S.gains[c.type]);
      const at = Math.floor(c.t * sr);
      for (let i = 0; i < w.length && at + i < N; i++) { if (at + i < 0) continue; sL[at + i] += w[i] * g * gl * 1.4142; sR[at + i] += w[i] * g * gr * 1.4142; }
    }
    const cut = Math.ceil(spec.dur * sr);
    for (let i = 0; i < cut; i++) {
      sL[i] = Math.tanh(sL[i] * 0.92);
      sR[i] = Math.tanh(sR[i] * 0.92);
      if (hasAmb) {
        aL[i] = Math.tanh(aL[i] * 0.9);
        aR[i] = Math.tanh(aR[i] * 0.9);
      }
    }
    return {
      music: { L: mL.subarray(0, cut), R: mR.subarray(0, cut) },
      sfx: { L: sL.subarray(0, cut), R: sR.subarray(0, cut) },
      ambience: hasAmb ? { L: aL.subarray(0, cut), R: aR.subarray(0, cut) } : null,
      sr,
    };
  };

  S.wav = function (L, R, sr) {
    const n = L.length, b = new Uint8Array(44 + n * 4), v = new DataView(b.buffer);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
    const cl = (x) => Math.max(-1, Math.min(1, x));
    for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.round(cl(L[i]) * 32767), true); v.setInt16(46 + i * 4, Math.round(cl(R[i]) * 32767), true); }
    return b;
  };
  S.toAudioBuffer = function (ctx, L, R, sr) { const ab = ctx.createBuffer(2, L.length, sr); ab.getChannelData(0).set(L); ab.getChannelData(1).set(R); return ab; };

  if (typeof module !== 'undefined' && module.exports) module.exports = S;
  root.Synth = S;
})(typeof globalThis !== 'undefined' ? globalThis : this);
