/* physics_sim.js — Motor de Física Determinística Pré-Simulada (120 Hz) para Studio V4 Ultra.
 * Expõe window.PhysicsSim (compatível com multi-worker --workers 6 e window.seek(t) fora de ordem).
 * Simula cadeias Verlet para mechas do cabelo/cordões e partículas físicas com colisão no piso.
 */
(function (root) {
  'use strict';
  const M = root.M || (typeof require !== 'undefined' ? require('./motion.js') : null);

  const SIM_FPS = 120;
  const DT = 1 / SIM_FPS;
  const DT2 = DT * DT;

  // Cada frame armazena:
  // [0..3]  = ângulos das 4 mechas Verlet (rad)
  // [4..5]  = deflexão X dos 2 cordões do moletom (px)
  // [6..7]  = elevação Y dos 2 cordões (px)
  // [8]     = inclinação de líquido em copo/recipiente (rad)
  // [9]     = compressão de mola vertical corporal (px)
  const STRIDE = 10;

  const state = {
    baked: false,
    dur: 45,
    simFps: SIM_FPS,
    floorY: 1295,
    numFrames: 0,
    actors: {}, // actorId -> { buf: Float32Array, impulses: [], motionFn: null }
    bursts: []  // partículas com colisão determinística no chão
  };

  function reset() {
    state.baked = false;
    state.actors = {};
    state.bursts = [];
    state.numFrames = 0;
  }

  function ensureActor(actorId = 'bugui') {
    if (!state.actors[actorId]) {
      state.actors[actorId] = {
        motionFn: null,
        impulses: [],
        buf: null
      };
    }
    return state.actors[actorId];
  }

  const PhysicsSim = {
    reset,
    configure(opts = {}) {
      if (opts.dur != null) state.dur = Math.max(0.5, Number(opts.dur));
      if (opts.floorY != null) state.floorY = Number(opts.floorY);
      state.baked = false;
      return PhysicsSim;
    },

    // motionFn(t) retorna { x, y, windBlast, hairShock, shockBurst }
    bindActor(actorId = 'bugui', motionFn = null) {
      const a = ensureActor(actorId);
      a.motionFn = typeof motionFn === 'function' ? motionFn : null;
      state.baked = false;
      return PhysicsSim;
    },

    addImpulse(t, opts = {}, actorId = 'bugui') {
      const a = ensureActor(actorId);
      a.impulses.push({
        t: Number(t || 0),
        vx: Number(opts.vx ?? 0),
        vy: Number(opts.vy ?? -180),
        hairKick: Number(opts.hairKick ?? 0),
        shock: Number(opts.shock ?? 0),
        squash: Number(opts.squash ?? 0)
      });
      state.baked = false;
      return PhysicsSim;
    },

    emitBurst(t, x, y, opts = {}) {
      state.bursts.push({
        t: Number(t || 0),
        x: Number(x || 0),
        y: Number(y || 0),
        count: Math.max(1, Math.min(48, Number(opts.count ?? 14))),
        color: opts.color || '#67e8f9',
        outline: opts.outline || '#090c1d',
        gravity: Number(opts.gravity ?? 1650),
        speedMin: Number(opts.speedMin ?? 180),
        speedMax: Number(opts.speedMax ?? 560),
        angleMin: Number(opts.angleMin ?? -Math.PI * 0.92),
        angleMax: Number(opts.angleMax ?? -Math.PI * 0.08),
        floorY: Number(opts.floorY ?? state.floorY),
        bounce: M.clamp(opts.bounce ?? 0.34, 0, 0.85),
        size: Number(opts.size ?? 7.5),
        life: Number(opts.life ?? 1.4),
        shape: opts.shape || 'circle', // circle|droplet|star|shard|bubble|sweat
        spinSpeed: Number(opts.spinSpeed ?? 7.5),
        splatOnFloor: opts.splatOnFloor !== false,
        seed: Number(opts.seed ?? (state.bursts.length * 97 + 19))
      });
      return PhysicsSim;
    },

    bake(durOverride) {
      if (durOverride != null) state.dur = Math.max(0.5, Number(durOverride));
      if (!Object.keys(state.actors).length) ensureActor('bugui');
      const nF = Math.max(2, Math.ceil(state.dur * SIM_FPS) + 2);
      state.numFrames = nF;

      for (const actorId of Object.keys(state.actors)) {
        const actor = state.actors[actorId];
        const buf = new Float32Array(nF * STRIDE);
        const imps = actor.impulses.slice().sort((a, b) => a.t - b.t);
        let impPtr = 0;

        // 4 mechas Verlet (pos + oldPos angular para balanço orgânico independente)
        const hPos = [0, 0, 0, 0];
        const hOld = [0, 0, 0, 0];
        const hStiff = [210, 185, 195, 225];
        const hDamp = [0.915, 0.905, 0.91, 0.92];

        // 2 cordões do moletom + líquido no copo + mola vertical
        const strX = [0, 0], strOldX = [0, 0];
        const strY = [0, 0], strOldY = [0, 0];
        let cupPos = 0, cupOld = 0;
        let bodyPos = 0, bodyOld = 0;

        let prevX = 0, prevY = 0, prevVx = 0, prevVy = 0;
        if (actor.motionFn) {
          const s0 = actor.motionFn(0) || {};
          prevX = s0.x ?? 0;
          prevY = s0.y ?? 0;
        }

        for (let fi = 0; fi < nF; fi++) {
          const t = fi * DT;
          const cur = actor.motionFn ? (actor.motionFn(t) || {}) : {};
          const cx = cur.x ?? prevX;
          const cy = cur.y ?? prevY;
          const vx = fi > 0 ? (cx - prevX) / DT : 0;
          const vy = fi > 0 ? (cy - prevY) / DT : 0;
          const ax = fi > 1 ? M.clamp((vx - prevVx) / DT, -9000, 9000) : 0;
          const ay = fi > 1 ? M.clamp((vy - prevVy) / DT, -9000, 9000) : 0;
          prevX = cx; prevY = cy; prevVx = vx; prevVy = vy;

          const wind = M.clamp(cur.windBlast ?? 0, -1, 1);
          const shock = M.clamp(cur.hairShock ?? 0, 0, 1);

          while (impPtr < imps.length && imps[impPtr].t <= t + DT * 0.5) {
            const imp = imps[impPtr++];
            const hk = imp.hairKick || (imp.vx * -0.0008 + imp.shock * 0.45);
            for (let k = 0; k < 4; k++) {
              const sgn = k % 2 === 0 ? -1 : 1;
              hOld[k] -= (hk + imp.shock * 0.35 * sgn) * DT * 22;
            }
            strOldX[0] -= imp.vx * 0.015;
            strOldX[1] -= imp.vx * 0.016;
            strOldY[0] -= imp.vy * 0.012;
            strOldY[1] -= imp.vy * 0.012;
            cupOld -= (imp.vx * 0.0009);
            bodyOld -= (imp.squash || imp.vy * 0.05) * 0.85;
          }

          // Atualiza 4 mechas Verlet (cada mecha tem fase própria + resposta à aceleração)
          for (let k = 0; k < 4; k++) {
            const target = wind * (0.28 + k * 0.05) + (k < 2 ? -shock * 0.25 : shock * 0.25) - M.clamp(ax * 0.00014, -0.35, 0.35);
            const vib = shock > 0.1 ? Math.sin(t * 42 + k * 1.9) * shock * 18 : 0;
            const fRest = -hStiff[k] * (hPos[k] - target) + vib + Math.sin(t * (2.6 + k * 0.4) + k) * 4.5;
            const vel = (hPos[k] - hOld[k]) * hDamp[k];
            const nxt = M.clamp(hPos[k] + vel + fRest * DT2, -0.78, 0.78);
            hOld[k] = hPos[k];
            hPos[k] = nxt;
          }

          // Atualiza 2 cordões do moletom
          for (let s = 0; s < 2; s++) {
            const fX = -155 * (strX[s] - (wind * 16 - M.clamp(vx * 0.02, -18, 18) + (s ? 1.5 : -1.5))) - ax * 0.004;
            const vX = (strX[s] - strOldX[s]) * 0.90;
            const nX = M.clamp(strX[s] + vX + fX * DT2, -32, 32);
            strOldX[s] = strX[s]; strX[s] = nX;

            const fY = -170 * (strY[s] - M.clamp(-vy * 0.015, -10, 14)) - ay * 0.003;
            const vY = (strY[s] - strOldY[s]) * 0.89;
            const nY = M.clamp(strY[s] + vY + fY * DT2, -14, 22);
            strOldY[s] = strY[s]; strY[s] = nY;
          }

          // Líquido em copo (inclinação por aceleração horizontal)
          const fCup = -165 * (cupPos - M.clamp(-ax * 0.00012, -0.45, 0.45));
          const nCup = M.clamp(cupPos + (cupPos - cupOld) * 0.91 + fCup * DT2, -0.52, 0.52);
          cupOld = cupPos; cupPos = nCup;

          // Mola vertical corporal
          const fBody = -220 * bodyPos - ay * 0.004;
          const nBody = M.clamp(bodyPos + (bodyPos - bodyOld) * 0.88 + fBody * DT2, -26, 26);
          bodyOld = bodyPos; bodyPos = nBody;

          const base = fi * STRIDE;
          buf[base + 0] = hPos[0]; buf[base + 1] = hPos[1]; buf[base + 2] = hPos[2]; buf[base + 3] = hPos[3];
          buf[base + 4] = strX[0]; buf[base + 5] = strX[1];
          buf[base + 6] = strY[0]; buf[base + 7] = strY[1];
          buf[base + 8] = cupPos;
          buf[base + 9] = bodyPos;
        }
        actor.buf = buf;
      }

      state.baked = true;
      return PhysicsSim;
    },

    sample(t, actorId = 'bugui') {
      if (!state.baked) PhysicsSim.bake();
      const actor = state.actors[actorId] || state.actors.bugui;
      if (!actor || !actor.buf) {
        return { hairTufts: [0, 0, 0, 0], cordX: [0, 0], cordY: [0, 0], cupTilt: 0, bodyBounce: 0 };
      }
      const f = M.clamp(t * SIM_FPS, 0, Math.max(0, state.numFrames - 1.0001));
      const i0 = Math.floor(f);
      const i1 = Math.min(state.numFrames - 1, i0 + 1);
      const frac = f - i0;
      const b = actor.buf, a0 = i0 * STRIDE, a1 = i1 * STRIDE;
      const lerpIdx = (k) => b[a0 + k] + (b[a1 + k] - b[a0 + k]) * frac;
      return {
        hairTufts: [lerpIdx(0), lerpIdx(1), lerpIdx(2), lerpIdx(3)],
        cordX: [lerpIdx(4), lerpIdx(5)],
        cordY: [lerpIdx(6), lerpIdx(7)],
        cupTilt: lerpIdx(8),
        bodyBounce: lerpIdx(9)
      };
    },

    // Desenha gotas, respingos e poças físicas com colisão determinística no chão floorY
    drawBursts(g, T, D) {
      if (!state.bursts.length || !D) return;
      for (let bi = 0; bi < state.bursts.length; bi++) {
        const b = state.bursts[bi];
        const age = T - b.t;
        if (age < 0 || age > b.life + 1.2) continue;
        g.save();
        for (let i = 0; i < b.count; i++) {
          const h1 = M.hash(i * 19 + 3, b.seed);
          const h2 = M.hash(i * 31 + 7, b.seed + 13);
          const h3 = M.hash(i * 43 + 11, b.seed + 29);
          const ang = M.lerp(b.angleMin, b.angleMax, h1);
          const spd = M.lerp(b.speedMin, b.speedMax, h2);
          const vx = Math.cos(ang) * spd;
          const vy0 = Math.sin(ang) * spd;
          const grav = b.gravity;

          // Resolve tempo de impacto no chão floorY: y0 + vy0*t + 0.5*g*t^2 = floorY
          const dyFloor = Math.max(0, b.floorY - b.y);
          const disc = vy0 * vy0 + 2 * grav * dyFloor;
          const tImpact = disc >= 0 ? (-vy0 + Math.sqrt(disc)) / grav : 99;

          let px = b.x + vx * age;
          let py = b.y + vy0 * age + 0.5 * grav * age * age;
          let isPuddle = false;
          let puddleW = b.size * (2.4 + h3 * 1.8);

          if (age >= tImpact) {
            const dtHit = age - tImpact;
            const vyImpact = vy0 + grav * tImpact;
            const vyBounce = -vyImpact * b.bounce;
            const bounceDur = (-2 * vyBounce) / grav;
            const xHit = b.x + vx * tImpact;

            if (dtHit < bounceDur && b.bounce > 0.08) {
              px = xHit + vx * 0.48 * dtHit;
              py = b.floorY + vyBounce * dtHit + 0.5 * grav * dtHit * dtHit;
            } else {
              px = xHit + vx * 0.48 * bounceDur;
              py = b.floorY + 2;
              isPuddle = true;
              const spread = M.ease.outCubic(M.clamp((dtHit - bounceDur) / 0.25));
              puddleW = b.size * (1.6 + spread * (1.8 + h3 * 1.4));
            }
          }

          const fade = age > b.life ? M.clamp(1 - (age - b.life) / 0.85) : 1;
          if (fade <= 0.02) continue;
          g.globalAlpha = fade;
          if (isPuddle && b.splatOnFloor) {
            g.fillStyle = b.color;
            g.strokeStyle = b.outline;
            g.lineWidth = 2.5;
            g.beginPath();
            g.ellipse(px, py, puddleW, b.size * 0.42, 0, 0, M.TAU);
            g.fill();
            g.stroke();
          } else {
            const r = b.size * (0.65 + h3 * 0.55);
            const curVx = age < tImpact ? vx : vx * 0.48;
            const curVy = age < tImpact ? (vy0 + grav * age) : ((vy0 + grav * tImpact) * -b.bounce + grav * (age - tImpact));
            const rot = Math.atan2(curVy, curVx);
            const sh = b.shape || 'circle';
            if (sh === 'star') {
              D.star(g, px, py, r * 1.45, 5, b.color, age * b.spinSpeed * (i % 2 ? 1 : -1) + h1 * 6, 0.45);
            } else if (sh === 'shard') {
              g.save(); g.translate(px, py); g.rotate(age * b.spinSpeed * (i % 2 ? 1 : -1) + h1 * 6);
              D.poly(g, [[-r, -r * 0.5], [r * 1.1, -r * 0.2], [0, r * 1.1]], b.color, b.outline, 2.2);
              g.restore();
            } else if (sh === 'droplet' || sh === 'sweat') {
              g.save(); g.translate(px, py); g.rotate(rot + Math.PI * 0.5);
              g.fillStyle = b.color; g.strokeStyle = b.outline; g.lineWidth = 2.2;
              g.beginPath(); g.moveTo(0, -r * 1.45); g.quadraticCurveTo(-r * 0.95, r * 0.5, 0, r * 1.15);
              g.quadraticCurveTo(r * 0.95, r * 0.5, 0, -r * 1.45); g.fill(); g.stroke();
              g.restore();
            } else if (sh === 'bubble') {
              D.circle(g, px, py, r * 1.15, M.rgba(b.color, 0.45), b.outline, 2);
              D.circle(g, px - r * 0.35, py - r * 0.35, r * 0.28, '#ffffff');
            } else {
              D.circle(g, px, py, r, b.color, b.outline, 2.5);
            }
          }
        }
        g.restore();
      }
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = PhysicsSim;
  root.PhysicsSim = PhysicsSim;
})(typeof globalThis !== 'undefined' ? globalThis : this);
