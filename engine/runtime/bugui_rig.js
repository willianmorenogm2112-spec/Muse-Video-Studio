/* bugui_rig.js — Biblioteca Canônica V4/V6 de Personagens, Tags e FX (window.B).
 * Depende de: motion.js (M) e draw.js (D).
 * Regra de ouro: TUDO é função PURA do tempo t. Zero estado entre frames, zero Math.random().
 */
(function (root) {
  'use strict';
  const M = root.M || require('./motion.js');
  const D = root.D || require('./draw.js');
  const B = {};

  B.PALETTE = {
    outline: '#1d1b2e',
    skin: '#ffd6ba',
    skinSunburn: '#f25c54',
    skinFrozen: '#bae6fd',
    teal: '#2ec4b6',
    tealDark: '#249e92',
    pants: '#2d3142',
    hair: '#231f38',
    hairCoral: '#ff6b50',
    yellow: '#ffd23f',
    orange: '#ff9f1c',
    coral: '#ff6b50',
    red: '#ef4444',
    cyan: '#22d3ee',
    blue: '#38bdf8',
    purple: '#a855f7',
    green: '#10b981',
    lime: '#84cc16',
    amber: '#f59e0b',
    navyTop: '#0b0e29',
    navyBottom: '#1a1f4b',
    navyCard: '#14183ef2',
    white: '#ffffff',
    muted: '#cbd5e1'
  };
  const P = B.PALETTE;
  const F = D.FONT;

  B.VISEMES = Object.freeze(['closed', 'A', 'E', 'O', 'F_V', 'panic_open']);
  B.EYE_EXPRESSIONS = Object.freeze({
    NEUTRAL: 'neutral',
    FOCUSED: 'focused',
    SKEPTICAL: 'skeptical',
    WIDE_SHOCK: 'wide_shock',
    PINPRICK_PANIC: 'pinprick_panic',
    PAIN_SQUINT: 'pain_squint',
    TIRED_DROOP: 'tired_droop',
    DIZZY_SPIRAL: 'dizzy_spiral',
    HAPPY_ARC: 'happy_arc',
    // Studio V3 (Híbrida) — Expressões ultra-expressivas V1
    BUG_EYES: 'bug_eyes',
    CROSS_EYED: 'cross_eyed',
    SMUG_BROW: 'smug_brow',
    RAGE_FIRE: 'rage_fire',
    SOUL_LEFT: 'soul_left',
    CRY_GUSH: 'cry_gush',
    STAR_HYPE: 'star_hype',
    HYPNO_SPIRAL: 'hypno_spiral',
    FREEZE_CRACK: 'freeze_crack',
    DEADPAN_GLARE: 'deadpan_glare'
  });

  const EYE_ALIAS = {
    normal: 'neutral',
    neutral: 'neutral',
    focused: 'focused',
    serious: 'focused',
    skeptical: 'skeptical',
    smug_squint: 'skeptical',
    wide_shock: 'wide_shock',
    shock: 'wide_shock',
    pinprick: 'pinprick_panic',
    pinprick_panic: 'pinprick_panic',
    pain_squint: 'pain_squint',
    pain: 'pain_squint',
    sleepy: 'tired_droop',
    tired_droop: 'tired_droop',
    dizzy: 'dizzy_spiral',
    dizzy_spiral: 'dizzy_spiral',
    star: 'happy_arc',
    happy_arc: 'happy_arc',
    bug_eyes: 'bug_eyes',
    bulging: 'bug_eyes',
    cross_eyed: 'cross_eyed',
    smug_brow: 'smug_brow',
    rage_fire: 'rage_fire',
    rage: 'rage_fire',
    soul_left: 'soul_left',
    cry_gush: 'cry_gush',
    star_hype: 'star_hype',
    hypno_spiral: 'hypno_spiral',
    freeze_crack: 'freeze_crack',
    deadpan_glare: 'deadpan_glare',
    deadpan: 'deadpan_glare'
  };

  B.CARETAS = Object.freeze({
    hubris_king:     { mood: 'smug',  eyeStyle: 'smug_brow',     mouthExpr: 'smug_grin_wide', headExag: 0.04 },
    brain_freeze_zap:{ mood: 'scream',eyeStyle: 'freeze_crack',  mouthExpr: 'shock_zigzag',   hairShock: 0.9, shockSparks: true, shiver: 5.5, frozenTint: 0.65 },
    cheek_explosion: { mood: 'pain',  eyeStyle: 'bug_eyes',      mouthExpr: 'cheek_puff_max', veinPop: true, headExag: 0.08, bigSweatDrop: true },
    soul_exit:       { mood: 'shock', eyeStyle: 'soul_left',     mouthExpr: 'jaw_floor',      soulGhost: true, doomShadow: 0.55 },
    jaw_drop_shock:  { mood: 'shock', eyeStyle: 'bug_eyes',      mouthExpr: 'jaw_floor',      bigSweatDrop: true, hairShock: 0.5, headExag: 0.09 },
    rage_stubborn:   { mood: 'pain',  eyeStyle: 'rage_fire',     mouthExpr: 'grit_teeth',     earSteam: true, veinPop: true, faceHeat: 0.6 },
    dizzy_ko:        { mood: 'pain',  eyeStyle: 'hypno_spiral',  mouthExpr: 'wavy_nausea',    bigSweatDrop: true, shiver: 3.5 },
    realization_doom:{ mood: 'shock', eyeStyle: 'deadpan_glare', mouthExpr: 'wavy_nausea',    doomShadow: 0.78, bigSweatDrop: true },
    food_bliss:      { mood: 'confident', eyeStyle: 'happy_arc', mouthExpr: 'smug_grin_wide', headExag: 0.05 },
    gag_nausea:      { mood: 'pain',  eyeStyle: 'bug_eyes',      mouthExpr: 'wavy_nausea',    bigSweatDrop: true, shiver: 4.0 },
    caught_panic:    { mood: 'shock', eyeStyle: 'pinprick_panic',mouthExpr: 'shock_zigzag',   bigSweatDrop: true, hairShock: 0.75, shiver: 4.5 },
    laugh_tears:     { mood: 'confident', eyeStyle: 'cry_gush',  mouthExpr: 'smug_grin_wide', headExag: 0.08 },
    smug_chad:       { mood: 'smug',  eyeStyle: 'smug_brow',     mouthExpr: 'smug_grin_wide', headExag: 0.03 },
    grossed_out:     { mood: 'pain',  eyeStyle: 'pain_squint',   mouthExpr: 'wavy_nausea',    bigSweatDrop: true, shiver: 2.5 }
  });

  B.MOON_CARETAS = Object.freeze({
    smug_roast: { mood: 'ironic',  eyeStyle: 'smug_brow' },
    shock_moon: { mood: 'shock',   eyeStyle: 'bug_eyes', monoclePop: true },
    deadpan:    { mood: 'serious', eyeStyle: 'deadpan_glare' }
  });

  B.RIG_MANIFEST = Object.freeze({
    get actions() {
      return (root.RigV4 && root.RigV4.ACTIONS) ? root.RigV4.ACTIONS : [
        'idle', 'run', 'walk', 'sit', 'crouch_jump', 'lie_flat', 'star_pose', 'wring',
        'point_nose', 'hands_on_ears', 'puff_chest', 'thinking', 'wave', 'shock_freeze',
        'reach_prop', 'point_argue', 'flail_panic', 'shiver', 'cold_huddle', 'neck_hold',
        'wind_brace', 'smug_hip', 'eat', 'eat_scoop', 'swallow_gulp', 'pinch_nose_blow',
        'yawn_pop', 'cover_ears_pain', 'pour_on_forehead', 'burn_recoil',
        'tongue_press_palate', 'grip_armrests', 'slam_table', 'check_watch',
        'chug_bottle', 'toss_aside', 'clutch_back', 'open_fridge',
        'bite_mango', 'eat_fruit', 'belly_clutch', 'dodge_slipper', 'point_smug',
        'laugh_hard', 'facepalm', 'shield_face', 'flex_muscles', 'shrug_smug', 'sip_straw',
        'shiver_teeth', 'heartbeat_chest', 'apply_prop'
      ];
    },
    get props() {
      return (root.Acting && root.Acting.PROPS) ? root.Acting.PROPS : [
        'pastel', 'stopwatch', 'coffee_hot', 'coffee_frozen', 'phone', 'flashlight',
        'phone_hot', 'pillow', 'water_bucket', 'thermometer', 'ice_pack', 'alcohol_bottle',
        'pepper', 'reaper_pepper', 'water_glass', 'soda_can', 'milk_glass', 'energy_can',
        'energy_can_crushed', 'coffee_shot', 'icecream_cup', 'gum_pack', 'plastic_bottle_dp',
        'earplugs', 'airplane_pillow', 'ice_scoop_spoon', 'soda_bottle_2l', 'soda_can_zero',
        'water_glass_glow', 'mango_bite', 'milk_cup_big', 'chinelo',
        'toothbrush', 'mirror_hand', 'megaphone', 'spoon_giant', 'pointer', 'glasses'
      ];
    },
    caretas: Object.keys(B.CARETAS),
    moonCaretas: Object.keys(B.MOON_CARETAS)
  });

  B.resolveCareta = function (o, presetMap = B.CARETAS) {
    if (!o || !o.careta || !presetMap[o.careta]) return o;
    return Object.assign({}, presetMap[o.careta], o);
  };

  B.resolveEyeExpression = function (eyeStyle, mood = 'confident', state = 'normal', opts = {}) {
    const req = eyeStyle || null;
    const isV3 = !!(opts.v3Hybrid || (root.Layout && typeof root.Layout.isV3Hybrid === 'function' && root.Layout.isV3Hybrid()));
    const isCrisis = ['pain', 'shock', 'scream', 'panic', 'frozen', 'serious'].includes(mood) ||
      ['freezing', 'sweating', 'flushed'].includes(state) && mood !== 'confident' && mood !== 'smug';
    let expr = req ? (EYE_ALIAS[req] || req) : null;
    let violated = false;

    // Trava semântica estrita: proíbe happy_arc acidental em dor/pânico (V3 aceita expressões explícitas da biblioteca V3)
    if (expr === 'happy_arc' && isCrisis && !isV3) {
      violated = true;
      expr = mood === 'pain' ? 'pain_squint' : (mood === 'serious' ? 'focused' : 'pinprick_panic');
    }

    if (!expr) {
      if (mood === 'pain') expr = 'pain_squint';
      else if (mood === 'scream') expr = 'pinprick_panic';
      else if (mood === 'shock' || mood === 'frozen') expr = 'wide_shock';
      else if (mood === 'serious') expr = 'focused';
      else expr = 'neutral';
    }
    return { expr, violated, requested: req };
  };

  B.normalizeSpeakerId = function (sp) {
    if (!sp) return 'none';
    const s = String(sp).toLowerCase();
    if (s === 'narrator' || s === 'narrador' || s === 'lua' || s === 'moon') return 'moon';
    if (s === 'bugui' || s === 'bugi') return 'bugui';
    if (s === 'scientist' || s === 'cientista') return 'scientist';
    if (s === 'bystander' || s === 'figurante') return 'bystander';
    if (s === 'grandma' || s === 'vovo' || s === 'vo' || s === 'avó' || s === 'vovó') return 'grandma';
    return s;
  };

  B.normalizeViseme = function (v) {
    if (!v || v === 'rest' || v === 'M' || v === 'closed') return 'closed';
    if (v === 'F' || v === 'F_V') return 'F_V';
    if (B.VISEMES.includes(v)) return v;
    return 'A';
  };

  // Helper reutilizável de Squash & Stretch com preservação de volume
  B.squashStretch = (amount = 0) => M.squashStretch(amount);
  B.squashImpulse = (t, tHit, strength = -0.24, opts = {}) => M.squashImpulse(t, tHit, strength, opts);

  // =========================================================================
  // 1. VOICE STATE, 6 VISEMAS FONÉTICOS & ENVELOPE LOOKUP (60 FPS ACÚSTICO REAL)
  // =========================================================================
  B.inferViseme = function (T, amp, words, opts = {}) {
    if (amp < 0.06) return 'closed';
    if ((opts && opts.panic && amp > 0.36) || amp > 0.80) return 'panic_open';
    const list = words || root.WORDS || [];
    if (!list.length) return amp > 0.35 ? 'A' : 'E';
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      if (T >= w.start && T <= w.end + 0.04) {
        const s = String(w.raw || w.w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
        if (!s) break;
        const p = M.clamp((T - w.start) / Math.max(0.05, w.end - w.start), 0, 0.999);
        const ch = s[Math.floor(p * s.length)];
        if (ch === 'm' || ch === 'b' || ch === 'p') return 'closed';
        if (ch === 'f' || ch === 'v' || ch === 's' || ch === 'z' || ch === 'x') return 'F_V';
        if (ch === 'o' || ch === 'u') return 'O';
        if (ch === 'e' || ch === 'i') return 'E';
        if (ch === 'a') return 'A';
        return amp > 0.42 ? 'A' : 'E';
      }
    }
    return amp > 0.35 ? 'A' : 'closed';
  };

  B.voiceState = function (T, fps, speakerTurns, voiceAmp) {
    const useFps = (!fps || fps < 12) ? (root.VOICE_FPS || 60) : fps;
    const turns = speakerTurns || root.SPEAKER_TURNS || [];
    const amps = voiceAmp || root.VOICE_AMP || [];
    let speaker = turns.length ? 'none' : 'bugui';
    for (let i = 0; i < turns.length; i++) {
      if (T >= turns[i][0] && T < turns[i][1]) {
        speaker = turns[i][2];
        break;
      }
    }
    let amp = 0;
    if (amps.length) {
      const fExact = M.clamp(T * useFps, 0, Math.max(0, amps.length - 1.001));
      const i0 = Math.floor(fExact);
      const frac = fExact - i0;
      const a0 = amps[i0] || 0;
      const a1 = amps[Math.min(amps.length - 1, i0 + 1)] || a0;
      amp = M.lerp(a0, a1, frac);
    }
    const activeSpeaker = B.normalizeSpeakerId(speaker);
    if (root.Layout) root.Layout.setActiveSpeaker(activeSpeaker);
    const viseme = B.inferViseme(T, amp);
    const isNarr = activeSpeaker === 'moon';
    const isBugui = activeSpeaker === 'bugui';
    return {
      speaker,
      activeSpeaker,
      amp,
      viseme,
      buguiOpen: isBugui ? amp : 0,
      buguiViseme: isBugui ? viseme : 'closed',
      narratorOpen: isNarr ? amp : 0,
      narratorViseme: isNarr ? viseme : 'closed',
      moonOpen: isNarr ? amp : 0,
      moonViseme: isNarr ? viseme : 'closed'
    };
  };

  // Atuação intra-cena V9: troca action/mood/eyeStyle/lean durante a mesma fala
  B.act = function (t, keyframes) {
    const out = {};
    if (!keyframes || !keyframes.length) return out;
    for (let i = 0; i < keyframes.length; i++) {
      if (t >= keyframes[i][0]) Object.assign(out, keyframes[i][1]);
      else break;
    }
    return out;
  };

  // Atuação interpolada suave com mola física (elimina teleporte intra-cena)
  B.actSmooth = function (t, keyframes, blendDur = 0.22) {
    if (!keyframes || !keyframes.length) return {};
    const numKeys = ['lean', 'turn', 'lookX', 'lookY', 'jawDrop', 'squashX', 'squashY', 'gForceSquish', 'windBlast', 'x', 'y', 'scale', 'rot'];
    const ptKeys = ['handTarget', 'leftHandTarget'];
    let idx = 0;
    for (let i = 0; i < keyframes.length; i++) {
      if (t >= keyframes[i][0]) idx = i;
      else break;
    }
    const prev = {};
    for (let i = 0; i < idx; i++) Object.assign(prev, keyframes[i][1]);
    const cur = Object.assign({}, prev, keyframes[idx][1]);
    if (idx === 0 || blendDur <= 0.001) return cur;
    const dt = t - keyframes[idx][0];
    if (dt >= blendDur * 1.45) return cur;
    const k = M.spring(dt, cur.stiffness ?? 175, cur.damping ?? 14, cur.mass ?? 0.95);
    const out = Object.assign({}, cur);
    for (const key of numKeys) {
      if (typeof prev[key] === 'number' && typeof cur[key] === 'number') {
        out[key] = M.lerp(prev[key], cur[key], k);
      }
    }
    for (const key of ptKeys) {
      if (Array.isArray(prev[key]) && Array.isArray(cur[key])) {
        out[key] = [M.lerp(prev[key][0], cur[key][0], k), M.lerp(prev[key][1], cur[key][1], k)];
      }
    }
    return out;
  };

  // Coreógrafo Studio V2: Física de mola (damping 12-16, stiffness 140-220, mass 0.8-1.2) + easeOutBack + blend de poses + follow-through 2-4 frames
  B.choreo = function (t, rawKeyframes, opts = {}) {
    if (!rawKeyframes || !rawKeyframes.length) return {};
    // Suporta tanto tuplas [[t, obj], ...] quanto objetos [{ t, ... }, ...]
    const keyframes = rawKeyframes
      .map((item) => Array.isArray(item) ? [Number(item[0] || 0), item[1] || {}] : [Number((item && item.t) || 0), item || {}])
      .sort((a, b) => a[0] - b[0]);
    const numKeys = ['x', 'y', 'scale', 'rot', 'lean', 'turn', 'lookX', 'lookY', 'jawDrop', 'squashX', 'squashY', 'gForceSquish', 'windBlast', 'faceHeat', 'frozenTint'];
    const ptKeys = ['handTarget', 'leftHandTarget'];

    const evalAt = (tt) => {
      const out = Object.assign({}, keyframes[0][1]);
      delete out.t;
      const baseNum = {};
      const basePt = {};
      for (const k of numKeys) if (typeof out[k] === 'number') baseNum[k] = out[k];
      for (const k of ptKeys) if (Array.isArray(out[k])) basePt[k] = [out[k][0], out[k][1]];

      let prevAction = out.action || 'idle';
      let actionBlend = 1;

      for (let i = 1; i < keyframes.length; i++) {
        const kt = keyframes[i][0];
        const kf = keyframes[i][1] || {};
        const antDur = kf.antDur ?? opts.antDur ?? 0.10;
        const actDur = kf.actDur ?? opts.actDur ?? 0.24;
        const recoil = kf.ant === false ? 0 : (kf.ant ?? opts.recoil ?? 0.14);
        const stiff = M.clamp(kf.stiffness ?? opts.stiffness ?? 175, 120, 260);
        const damp = M.clamp(kf.damping ?? opts.damping ?? 14, 11, 20);
        const mass = M.clamp(kf.mass ?? opts.mass ?? 0.95, 0.75, 1.3);

        if (tt >= kt) {
          if (kf.action && kf.action !== out.action) {
            prevAction = out.action || 'idle';
            actionBlend = M.clamp(M.spring(tt - kt, stiff, damp, mass), 0, 1.08);
          }
          for (const key in kf) {
            if (kf.hasOwnProperty(key) && key !== 't' && !numKeys.includes(key) && !ptKeys.includes(key) && !['ant', 'antDur', 'actDur', 'stiffness', 'damping', 'mass', 'curve'].includes(key)) {
              out[key] = kf[key];
            }
          }
        }

        let prog;
        if (kf.curve === 'outBack') {
          const u = M.clamp((tt - kt) / Math.max(0.08, actDur));
          prog = u <= 0 ? 0 : (u >= 1 ? 1 : M.ease.outBack(u, kf.overshoot ?? 1.55));
        } else if (recoil > 0.005) {
          prog = M.anticipation(tt, kt, antDur, actDur, recoil, mass);
        } else {
          prog = tt <= kt ? 0 : M.spring(tt - kt, stiff, damp, mass);
        }

        for (const k of numKeys) {
          if (typeof kf[k] === 'number') {
            if (baseNum[k] == null) baseNum[k] = kf[k];
            const prevV = out[k] == null ? baseNum[k] : out[k];
            const delta = kf[k] - baseNum[k];
            out[k] = prevV + delta * prog;
            baseNum[k] = kf[k];
          }
        }
        for (const k of ptKeys) {
          if (Array.isArray(kf[k])) {
            if (!basePt[k]) basePt[k] = [kf[k][0], kf[k][1]];
            const prevP = out[k] || basePt[k];
            out[k] = [
              prevP[0] + (kf[k][0] - basePt[k][0]) * prog,
              prevP[1] + (kf[k][1] - basePt[k][1]) * prog
            ];
            basePt[k] = [kf[k][0], kf[k][1]];
          }
        }
      }
      out.prevAction = prevAction;
      out.actionBlend = actionBlend;
      return out;
    };

    const cur = evalAt(t);
    const dtStep = 1 / 60;
    const prev = evalAt(Math.max(0, t - dtStep));
    // Follow-through real de 3–4 frames (0.050s–0.067s)
    const lag3 = evalAt(Math.max(0, t - 3 / 60));
    const lag4 = evalAt(Math.max(0, t - 4 / 60));

    const velX = (typeof cur.x === 'number' && typeof prev.x === 'number') ? (cur.x - prev.x) / dtStep : 0;
    const velY = (typeof cur.y === 'number' && typeof prev.y === 'number') ? (cur.y - prev.y) / dtStep : 0;
    const spd = Math.hypot(velX, velY);

    cur.velX = velX;
    cur.velY = velY;
    cur.headFollowX = M.clamp(((lag3.x ?? cur.x ?? 0) - (cur.x ?? 0)) * 0.14, -14, 14);
    cur.headFollowY = M.clamp(((lag3.y ?? cur.y ?? 0) - (cur.y ?? 0)) * 0.14, -12, 12);
    cur.hairFollowRot = M.clamp(((lag4.x ?? cur.x ?? 0) - (cur.x ?? 0)) * 0.0045 + ((lag4.lean ?? 0) - (cur.lean ?? 0)) * 0.45, -0.25, 0.25);
    cur.accFollowX = M.clamp(((lag4.x ?? cur.x ?? 0) - (cur.x ?? 0)) * 0.20, -18, 18);
    if (cur.smear == null) cur.smear = M.clamp((spd - 210) / 560, 0, 1);

    // Locomoção automática ao deslocar X, exceto se explicitamente fixada
    if ((cur.action == null || cur.action === 'auto') && Math.abs(velX) > 48) {
      cur.action = Math.abs(velX) > 260 ? 'run' : 'walk';
    } else if (cur.action === 'auto') {
      cur.action = 'idle';
    }

    // Inclinação natural acompanha aceleração se lean não foi travado
    if (opts.autoLean !== false && Math.abs(velX) > 35) {
      cur.lean = (cur.lean || 0) + M.clamp(velX / 1900, -0.16, 0.16);
    }

    // Squash & Stretch automático preservando volume
    if (opts.autoSquash !== false && spd > 140) {
      const ss = M.squashStretch(M.clamp((Math.abs(velY) - Math.abs(velX) * 0.4) / 2600, -0.06, 0.10));
      cur.squashY = (cur.squashY ?? 1) * ss.sy;
      cur.squashX = (cur.squashX ?? 1) * ss.sx;
    }
    return cur;
  };

  // =========================================================================
  // 2. COMPONENTES UI CANÔNICOS (TAGS ELÁSTICAS, CARDS & LEGENDAS POP-PILL V6)
  // =========================================================================
  B.tag = function (g, x, y, text, opts = {}) {
    const s = opts.scale == null ? 1 : opts.scale;
    if (s <= 0.01) return;
    const bg = opts.bg || P.yellow;
    const color = opts.color || P.outline;
    const maxW = opts.maxWidth || 920;
    const family = opts.family || F.head;
    const fontSize = D.fit(g, text, maxW - 76, { size: opts.size || 32, weight: 900, family, min: 18 });

    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (opts.rot) g.rotate(opts.rot);
    D.setFont(g, { size: fontSize, weight: 900, family });
    const tw = g.measureText(text).width;
    const w = opts.width || Math.min(maxW, Math.max(240, tw + 74));
    const h = opts.h || Math.max(66, fontSize * 1.9);
    const rx = opts.rx || 22;

    D.rr(g, -w / 2 + 5, -h / 2 + 7, w, h, rx, 'rgba(0,0,0,0.42)');
    D.rr(g, -w / 2, -h / 2, w, h, rx, bg, P.outline, 6);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 2.5;
    D.rrPath(g, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, Math.max(8, rx - 4));
    g.stroke();

    D.text(g, text, 0, 2, {
      size: fontSize,
      weight: 900,
      family,
      fill: color,
      stroke: color === P.white ? P.outline : null,
      strokeW: 6,
      align: 'center',
      base: 'middle'
    });
    g.restore();
  };

  B.card = function (g, x, y, w, h, opts = {}) {
    const r = opts.r || 28;
    const fill = opts.fill || P.navyCard;
    const stroke = opts.stroke || P.outline;
    const lw = opts.lw || 6;
    g.save();
    D.rr(g, x + 6, y + 8, w, h, r, 'rgba(0,0,0,0.36)');
    D.rr(g, x, y, w, h, r, fill, stroke, lw);
    g.restore();
  };

  // Banner Amarelo de Gancho Imediato V7 (visível desde t=0.00 na Safe Zone superior!)
  B.hookBanner = function (g, W, H, T, titleYellow, subText = '', opts = {}) {
    const dur = opts.dur == null ? 2.55 : opts.dur;
    if (T < 0 || T > dur) return;
    const enter = opts.instant === false ? M.sp(T, 'slam') : M.clamp(0.76 + 0.24 * M.sp(T, 'slam'));
    const exit = T > dur - 0.22 ? M.clamp((dur - T) / 0.22) : 1;
    const sc = enter * exit;
    if (sc <= 0.02) return;

    const cy = opts.y ?? (H > W ? 290 : 140);
    const maxW = opts.maxWidth || Math.min(960, W * 0.90);
    const colMain = opts.color || P.yellow;
    const size = D.fit(g, titleYellow, maxW, { size: opts.size || (H > W ? 74 : 64), weight: 900, family: F.display, min: 28 });

    g.save();
    g.translate(opts.x ?? W / 2, cy);
    g.scale(sc, sc);
    if (opts.rot) g.rotate(opts.rot);

    D.text(g, titleYellow, 0, 0, {
      size,
      weight: 900,
      family: F.display,
      fill: colMain,
      stroke: P.outline,
      strokeW: Math.max(10, Math.round(size * 0.22)),
      shadow: { x: 0, y: 10, color: 'rgba(0,0,0,0.58)' },
      align: 'center',
      base: 'middle'
    });

    if (subText) {
      const subY = size * 0.68 + 18;
      const subFs = D.fit(g, subText, maxW * 0.88, { size: opts.subSize || 30, weight: 900, family: F.head, min: 18 });
      const subW = Math.min(maxW, D.measure(g, subText, { size: subFs, weight: 900, family: F.head }) + 54);
      D.rr(g, -subW / 2 + 4, subY - 24 + 5, subW, 48, 14, 'rgba(0,0,0,0.45)');
      D.rr(g, -subW / 2, subY - 24, subW, 48, 14, opts.subBg || '#090c1d', colMain, 4.5);
      D.text(g, subText, 0, subY + 1, {
        size: subFs,
        weight: 900,
        family: F.head,
        fill: opts.subColor || P.white,
        align: 'center',
        base: 'middle'
      });
    }
    g.restore();
  };

  // Legenda V6/V7/V8 Pop-Pill curta (destaque amarelo para números/impacto + Safe Zone + pop-in elástico!)
  const _impactRe = /\d|^(zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta|cem|mil|milhao|milhoes|bilhao|bilhoes|tonelada|toneladas|segundo|segundos|metro|metros|grau|graus|negativo|negativos|explosao|explode|morre|morte|morrer|apaga|apagar|nunca|impossivel|jamais|guindaste|travada|quebro|bugui|merda|puta|cacete|pior|maior|brutal|vazio|vacuo|impacto|erro|fatal|perigo|risco|choque|colapso|limite|extremo|pressao|velocidade|temperatura|queda|gravidade|frio|calor|salva|mentira|mito|vo|vovo|chinelo|chinelada|golpe|verde|ambulancia|samu|sacanagem|fazenda|leite|manga|vitamina|calma|mata|matar|hoje|ninguem|agora|bora|testar|rugiu|emocionado|caro|acido|acucar)$/;
  B.captions = function (g, W, H, T, words, opts = {}) {
    const list = words || root.WORDS || [];
    if (!list.length) return;

    let activeIdx = -1;
    for (let i = 0; i < list.length; i++) {
      const nxt = list[i + 1];
      const turnBoundary = nxt && list[i].turn != null && nxt.turn != null && nxt.turn !== list[i].turn;
      const maxEnd = nxt
        ? (turnBoundary ? Math.min(list[i].end + 0.03, nxt.start - 0.01) : Math.min(list[i].end + 0.16, nxt.start))
        : (list[i].end + 0.16);
      if (T >= list[i].start && T <= Math.max(list[i].end, maxEnd)) {
        activeIdx = i;
        break;
      }
    }
    if (activeIdx < 0) return;

    const isV2 = opts.style === 'v2_clean' || (!!(root.Layout && root.Layout.isV2()) && !opts.style);
    const isV4 = Boolean(opts.semantic || (root.Layout && typeof root.Layout.isV4Ultra === 'function' && root.Layout.isV4Ultra()));
    const isWidescreen = opts.style === 'widescreen_cinema' || (W > H && !opts.style);
    const v2MaxWords = W > H ? 5 : (isV4 ? 4 : 3);
    const v2DefWords = W > H ? 4 : 3;
    const maxPerChunk = isV2 ? Math.min(v2MaxWords, Math.max(1, opts.maxWords || v2DefWords)) : (opts.maxWords || (isWidescreen ? 5 : 4));
    const curTurn = list[activeIdx].turn;
    const STOP_TAIL_RE = /^(de|da|do|dos|das|no|na|nos|nas|em|para|pra|com|e|o|a|os|as|que|se|um|uma|ao|a|por|pro)$/i;

    let phraseWords = [];
    if (isV4) {
      // Chunker semântico V4: jamais mistura duas sentenças nem deixa preposição/artigo órfão no final!
      let t0Idx = activeIdx, t1Idx = activeIdx;
      while (t0Idx > 0 && (curTurn == null || list[t0Idx - 1].turn === curTurn)) t0Idx--;
      while (t1Idx + 1 < list.length && (curTurn == null || list[t1Idx + 1].turn === curTurn)) t1Idx++;
      const chunks = [];
      let curChunk = [];
      for (let i = t0Idx; i <= t1Idx; i++) {
        curChunk.push(list[i]);
        const raw = String(list[i].raw || list[i].w || '');
        const cleanW = String(list[i].w || raw).toLowerCase().replace(/[^a-zà-ÿ0-9]/g, '');
        const hasHardPunct = /[.!?…]+$/.test(raw);
        const hasSoftPunct = /[,;:]+$/.test(raw);
        const rem = t1Idx - i;
        if (hasHardPunct || (hasSoftPunct && curChunk.length >= 2)) {
          chunks.push(curChunk); curChunk = []; continue;
        }
        if (curChunk.length >= maxPerChunk) {
          if (STOP_TAIL_RE.test(cleanW) && curChunk.length > 2 && rem >= 1) {
            const holdLast = curChunk.pop();
            chunks.push(curChunk);
            curChunk = [holdLast];
          } else {
            chunks.push(curChunk);
            curChunk = [];
          }
        }
      }
      if (curChunk.length) {
        if (curChunk.length === 1 && chunks.length && chunks[chunks.length - 1].length < maxPerChunk + 1) {
          const prevChunk = chunks[chunks.length - 1];
          const prevLast = String(prevChunk[prevChunk.length - 1].raw || '');
          if (!/[.!?…]+$/.test(prevLast)) {
            prevChunk.push(curChunk[0]);
            curChunk = [];
          }
        }
        if (curChunk.length) chunks.push(curChunk);
      }
      for (const ch of chunks) {
        if (ch.some((w) => (w.i != null ? w.i === activeIdx : w === list[activeIdx]))) {
          phraseWords = ch;
          break;
        }
      }
    } else {
      // Agrupa blocos contínuos dentro do mesmo turno (modo V2/V3 legado)
      let turnStart = activeIdx;
      while (turnStart > 0 && list[turnStart - 1].turn === curTurn) turnStart--;
      const posInTurn = activeIdx - turnStart;
      const chunkIdx = Math.floor(posInTurn / maxPerChunk);
      let chunkStart = turnStart + chunkIdx * maxPerChunk;
      for (let i = chunkStart; i < Math.min(list.length, chunkStart + maxPerChunk); i++) {
        if (curTurn != null && list[i].turn != null && list[i].turn !== curTurn) break;
        phraseWords.push(list[i]);
      }
    }
    if (!phraseWords.length) phraseWords.push(list[activeIdx]);
    const textLine = phraseWords.map((w) => w.raw || w.w).join(' ');
    const sp = list[activeIdx].sp || 'bugui';
    const isBugui = B.normalizeSpeakerId(sp) === 'bugui';
    const viralHL = opts.highlightMode !== 'plain';
    const customKw = opts.yellowWords ? new Set(opts.yellowWords.map((k) => k.toLowerCase())) : null;

    if (isV2) {
      const L = root.Layout;
      const bnd = (L && L.getBounds) ? L.getBounds(W, H) : {
        isWidescreen: W > H,
        safeLeft: W > H ? 84 : 60,
        safeMaxX: W > H ? W - 84 : 890,
        subtitleLane: W > H
          ? { top: 948, bottom: 1044, centerY: 996, maxWidth: 1460, centerX: Math.round(W * 0.5) }
          : { top: 1320, bottom: 1460, centerY: 1390, maxWidth: 800, centerX: 475 }
      };
      const wideV2 = bnd.isWidescreen;
      const compactWide = wideV2 && (opts.compact16x9 || opts.mode === 'compact16x9');
      const laneTop = bnd.subtitleLane.top;
      const laneBot = bnd.subtitleLane.bottom;
      const laneCx = bnd.subtitleLane.centerX;
      const padHalf = compactWide ? 24 : (wideV2 ? 34 : 44);
      const capY = M.clamp(opts.y ?? (compactWide ? laneBot - 28 : bnd.subtitleLane.centerY), laneTop + padHalf, laneBot - padHalf);
      const fontSize = Math.max(compactWide ? 26 : (wideV2 ? 34 : 38), opts.size || (compactWide ? 31 : (wideV2 ? 44 : 54)));
      const maxLineW = Math.min(opts.maxWidth ?? (wideV2 ? 1360 : 780), bnd.subtitleLane.maxWidth - 24);

      g.save();
      D.setFont(g, { size: fontSize, weight: 900, family: F.display });
      const wordGap = Math.round(fontSize * (wideV2 ? 0.30 : 0.34));
      const rawWidths = phraseWords.map((w) => g.measureText(w.raw || w.w).width);
      const totalRawW = rawWidths.reduce((a, b) => a + b, 0) + wordGap * Math.max(0, phraseWords.length - 1);
      const scale = totalRawW > maxLineW ? maxLineW / totalRawW : 1;
      const fSize = Math.max(compactWide ? 22 : (wideV2 ? 28 : 30), Math.round(fontSize * scale));
      const gapScaled = wordGap * scale;
      const scaledTotalW = totalRawW * scale;
      let curX = laneCx - scaledTotalW * 0.5;

      const bgPadX = compactWide ? 20 : (wideV2 ? 32 : 28);
      const bgH = compactWide ? Math.min(58, Math.max(44, fSize + 18)) : (wideV2 ? Math.min(84, Math.max(64, fSize + 26)) : Math.min(126, Math.max(76, fSize + 36)));
      const bgW = Math.min(maxLineW + 52, scaledTotalW + bgPadX * 2);
      const bgX = laneCx - bgW * 0.5;
      const bgY = capY - bgH * 0.5;
      const spAccent = isBugui ? '#ff856d' : '#67e8f9';
      const capStroke = (root.DS && root.DS.strokeColor) ? root.DS.strokeColor(spAccent, 0.40) : P.outline;
      const boxAge = Math.max(0, T - (phraseWords[0] ? phraseWords[0].start : T));
      const boxSc = boxAge < 0.12 ? M.lerp(0.90, 1.0, M.ease.outBack(M.clamp(boxAge / 0.12))) : 1.0;

      g.save();
      g.translate(laneCx, capY);
      g.scale(boxSc, boxSc);
      g.translate(-laneCx, -capY);
      if (compactWide) {
        D.rr(g, bgX, bgY, bgW, bgH, 14, 'rgba(6, 10, 28, 0.42)');
      } else {
        D.rr(g, bgX + 4, bgY + 6, bgW, bgH, wideV2 ? 20 : 24, 'rgba(0, 0, 0, 0.44)');
        D.rr(g, bgX, bgY, bgW, bgH, wideV2 ? 20 : 24, 'rgba(11, 15, 38, 0.90)', capStroke, 4.8);
      }

      for (let i = 0; i < phraseWords.length; i++) {
        const w = phraseWords[i];
        const isCurrent = (w.i != null ? w.i === activeIdx : w === list[activeIdx]);
        const cleanW = String(w.w || w.raw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        const isHot = viralHL && (_impactRe.test(cleanW) || (customKw && customKw.has(cleanW)));
        const rawTxt = w.raw || w.w;
        const wordCoreW = rawWidths[i] * scale;
        const age = Math.max(0, T - w.start);
        const pop = isCurrent ? M.lerp(1.15, 1.04, M.ease.outBack(M.clamp(age / 0.13))) : 1.0;

        if (isCurrent) {
          D.rr(g, curX - 11, capY - fSize * 0.54, wordCoreW + 22, fSize * 1.08, 13, M.rgba(isHot ? P.yellow : spAccent, 0.30));
        }
        const fillCol = isCurrent ? (isHot ? P.yellow : spAccent) : (isHot ? '#fef08a' : '#f8fafc');
        g.save();
        g.translate(curX + wordCoreW * 0.5, capY + 2);
        g.scale(pop, pop);
        D.text(g, rawTxt, 0, 0, {
          size: fSize, weight: 900, family: F.display, fill: fillCol,
          stroke: '#090c1d', strokeW: Math.max(7, Math.round(fSize * 0.19)),
          align: 'center', base: 'middle'
        });
        g.restore();
        curX += wordCoreW + gapScaled;
      }
      g.restore();
      g.restore();
      if (L.registerCaption) {
        L.registerCaption({ x: bgX, y: bgY, w: bgW, h: bgH }, { wordCount: phraseWords.length, text: textLine, speaker: B.normalizeSpeakerId(sp) });
      }
      return;
    }

    const capY = opts.y || (isWidescreen ? (H - 96) : (opts.style === 'center_giant' ? H * 0.64 : (H > W ? H - 460 : H - 150)));
    const fontSize = opts.size || (isWidescreen ? 46 : (H > W ? (opts.style === 'center_giant' ? 74 : (opts.style === 'kinetic' ? 46 : 36)) : 34));

    // Modo Widescreen Cinema 16:9 ('widescreen_cinema' — barra limpa no rodapé y=984, 5 palavras, zero poluição da cena)
    if (isWidescreen) {
      g.save();
      D.setFont(g, { size: fontSize, weight: 900, family: F.display });
      const wordGap = Math.round(fontSize * 0.30);
      const rawWidths = phraseWords.map((w) => g.measureText(w.raw || w.w).width);
      const totalRawW = rawWidths.reduce((a, b) => a + b, 0) + wordGap * Math.max(0, phraseWords.length - 1);
      const maxTextW = W * 0.64;
      const scale = totalRawW > maxTextW ? maxTextW / totalRawW : 1;
      const fSize = Math.round(fontSize * scale);
      const gapScaled = wordGap * scale;
      const textScaledW = totalRawW * scale;
      const barW = Math.min(W * 0.84, Math.max(760, textScaledW + 250));
      const barH = 92;
      const barX = W * 0.5 - barW * 0.5;
      const barY = capY - barH * 0.5;
      const spColor = isBugui ? P.teal : P.yellow;

      D.rr(g, barX + 5, barY + 7, barW, barH, 24, 'rgba(0,0,0,0.45)');
      D.rr(g, barX, barY, barW, barH, 24, 'rgba(6, 10, 28, 0.92)', '#090c1d', 6);
      D.rr(g, barX + 4, barY + 4, barW - 8, barH - 8, 20, null, spColor, 3);

      // Pílula do falante à esquerda da barra
      const pillW = 114, pillH = 44;
      const pillX = barX + 24, pillY = capY - pillH * 0.5;
      D.rr(g, pillX, pillY, pillW, pillH, 14, spColor, '#090c1d', 4);
      D.text(g, isBugui ? 'BUGUI' : 'LUA', pillX + pillW * 0.5, capY + 2, {
        size: 20, weight: 900, family: F.display, fill: '#090c1d', align: 'center', base: 'middle'
      });

      const contentLeft = pillX + pillW + 24;
      const contentRight = barX + barW - 28;
      let curX = contentLeft + Math.max(0, (contentRight - contentLeft - textScaledW) * 0.5);
      for (let i = 0; i < phraseWords.length; i++) {
        const w = phraseWords[i];
        const isCurrent = (w.i != null ? w.i === activeIdx : w === list[activeIdx]);
        const cleanW = (w.w || (w.raw || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
        const isHot = viralHL && (_impactRe.test(cleanW) || (customKw && customKw.has(cleanW)));
        const rawTxt = w.raw || w.w;
        const wordCoreW = rawWidths[i] * scale;
        const age = Math.max(0, T - w.start);
        const pop = isCurrent ? M.lerp(1.14, 1.06, M.ease.outCubic(M.clamp(age / 0.12))) : 1.0;
        const fillCol = isCurrent ? '#ffd23f' : (isHot ? P.yellow : '#f8fafc');
        g.save();
        g.translate(curX + wordCoreW * 0.5, capY + 2);
        g.scale(pop, pop);
        D.text(g, rawTxt, 0, 0, {
          size: fSize, weight: 900, family: F.display, fill: fillCol,
          stroke: '#090c1d', strokeW: Math.max(6, Math.round(fSize * 0.16)),
          align: 'center', base: 'middle'
        });
        g.restore();
        curX += wordCoreW + gapScaled;
      }
      g.restore();
      return;
    }

    // Modo V12/V14 Cinético Flutuante ('kinetic' = 4 palavras rodapé | 'center_giant' = 1-2 palavras 74px no centro)
    if (opts.style === 'kinetic' || opts.style === 'center_giant') {
      const showSp = opts.style === 'center_giant' ? (opts.showSpeaker === true) : (opts.showSpeaker !== false);
      g.save();
      D.setFont(g, { size: fontSize, weight: 900, family: F.display });
      const wordGap = Math.round(fontSize * 0.34);
      const rawWidths = phraseWords.map((w) => g.measureText(w.raw || w.w).width);
      const totalRawW = rawWidths.reduce((a, b) => a + b, 0) + wordGap * Math.max(0, phraseWords.length - 1);
      const maxLineW = W * 0.88;
      const scale = totalRawW > maxLineW ? maxLineW / totalRawW : 1;
      const fSize = Math.round(fontSize * scale);
      const gapScaled = wordGap * scale;
      let curX = W / 2 - (totalRawW * scale) / 2;

      if (showSp) {
        const spLabel = isBugui ? 'BUGUI' : 'LUA';
        const spColor = isBugui ? P.coral : P.cyan;
        D.rr(g, W / 2 - 64, capY - fSize * 1.15 - 32, 128, 28, 10, spColor, P.outline, 4);
        D.text(g, spLabel, W / 2, capY - fSize * 1.15 - 17, {
          size: 16, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle'
        });
      }

      for (let i = 0; i < phraseWords.length; i++) {
        const w = phraseWords[i];
        const isCurrent = (w.i != null ? w.i === activeIdx : w === list[activeIdx]);
        const cleanW = (w.w || (w.raw || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
        const isHot = viralHL && (_impactRe.test(cleanW) || (customKw && customKw.has(cleanW)));
        const rawTxt = w.raw || w.w;
        const wordCoreW = rawWidths[i] * scale;
        const age = Math.max(0, T - w.start);
        const pop = isCurrent ? M.lerp(1.16, 1.07, M.ease.outCubic(M.clamp(age / 0.12))) : 1.0;
        const fillCol = isCurrent ? (isHot ? P.yellow : (isBugui ? '#ff856d' : '#67e8f9')) : (isHot ? P.yellow : P.white);
        g.save();
        g.translate(curX + wordCoreW * 0.5, capY);
        g.scale(pop, pop);
        D.text(g, rawTxt, 0, 0, {
          size: fSize, weight: 900, family: F.display, fill: fillCol,
          stroke: P.outline, strokeW: Math.max(12, Math.round(fSize * 0.25)),
          shadow: { x: 0, y: 10, color: 'rgba(9,12,29,0.78)' },
          align: 'center', base: 'middle'
        });
        g.restore();
        curX += wordCoreW + gapScaled;
      }
      g.restore();
      return;
    }

    g.save();
    D.setFont(g, { size: fontSize, weight: 900, family: F.display });
    const fullW = g.measureText(textLine).width;
    const boxW = Math.min(W * 0.88, fullW + 76);
    const boxH = 74;

    if (opts.showSpeaker !== false) {
      const spLabel = isBugui ? 'BUGUI' : 'LUA';
      const spColor = isBugui ? P.coral : P.yellow;
      D.rr(g, W / 2 - 78, capY - boxH / 2 - 32, 156, 30, 10, spColor, P.outline, 4);
      D.text(g, spLabel, W / 2, capY - boxH / 2 - 11, {
        size: 17, weight: 900, family: F.display, fill: P.outline, align: 'center'
      });
    }

    D.rr(g, (W - boxW) / 2, capY - boxH / 2, boxW, boxH, 22, 'rgba(11, 14, 41, 0.94)', P.outline, 5);

    const scale = fullW > boxW - 48 ? (boxW - 48) / fullW : 1;
    let curX = W / 2 - (fullW * scale) / 2;
    for (let i = 0; i < phraseWords.length; i++) {
      const w = phraseWords[i];
      const isCurrent = (w.i != null ? w.i === activeIdx : w === list[activeIdx]);
      const cleanW = (w.w || (w.raw || '').toLowerCase()).replace(/[^a-z0-9]/g, '');
      const isHot = viralHL && (_impactRe.test(cleanW) || (customKw && customKw.has(cleanW)));
      const rawTxt = w.raw || w.w;
      const wStr = rawTxt + (i < phraseWords.length - 1 ? ' ' : '');
      const wW = g.measureText(wStr).width * scale;
      const wordCoreW = g.measureText(rawTxt).width * scale;
      const fSize = Math.round(fontSize * scale);
      if (isCurrent) {
        const pillCol = isHot ? P.yellow : (isBugui ? P.coral : P.cyan);
        const textCol = (isHot || !isBugui) ? P.outline : P.white;
        const txtX = curX + wordCoreW * 0.5;
        D.rr(g, curX - 6, capY - 27, wordCoreW + 12, 48, 11, pillCol, P.outline, 2.5);
        g.save();
        g.translate(txtX, capY + 2);
        g.scale(1.06, 1.06);
        D.text(g, rawTxt, -wordCoreW * 0.5, 6, {
          size: fSize, weight: 900, family: F.display, fill: textCol
        });
        g.restore();
      } else {
        D.text(g, wStr, curX, capY + 8, {
          size: fSize, weight: isHot ? 900 : 800, family: F.display, fill: isHot ? P.yellow : P.white
        });
      }
      curX += wW;
    }
    g.restore();
  };

  // =========================================================================
  // 3. RIG CANÔNICO V4/V8 BUGUI (Geometria Exata + 3/4, Lean, IK & Estados Físicos)
  // =========================================================================
  B.bugui = function (g, o) {
    o = B.resolveCareta(o || {}, B.CARETAS);
    const LYT = root.Layout;
    const DS = root.DS;
    const isV2 = !!(o.v2 || (LYT && LYT.isV2()));
    const isV4 = !!(o.v4Ultra || (LYT && typeof LYT.isV4Ultra === 'function' && LYT.isV4Ultra()));
    const isV3 = !!(o.v3Hybrid || isV4 || (LYT && typeof LYT.isV3Hybrid === 'function' && LYT.isV3Hybrid()));
    const charId = o.characterId || 'bugui';
    const scale = o.scale ?? 1.65, t = o.t ?? 0;
    const phys = (isV4 && root.PhysicsSim) ? root.PhysicsSim.sample(t, charId) : null;
    const rawOpen = M.clamp(o.open ?? 0, 0, 1);
    const hasTurns = !!(root.SPEAKER_TURNS && root.SPEAKER_TURNS.length);
    const activeSp = o.activeSpeaker !== undefined
      ? (o.activeSpeaker === null ? null : B.normalizeSpeakerId(o.activeSpeaker))
      : (hasTurns ? B.voiceState(t, root.VOICE_FPS || 60).activeSpeaker : null);
    const canSpeak = activeSp === null ? (rawOpen > 0.04) : (activeSp === charId);
    const open = canSpeak ? rawOpen : 0;
    const lockedClosed = !canSpeak && rawOpen > 0.04;
    const effectiveViseme = canSpeak ? B.normalizeViseme(o.viseme) : 'closed';

    const mood = o.mood || 'confident'; // smug|confident|holding_breath|pain|shock|scream|pant|curious|frozen|serious
    const action = o.action || 'idle';  // idle|run|walk|sit|crouch_jump|lie_flat|star_pose|wring|point_nose|hands_on_ears|puff_chest|thinking|wave|shock_freeze|reach_prop|point_argue|flail_panic
    const outfit = o.outfit || 'casual'; // casual|towel|pajamas|workout
    const charState = o.state || 'normal'; // normal|wet|sweating|freezing|flushed
    const damageLevel = M.clamp(o.damageLevel ?? 0, 0, 5); // 0..5 desgaste progressivo contínuo para Vídeos Longos (Pilares 2 e 3)
    const dmg01 = damageLevel / 5;

    let x = o.x ?? 540, y = o.y ?? (isV2 && LYT ? LYT.ACTOR_FLOOR_MAX : 1440);
    if (isV2 && LYT && o.autoClamp !== false && action !== 'lie_flat' && action !== 'star_pose') {
      const clampFn = LYT.clampActorInView || LYT.clampActor;
      const clamped = clampFn(g, x, y, 90 * scale, 338 * scale, 10 * scale, { allowBleed: !!o.allowBleed, headTop: 338 * scale, headChestFloor: 155 * scale });
      x = clamped.x;
      y = clamped.y;
    }

    const listenLookX = (!canSpeak && o.lookX == null && o.speakerX != null) ? M.clamp((o.speakerX - x) / 360, -0.85, 0.85) : 0.25;
    const lookX = M.clamp(o.lookX ?? listenLookX, -1, 1);
    const lookY = M.clamp(o.lookY ?? -0.15, -1, 1);
    const dir = o.dir || 1;
    const turn = M.clamp(o.turn ?? 0, -1, 1);
    const lean = o.lean ?? 0;
    const airborne = !!o.airborne;
    const gf = M.clamp(o.gForceSquish ?? 0, 0, 1);
    const windBlast = M.clamp(o.windBlast ?? 0, -1, 1);
    const freezeCrust = M.clamp(charState === 'freezing' ? Math.max(o.freezeCrust ?? 0, 0.78) : (o.freezeCrust ?? 0), 0, 1);
    const charredSmoke = M.clamp(Math.max(o.charredSmoke ?? 0, damageLevel >= 4.4 ? (damageLevel - 4.4) * 0.95 : 0), 0, 1);
    const xrayFlash = M.clamp(o.xrayFlash ?? 0, 0, 1);
    const dmgHeat = (!o.pallor && damageLevel >= 1.0 && damageLevel < 4.3) ? M.clamp((damageLevel - 0.8) * 0.16, 0, 0.52) : 0;
    const faceHeat = M.clamp(charState === 'flushed' ? Math.max(o.faceHeat ?? 0, 0.44) : Math.max(o.faceHeat ?? 0, dmgHeat), 0, 1);
    const isWet = charState === 'wet' || !!o.wet;
    const isSweaty = charState === 'sweating' || !!o.sweaty || damageLevel >= 2.2;
    const isSweatDrops = isSweaty || charState === 'flushed' || damageLevel >= 1.8 || !!o.sweatDrops || (!canSpeak && (mood === 'pain' || mood === 'shock'));
    const envTint = (typeof o.envTint === 'string' && o.envTint[0] === '#') ? o.envTint : null;
    const envAmt = envTint ? M.clamp(o.envTintAmt ?? 0.22, 0, 0.72) : 0;
    const cinemaLight = (o.cinemaLight && typeof o.cinemaLight === 'object') ? o.cinemaLight : null;
    const rimLight = (cinemaLight && cinemaLight.rimColor) ? cinemaLight.rimColor : (o.rimLight || null);
    const rimSide = (cinemaLight && cinemaLight.dir != null)
      ? ((cinemaLight.dir >= 0) ? 1 : -1)
      : ((o.rimSide ?? 1) >= 0 ? 1 : -1);
    const isBackView = !!o.backView;
    const sugarJitter = M.clamp(o.sugarJitter ?? 0, 0, 1);
    const teethTint = M.clamp(o.teethTint ?? 0, 0, 1);
    const toothColor = teethTint > 0.02
      ? M.mix(P.white, teethTint > 0.65 ? '#ca8a04' : '#fde047', teethTint)
      : P.white;

    let skinColor = (o.frozenTint || charState === 'freezing') ? P.skinFrozen : ((o.sweatFlush || charState === 'sweating') ? '#ffcab0' : (o.isSunburned ? P.skinSunburn : P.skin));
    if (faceHeat > 0.02) skinColor = M.mix(skinColor, faceHeat > 0.7 ? '#ef4444' : '#fb923c', Math.min(0.82, faceHeat * 0.85));
    if (o.pallor || damageLevel >= 4.2) {
      const palAmt = M.clamp(o.pallor ?? ((damageLevel - 4.0) * 0.48), 0, 0.65);
      skinColor = M.mix(skinColor, '#cbd5e1', palAmt);
    }
    if (freezeCrust > 0.35 && !o.frozenTint && charState !== 'freezing') skinColor = M.mix(skinColor, P.skinFrozen, Math.min(1, freezeCrust));
    if (charredSmoke > 0.35) skinColor = M.mix(skinColor, '#9ca3af', charredSmoke * 0.35);
    if (typeof o.skinTint === 'string' && o.skinTint) skinColor = M.mix(skinColor, o.skinTint, M.clamp(o.skinTintAmt ?? 0.85, 0, 1));
    if (envTint && envAmt > 0.01) skinColor = M.mix(skinColor, envTint, envAmt);

    const baseShirt = outfit === 'pajamas' ? '#4338ca' : (outfit === 'workout' ? '#0284c7' : (outfit === 'towel' ? skinColor : P.teal));
    const basePants = outfit === 'pajamas' ? '#312e81' : (outfit === 'workout' ? '#1e293b' : (outfit === 'towel' ? skinColor : P.pants));
    const shirtColor = (envTint && envAmt > 0.01) ? M.mix(baseShirt, envTint, Math.min(0.75, envAmt * 1.15)) : baseShirt;
    const pantsColor = (envTint && envAmt > 0.01) ? M.mix(basePants, envTint, Math.min(0.65, envAmt * 0.85)) : basePants;
    const backPantsColor = (envTint && envAmt > 0.01) ? M.mix('#1e2230', envTint, Math.min(0.65, envAmt * 0.85)) : '#1e2230';
    const useColoredOutline = isV2 && DS && o.flatOutline !== true;
    const outlineInk = useColoredOutline ? DS.strokeColor(baseShirt === skinColor ? '#475569' : baseShirt, 0.40) : P.outline;
    const skinInk = useColoredOutline ? DS.strokeColor(skinColor, 0.44) : P.outline;
    const hairInk = useColoredOutline ? DS.strokeColor(P.hair, 0.40) : P.outline;

    // Idle contínuo V2: respiração torácica 1.00..1.025 preservando volume + troca sutil de peso
    const breathCycle = Math.sin(t * 3.4);
    const breath01 = 0.5 + 0.5 * breathCycle;
    const isBreathHold = mood === 'holding_breath';
    const breathScaleY = isBreathHold ? 1.09 + Math.sin(t * 6) * 0.025 : 1.0 + 0.025 * breath01;
    const breathScaleX = isBreathHold ? 1.04 : 1 / Math.sqrt(breathScaleY);

    const weightCycle = Math.sin(t * 1.9);
    const weightShiftX = (!airborne && (action === 'idle' || action === 'puff_chest' || action === 'point_nose' || action === 'thinking')) ? weightCycle * 5.0 : 0;
    const dmgSlouch = damageLevel >= 1.5 ? M.clamp((damageLevel - 1.5) * 0.032, 0, 0.11) : 0;
    const torsoTilt = ((action === 'idle') ? weightCycle * 0.028 : (action === 'puff_chest' ? -0.05 : (action === 'reach_prop' ? 0.08 : 0))) + dmgSlouch;

    const hopY = airborne
      ? Math.sin(t * 7.5) * 14
      : action === 'run'
      ? -Math.abs(Math.sin(t * 14)) * 18
      : action === 'walk'
      ? -Math.abs(Math.sin(t * 7)) * 8
      : (mood === 'scream' && canSpeak ? -Math.abs(Math.sin(t * 20)) * 10 : 0);

    const velX = o.velX || 0;
    const velY = o.velY || 0;
    const smear = M.clamp(o.smear ?? 0, 0, 1);

    // Follow-through nativo (2 a 4 frames de atraso em cabeça, cabelo e acessórios) + peso de exaustão (damageLevel)
    const speechBounce = open > 0.10 ? -Math.sin(Math.min(1, open * 1.15) * Math.PI) * 5.5 : 0;
    const breathHeadOffset = (breathScaleY - 1.0) * -90;
    const dmgHeadDrop = damageLevel >= 2.0 ? M.clamp((damageLevel - 2.0) * 3.2, 0, 9.5) : 0;
    const headBobY = breathHeadOffset + speechBounce + dmgHeadDrop + (o.headFollowY ?? 0) + M.clamp(velY * 0.015, -6, 8);
    const headTilt = -torsoTilt * 0.55 + dmgSlouch * 0.65 + Math.sin((t - 0.05) * 1.9 - 0.45) * 0.032 + (mood === 'curious' || action === 'thinking' ? 0.08 : 0) + windBlast * 0.06 - M.clamp(velX * 0.00018, -0.10, 0.10);
    const hairFollow = o.hairFollowRot != null
      ? o.hairFollowRot - torsoTilt * 0.65 + windBlast * 0.12
      : (-torsoTilt * 0.85 + Math.sin((t - 0.067) * 1.9 - 0.9) * 0.055 + windBlast * 0.14 - M.clamp(velX * 0.00042, -0.24, 0.24) + M.clamp(velY * 0.00022, -0.14, 0.14));

    const autoDmgEye = o.eyeStyle || (damageLevel >= 4.7 ? 'dizzy_spiral' : (damageLevel >= 3.8 ? 'pinprick_panic' : (damageLevel >= 2.6 && mood !== 'shock' && mood !== 'scream' ? 'tired_droop' : undefined)));
    const eyeInfo = B.resolveEyeExpression(autoDmgEye, mood, charState, { v3Hybrid: isV3 });
    const noBlinkEyes = ['pinprick_panic', 'pain_squint', 'bug_eyes', 'cry_gush', 'rage_fire', 'soul_left', 'freeze_crack', 'hypno_spiral', 'star_hype'];
    const blink = (M.blink(t, o.seed || 3) > 0.35) && !noBlinkEyes.includes(eyeInfo.expr) && mood !== 'scream';
    const sac = o.saccade === false ? { x: 0, y: 0 } : M.saccade(t, (o.seed || 3) + 11, 1.55);
    const px = M.clamp(lookX + sac.x * 0.18, -1, 1) * 5.5;
    const py = M.clamp(lookY + sac.y * 0.14, -1, 1) * 4.5;
    const sqImp = o.squashImpulseT != null ? M.squashImpulse(t, o.squashImpulseT, o.squashImpulseStrength ?? -0.22) : { sx: 1, sy: 1 };
    const baseSq = o.squash ? M.squashStretch(o.squash) : { sx: 1, sy: 1 };
    const speakSq = (o.vividBounce && canSpeak && open > 0.14) ? M.squashStretch(Math.sin(t * 22) * open * 0.048) : { sx: 1, sy: 1 };
    const sqX = (o.squashX ?? baseSq.sx) * sqImp.sx * speakSq.sx * (1 + gf * 0.22);
    const sqY = (o.squashY ?? baseSq.sy) * sqImp.sy * speakSq.sy * (1 - gf * 0.18);
    const dmgTremor = damageLevel >= 2.8 ? M.clamp((damageLevel - 2.6) * 1.45, 0, 3.6) : 0;
    const shiverAmp = Math.max(dmgTremor, sugarJitter * 3.8, o.shiver ? (typeof o.shiver === 'number' ? o.shiver : 4.5) : (freezeCrust > 0.2 ? freezeCrust * 3.8 : 0));
    const shiverX = shiverAmp > 0 ? Math.sin(t * 58) * shiverAmp : 0;
    const faceOffX = turn * 16 + windBlast * 6 + (o.headFollowX ?? 0) * 0.45;
    const torsoTurnX = turn * 12;
    const isLying = action === 'lie_flat' || action === 'star_pose';

    const toLocalArm = (pt) => {
      if (!pt) return null;
      if (o.handSpace !== 'world') return pt;
      let lx = (pt[0] - (x + shiverX)) / (scale * dir * sqX);
      let ly = (pt[1] - (y + hopY)) / (scale * sqY);
      if (isLying) {
        const dx = lx - 10, dy = ly + 48;
        lx = -dy;
        ly = dx;
      }
      if (lean) {
        const dx = lx, dy = ly + 88;
        const c = Math.cos(-lean), s = Math.sin(-lean);
        lx = dx * c - dy * s;
        ly = dx * s + dy * c - 88;
      }
      return [lx, ly];
    };
    const lTarget = toLocalArm(o.leftHandTarget);
    const rTarget = toLocalArm(o.handTarget);

    if (isV2 && LYT) {
      if (root.__QA_TELEMETRY__) {
        root.__QA_TELEMETRY__.rigCalls = root.__QA_TELEMETRY__.rigCalls || [];
        root.__QA_TELEMETRY__.rigCalls.push({ actorId: charId, action, prop: o.prop || null, careta: o.careta || null, mood });
      }
      const halfW = (action === 'lie_flat' || action === 'star_pose') ? 160 * scale : 82 * scale;
      const topExt = (action === 'lie_flat' || action === 'star_pose') ? 120 * scale : 330 * scale;
      LYT.registerActor({
        id: charId,
        bbox: { x: x - halfW, y: y - topExt, w: halfW * 2, h: topExt + 10 * scale },
        headBox: { x: x - 72 * scale, y: y - 330 * scale, w: 144 * scale, h: 175 * scale },
        mouthOpen: isBackView ? 0 : open,
        viseme: isBackView ? 'closed' : effectiveViseme,
        activeSpeaker: activeSp,
        lockedClosed: isBackView ? false : lockedClosed,
        outfit,
        state: charState,
        damageLevel: +damageLevel.toFixed(2),
        eyeExpression: eyeInfo.expr,
        requestedEye: eyeInfo.requested,
        eyeViolating: eyeInfo.violated,
        mood,
        allowBleed: !!o.allowBleed
      }, g);
    }

    g.save();
    g.translate(x + shiverX, y + hopY);
    g.scale(scale * dir * sqX, scale * sqY);

    // Sombra suave de contato no piso y = 6 (omitida quando sentado ou noShadow)
    if (!o.noShadow && !o.seated) {
      const sRx = airborne ? 36 : (isLying ? 175 : 70);
      const sRy = airborne ? 8 : (isLying ? 18 : 14);
      const sX = isLying ? -140 : weightShiftX * 0.4;
      const sY = airborne ? 26 : 6;
      if (DS) DS.contactShadow(g, sX, sY, sRx, sRy, outlineInk, airborne ? 0.16 : 0.34);
      else D.shadowEllipse(g, sX, sY, sRx, sRy, airborne ? 0.16 : 0.36);
      if (isWet && !airborne) {
        g.fillStyle = 'rgba(56, 189, 248, 0.28)';
        g.beginPath(); g.ellipse(sX, sY + 2, 56, 10, 0, 0, M.TAU); g.fill();
      }
    }

    // Rastro Smear Cartoon V17 durante deslocamentos / snaps em alta velocidade
    if (smear > 0.16 && Math.hypot(velX, velY) > 150) {
      const svx = M.clamp(-velX / (scale * dir * 9.5), -95, 95);
      const svy = M.clamp(-velY / (scale * 9.5), -70, 70);
      g.save();
      g.globalAlpha = smear * 0.28;
      D.circle(g, svx * 0.7, -252 + svy * 0.7, 62, shirtColor);
      D.rr(g, svx * 0.7 - 42, -182 + svy * 0.7, 84, 96, 26, shirtColor);
      g.globalAlpha = smear * 0.55;
      [-280, -210, -140, -70].forEach((sy, idx) => {
        D.line(g, svx * (0.4 + idx * 0.12), sy, svx * 1.45, sy + svy * 0.35, 'rgba(255,255,255,0.75)', 4.5);
      });
      g.restore();
    }

    if (isLying) {
      g.translate(10, -48);
      g.rotate(-Math.PI / 2);
    }

    // Helper de calçados contextuais por outfit
    const drawContextualFoot = (fx, fy, ang, isLeft) => {
      g.save();
      g.translate(fx, fy);
      if (ang) g.rotate(ang);
      if (outfit === 'towel') {
        // Chinelo / pé molhado
        D.rr(g, isLeft ? -26 : -20, -8, 46, 10, 5, '#38bdf8', outlineInk, 4.5);
        g.fillStyle = skinColor; g.strokeStyle = skinInk; g.lineWidth = 4;
        g.beginPath(); g.ellipse(isLeft ? -3 : 3, -10, 17, 7, 0, 0, M.TAU); g.fill(); g.stroke();
        D.line(g, isLeft ? -14 : -6, -15, isLeft ? 6 : 14, -7, '#0284c7', 5);
      } else if (outfit === 'pajamas') {
        g.fillStyle = '#93c5fd'; g.strokeStyle = outlineInk; g.lineWidth = 5.5;
        g.beginPath();
        g.moveTo(-22, 0); g.lineTo(24, 0); g.quadraticCurveTo(26, -17, 5, -19);
        g.lineTo(-18, -15); g.closePath(); g.fill(); g.stroke();
        D.line(g, -20, -4, 22, -4, '#312e81', 3.5);
      } else {
        const stripeCol = outfit === 'workout' ? P.yellow : P.teal;
        g.fillStyle = P.white; g.strokeStyle = outlineInk; g.lineWidth = 6.5;
        g.beginPath();
        g.moveTo(-22, 0); g.lineTo(24, 0); g.quadraticCurveTo(26, -18, 5, -20);
        g.lineTo(-18, -16); g.closePath(); g.fill(); g.stroke();
        D.line(g, -20, -4, 22, -4, stripeCol, 3.5);
      }
      g.restore();
    };

    const legStrokeInk = outfit === 'towel' ? skinInk : outlineInk;
    const legUpperCol = (isBack) => outfit === 'towel' ? (isBack ? M.shade(skinColor, -0.08) : skinColor) : (isBack ? backPantsColor : pantsColor);
    const legLowerCol = (isBack) => (outfit === 'towel' || outfit === 'workout') ? (isBack ? M.shade(skinColor, -0.08) : skinColor) : (isBack ? backPantsColor : pantsColor);

    const drawArticulatedLeg = (hx, hy, kx, ky, fx, fy, isBack) => {
      g.strokeStyle = legStrokeInk; g.lineWidth = 27;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
      g.strokeStyle = legUpperCol(isBack); g.lineWidth = 19;
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.stroke();
      g.strokeStyle = legLowerCol(isBack); g.lineWidth = 19;
      g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    };

    // PERNAS E TÊNIS (canônicas limpas; modo seated omite pernas flutuando no ar!)
    let legKneeL = [-26, -54], legFootL = [-28, -16], legKneeR = [26, -54], legFootR = [28, -16];
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (o.seated) {
      // Pernas sentadas em escorço natural na poltrona (quadril + coxas + joelhos + tênis apoiados)
      D.rr(g, -46, -100, 92, 34, 15, pantsColor, legStrokeInk, 6.5);
      drawArticulatedLeg(-24, -84, -36, -54, -32, -16, true);
      drawContextualFoot(-36, -2, -0.08, true);
      drawArticulatedLeg(24, -84, 36, -54, 32, -16, false);
      drawContextualFoot(36, -2, 0.08, false);
      // Joelhos dobrados voltados pra frente (leitura imediata de quem está sentado)
      D.circle(g, -34, -56, 14, backPantsColor, legStrokeInk, 5.5);
      D.circle(g, 34, -56, 14, pantsColor, legStrokeInk, 5.5);
    } else if (o.taperedLegs === true && root.RigV4 && !isLying) {
      const legsIK = root.RigV4.solveLegsIK(t, action, airborne, isLying, turn, weightShiftX);
      legKneeL = legsIK.left.knee;
      legFootL = legsIK.left.ankle;
      legKneeR = legsIK.right.knee;
      legFootR = legsIK.right.ankle;
      root.RigV4.drawV4Leg(g, legsIK.left, legUpperCol(true), legLowerCol(true), legStrokeInk, 6.0);
      drawContextualFoot(legFootL[0], legFootL[1] + 10, legsIK.left.footAng, true);
      root.RigV4.drawV4Leg(g, legsIK.right, legUpperCol(false), legLowerCol(false), legStrokeInk, 6.0);
      drawContextualFoot(legFootR[0], legFootR[1] + 10, legsIK.right.footAng, false);
    } else if (airborne && !isLying) {
      const kick = Math.sin(t * 16) * 22;
      legKneeL = [-36 + kick * 0.4, -46 + kick * 0.3];
      legFootL = [-52 - kick * 0.5, -18 + kick * 0.5];
      legKneeR = [36 - kick * 0.4, -48 - kick * 0.3];
      legFootR = [50 + kick * 0.5, -14 - kick * 0.5];
      drawArticulatedLeg(-20, -88, legKneeL[0], legKneeL[1], legFootL[0], legFootL[1], true);
      drawContextualFoot(legFootL[0], legFootL[1] + 10, -0.25 + kick * 0.01, true);
      drawArticulatedLeg(20, -88, legKneeR[0], legKneeR[1], legFootR[0], legFootR[1], false);
      drawContextualFoot(legFootR[0], legFootR[1] + 10, 0.25 - kick * 0.01, false);
    } else if (action === 'crouch_jump') {
      const springC = Math.sin(t * 9) * 5;
      legKneeL = [-44, -46 + springC * 0.5]; legFootL = [-24, -14];
      legKneeR = [48, -46 + springC * 0.5]; legFootR = [28, -14];
      drawArticulatedLeg(-22, -78 + springC, legKneeL[0], legKneeL[1], legFootL[0], -14, true);
      drawContextualFoot(legFootL[0], 0, 0, true);
      drawArticulatedLeg(20, -78 + springC, legKneeR[0], legKneeR[1], legFootR[0], -14, false);
      drawContextualFoot(legFootR[0], 0, 0, false);
    } else if (action === 'star_pose') {
      legKneeL = [-38, -53]; legFootL = [-56, -14];
      legKneeR = [38, -53]; legFootR = [56, -14];
      drawArticulatedLeg(-20, -92, legKneeL[0], legKneeL[1], legFootL[0], legFootL[1], true);
      drawContextualFoot(legFootL[0], -10, -0.35, true);
      drawArticulatedLeg(20, -92, legKneeR[0], legKneeR[1], legFootR[0], legFootR[1], false);
      drawContextualFoot(legFootR[0], -10, 0.35, false);
    } else if (action === 'sit') {
      legKneeL = [-8, -56]; legFootL = [-14, -14];
      legKneeR = [42, -56]; legFootR = [44, -14];
      drawArticulatedLeg(-24, -80, legKneeL[0], legKneeL[1], legFootL[0], -14, true);
      drawContextualFoot(legFootL[0], 0, 0, true);
      drawArticulatedLeg(18, -80, legKneeR[0], legKneeR[1], legFootR[0], -14, false);
      drawContextualFoot(legFootR[0], 0, 0, false);
    } else if (action === 'run' || action === 'walk') {
      const speed = action === 'run' ? 3.8 : 1.9;
      const stride = action === 'run' ? 42 : 26;
      const lift = action === 'run' ? 22 : 12;
      const ph = (t * speed) % 1;
      const drawLegMove = (off, isBack) => {
        const th = M.TAU * (ph + off);
        const lx = Math.sin(th) * stride;
        const ly = -Math.max(0, Math.cos(th)) * lift;
        const kx = lx * 0.45 + 8;
        const ky = -46 + ly * 0.5;
        if (isBack) { legKneeL = [kx, ky]; legFootL = [lx, -14 + ly]; }
        else { legKneeR = [kx, ky]; legFootR = [lx, -14 + ly]; }
        drawArticulatedLeg(isBack ? -14 : 14, -90, kx, ky, lx, -14 + ly, isBack);
        drawContextualFoot(lx, -2 + ly, Math.sin(th) * 0.25, isBack);
      };
      drawLegMove(0.5, true);
      drawLegMove(0, false);
    } else {
      // Stance natural em contrapposto 3/4 (joelhos com micro-flexão orgânica, nunca tubos retos simétricos)
      const hipShift = weightShiftX * 0.85 + turn * 7;
      const kneeIdleBend = breath01 * 2.2 + Math.sin(t * 2.1) * 1.4;
      const strideBias = Math.abs(turn) > 0.12 ? Math.sign(turn) * 5 : 4;
      const lxF = -30 + hipShift - Math.max(0, -turn * 4);
      const rxF = 30 + hipShift + Math.max(0, turn * 4);
      const lFootY = turn > 0.15 ? -18 : -16;
      const rFootY = turn < -0.15 ? -18 : -16;
      legKneeL = [-32 + weightShiftX * 0.45 - strideBias * 0.3, -53 + kneeIdleBend];
      legFootL = [lxF, lFootY];
      legKneeR = [31 + weightShiftX * 0.45 + strideBias * 0.4, -55 + kneeIdleBend * 0.6];
      legFootR = [rxF, rFootY];
      drawArticulatedLeg(-22, -92, legKneeL[0], legKneeL[1], lxF, lFootY, true);
      drawArticulatedLeg(22, -92, legKneeR[0], legKneeR[1], rxF, rFootY, false);
      drawContextualFoot(lxF - 2, lFootY + 16, -0.07 + turn * 0.06, true);
      drawContextualFoot(rxF + 2, rFootY + 16, 0.08 + turn * 0.06, false);
    }
    g.restore();

    // PIVÔ DA COLUNA (ombros e braços ancorados ao tronco sem deslocar na respiração/lean)
    g.save();
    if (lean) {
      g.translate(0, -88);
      g.rotate(lean);
      g.translate(0, 88);
    }

    const computeArmPose = (actName) => {
      if (root.RigV4) {
        const v4Pose = root.RigV4.computeV4ArmPose(actName, o, t, { canSpeak, open, torsoTurnX });
        if (v4Pose) return v4Pose;
      }
      const armSway = Math.sin(t * 2.1 - 0.4) * 5;
      const breathArm = (breathScaleY - 1.0) * 140;
      // Idle natural assimétrico (mão esquerda na cintura/relaxada, direita com dobra de cotovelo viva)
      let lC = [-78, -134 + breathArm * 0.4], lE = [-48 + armSway * 0.35, -94 + breathArm * 0.25];
      let rC = [76 + armSway * 0.6, -138 + breathArm * 0.5], rE = [64 - armSway * 0.8, -96 - breathArm * 0.2];
      if (airborne && actName === 'idle') {
        const fAir = Math.sin(t * 18) * 18;
        lC = [-88, -186]; lE = [-102, -228 + fAir];
        rC = [88, -186]; rE = [102, -228 - fAir];
      } else if (actName === 'run' || actName === 'walk') {
        const freq = actName === 'run' ? 12 : 6;
        const swing = Math.sin(t * freq) * (actName === 'run' ? 34 : 20);
        lC = [-68, -140]; lE = [-52 - swing, -95];
        rC = [68, -140]; rE = [52 + swing, -95];
      } else if (actName === 'wring') {
        const twist = Math.sin(t * 14) * 6;
        lC = [-75, -130]; lE = [-14, -108 + twist];
        rC = [75, -130]; rE = [14, -108 - twist];
      } else if (actName === 'shiver' || actName === 'cold_huddle') {
        const tr = Math.sin(t * 38) * 3.2;
        lC = [-84, -138]; lE = [22 + tr, -146];
        rC = [84, -146]; rE = [-20 - tr, -130];
      } else if (actName === 'neck_hold') {
        const jolt = Math.sin(t * 20) * 3.5;
        lC = [-82, -136]; lE = [-56, -98];
        rC = [90, -182]; rE = [14 + torsoTurnX * 0.4 + jolt, -198 + Math.cos(t * 16) * 2.5];
      } else if (actName === 'wind_brace') {
        const wS = windBlast < 0 ? -1 : 1;
        lC = [-78, -136]; lE = [wS < 0 ? -24 : -50, wS < 0 ? -206 : -96];
        rC = [84, -162]; rE = [wS >= 0 ? 22 : 66, wS >= 0 ? -202 + Math.sin(t * 8) * 4 : -98];
      } else if (actName === 'smug_hip') {
        const gTalk = canSpeak ? Math.sin(t * 9) * (6 + open * 16) : Math.sin(t * 2.6) * 4;
        lC = [-84, -136]; lE = [-46, -96];
        rC = [84, -150]; rE = [94 + gTalk * 0.5, -136 - Math.abs(gTalk)];
      } else if (actName === 'point_nose') {
        lC = [-78, -134]; lE = [-48, -94];
        rC = [82, -186]; rE = [14 + faceOffX * 0.8, -238 + Math.sin(t * 12) * 3.5];
      } else if (actName === 'hands_on_ears') {
        const jolt = Math.sin(t * 24) * 5;
        lC = [-94, -206]; lE = [-68 - jolt, -244];
        rC = [94, -206]; rE = [68 + jolt, -244];
      } else if (actName === 'puff_chest') {
        lC = [-86, -142]; lE = [-46, -104];
        rC = [88, -152]; rE = [58, -122 + (canSpeak ? -open * 18 : 0)];
      } else if (actName === 'thinking') {
        lC = [-78, -134]; lE = [-48, -94];
        rC = [86, -180]; rE = [22 + faceOffX * 0.6, -208 + Math.sin(t * 4) * 3];
      } else if (actName === 'wave') {
        lC = [-78, -134]; lE = [-48, -94];
        rC = [90, -198]; rE = [86 + Math.sin(t * 10) * 18, -250];
      } else if (actName === 'reach_prop' || o.prop) {
        lC = [-78, -134]; lE = [-48, -94];
        rC = [88, -155]; rE = [85, -135 + Math.sin(t * 4) * 4];
      } else if (actName === 'crouch_jump') {
        lC = [-86, -120]; lE = [-68, -76];
        rC = [86, -120]; rE = [68, -76];
      } else if (actName === 'lie_flat') {
        lC = [-88, -214]; lE = [-42, -254];
        rC = [88, -214]; rE = [42, -254];
      } else if (actName === 'star_pose') {
        lC = [-92, -176]; lE = [-108, -222];
        rC = [92, -176]; rE = [108, -222];
      } else if (actName === 'shock_freeze') {
        lC = [-84, -162]; lE = [-90, -142];
        rC = [86, -174]; rE = [98, -166];
      } else if (actName === 'point_argue') {
        const pWave = canSpeak ? open * 16 : 6;
        lC = [-82, -136]; lE = [-48, -96];
        rC = [90, -165]; rE = [112 + Math.sin(t * 11) * (8 + pWave * 0.35), -180 + Math.cos(t * 9) * 7];
      } else if (actName === 'flail_panic') {
        const fWave = Math.sin(t * 18) * 18;
        lC = [-90, -178]; lE = [-96, -218 + fWave];
        rC = [92, -192]; rE = [104, -238 - fWave * 0.85];
      } else if (open > 0.16 && canSpeak) {
        // Gesto assimétrico orgânico acompanhando sílabas da fala (sem abanar igual robô simétrico)
        const gGest = Math.sin(t * 8.5) * 14 + open * 24;
        lC = [-80, -136]; lE = [-48, -96];
        rC = [88, -154]; rE = [94 + Math.cos(t * 7) * 10, -134 - gGest * 0.9];
      }
      return { lCtrl: lC, lEnd: lE, rCtrl: rC, rEnd: rE };
    };

    const shY = -172 + breathHeadOffset * 0.72;
    const shL = [-40 + weightShiftX * 0.35 + torsoTurnX * 0.35, shY];
    const shR = [40 + weightShiftX * 0.35 + torsoTurnX * 0.35, shY];

    const curArms = computeArmPose(action);
    let { lCtrl, lEnd, rCtrl, rEnd } = curArms;
    if (o.prevAction && o.prevAction !== action && o.actionBlend != null && o.actionBlend < 1) {
      const prevArms = computeArmPose(o.prevAction);
      const ab = M.clamp(o.actionBlend, 0, 1);
      if (isV4 && root.RigV4) {
        lEnd = root.RigV4.blendArmPointPolar(shL, prevArms.lEnd, curArms.lEnd, ab);
        rEnd = root.RigV4.blendArmPointPolar(shR, prevArms.rEnd, curArms.rEnd, ab);
        const ikLB = M.ik2(shL[0], shL[1], lEnd[0], lEnd[1], 62, 60, -1);
        const ikRB = M.ik2(shR[0], shR[1], rEnd[0], rEnd[1], 62, 60, 1);
        lCtrl = [2 * ikLB.ex - 0.5 * (shL[0] + ikLB.hx), 2 * ikLB.ey - 0.5 * (shL[1] + ikLB.hy)];
        rCtrl = [2 * ikRB.ex - 0.5 * (shR[0] + ikRB.hx), 2 * ikRB.ey - 0.5 * (shR[1] + ikRB.hy)];
      } else {
        lCtrl = [M.lerp(prevArms.lCtrl[0], curArms.lCtrl[0], ab), M.lerp(prevArms.lCtrl[1], curArms.lCtrl[1], ab)];
        lEnd = [M.lerp(prevArms.lEnd[0], curArms.lEnd[0], ab), M.lerp(prevArms.lEnd[1], curArms.lEnd[1], ab)];
        rCtrl = [M.lerp(prevArms.rCtrl[0], curArms.rCtrl[0], ab), M.lerp(prevArms.rCtrl[1], curArms.rCtrl[1], ab)];
        rEnd = [M.lerp(prevArms.rEnd[0], curArms.rEnd[0], ab), M.lerp(prevArms.rEnd[1], curArms.rEnd[1], ab)];
      }
    }

    const strainJit = o.gripStrain ? Math.sin(t * 46) * 2.5 : 0;
    if (lTarget) {
      const ik = M.ik2(shL[0], shL[1], lTarget[0] + strainJit, lTarget[1] - strainJit * 0.5, 64, 62, -1);
      lEnd = [ik.hx, ik.hy];
      lCtrl = [2 * ik.ex - 0.5 * (shL[0] + ik.hx), 2 * ik.ey - 0.5 * (shL[1] + ik.hy)];
    }
    if (rTarget) {
      const ik = M.ik2(shR[0], shR[1], rTarget[0] - strainJit, rTarget[1] + strainJit * 0.5, 64, 62, 1);
      rEnd = [ik.hx, ik.hy];
      rCtrl = [2 * ik.ex - 0.5 * (shR[0] + ik.hx), 2 * ik.ey - 0.5 * (shR[1] + ik.hy)];
    }

    // Garantia anatômica de comprimento máximo de braço (impede quebra de pivô)
    const clampArmReach = (sh, ctrl, end, bend) => {
      const d = Math.hypot(end[0] - sh[0], end[1] - sh[1]);
      if (d > 122) {
        const ik = M.ik2(sh[0], sh[1], end[0], end[1], 62, 60, bend);
        return { ctrl: [2 * ik.ex - 0.5 * (sh[0] + ik.hx), 2 * ik.ey - 0.5 * (sh[1] + ik.hy)], end: [ik.hx, ik.hy] };
      }
      return { ctrl, end };
    };
    const clL = clampArmReach(shL, lCtrl, lEnd, -1); lCtrl = clL.ctrl; lEnd = clL.end;
    const clR = clampArmReach(shR, rCtrl, rEnd, 1); rCtrl = clR.ctrl; rEnd = clR.end;

    const resolveHandPose = (isRight) => {
      const explicit = isRight ? o.handPose : o.leftHandPose;
      if (explicit) return explicit;
      if (isRight && (action === 'pinch_nose_blow' || action === 'eat' || action === 'eat_scoop' || action === 'sip_straw')) return 'pinch';
      if (action === 'grip_armrests' || action === 'bite_mango' || action === 'eat_fruit') return 'grip';
      if (isRight && o.prop) return 'grip';
      if (isRight && (action === 'point_argue' || action === 'point_nose' || action === 'point_smug' || (action === 'smug_hip' && canSpeak && open > 0.35))) return 'point';
      if (isRight && (action === 'neck_hold' || action === 'wind_brace')) return 'grip';
      if (action === 'flail_panic' || action === 'dodge_slipper' || action === 'shield_face' || mood === 'shock' || mood === 'pain' || mood === 'scream' || mood === 'frozen') return 'panic';
      if (isRight && action === 'thinking') return 'pinch';
      if (action === 'puff_chest' || action === 'run' || action === 'crouch_jump' || action === 'flex_muscles' || (!isRight && action === 'smug_hip')) return 'fist';
      return 'open';
    };

    const drawHand = (end, ctrl, pose) => {
      if (pose === 'ball') {
        D.circle(g, end[0], end[1], 13, skinColor, skinInk, 6.5);
        return;
      }
      const ang = Math.atan2(end[1] - ctrl[1], end[0] - ctrl[0]);
      g.save();
      g.translate(end[0], end[1]);
      g.rotate(ang);
      g.fillStyle = skinColor;
      g.strokeStyle = skinInk;
      g.lineWidth = 5;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      if (pose === 'point') {
        D.circle(g, 0, 0, 11.5, skinColor, skinInk, 5.5);
        D.rr(g, 6, -5.5, 19, 10, 5, skinColor, skinInk, 4.5);
        D.circle(g, -2, -10, 5.5, skinColor, skinInk, 4);
      } else if (pose === 'grip') {
        D.rr(g, -11, -11, 20, 22, 8, skinColor, skinInk, 5.5);
        [-7, -1, 5].forEach((fy) => {
          D.rr(g, 3, fy - 3, 12, 6, 3, skinColor, skinInk, 3.8);
        });
        D.rr(g, -3, -15, 10, 7, 3.5, skinColor, skinInk, 3.8);
      } else if (pose === 'open' || pose === 'panic') {
        const sp = pose === 'panic' ? 0.34 : 0.20;
        D.circle(g, 0, 0, 11.5, skinColor, skinInk, 5.5);
        [-1.5, -0.5, 0.5, 1.5].forEach((k) => {
          g.save(); g.rotate(k * sp);
          D.rr(g, 6, -3.3, 13, 6.6, 3.3, skinColor, skinInk, 4);
          g.restore();
        });
        D.rr(g, -3, -15, 7, 10, 3.5, skinColor, skinInk, 4);
      } else if (pose === 'pinch') {
        D.circle(g, 0, 0, 11.5, skinColor, skinInk, 5.5);
        D.rr(g, 5, -9, 13, 6.5, 3.5, skinColor, skinInk, 4);
        D.rr(g, 5, 2.5, 13, 6.5, 3.5, skinColor, skinInk, 4);
      } else if (pose === 'thumbs') {
        D.rr(g, -9, -10, 20, 20, 7, skinColor, skinInk, 5.5);
        D.rr(g, -4, -24, 9, 15, 4.5, skinColor, skinInk, 4.5);
      } else {
        D.rr(g, -11, -11, 22, 22, 8, skinColor, skinInk, 6);
        D.line(g, -4, -10, -4, 10, skinInk, 3);
        D.line(g, 3, -10, 3, 10, skinInk, 3);
      }
      g.restore();
    };

    const bareArms = outfit === 'towel' || outfit === 'workout';
    const armFill = bareArms ? skinColor : shirtColor;
    const armStrokeInk = bareArms ? skinInk : outlineInk;

    const drawArm = (shPt, ctrl, end, hasStrain, pose) => {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      const elbow = [
        shPt[0] * 0.25 + ctrl[0] * 0.50 + end[0] * 0.25,
        shPt[1] * 0.25 + ctrl[1] * 0.50 + end[1] * 0.25
      ];
      if (o.taperedArms === true && root.RigV4) {
        const cuffCol = bareArms ? null : P.tealDark;
        const fastAct = ['dodge_slipper', 'flail_panic', 'burn_recoil', 'toss_aside', 'laugh_hard', 'shield_face'].includes(action);
        const smearAmt = o.armSmear != null ? o.armSmear : (fastAct ? 0.65 : 0);
        root.RigV4.drawV4Arm(g, shPt, elbow, end, armFill, armStrokeInk, cuffCol, pose, drawHand, hasStrain, t, smearAmt);
      } else {
        // Cotovelo articulado suave + ombro conectado (elimina efeito macarrão ou pivô deslocado)
        g.strokeStyle = armStrokeInk; g.lineWidth = 25;
        g.beginPath(); g.moveTo(shPt[0], shPt[1]); g.quadraticCurveTo(ctrl[0], ctrl[1], elbow[0], elbow[1]); g.lineTo(end[0], end[1]); g.stroke();
        g.strokeStyle = armFill; g.lineWidth = 14.5;
        g.beginPath(); g.moveTo(shPt[0], shPt[1]); g.quadraticCurveTo(ctrl[0], ctrl[1], elbow[0], elbow[1]); g.lineTo(end[0], end[1]); g.stroke();
        D.circle(g, shPt[0], shPt[1], 8.5, armFill);
        if (isWet) {
          const dp = (t * 2.4 + (shPt[0] < 0 ? 0.2 : 0.7)) % 1;
          D.circle(g, M.lerp(ctrl[0], end[0], 0.4), M.lerp(ctrl[1], end[1], 0.4) + dp * 28, 3.5 * (1 - dp * 0.4), '#7dd3fc', armStrokeInk, 1.5);
        }
        drawHand(end, elbow, pose);
        if (hasStrain) {
          D.circle(g, end[0], end[1], 21 + Math.sin(t * 28) * 3, null, P.yellow, 3);
          for (let i = 0; i < 4; i++) {
            const ang = t * 5 + i * (Math.PI / 2);
            D.line(g, end[0] + Math.cos(ang) * 19, end[1] + Math.sin(ang) * 19, end[0] + Math.cos(ang) * 29, end[1] + Math.sin(ang) * 29, P.yellow, 3);
          }
        }
      }
      g.restore();
    };
    const frontLeftArm = !isBackView && (o.frontArms === true || ['cover_ears_pain', 'hands_on_ears', 'belly_clutch', 'dodge_slipper', 'shield_face', 'laugh_hard', 'shiver_teeth', 'heartbeat_chest'].includes(action));
    const frontRightArm = !isBackView && (o.frontArms === true || [
      'pinch_nose_blow', 'cover_ears_pain', 'hands_on_ears', 'eat', 'eat_scoop',
      'swallow_gulp', 'tongue_press_palate', 'point_nose', 'pour_on_forehead', 'chug_bottle',
      'bite_mango', 'eat_fruit', 'belly_clutch', 'dodge_slipper', 'facepalm', 'shield_face', 'sip_straw',
      'shiver_teeth', 'heartbeat_chest', 'apply_prop'
    ].includes(action));

    if (rimLight && o.rimGlow !== false) D.glow(g, rimSide * 16, -175, 140, rimLight, 0.14);
    if (!frontLeftArm) drawArm(shL, lCtrl, lEnd, !!(o.gripStrain && lTarget), resolveHandPose(false));
    if (isBackView) {
      // No plano Over-The-Shoulder, o braço direito também vai antes do tronco/cabeça (estendido para frente)
      drawArm(shR, rCtrl, rEnd, !!(o.gripStrain && rTarget), resolveHandPose(true));

      g.save();
      g.translate(weightShiftX * 0.5, -135);
      g.rotate(torsoTilt);
      g.scale(breathScaleX, breathScaleY);
      g.translate(-weightShiftX * 0.5, 135);
      g.fillStyle = outfit === 'towel' ? skinColor : shirtColor;
      g.strokeStyle = outfit === 'towel' ? skinInk : outlineInk;
      g.lineWidth = 8; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-46, -185); g.bezierCurveTo(-56, -140, -52, -96, -44, -86);
      g.lineTo(44, -86); g.bezierCurveTo(52, -96, 56, -140, 46, -185); g.closePath();
      g.fill(); g.stroke();
      // Capuz do moletom dobrado nas costas + dobra central + luz de recorte
      if (outfit === 'casual') {
        D.poly(g, [[-28, -185], [28, -185], [24, -148], [0, -138], [-24, -148]], P.tealDark, outlineInk, 5.5);
        D.line(g, 0, -138, 0, -90, M.rgba(outlineInk, 0.45), 3);
      }
      if (rimLight) {
        D.line(g, rimSide * 41, -178, rimSide * 40, -92, rimLight, 5.5);
      }
      g.restore();

      // Pescoço + Orelhas + Hastes dos óculos + Cabeça de costas (silhueta traseira do cabelo)
      D.rr(g, -14 + weightShiftX * 0.4, -204 + headBobY * 0.4, 28, 26, 8, skinColor, skinInk, 7);
      g.save();
      g.translate(weightShiftX * 0.3 + (o.headFollowX ?? 0) * 0.35, -252 + headBobY);
      g.rotate(headTilt);
      D.circle(g, -64, -2, 12, skinColor, skinInk, 6.5);
      D.circle(g, 64, -2, 12, skinColor, skinInk, 6.5);
      D.line(g, -64, -8, -46, -10, outlineInk, 5);
      D.line(g, 64, -8, 46, -10, outlineInk, 5);
      D.circle(g, 0, -4, 66, P.hair, hairInk, 8);
      // Topete visto de trás + brilho de recorte da luz interna da geladeira/cenário
      g.fillStyle = P.hair; g.strokeStyle = hairInk; g.lineWidth = 8; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-58, -18);
      g.bezierCurveTo(-74, -52, -50, -76, -30, -64);
      g.bezierCurveTo(-20, -96, 8, -94, 14, -66);
      g.bezierCurveTo(34, -92, 62, -74, 58, -18);
      g.closePath();
      g.fill(); g.stroke();
      if (rimLight) {
        g.save();
        g.strokeStyle = rimLight; g.lineWidth = 6.5; g.lineCap = 'round';
        g.beginPath(); g.arc(0, -8, 59, Math.PI + 0.35, -0.35); g.stroke();
        g.restore();
      }
      g.restore();

      g.restore(); // fecha lean
      g.restore(); // fecha rig raiz
      return;
    }

    // TORSO (Suporta outfits contextuais: casual | towel | pajamas | workout)
    g.save();
    g.translate(weightShiftX * 0.5, -135);
    g.rotate(torsoTilt);
    g.scale(breathScaleX, breathScaleY);
    g.translate(-weightShiftX * 0.5, 135);

    const torsoStroke = outfit === 'towel' ? skinInk : outlineInk;
    const traceTorso = () => {
      g.beginPath();
      g.moveTo(-46, -185); g.bezierCurveTo(-56, -140, -52, -96, -44, -86);
      g.lineTo(44, -86); g.bezierCurveTo(52, -96, 56, -140, 46, -185); g.closePath();
    };
    g.fillStyle = outfit === 'towel' ? skinColor : shirtColor;
    traceTorso();
    g.fill();

    if (cinemaLight) {
      const cInt = M.clamp(cinemaLight.intensity ?? 1, 0, 1.5);
      const shCol = cinemaLight.shadowColor || '#0f172a';
      g.save();
      traceTorso();
      g.clip();
      g.fillStyle = M.rgba(shCol, 0.22 * cInt);
      if (rimSide >= 0) {
        g.beginPath();
        g.moveTo(-58, -188); g.lineTo(-18, -188);
        g.quadraticCurveTo(-24, -135, -16, -82);
        g.lineTo(-58, -82); g.closePath();
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(58, -188); g.lineTo(18, -188);
        g.quadraticCurveTo(24, -135, 16, -82);
        g.lineTo(58, -82); g.closePath();
        g.fill();
      }
      g.restore();
    }

    traceTorso();
    g.strokeStyle = torsoStroke; g.lineWidth = 8; g.lineJoin = 'round';
    g.stroke();

    if (rimLight) {
      g.save();
      g.strokeStyle = rimLight;
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      g.beginPath();
      if (rimSide >= 0) {
        g.moveTo(41, -178); g.bezierCurveTo(48, -142, 46, -104, 40, -92);
      } else {
        g.moveTo(-41, -178); g.bezierCurveTo(-48, -142, -46, -104, -40, -92);
      }
      g.stroke();
      g.restore();
    }

    if (outfit === 'towel') {
      // Clavícula sutil + toalha felpuda enrolada na cintura com ponta solta em follow-through
      g.strokeStyle = M.rgba(skinInk, 0.45); g.lineWidth = 3;
      g.beginPath(); g.moveTo(-24 + torsoTurnX * 0.4, -174); g.quadraticCurveTo(-8, -166, -2, -172);
      g.moveTo(24 + torsoTurnX * 0.4, -174); g.quadraticCurveTo(8, -166, 2, -172); g.stroke();

      const twInk = DS ? DS.strokeColor('#cbd5e1', 0.42) : P.outline;
      const flapDrag = o.accFollowX ?? (M.clamp(-velX * 0.025, -14, 14) + Math.sin(t * 3.8 - 0.9) * 3);
      D.rr(g, -48, -114, 96, 62, 14, '#f8fafc', twInk, 6.5);
      D.rr(g, -45, -108, 90, 14, 6, '#38bdf8', twInk, 3.5);
      D.poly(g, [[8, -104], [28 + flapDrag, -52], [4, -48]], '#e2e8f0', twInk, 4.5);
    } else if (outfit === 'pajamas') {
      g.strokeStyle = '#818cf8'; g.lineWidth = 4;
      [-26, -8, 12, 30].forEach((sx) => D.line(g, sx + torsoTurnX * 0.3, -176, sx + torsoTurnX * 0.3, -92, '#818cf8', 4));
      D.poly(g, [[-20 + torsoTurnX * 0.4, -184], [torsoTurnX * 0.5, -158], [20 + torsoTurnX * 0.4, -184]], '#a5b4fc', outlineInk, 4);
      [-146, -124, -102].forEach((by) => D.circle(g, torsoTurnX * 0.5, by, 4, '#f8fafc', outlineInk, 2.5));
      D.rr(g, 14 + torsoTurnX * 0.6, -152, 22, 22, 5, '#312e81', outlineInk, 3);
      D.circle(g, 25 + torsoTurnX * 0.6, -141, 5.5, P.yellow);
    } else if (outfit === 'workout') {
      // Regata esportiva com gola cavada mostrando ombros de pele e faixa amarela
      g.fillStyle = skinColor; g.strokeStyle = skinInk; g.lineWidth = 5;
      g.beginPath(); g.arc(torsoTurnX * 0.4, -184, 22, 0, Math.PI); g.fill(); g.stroke();
      [-43, 43].forEach((ox) => D.circle(g, ox, -172, 13, skinColor, skinInk, 5));
      D.rr(g, -36 + torsoTurnX * 0.4, -140, 72, 16, 6, P.yellow, outlineInk, 3.5);
      D.text(g, 'BUGUI', torsoTurnX * 0.4, -131, { size: 11, weight: 900, family: F.display, fill: outlineInk, align: 'center', base: 'middle' });
    } else {
      // Casual canônico: gola + cordões secundários + átomo no peito
      g.strokeStyle = P.tealDark; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-24 + torsoTurnX * 0.5, -185); g.quadraticCurveTo(torsoTurnX * 0.6, -171, 24 + torsoTurnX * 0.5, -185); g.stroke();
      const dragX = (o.accFollowX ?? M.clamp(-velX * 0.022, -16, 16)) + windBlast * 12 + Math.sin(t * 4.2 - 0.8) * 2.5;
      const liftY = M.clamp(-velY * 0.015, -6, 10);
      [-15, 15].forEach((cx0, ci) => {
        const bx = cx0 + torsoTurnX * 0.55;
        const pxCord = phys ? phys.cordX[ci] : dragX;
        const pyCord = phys ? phys.cordY[ci] : liftY;
        const ex = bx + (phys ? pxCord : dragX) + (ci === 0 ? -2 : 2);
        const ey = -153 - pyCord;
        D.line(g, bx, -178, ex, ey, outlineInk, 5.5);
        D.line(g, bx, -178, ex, ey, '#f8fafc', 3);
        D.circle(g, ex, ey, 3.2, P.yellow, outlineInk, 2);
      });
      g.save();
      g.translate(torsoTurnX, -136);
      g.scale(1 - Math.abs(turn) * 0.16, 1);
      g.strokeStyle = P.yellow; g.lineWidth = 3.5;
      [28, -28].forEach((deg) => {
        g.save(); g.rotate((deg * Math.PI) / 180);
        g.beginPath(); g.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2); g.stroke(); g.restore();
      });
      D.circle(g, 0, 0, 4.5, P.yellow);
      g.restore();
    }

    if (isSweaty && outfit !== 'towel') {
      g.fillStyle = 'rgba(13, 100, 92, 0.42)';
      g.beginPath(); g.ellipse(torsoTurnX * 0.5, -118, 28, 22, 0, 0, Math.PI * 2); g.fill();
    }
    if (charredSmoke > 0.05) {
      g.fillStyle = `rgba(15, 23, 42, ${charredSmoke * 0.65})`;
      g.beginPath(); g.ellipse(-18 + torsoTurnX * 0.5, -150, 20, 12, -0.3, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(22 + torsoTurnX * 0.5, -110, 24, 14, 0.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    if (freezeCrust > 0.05) {
      g.save();
      g.globalAlpha = Math.min(1, freezeCrust * 1.1);
      D.poly(g, [[-50, -186], [-34, -206], [-18, -186], [-26, -172]], '#bae6fd', '#38bdf8', 3.5);
      D.poly(g, [[18, -186], [36, -208], [50, -186], [28, -172]], '#bae6fd', '#38bdf8', 3.5);
      g.restore();
    }

    if (action === 'wring') {
      g.save(); g.fillStyle = '#e0f2fe'; g.strokeStyle = outlineInk; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(-26, -116); g.quadraticCurveTo(0, -96, 26, -116);
      g.lineTo(22, -94); g.quadraticCurveTo(0, -82, -22, -94); g.closePath();
      g.fill(); g.stroke(); g.restore();
    }
    if (action === 'heartbeat_chest' || o.chestHeart) {
      // Coração cartunesco saltando visivelmente no peito ("Mostrar > Escrever BPM")
      const beatPhase = (t * 2.8) % 1;
      const thump = beatPhase < 0.25 ? Math.sin((beatPhase / 0.25) * Math.PI) : 0;
      const hSc = (1 + thump * 0.42) * (o.chestHeartScale || 1);
      g.save();
      g.translate(torsoTurnX * 0.7 - 12, -148);
      D.glow(g, 0, 0, 42 + thump * 20, '#ef4444', 0.35 + thump * 0.45);
      for (let ri = 0; ri < 2; ri++) {
        const rp = (beatPhase + ri * 0.35) % 1;
        g.strokeStyle = `rgba(248, 113, 113, ${(1 - rp) * 0.85})`;
        g.lineWidth = 3.5;
        g.beginPath(); g.arc(0, 0, 18 + rp * 34, 0, M.TAU); g.stroke();
      }
      g.scale(hSc, hSc);
      g.fillStyle = '#ef4444'; g.strokeStyle = P.outline; g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, 16);
      g.bezierCurveTo(-24, 2, -26, -18, -10, -20);
      g.bezierCurveTo(-2, -21, 0, -12, 0, -9);
      g.bezierCurveTo(0, -12, 2, -21, 10, -20);
      g.bezierCurveTo(26, -18, 24, 2, 0, 16);
      g.closePath(); g.fill(); g.stroke();
      D.circle(g, -8, -11, 3.6, 'rgba(255,255,255,0.72)');
      g.restore();
    }

    const drawRightArmAndProp = () => {
      drawArm(shR, rCtrl, rEnd, !!(o.gripStrain && rTarget), resolveHandPose(true));

      // Props na Mão Direita
      const dynHandled = (root.Acting && o.prop)
        ? root.Acting.drawDynamicProp(g, o.prop, rEnd, t, Object.assign({ cupTilt: phys ? phys.cupTilt : 0 }, o), D)
        : false;
      if (dynHandled) {
      // Prop dinâmico V4 desenhado por Acting.drawDynamicProp
    } else if (o.prop === 'pastel') {
      g.save(); g.translate(rEnd[0] + 12, rEnd[1] - 12); g.rotate(-0.2);
      D.rr(g, -22, -16, 44, 30, 8, P.yellow, P.outline, 4.5);
      for (let k = 0; k < 2; k++) {
        const sy = ((t * 28 + k * 14) % 28);
        g.strokeStyle = `rgba(255,255,255,${0.7 * (1 - sy / 28)})`; g.lineWidth = 3;
        g.beginPath(); g.moveTo(-6 + k * 12, -20 - sy); g.quadraticCurveTo(-12 + k * 12, -28 - sy, -4 + k * 12, -36 - sy); g.stroke();
      }
      g.restore();
    } else if (o.prop === 'stopwatch') {
      g.save(); g.translate(rEnd[0] + 14, rEnd[1] - 10);
      D.rr(g, -6, -34, 12, 10, 3, '#cbd5e1', P.outline, 3.5);
      D.circle(g, 0, 0, 22, '#fbbf24', P.outline, 4.5);
      D.circle(g, 0, 0, 15, '#ffffff', P.outline, 3);
      D.line(g, 0, 0, Math.sin(t * 6) * 11, -Math.cos(t * 6) * 11, P.red, 3);
      g.restore();
    } else if (o.prop === 'coffee_hot' || o.prop === 'coffee_frozen') {
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 8);
      D.rr(g, -14, -18, 28, 32, 6, o.prop === 'coffee_frozen' ? '#bae6fd' : '#f8fafc', P.outline, 4);
      D.line(g, 14, -10, 22, -2, P.outline, 4);
      if (o.prop === 'coffee_hot') {
        const sy = (t * 22) % 24;
        D.line(g, -4, -22 - sy, 4, -30 - sy, 'rgba(255,255,255,0.7)', 3);
      }
      g.restore();
    } else if (o.prop === 'phone') {
      g.save(); g.translate(rEnd[0] + 6, rEnd[1] - 16); g.rotate(0.15);
      D.rr(g, -12, -22, 24, 44, 5, '#0f172a', P.outline, 4);
      D.rr(g, -9, -16, 18, 30, 3, '#38bdf8');
      g.restore();
    } else if (o.prop === 'flashlight') {
      g.save(); g.translate(rEnd[0] + 14, rEnd[1]); g.rotate(-0.1);
      D.rr(g, -18, -10, 36, 20, 5, '#f59e0b', P.outline, 4);
      D.poly(g, [[18, -14], [28, -18], [28, 18], [18, 14]], '#cbd5e1', P.outline, 3.5);
      g.restore();
    } else if (o.prop === 'phone_hot') {
      g.save(); g.translate(rEnd[0] + 8, rEnd[1] - 18); g.rotate(0.16);
      D.glow(g, 0, 0, 34, P.red, 0.55 + Math.sin(t * 18) * 0.2);
      D.rr(g, -13, -24, 26, 48, 6, '#1e293b', P.outline, 4);
      D.rr(g, -9, -18, 18, 34, 3, '#ef4444');
      D.poly(g, [[0, -10], [-6, 6], [6, 6]], P.yellow);
      for (let hw = -1; hw <= 1; hw++) {
        const wy = ((t * 36 + Math.abs(hw) * 8) % 18);
        D.line(g, hw * 8, -28 - wy, hw * 8 + Math.sin(t * 14 + hw) * 3, -38 - wy, P.orange, 2.5);
      }
      g.restore();
    } else if (o.prop === 'pillow') {
      g.save(); g.translate(rEnd[0] + 12, rEnd[1] - 6); g.rotate(-0.28);
      D.rr(g, -34, -22, 68, 44, 15, '#f1f5f9', P.outline, 4.5);
      D.rr(g, -26, -15, 52, 30, 10, '#e0f2fe');
      // Mancha chamuscada na ponta + fumacinha
      g.fillStyle = 'rgba(124, 45, 18, 0.78)';
      g.beginPath(); g.ellipse(20, -10, 12, 8, -0.3, 0, M.TAU); g.fill();
      for (let sk = 0; sk < 2; sk++) {
        const sy = (t * 28 + sk * 12) % 24;
        D.circle(g, 20 + Math.sin(t * 6 + sk) * 4, -20 - sy, 5 + sy * 0.18, `rgba(148,163,184,${0.65 * (1 - sy / 24)})`);
      }
      g.restore();
    } else if (o.prop === 'water_bucket') {
      g.save(); g.translate(rEnd[0] + 14, rEnd[1] - 10); g.rotate(0.45);
      D.poly(g, [[-18, -14], [18, -14], [14, 20], [-14, 20]], '#0284c7', P.outline, 4.5);
      D.rr(g, -21, -18, 42, 7, 3, '#38bdf8', P.outline, 3.5);
      g.strokeStyle = P.outline; g.lineWidth = 3.5;
      g.beginPath(); g.arc(0, -16, 17, Math.PI, 0); g.stroke();
      for (let wd = 0; wd < 3; wd++) {
        const dp = (t * 2.8 + wd * 0.33) % 1;
        D.circle(g, 18 + dp * 14, -12 + wd * 4 + dp * 18, 4.5 * (1 - dp * 0.5), '#7dd3fc', P.outline, 2);
      }
      g.restore();
    } else if (o.prop === 'thermometer') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 16); g.rotate(-0.48);
      D.rr(g, -9, -34, 18, 56, 9, '#f8fafc', P.outline, 4);
      D.poly(g, [[-5, 22], [5, 22], [3, 35], [-3, 35]], '#cbd5e1', P.outline, 3);
      D.circle(g, 0, 36, 4.2, '#ef4444', P.outline, 2.5);
      D.rr(g, -6, -24, 12, 22, 3, pulse > 0.4 ? '#fb7185' : '#fda4af', P.outline, 2.5);
      g.fillStyle = '#7f1d1d'; g.font = '900 8px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('39.5', 0, -13);
      g.strokeStyle = `rgba(239,68,68,${0.35 + pulse * 0.45})`; g.lineWidth = 2.5;
      for (let k = -1; k <= 1; k += 2) {
        g.beginPath(); g.arc(k * 13, -18, 5 + pulse * 3, k > 0 ? -0.7 : Math.PI - 0.7, k > 0 ? 0.7 : Math.PI + 0.7); g.stroke();
      }
      g.restore();
    } else if (o.prop === 'ice_pack') {
      const chill = 0.5 + 0.5 * Math.sin(t * 4.5);
      g.save(); g.translate(rEnd[0] + 14, rEnd[1] - 12); g.rotate(0.18 + Math.sin(t * 5) * 0.04);
      D.poly(g, [[-20, -10], [20, -10], [24, 18], [0, 24], [-24, 18]], '#38bdf8', P.outline, 4.2);
      D.rr(g, -11, -17, 22, 8, 3, '#e2e8f0', P.outline, 3.2);
      D.rr(g, -8, -24, 16, 8, 3, '#0284c7', P.outline, 3.2);
      g.strokeStyle = '#e0f2fe'; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(-9, 6); g.lineTo(9, 6); g.moveTo(0, -3); g.lineTo(0, 15);
      g.moveTo(-6, 0); g.lineTo(6, 12); g.moveTo(6, 0); g.lineTo(-6, 12); g.stroke();
      for (let ic = 0; ic < 3; ic++) {
        const dp = (t * 1.9 + ic * 0.34) % 1;
        D.circle(g, -16 + ic * 16 + Math.sin(t * 3 + ic) * 3, 22 + dp * 18, 4 * (1 - dp * 0.4), `rgba(186,230,253,${0.8 - dp * 0.6})`, P.outline, 1.5);
      }
      if (chill > 0.5) D.circle(g, -12, -2, 3, '#ffffff', null, 0);
      g.restore();
    } else if (o.prop === 'alcohol_bottle') {
      g.save(); g.translate(rEnd[0] + 12, rEnd[1] - 14); g.rotate(-0.22);
      D.rr(g, -16, -16, 32, 42, 6, '#ecfdf5', P.outline, 4);
      D.poly(g, [[-12, -16], [12, -16], [7, -28], [-7, -28]], '#d1fae5', P.outline, 3.5);
      D.rr(g, -8, -35, 16, 8, 2.5, '#10b981', P.outline, 3);
      D.rr(g, -13, -4, 26, 20, 3, '#10b981', P.outline, 2.5);
      g.fillStyle = '#052e16'; g.font = '900 9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('70%', 0, 6);
      for (let fm = 0; fm < 3; fm++) {
        const fp = (t * 1.6 + fm * 0.33) % 1;
        g.strokeStyle = `rgba(110,231,183,${0.75 - fp * 0.65})`; g.lineWidth = 2.5;
        g.beginPath(); g.arc(Math.sin(fp * 5 + fm) * 7, -38 - fp * 22, 4 + fp * 4, 0, Math.PI * 1.4); g.stroke();
      }
      g.restore();
    } else if (o.prop === 'pepper' || o.prop === 'reaper_pepper') {
      const isReaper = o.prop === 'reaper_pepper';
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 12); g.rotate(-0.25);
      D.glow(g, 0, -4, isReaper ? 42 : 28, '#f97316', 0.48 + Math.sin(t * 16) * 0.22);
      g.fillStyle = isReaper ? '#dc2626' : '#ef4444'; g.strokeStyle = P.outline; g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(-6, -24); g.quadraticCurveTo(16, -10, 12, 18);
      g.quadraticCurveTo(2, 28, -4, 14); g.quadraticCurveTo(-14, -6, -6, -24);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#16a34a'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-5, -24); g.quadraticCurveTo(-12, -34, -2, -37); g.stroke();
      g.restore();
    } else if (o.prop === 'water_glass') {
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 10); g.rotate(0.08);
      D.poly(g, [[-17, -24], [17, -24], [13, 22], [-13, 22]], 'rgba(186,230,253,0.92)', P.outline, 4.5);
      D.poly(g, [[-14, -8], [14, -8], [12, 20], [-12, 20]], '#38bdf8');
      D.rr(g, -9, -15, 11, 11, 2, '#e0f2fe', P.outline, 2.5);
      D.rr(g, 1, -11, 9, 9, 2, '#f0f9ff', P.outline, 2.5);
      D.line(g, -11, -18, -9, 14, 'rgba(255,255,255,0.85)', 3);
      g.restore();
    } else if (o.prop === 'soda_can') {
      g.save(); g.translate(rEnd[0] + 8, rEnd[1] - 12); g.rotate(-0.18 + Math.sin(t * 28) * 0.08);
      D.rr(g, -13, -24, 26, 46, 7, '#ef4444', P.outline, 4.5);
      D.rr(g, -11, -6, 22, 16, 3, '#38bdf8', P.outline, 2.5);
      D.rr(g, -11, -26, 22, 6, 3, '#cbd5e1', P.outline, 3);
      for (let fb = 0; fb < 3; fb++) {
        const bp = (t * 3.4 + fb * 0.33) % 1;
        D.circle(g, -6 + fb * 6, -30 - bp * 26, 3.5 * (1 - bp * 0.4), '#e0f2fe', P.outline, 1.8);
      }
      g.restore();
    } else if (o.prop === 'milk_glass') {
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 12); g.rotate(0.05);
      D.poly(g, [[-17, -26], [17, -26], [13, 22], [-13, 22]], '#f8fafc', P.outline, 4.5);
      D.poly(g, [[-14, -12], [14, -12], [12, 20], [-12, 20]], '#ffffff');
      D.line(g, -12, -12, 12, -12, '#cbd5e1', 3.5);
      D.glow(g, 0, -4, 30, '#e0f2fe', 0.35);
      g.restore();
    } else if (o.prop === 'energy_can' || o.prop === 'energy_can_crushed') {
      const crushed = o.prop === 'energy_can_crushed';
      const fizzing = o.canFizz !== false && !crushed;
      g.save();
      g.translate(rEnd[0] + 10, rEnd[1] - 16);
      g.rotate(crushed ? 0.65 : (-0.16 + Math.sin(t * 24) * 0.04));
      D.glow(g, 0, 0, 40, '#22d3ee', crushed ? 0.12 : 0.42);
      if (crushed) {
        D.poly(g, [[-14, -26], [14, -26], [8, -10], [16, 4], [7, 16], [13, 26], [-13, 26], [-7, 12], [-15, -2], [-6, -14]], '#0f172a', P.outline, 4.5);
        D.poly(g, [[-7, -14], [9, -6], [-4, 4], [6, 18]], '#84cc16', P.outline, 2.5);
      } else {
        D.rr(g, -15, -31, 30, 60, 8, '#0f172a', P.outline, 4.5);
        D.rr(g, -13, -12, 26, 26, 4, '#0284c7');
        D.poly(g, [[4, -18], [-7, 0], [1, 0], [-4, 16], [9, -2], [1, -2]], '#ffd23f', P.outline, 2.2);
        D.rr(g, -13, -33, 26, 7, 3, '#cbd5e1', P.outline, 3.2);
        D.rr(g, 2, -37, 9, 5, 2, '#94a3b8', P.outline, 2.5);
        // Gotinhas de condensação fria + jato cítrico saindo do lacre
        D.circle(g, -8, 12, 2.4, '#e0f2fe');
        D.circle(g, 9, -20, 2.2, '#e0f2fe');
        if (fizzing) {
          for (let fb = 0; fb < 4; fb++) {
            const bp = (t * 3.6 + fb * 0.25) % 1;
            const bx = (fb - 1.5) * 6 * (1 + bp);
            const by = -38 - bp * 34;
            D.circle(g, bx, by, 3.5 * (1 - bp * 0.45), fb % 2 ? '#a3e635' : '#67e8f9', P.outline, 1.8);
          }
        }
      }
      g.restore();
    } else if (o.prop === 'coffee_shot') {
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 8);
      D.poly(g, [[-13, -14], [13, -14], [9, 14], [-9, 14]], '#f8fafc', P.outline, 4);
      D.rr(g, -10, -14, 20, 6, 2, '#451a03');
      D.line(g, 11, -8, 18, 0, P.outline, 4);
      const sy = (t * 24) % 20;
      D.line(g, -3, -18 - sy, 3, -28 - sy, 'rgba(255,255,255,0.72)', 3);
      g.restore();
    } else if (o.prop === 'icecream_cup') {
      g.save(); g.translate(rEnd[0] + 10, rEnd[1] - 12); g.rotate(-0.14);
      // Taça retrô com 3 bolas geladas e vapor frio saindo
      D.poly(g, [[-19, -8], [19, -8], [12, 22], [-12, 22]], '#f43f5e', P.outline, 4);
      D.rr(g, -14, 20, 28, 6, 3, '#fda4af', P.outline, 3.2);
      D.circle(g, -10, -16, 13, '#f9a8d4', P.outline, 3.8);
      D.circle(g, 10, -16, 13, '#67e8f9', P.outline, 3.8);
      D.circle(g, 0, -28, 14, '#fef08a', P.outline, 3.8);
      D.circle(g, 2, -41, 5.5, '#ef4444', P.outline, 2.8);
      for (let ic = 0; ic < 3; ic++) {
        const vp = (t * 1.4 + ic * 0.33) % 1;
        D.circle(g, -14 + ic * 14 + Math.sin(t * 4 + ic) * 4, -36 - vp * 22, 5 * (1 - vp * 0.45), `rgba(224,242,254,${0.7 * (1 - vp)})`);
      }
      g.restore();
    }
    };
    if (!frontRightArm) drawRightArmAndProp();

    // PESCOÇO + CABEÇA CANÔNICA V4/V8 + FOLLOW-THROUGH (2–4 frames) & HEADBAND/STATES V2
    D.rr(g, -14 + weightShiftX * 0.4 + turn * 4, -204 + headBobY * 0.4, 28, 26, 8, skinColor, skinInk, 7);
    if (isV4) {
      // Sombra projetada do queixo sobre o pescoço (cel-shading realista)
      g.fillStyle = M.shade(skinColor, -0.24);
      g.beginPath(); g.ellipse(weightShiftX * 0.4 + turn * 4, -196 + headBobY * 0.4, 11, 5.5, 0, 0, M.TAU); g.fill();
    }

    g.save();
    g.translate(weightShiftX * 0.3 + (o.headFollowX ?? 0) * 0.35, -252 + headBobY);
    g.rotate(headTilt);
    if (o.headSquashX || o.headSquashY) {
      g.scale(o.headSquashX ?? 1, o.headSquashY ?? 1);
    }
    if (o.headExag) {
      const hSq = M.squashStretch(Math.sin(t * 24) * o.headExag);
      g.scale(hSq.sx, hSq.sy);
    }

    const jawStretch = isV4 ? ((canSpeak && o.faceAct !== 'puff_cheeks' ? open * 8.0 : 0) + (o.jawDrop ?? 0) * 14 + (o.faceAct === 'yawn' ? 14 : 0)) : 0;
    if (isV4 && root.RigV4) {
      root.RigV4.drawV4HeadBase(g, {
        skinColor, skinInk, turn, jawStretch, rimLight, rimSide, cinemaLight,
        outlineW: isV2 && DS ? DS.STROKE.silhouette : 8
      });
      root.RigV4.drawV4HairVerlet(g, {
        t, hairCol: P.hair, hairInk, faceOffX, airborne, hairFollow,
        hairShock: o.hairShock ?? 0,
        tufts: phys ? phys.hairTufts : null,
        freezeCrust,
        damageLevel,
        cinemaLight,
        outlineW: isV2 && DS ? DS.STROKE.silhouette : 8
      });
    } else {
      // Orelhas laterais com perspectiva 3/4
      const earScaleL = 1 - Math.max(0, turn) * 0.42;
      const earScaleR = 1 - Math.max(0, -turn) * 0.42;
      D.circle(g, -64 + turn * 10, -2, 12 * earScaleL, skinColor, skinInk, 7);
      D.circle(g, 64 + turn * 10, -2, 12 * earScaleR, skinColor, skinInk, 7);
      D.circle(g, 0, -4, 66, skinColor, skinInk, isV2 && DS ? DS.STROKE.silhouette : 8);
      if (rimLight) {
        g.save();
        g.strokeStyle = rimLight;
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.beginPath();
        if (rimSide >= 0) g.arc(0, -4, 60, -0.78, 0.86);
        else g.arc(0, -4, 60, Math.PI - 0.86, Math.PI + 0.78);
        g.stroke();
        g.restore();
      }

      // Cabelo Canônico com follow-through de 3–4 frames + faixa workout
      g.save();
      g.translate(faceOffX * 0.25, -45 + (airborne ? -5 : 0));
      g.rotate(hairFollow);
      g.translate(0, 45);
      g.fillStyle = P.hair; g.strokeStyle = hairInk; g.lineWidth = isV2 && DS ? DS.STROKE.silhouette : 8; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(-62, -16);
      g.bezierCurveTo(-78, -50, -52, -72, -36, -56);
      g.bezierCurveTo(-30, -94, -4, -92, 4, -62);
      g.bezierCurveTo(18, -96, 48, -90, 42, -56);
      g.bezierCurveTo(66, -70, 80, -42, 62, -14);
      g.bezierCurveTo(36, -38, -36, -38, -62, -16);
      g.closePath(); g.fill(); g.stroke();
      if (isWet) {
        D.line(g, -34, -52, -12, -62, 'rgba(224,242,254,0.68)', 4);
        D.line(g, 14, -60, 36, -48, 'rgba(224,242,254,0.62)', 3.5);
      }
      if (freezeCrust > 0.15) {
        g.fillStyle = `rgba(186, 230, 253, ${freezeCrust * 0.85})`;
        g.beginPath(); g.ellipse(-10, -54, 24, 9, -0.15, 0, Math.PI * 2); g.fill();
      }
      // Mechas desalinhadas / arrepiadas progressivas (damageLevel >= 1.8)
      if (damageLevel >= 1.8) {
        const frizz = M.clamp((damageLevel - 1.6) / 3.0, 0, 1);
        g.fillStyle = P.hair; g.strokeStyle = hairInk; g.lineWidth = 5;
        g.beginPath();
        g.moveTo(-48, -54); g.lineTo(-68 - frizz * 10, -72 - frizz * 8); g.lineTo(-36, -62);
        g.closePath(); g.fill(); g.stroke();
        if (damageLevel >= 3.0) {
          g.beginPath();
          g.moveTo(38, -58); g.lineTo(64 + frizz * 12, -80 - frizz * 9); g.lineTo(26, -68);
          g.closePath(); g.fill(); g.stroke();
        }
        if (damageLevel >= 4.0) {
          g.beginPath();
          g.moveTo(-6, -78); g.lineTo(4, -106 - frizz * 8); g.lineTo(14, -76);
          g.closePath(); g.fill(); g.stroke();
        }
      }
      if ((o.hairShock ?? 0) > 0.05) {
        const hs = M.clamp(o.hairShock, 0, 1);
        const jit = Math.sin(t * 48) * 3.5 * hs;
        g.fillStyle = P.hair; g.strokeStyle = hairInk; g.lineWidth = 4.8; g.lineJoin = 'round';
        [[-58, -32, -88 - hs * 16, -64 + jit, -44, -48], [-22, -68, -42 + jit, -112 - hs * 18, -6, -72], [8, -70, 26 - jit, -114 - hs * 20, 32, -64], [48, -46, 86 + hs * 16, -74 - jit, 58, -22]].forEach((pts) => {
          g.beginPath(); g.moveTo(pts[0], pts[1]); g.lineTo(pts[2], pts[3]); g.lineTo(pts[4], pts[5]); g.closePath(); g.fill(); g.stroke();
        });
      }
      g.restore();
    }

    if (outfit === 'workout') {
      const hbInk = DS ? DS.strokeColor(P.yellow, 0.42) : outlineInk;
      const tailSway = (o.accFollowX ?? 0) * 0.9 + Math.sin(t * 9 - 0.7) * 5;
      D.rr(g, -65, -36, 130, 14, 7, P.yellow, hbInk, 4.5);
      D.poly(g, [[-64, -30], [-82 + tailSway, -16], [-74 + tailSway, -4]], P.yellow, hbInk, 3.5);
    }

    if (charredSmoke > 0.1) {
      g.fillStyle = `rgba(15, 23, 42, ${charredSmoke * 0.55})`;
      g.beginPath(); g.ellipse(-34 + faceOffX, 14, 15, 9, 0.2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(32 + faceOffX, -8, 12, 8, -0.3, 0, Math.PI * 2); g.fill();
      for (let sk = 0; sk < 3; sk++) {
        const sp = (t * 0.9 + sk * 0.33) % 1;
        D.circle(g, Math.sin(t * 4 + sk * 2) * 14, -76 - sp * 58, 10 + sp * 14, `rgba(100,116,139,${charredSmoke * 0.55 * (1 - sp)})`);
      }
    }

    // Elementos faciais deslocados pelo ângulo 3/4 (faceOffX)
    g.save();
    g.translate(faceOffX, gf * 6);
    if ((o.doomShadow ?? 0) > 0.02) {
      const dm = M.clamp(o.doomShadow, 0, 1);
      g.save();
      g.beginPath(); g.arc(-faceOffX, -4 - gf * 6, 62, 0, Math.PI * 2); g.clip();
      const dGr = g.createLinearGradient(0, -68, 0, 12);
      dGr.addColorStop(0, `rgba(15, 23, 42, ${0.86 * dm})`);
      dGr.addColorStop(0.55, `rgba(30, 41, 59, ${0.52 * dm})`);
      dGr.addColorStop(1, 'rgba(30, 41, 59, 0)');
      g.fillStyle = dGr;
      g.fillRect(-75, -72, 150, 88);
      if (!isV4) {
        g.strokeStyle = `rgba(15, 23, 42, ${0.42 * dm})`; g.lineWidth = 2.2;
        for (let hx = -44; hx <= 44; hx += 11) {
          g.beginPath(); g.moveTo(hx, -60); g.lineTo(hx, -6 - (Math.abs(hx) % 9)); g.stroke();
        }
      }
      g.restore();
    }
    if (isBreathHold) {
      D.circle(g, -42, 22, 15, '#ff8fa3', skinInk, 5);
      D.circle(g, 42, 22, 15, '#ff8fa3', skinInk, 5);
    } else {
      g.fillStyle = faceHeat > 0.25 ? 'rgba(244, 63, 94, 0.36)' : 'rgba(239, 68, 68, 0.24)';
      g.beginPath(); g.ellipse(-40, 18, 10 + faceHeat * 4, 5 + gf * 3 + faceHeat * 2, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(40, 18, 10 + faceHeat * 4, 5 + gf * 3 + faceHeat * 2, 0, 0, Math.PI * 2); g.fill();
    }

    const eyeExpr = eyeInfo.expr;
    const jawDrop = canSpeak ? M.clamp(o.jawDrop ?? 0, 0, 1) : 0;

    if (eyeExpr === 'pinprick_panic') {
      const jitX = Math.sin(t * 52) * 1.1;
      const jitY = Math.cos(t * 46) * 1.1;
      [-22, 22].forEach((ex, idx) => {
        const scX = 1 - ((turn > 0 && idx === 1) || (turn < 0 && idx === 0) ? Math.abs(turn) * 0.14 : 0);
        g.save(); g.translate(ex, -2); g.scale(scX, 1.12);
        D.circle(g, 0, 0, 17.5, P.white, skinInk, 6);
        D.circle(g, px * 0.45 + jitX, py * 0.45 + jitY, 8.2, null, 'rgba(29,27,46,0.22)', 2);
        D.circle(g, px * 0.45 + jitX, py * 0.45 + jitY, 3.2, P.outline);
        D.circle(g, px * 0.45 - 2 + jitX, py * 0.45 - 2 + jitY, 1.2, P.white);
        g.restore();
      });
    } else if (eyeExpr === 'pain_squint') {
      g.strokeStyle = skinInk; g.lineWidth = 6.5; g.lineCap = 'round'; g.lineJoin = 'round';
      D.poly(g, [[-34, -10], [-14, -2], [-34, 7]], null, skinInk, 6.5, false);
      D.poly(g, [[34, -10], [14, -2], [34, 7]], null, skinInk, 6.5, false);
    } else if (eyeExpr === 'dizzy_spiral') {
      [-22, 22].forEach((ex, idx) => {
        D.circle(g, ex, -2, 17, P.white, skinInk, 6);
        g.save();
        g.translate(ex, -2);
        g.rotate(t * 9 * (idx === 0 ? 1 : -1));
        g.strokeStyle = P.outline;
        g.lineWidth = 3.2;
        g.lineCap = 'round';
        g.beginPath();
        for (let a = 0; a <= Math.PI * 4.2; a += 0.35) {
          const rr = (a / (Math.PI * 4.2)) * 11;
          const sx = Math.cos(a) * rr, sy = Math.sin(a) * rr;
          if (a === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
        }
        g.stroke();
        g.restore();
      });
    } else if (eyeExpr === 'happy_arc') {
      [-22, 22].forEach((ex) => {
        D.circle(g, ex, -2, 17, P.white, skinInk, 6);
        D.circle(g, ex + px * 0.65, -2 + py * 0.65, 10.5, P.outline);
        D.star(g, ex + px * 0.65, -2 + py * 0.65, 8.5, 4, P.yellow, t * 4, 0.38);
      });
    } else if (eyeExpr === 'bug_eyes') {
      const pop = 1.38 + Math.sin(t * 28) * 0.08;
      [-24, 24].forEach((ex, idx) => {
        const jx = Math.sin(t * 54 + idx * 2) * 1.4;
        const jy = Math.cos(t * 48 + idx) * 1.4;
        g.save(); g.translate(ex, -4); g.scale(pop, pop);
        D.circle(g, 0, 0, 17, P.white, skinInk, 5.2);
        g.strokeStyle = 'rgba(239, 68, 68, 0.68)'; g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(-14, -4); g.lineTo(-9, -2); g.lineTo(-11, 2);
        g.moveTo(14, -3); g.lineTo(9, 0); g.lineTo(11, 4);
        g.stroke();
        D.circle(g, px * 0.38 + jx, py * 0.38 + jy, 3.0, P.outline);
        D.circle(g, px * 0.38 - 1 + jx, py * 0.38 - 1 + jy, 1.1, P.white);
        g.restore();
      });
    } else if (eyeExpr === 'cross_eyed') {
      [-22, 22].forEach((ex, idx) => {
        D.circle(g, ex, -2, 17, P.white, skinInk, 5.8);
        const cx = idx === 0 ? 8.5 : -8.5;
        const cy = idx === 0 ? 2 : -1;
        D.circle(g, ex + cx, -2 + cy, 6.2, P.outline);
        D.circle(g, ex + cx - 2, -4 + cy, 2.2, P.white);
      });
    } else if (eyeExpr === 'smug_brow') {
      [-22, 22].forEach((ex, idx) => {
        D.circle(g, ex, -2, 17, P.white, skinInk, 5.8);
        D.circle(g, ex + px * 0.85, -2 + py * 0.85, idx === 0 ? 7.6 : 8.6, P.outline);
        D.circle(g, ex + px * 0.85 - 2.4, -4 + py * 0.85, 2.5, P.white);
        if (idx === 0) {
          g.save();
          g.beginPath(); g.arc(ex, -2, 15.8, 0, Math.PI * 2); g.clip();
          g.fillStyle = skinColor;
          g.fillRect(ex - 20, -22, 40, 17);
          g.restore();
          g.strokeStyle = skinInk; g.lineWidth = 4.5;
          g.beginPath(); g.moveTo(ex - 16, -5); g.quadraticCurveTo(ex, -2, ex + 16, -5); g.stroke();
        }
      });
    } else if (eyeExpr === 'rage_fire') {
      [-22, 22].forEach((ex, idx) => {
        g.save(); g.translate(ex, -2);
        D.circle(g, 0, 0, 17, '#fff7ed', skinInk, 6);
        g.beginPath(); g.arc(0, 0, 15.6, 0, Math.PI * 2); g.clip();
        D.circle(g, px * 0.45, py * 0.45, 9.5 + Math.sin(t * 26 + idx) * 1.2, '#f97316');
        D.star(g, px * 0.45, py * 0.45, 8.0, 5, '#fef08a', t * 6 * (idx ? -1 : 1), 0.42);
        g.fillStyle = skinColor;
        const slope = idx === 0 ? 7 : -7;
        g.beginPath(); g.moveTo(-20, -22); g.lineTo(20, -22); g.lineTo(20, -4 + slope); g.lineTo(-20, -4 - slope); g.closePath(); g.fill();
        g.restore();
      });
    } else if (eyeExpr === 'soul_left') {
      [-22, 22].forEach((ex) => {
        D.circle(g, ex, -2, 18.5, '#f8fafc', skinInk, 6);
        D.circle(g, ex, -2, 13.5, null, 'rgba(148, 163, 184, 0.36)', 2.5);
      });
    } else if (eyeExpr === 'cry_gush') {
      [-22, 22].forEach((ex, idx) => {
        const dirC = idx === 0 ? 1 : -1;
        for (let st = 0; st < 2; st++) {
          const fl = ((t * 5.2 + st * 0.5) % 1);
          const wx = ex + (st - 0.5) * 8;
          D.line(g, wx, 4, wx - dirC * 4, 26 + fl * 18, '#38bdf8', 7);
          D.circle(g, wx - dirC * 4, 24 + fl * 18, 4.5, '#bae6fd');
        }
        D.poly(g, [[ex - dirC * 12, -11], [ex + dirC * 10, -2], [ex - dirC * 12, 7]], null, skinInk, 6.2, false);
      });
    } else if (eyeExpr === 'star_hype') {
      [-22, 22].forEach((ex, idx) => {
        D.circle(g, ex, -2, 18, '#0f172a', skinInk, 6);
        const pulse = 12 + Math.sin(t * 14 + idx) * 1.6;
        D.star(g, ex + px * 0.4, -2 + py * 0.4, pulse, 5, P.yellow, t * 2.5, 0.44);
        D.circle(g, ex - 4, -7, 3.2, P.white);
      });
    } else if (eyeExpr === 'hypno_spiral') {
      [-22, 22].forEach((ex, idx) => {
        D.circle(g, ex, -2, 17.5, '#f0f9ff', skinInk, 6);
        g.save(); g.translate(ex, -2);
        g.rotate(t * 12 * (idx === 0 ? 1 : -1));
        g.strokeStyle = idx === 0 ? '#0284c7' : '#9333ea';
        g.lineWidth = 3.6; g.lineCap = 'round';
        g.beginPath();
        for (let a = 0; a <= Math.PI * 5; a += 0.35) {
          const rr = (a / (Math.PI * 5)) * 12.5;
          if (a === 0) g.moveTo(rr, 0); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.stroke();
        g.restore();
      });
    } else if (eyeExpr === 'freeze_crack') {
      [-22, 22].forEach((ex, idx) => {
        D.circle(g, ex, -2, 18, '#e0f2fe', '#0284c7', 5.8);
        const jitter = Math.sin(t * 48 + idx) * 1.1;
        D.circle(g, ex + px * 0.45 + jitter, -2 + py * 0.45, 5.0, '#0c4a6e');
        D.circle(g, ex + px * 0.45 - 1.5, -3.5 + py * 0.45, 1.8, P.white);
        g.strokeStyle = '#38bdf8'; g.lineWidth = 2.0; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(ex - 13, -10); g.lineTo(ex - 6, -4); g.lineTo(ex - 10, 4);
        g.moveTo(ex + 13, 8); g.lineTo(ex + 6, 3); g.lineTo(ex + 11, -6);
        g.stroke();
      });
    } else if (eyeExpr === 'deadpan_glare') {
      [-22, 22].forEach((ex) => {
        D.circle(g, ex, -2, 17, P.white, skinInk, 5.8);
        D.circle(g, ex + px * 0.9, 1 + py * 0.6, 6.8, P.outline);
        g.save();
        g.beginPath(); g.arc(ex, -2, 15.8, 0, Math.PI * 2); g.clip();
        g.fillStyle = skinColor;
        g.fillRect(ex - 20, -22, 40, 17);
        g.restore();
        D.line(g, ex - 16, -5, ex + 16, -5, skinInk, 5.2);
      });
    } else if (eyeExpr === 'skeptical') {
      [-22, 22].forEach((ex, idx) => {
        const scX = 1 - ((turn > 0 && idx === 1) || (turn < 0 && idx === 0) ? Math.abs(turn) * 0.14 : 0);
        g.save(); g.translate(ex, -2); g.scale(scX, 1);
        D.circle(g, 0, 0, 17, P.white, skinInk, 5.8);
        D.circle(g, px, 2 + py * 0.6, 8.2, P.outline);
        D.circle(g, -2.5 + px, -1 + py * 0.6, 2.7, P.white);
        g.save();
        g.beginPath(); g.arc(0, 0, 15.8, 0, Math.PI * 2); g.clip();
        g.fillStyle = skinColor;
        const drop = idx === 0 ? -4 : -8;
        g.beginPath(); g.moveTo(-20, -22); g.lineTo(20, -22); g.lineTo(20, drop);
        g.quadraticCurveTo(0, drop + 5, -20, drop); g.closePath(); g.fill();
        g.restore();
        g.strokeStyle = skinInk; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-16, drop + 1); g.quadraticCurveTo(0, drop + 5, 16, drop); g.stroke();
        g.restore();
      });
    } else if (eyeExpr === 'tired_droop') {
      [-22, 22].forEach((ex) => {
        D.circle(g, ex, -2, 17, P.white, skinInk, 6);
        D.circle(g, ex + px * 0.5, 5 + py * 0.4, 6.2, P.outline);
        g.save();
        g.beginPath(); g.arc(ex, -2, 15.5, 0, Math.PI * 2); g.clip();
        g.fillStyle = skinColor;
        g.fillRect(ex - 20, -22, 40, 23);
        g.restore();
        g.strokeStyle = skinInk; g.lineWidth = 5.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(ex - 16, 1); g.quadraticCurveTo(ex, 5, ex + 16, 1); g.stroke();
        g.strokeStyle = 'rgba(29,27,46,0.35)'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(ex - 10, 14); g.quadraticCurveTo(ex, 17, ex + 10, 14); g.stroke();
      });
    } else if (blink) {
      g.strokeStyle = skinInk; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-36, -2); g.quadraticCurveTo(-22, 8, -8, -2); g.stroke();
      g.beginPath(); g.moveTo(8, -2); g.quadraticCurveTo(22, 8, 36, -2); g.stroke();
    } else {
      const isFocused = eyeExpr === 'focused';
      const isWide = eyeExpr === 'wide_shock';
      const pupR = isWide ? 5.6 : (isFocused ? 8.8 : 8.4);
      [-22, 22].forEach((ex, idx) => {
        const scX = 1 - ((turn > 0 && idx === 1) || (turn < 0 && idx === 0) ? Math.abs(turn) * 0.14 : 0);
        g.save(); g.translate(ex, -2); g.scale(scX, isWide ? 1.08 : 1.04);
        D.circle(g, 0, 0, isWide ? 18 : 17, P.white, skinInk, 5.8);
        D.circle(g, px, py, pupR, P.outline);
        D.circle(g, -2.8 + px, -3.2 + py, 3.0, P.white);
        D.circle(g, 3.2 + px, 2.2 + py, 1.5, 'rgba(255,255,255,0.85)');
        // Pálpebra superior sutil e curva (jamais barra reta estilo robô!)
        if (isFocused) {
          g.save();
          g.beginPath(); g.arc(0, 0, 15.8, 0, Math.PI * 2); g.clip();
          g.fillStyle = skinColor;
          g.beginPath(); g.moveTo(-20, -22); g.lineTo(20, -22); g.lineTo(20, -12);
          g.quadraticCurveTo(0, -16, -20, -12); g.closePath(); g.fill();
          g.restore();
          g.strokeStyle = skinInk; g.lineWidth = 3.8; g.lineCap = 'round';
          g.beginPath(); g.moveTo(-15, -12); g.quadraticCurveTo(0, -17, 15, -12); g.stroke();
        }
        g.restore();
      });
    }

    // Olheiras progressivas de desgaste acumulado (damageLevel >= 1.6)
    if (damageLevel >= 1.6) {
      const bagAlpha = M.clamp((damageLevel - 1.4) * 0.22, 0.12, 0.72);
      g.save();
      g.strokeStyle = `rgba(49, 46, 129, ${bagAlpha})`;
      g.lineWidth = 3.2 + dmg01 * 2.2;
      g.lineCap = 'round';
      [-22, 22].forEach((ex) => {
        g.beginPath();
        g.moveTo(ex - 13, 14);
        g.quadraticCurveTo(ex, 20 + dmg01 * 3, ex + 13, 14);
        g.stroke();
      });
      g.restore();
    }

    // Sobrancelhas curvas e expressivas com micro-elevação orgânica na fala forte (V8)
    const browPop = (canSpeak && open > 0.35) ? -(open - 0.35) * 6.5 : 0;
    g.strokeStyle = hairInk; g.lineWidth = 5.8; g.lineCap = 'round';
    const curveBrow = (x0, y0, cx, cy, x1, y1) => {
      g.beginPath(); g.moveTo(x0, y0 + browPop * 0.5); g.quadraticCurveTo(cx, cy + browPop, x1, y1 + browPop * 0.5); g.stroke();
    };
    if (eyeExpr === 'smug_brow') {
      curveBrow(-38, -20, -22, -23, -8, -22);
      curveBrow(8, -32, 24, -44, 38, -28);
    } else if (eyeExpr === 'deadpan_glare') {
      D.line(g, -38, -14, -8, -14, hairInk, 6.2);
      D.line(g, 8, -14, 38, -14, hairInk, 6.2);
    } else if (eyeExpr === 'rage_fire') {
      curveBrow(-38, -30, -22, -22, -6, -13);
      curveBrow(6, -13, 22, -22, 38, -30);
    } else if (!canSpeak && activeSp && activeSp !== 'none' && mood !== 'pain' && mood !== 'shock' && mood !== 'scream') {
      const bt = Math.sin(t * 2.4) * 1.8;
      curveBrow(-36, -24 + bt, -22, -29 + bt, -9, -23);
      curveBrow(9, -24, 22, -31 - bt, 36, -26 - bt);
    } else if (mood === 'smug' || mood === 'confident') {
      curveBrow(-38, -22, -23, -29, -8, -25);
      curveBrow(8, -30, 23, -34, 38, -21);
    } else if (mood === 'pain') {
      curveBrow(-38, -26, -24, -27, -9, -19);
      curveBrow(9, -19, 24, -27, 38, -26);
    } else if (mood === 'shock' || mood === 'scream' || mood === 'frozen') {
      curveBrow(-38, -29, -23, -40, -8, -34);
      curveBrow(8, -34, 23, -40, 38, -29);
    } else {
      curveBrow(-36, -23, -22, -29, -8, -24);
      curveBrow(8, -24, 22, -29, 36, -23);
    }

    // Nariz Canônico
    g.strokeStyle = skinInk; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, 4); g.lineTo(-5 + turn * 4, 16); g.lineTo(4 + turn * 6, 18); g.stroke();

    // Boca Horizontal/Oval cy = 34 · TRAVA ESTRITA (só anima quando canSpeak && open > 0.04) · 6 visemas + V3 caretas
    const mouthExpr = o.mouthExpr || null;
    const drawVisemeMouth = (vis, amt) => {
      if (vis === 'closed' && amt < 0.25) {
        g.strokeStyle = skinInk; g.lineWidth = 6.0; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-15, 34); g.quadraticCurveTo(0, 36, 15, 34); g.stroke();
        return;
      }
      if (vis === 'F_V') {
        const w = 17 + amt * 4, h = 6 + amt * 5;
        g.save();
        D.rr(g, -w, 30, w * 2, h, 4, skinInk);
        g.fillStyle = toothColor; g.fillRect(-w + 2, 30.5, w * 2 - 4, 5.2);
        g.restore();
        D.line(g, -w - 1, 30 + h * 0.85, w + 1, 30 + h * 0.85, skinInk, 3.5);
        return;
      }
      const isPanic = vis === 'panic_open';
      const jawBoost = mouthExpr === 'jaw_floor' ? 1.24 : 1.0;
      const rxMul = (vis === 'O' ? 0.62 : (vis === 'E' ? 1.28 : (isPanic ? 1.24 : 1.0))) * (mouthExpr === 'smug_grin_wide' ? 1.12 : 1.0);
      const ryMul = (vis === 'O' ? 1.18 : (vis === 'E' ? 0.68 : (isPanic ? 1.28 : 1.0))) * jawBoost;
      const mouthRx = (14 + amt * 10) * rxMul;
      const mouthRy = (5.5 + amt * 14.5) * ryMul;
      const mouthCy = 34 + amt * 2 + (jawBoost > 1 ? 3 : 0);
      g.save();
      if (mouthExpr === 'smug_grin_wide') g.rotate(-0.07);
      g.beginPath(); g.ellipse(0, mouthCy, mouthRx, mouthRy, 0, 0, Math.PI * 2);
      g.fillStyle = P.outline; g.fill(); g.clip();
      if (mouthRy > 7.0 || mouthExpr === 'grit_teeth') {
        g.fillStyle = toothColor; g.fillRect(-mouthRx, mouthCy - mouthRy, mouthRx * 2, mouthExpr === 'grit_teeth' ? 7 : 5.5);
        if (isPanic || mouthExpr === 'grit_teeth') g.fillRect(-mouthRx, mouthCy + mouthRy - 5.5, mouthRx * 2, 5.5);
      }
      g.fillStyle = P.red;
      g.beginPath(); g.ellipse(0, mouthCy + 4 + amt * 3, (8 + amt * 4.5) * rxMul, 3.5 + amt * 4.5, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      g.save();
      if (mouthExpr === 'smug_grin_wide') g.rotate(-0.07);
      g.strokeStyle = skinInk; g.lineWidth = 4; g.beginPath(); g.ellipse(0, mouthCy, mouthRx, mouthRy, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
    };

    const faceAct = o.faceAct || null;
    if (faceAct === 'puff_cheeks') {
      // Atuação não-verbal: bochechas de balão vermelho crescendo progressivamente (puffLevel 0..1) + boca selada!
      const pLvl = M.clamp(o.puffLevel ?? 1, 0.25, 1.35);
      const puff = pLvl * (1 + Math.sin(t * 20) * 0.065);
      const rCh = 24 * puff;
      const chCol = pLvl > 0.85 ? '#ef4444' : '#f87171';
      D.circle(g, -37 - (pLvl - 0.6) * 6, 26, rCh, chCol, skinInk, 5);
      D.circle(g, 37 + (pLvl - 0.6) * 6, 26, rCh, chCol, skinInk, 5);
      D.circle(g, -44 - (pLvl - 0.6) * 6, 18, 6.5 * pLvl, 'rgba(255,255,255,0.48)');
      D.circle(g, 30 + (pLvl - 0.6) * 6, 18, 6.5 * pLvl, 'rgba(255,255,255,0.48)');
      g.strokeStyle = skinInk; g.lineWidth = 5.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-11, 34); g.quadraticCurveTo(0, 39, 11, 34); g.stroke();
      g.beginPath(); g.moveTo(-14, 29); g.quadraticCurveTo(-18, 34, -14, 39); g.stroke();
      g.beginPath(); g.moveTo(14, 29); g.quadraticCurveTo(18, 34, 14, 39); g.stroke();
    } else if (faceAct === 'yawn') {
      // Bocejo escancarado real com úvula tremendo (funciona mesmo durante fala da Lua!)
      const yCycle = 0.78 + 0.22 * Math.sin(t * 4.5);
      const rx = 20 * yCycle, ry = 27 * yCycle;
      g.save();
      g.beginPath(); g.ellipse(0, 36, rx, ry, 0, 0, Math.PI * 2);
      g.fillStyle = P.outline; g.fill(); g.clip();
      g.fillStyle = P.white; g.fillRect(-rx, 36 - ry, rx * 2, 5.5);
      g.fillStyle = '#f43f5e';
      g.beginPath(); g.ellipse(Math.sin(t * 22) * 1.5, 36 - ry * 0.45, 4.5, 8, 0, 0, M.TAU); g.fill();
      g.fillStyle = '#fb7185';
      g.beginPath(); g.ellipse(0, 36 + ry * 0.55, rx * 0.75, ry * 0.45, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      g.strokeStyle = skinInk; g.lineWidth = 4.5;
      g.beginPath(); g.ellipse(0, 36, rx, ry, 0, 0, Math.PI * 2); g.stroke();
    } else if (faceAct === 'chew') {
      // Mastigação rítmica com chiclete + bolha rosa que cresce e ESTOURA!
      const ch = Math.sin(t * 12);
      const side = Math.sin(t * 6.0) * 4.5;
      D.circle(g, 24 + side * 0.5, 31, 11 + Math.max(0, ch) * 4.5, '#fda4af', null, 0);
      g.strokeStyle = skinInk; g.lineWidth = 5.5; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-16 + side * 0.4, 34 + ch * 1.8);
      g.quadraticCurveTo(side, 39 - ch * 3.5, 16 + side * 0.4, 33 + ch * 1.8);
      g.stroke();
      if (o.bubbleGum) {
        const bp = o.bubbleProgress != null ? M.clamp(o.bubbleProgress, 0, 1.2) : (0.35 + Math.max(0, Math.sin(t * 3.4)) * 0.65);
        if (bp < 0.92) {
          const bR = 8 + M.ease.outBack(Math.min(1, bp / 0.85)) * 28;
          D.circle(g, 4, 36, bR, 'rgba(244, 114, 182, 0.88)', '#be185d', 4.5);
          D.circle(g, -bR * 0.26, 36 - bR * 0.28, bR * 0.26, 'rgba(255,255,255,0.75)');
        } else {
          // Estourou! Raios rosa cômicos em torno da boca!
          const popK = M.clamp((bp - 0.92) / 0.25);
          for (let pk = 0; pk < 8; pk++) {
            const ang = (pk / 8) * M.TAU + 0.2;
            const r0 = 16 + popK * 14, r1 = 30 + popK * 22;
            D.line(g, 4 + Math.cos(ang) * r0, 36 + Math.sin(ang) * r0, 4 + Math.cos(ang) * r1, 36 + Math.sin(ang) * r1, '#f472b6', 4.5);
          }
        }
      }
    } else if (faceAct === 'relieved') {
      g.strokeStyle = skinInk; g.lineWidth = 5.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-18, 31); g.quadraticCurveTo(0, 46, 18, 31); g.stroke();
    } else if (faceAct === 'chug') {
      // Engolindo refri em goles rítmicos (funciona em falas da Lua/pausas)
      const gulp = 0.5 + 0.5 * Math.sin(t * 14);
      D.circle(g, -22, 29, 9 + gulp * 5, '#fca5a5', null, 0);
      D.circle(g, 3, 33, 7 + gulp * 4.5, P.outline, skinInk, 4.2);
      D.circle(g, 18, 22, 4 * (1 - gulp * 0.4), '#92400e', skinInk, 1.5);
    } else if (faceAct === 'grimace_teeth') {
      // Sorriso/careta cerrando dentes revelando corrosão ácida (teethTint) + vapor ácido
      const j = Math.sin(t * 24) * 1.0;
      g.save();
      D.rr(g, -24, 25 + j, 48, 21, 8, toothColor, skinInk, 4.5);
      D.line(g, -22, 35.5 + j, 22, 35.5 + j, skinInk, 3.2);
      [-12, 0, 12].forEach((tx) => D.line(g, tx, 26 + j, tx, 45 + j, 'rgba(29,27,46,0.52)', 2.4));
      if (teethTint > 0.25) {
        const vp = (t * 2.1) % 1;
        D.circle(g, -10 + Math.sin(t * 6) * 5, 22 - vp * 22, 5.5 * (1 - vp * 0.4), `rgba(163, 230, 53, ${0.75 * (1 - vp)})`, '#365314', 1.6);
        D.circle(g, 12 - Math.cos(t * 5) * 4, 22 - ((vp + 0.5) % 1) * 22, 5.5, `rgba(163, 230, 53, ${0.65 * (1 - ((vp + 0.5) % 1))})`, '#365314', 1.6);
      }
      g.restore();
    } else if (canSpeak && (open > 0.04 || jawDrop > 0.08)) {
      const syl = M.clamp(0.18 + open * 0.86 + Math.sin(t * 28) * 0.06 * open, 0, 1);
      const visUse = effectiveViseme !== 'closed' ? effectiveViseme : (mood === 'scream' ? 'panic_open' : 'A');
      drawVisemeMouth(visUse, Math.max(syl, jawDrop * 0.75));
    } else if (faceAct === 'shiver_teeth' || action === 'shiver_teeth' || o.shiverTeeth) {
      // Queixo e dentes batendo visivelmente no frio ("Mostrar > Escrever calafrio")
      const clack = Math.abs(Math.sin(t * 28));
      const jx = Math.sin(t * 52) * 1.8;
      g.save();
      D.rr(g, -22 + jx, 26 - clack * 2.5, 44, 19 + clack * 4, 7, toothColor, skinInk, 4.4);
      D.line(g, -20 + jx, 35.5, 20 + jx, 35.5, skinInk, 3.2);
      [-10, 0, 10].forEach((tx) => D.line(g, tx + jx, 27 - clack * 2, tx + jx, 44 + clack * 1.5, 'rgba(29,27,46,0.48)', 2.2));
      for (let mp = 0; mp < 2; mp++) {
        const fp = (t * 2.2 + mp * 0.5) % 1;
        D.circle(g, 24 + fp * 22, 34 - fp * 14, 6 * (1 - fp * 0.4), `rgba(224,242,254,${0.75 * (1 - fp)})`);
      }
      g.restore();
    } else if (mouthExpr === 'jaw_floor') {
      const vib = Math.sin(t * 18) * 1.4;
      g.save();
      g.beginPath();
      g.moveTo(-18, 28);
      g.bezierCurveTo(-24, 58, -14, 72 + vib, 0, 72 + vib);
      g.bezierCurveTo(14, 72 + vib, 24, 58, 18, 28);
      g.closePath();
      g.fillStyle = P.outline; g.fill(); g.clip();
      g.fillStyle = toothColor; g.fillRect(-22, 26, 44, 7.5);
      g.fillStyle = P.red; g.beginPath(); g.ellipse(0, 62 + vib * 0.6, 12, 10, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      g.strokeStyle = skinInk; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(-18, 28); g.bezierCurveTo(-24, 58, -14, 72 + vib, 0, 72 + vib); g.bezierCurveTo(14, 72 + vib, 24, 58, 18, 28); g.closePath(); g.stroke();
    } else if (mouthExpr === 'grit_teeth') {
      const j = Math.sin(t * 42) * 1.2;
      g.save();
      D.rr(g, -22, 27 + j, 44, 17, 7, toothColor, skinInk, 4.5);
      D.line(g, -21, 35.5 + j, 21, 35.5 + j, skinInk, 3.2);
      [-11, 0, 11].forEach((tx) => D.line(g, tx, 28 + j, tx, 43 + j, 'rgba(29,27,46,0.45)', 2.4));
      g.restore();
    } else if (mouthExpr === 'wavy_nausea') {
      g.save();
      g.strokeStyle = skinInk; g.lineWidth = 5.5; g.lineCap = 'round';
      const ph = t * 8;
      g.beginPath();
      for (let wx = -18; wx <= 18; wx += 4) {
        const wy = 35 + Math.sin(wx * 0.35 + ph) * 4.5;
        if (wx === -18) g.moveTo(wx, wy); else g.lineTo(wx, wy);
      }
      g.stroke();
      g.fillStyle = 'rgba(132, 204, 22, 0.35)';
      g.beginPath(); g.ellipse(0, 26, 38, 12, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    } else if (mouthExpr === 'cheek_puff_max') {
      const puff = 1 + Math.sin(t * 14) * 0.06;
      D.circle(g, -34, 28, 17 * puff, '#fda4af', skinInk, 4.5);
      D.circle(g, 34, 28, 17 * puff, '#fda4af', skinInk, 4.5);
      g.strokeStyle = skinInk; g.lineWidth = 5.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-14, 34); g.quadraticCurveTo(0, 39, 14, 34); g.stroke();
    } else if (mouthExpr === 'smug_grin_wide') {
      g.save();
      g.beginPath();
      g.moveTo(-22, 31); g.quadraticCurveTo(0, 48, 25, 22);
      g.quadraticCurveTo(6, 54, -22, 31); g.closePath();
      g.fillStyle = P.white; g.fill();
      g.strokeStyle = skinInk; g.lineWidth = 4.2; g.stroke();
      D.star(g, 19, 25, 6.5, 4, '#fef08a', t * 4, 0.35);
      g.restore();
    } else if (mouthExpr === 'shock_zigzag') {
      g.save();
      g.fillStyle = P.outline; g.strokeStyle = skinInk; g.lineWidth = 4.2; g.lineJoin = 'round';
      const jit = Math.sin(t * 48) * 1.6;
      D.poly(g, [[-20, 33 + jit], [-10, 28], [0, 34 - jit], [10, 28], [20, 33 + jit], [12, 46], [0, 41 - jit], [-12, 46]], P.outline, skinInk, 4.2);
      g.restore();
    } else if (mood === 'pant') {
      g.fillStyle = P.outline; g.beginPath(); g.ellipse(0, 33, 17, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fb7185'; g.strokeStyle = skinInk; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(-4, 34); g.bezierCurveTo(-5, 52, 11, 52, 10, 34); g.closePath(); g.fill(); g.stroke();
    } else if (isBreathHold) {
      g.strokeStyle = skinInk; g.lineWidth = 5.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-15, 33); g.quadraticCurveTo(0, 39, 15, 33); g.stroke();
      g.beginPath(); g.moveTo(-19, 27); g.quadraticCurveTo(-25, 33, -19, 39); g.stroke();
      g.beginPath(); g.moveTo(19, 27); g.quadraticCurveTo(25, 33, 19, 39); g.stroke();
    } else if (mood === 'scream' || mood === 'shock' || mood === 'frozen') {
      // Ouvinte em choque/frio: boca estática fixa coerente (nunca oscila)
      D.circle(g, 0, 35, mood === 'scream' ? 11 : 7.5, P.outline, skinInk, 4);
    } else if (mood === 'pain') {
      // Ouvinte com dor: careta curvada orgânica (sem bloco retangular chapado)
      g.save();
      g.beginPath();
      g.moveTo(-16, 36);
      g.quadraticCurveTo(0, 27, 16, 36);
      g.quadraticCurveTo(0, 41, -16, 36);
      g.closePath();
      g.fillStyle = P.white; g.fill();
      g.strokeStyle = skinInk; g.lineWidth = 3.8; g.stroke();
      g.beginPath(); g.moveTo(-13, 35); g.quadraticCurveTo(0, 32, 13, 35);
      g.strokeStyle = skinInk; g.lineWidth = 2.4; g.stroke();
      g.restore();
    } else if (mood === 'smug' || mood === 'confident') {
      g.strokeStyle = skinInk; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-13, 32); g.quadraticCurveTo(2, 43, 19, 27); g.stroke();
    } else {
      g.strokeStyle = skinInk; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-14, 31); g.quadraticCurveTo(0, 40, 16, 31); g.stroke();
    }
    g.restore();

    if (charState === 'freezing') {
      B.fx.breathCloud(g, faceOffX + 12, 34, t, 85, -24, '#e0f2fe', 3);
    }

    if (Math.abs(windBlast) > 0.35) {
      const wDir = windBlast > 0 ? 1 : -1;
      for (let wi = 0; wi < 3; wi++) {
        const wy = -56 + wi * 38;
        const sideX = (wi % 2 === 0 ? -82 : 76);
        const wx = sideX + (((t * 280 * wDir + wi * 24) % 44) - 22);
        D.line(g, wx - 16 * wDir, wy, wx + 16 * wDir, wy, 'rgba(224,242,254,0.42)', 3);
      }
    }

    if (o.headBump) {
      const pBump = 1 + Math.sin(t * 16) * 0.12;
      g.save();
      g.translate(10, -76);
      g.scale(pBump, pBump);
      D.circle(g, 0, 0, 22, P.coral, P.outline, 6);
      D.circle(g, -6, -6, 6, '#fda4af');
      for (let k = 0; k < 3; k++) {
        const a = t * 4.5 + k * (M.TAU / 3);
        D.star(g, Math.cos(a) * 34, -18 + Math.sin(a) * 10, 9, 5, P.yellow, t * 3 + k, 0.45);
      }
      g.restore();
    }

    if (faceHeat > 0.55) {
      const sp = (t * 2.4) % 1;
      [-76, 76].forEach((sx, sIdx) => {
        const yy = -12 - ((sp + sIdx * 0.5) % 1) * 44;
        D.circle(g, sx + Math.sin(t * 14 + sIdx) * 8, yy, 9 * (1 - ((sp + sIdx * 0.5) % 1) * 0.45), 'rgba(255,255,255,0.82)', skinInk, 3);
      });
    }

    if (isSweatDrops || isWet) {
      const sw = (t * 2.6) % 1;
      g.fillStyle = isWet ? '#7dd3fc' : P.cyan; g.strokeStyle = skinInk; g.lineWidth = 3;
      [[-54, -26 + sw * 28], [56, -20 + ((sw + 0.5) % 1) * 28]].forEach(([dx, dy]) => {
        g.beginPath(); g.moveTo(dx, dy); g.quadraticCurveTo(dx - 8, dy + 14, dx, dy + 20);
        g.quadraticCurveTo(dx + 8, dy + 14, dx, dy); g.fill(); g.stroke();
      });
    }

    // Emotes V3 Cartoon (veinPop, bigSweatDrop, shockSparks, earSteam, soulGhost)
    if (o.veinPop) {
      const vp = 1 + Math.sin(t * 18) * 0.16;
      g.save(); g.translate(42, -36); g.scale(vp, vp);
      g.strokeStyle = '#ef4444'; g.lineWidth = 4.2; g.lineCap = 'round';
      g.beginPath();
      g.arc(-6, -6, 6, 0, Math.PI * 0.65);
      g.moveTo(6, 0); g.arc(6, -6, 6, Math.PI * 0.35, Math.PI);
      g.moveTo(-6, 6); g.arc(-6, 6, 6, -Math.PI * 0.65, 0);
      g.moveTo(6, 6); g.arc(6, 6, 6, Math.PI, -Math.PI * 0.35);
      g.stroke(); g.restore();
    }
    if (o.bigSweatDrop) {
      const dp = (t * 1.45) % 1;
      const dx = -56, dy = -26 + dp * 28;
      g.save();
      g.fillStyle = '#38bdf8'; g.strokeStyle = skinInk; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(dx, dy - 14); g.quadraticCurveTo(dx - 13, dy + 10, dx, dy + 18);
      g.quadraticCurveTo(dx + 13, dy + 10, dx, dy - 14); g.fill(); g.stroke();
      D.circle(g, dx - 3, dy + 4, 2.5, P.white);
      g.restore();
    }
    if (o.shockSparks || sugarJitter > 0.25) {
      const fStep = Math.floor(t * 16);
      [-1, 1].forEach((side, si) => {
        const yOff = Math.sin(fStep * 2.1 + si) * 18;
        D.lightning(g, side * 68, -24 + yOff, side * 112, -52 + yOff, 17 + fStep + si, { w: sugarJitter > 0.25 ? 3.5 : 4.5, segs: 5, branches: 1, glow: sugarJitter > 0.25 ? P.yellow : P.cyan, mid: '#fef08a', core: P.white });
      });
    }
    if (o.earSteam) {
      [-1, 1].forEach((side) => {
        for (let st = 0; st < 3; st++) {
          const sp = (t * 2.2 + st * 0.33 + (side > 0 ? 0.15 : 0)) % 1;
          const sx = side * (72 + sp * 46);
          const sy = -4 - sp * 28 + Math.sin(sp * 8) * 5;
          D.circle(g, sx, sy, 8 + sp * 11, `rgba(255, 255, 255, ${0.85 * (1 - sp)})`, '#fb7185', 2);
        }
      });
    }
    if (o.soulGhost) {
      const up = (t * 0.65) % 1;
      const gy = -86 - up * 58;
      const gx = Math.sin(t * 5) * 10;
      g.save();
      g.globalAlpha = 0.72 * (1 - up * 0.55);
      g.fillStyle = '#e0f2fe'; g.strokeStyle = P.cyan; g.lineWidth = 3.5;
      g.beginPath(); g.arc(gx, gy - 14, 18, Math.PI, 0);
      g.lineTo(gx + 18, gy + 12); g.lineTo(gx + 6, gy + 5); g.lineTo(gx - 6, gy + 12); g.lineTo(gx - 18, gy + 5);
      g.closePath(); g.fill(); g.stroke();
      D.circle(g, gx - 6, gy - 16, 2.5, P.outline);
      D.circle(g, gx + 6, gy - 16, 2.5, P.outline);
      g.restore();
    }

    g.restore(); // fecha cabeça

    // Camada FRONTAL de braços/mãos (passam NA FRENTE do rosto ao tapar nariz, orelhas ou comer!)
    if (frontLeftArm) drawArm(shL, lCtrl, lEnd, !!(o.gripStrain && lTarget), resolveHandPose(false));
    if (frontRightArm) drawRightArmAndProp();

    // RAIO-X CORPORAL SOBREPOSTO (para choques elétricos e impactos extremos)
    if (xrayFlash > 0.05) {
      g.save();
      g.globalAlpha = xrayFlash;
      g.fillStyle = 'rgba(2, 6, 23, 0.58)';
      D.circle(g, weightShiftX * 0.3, -256 + headBobY, 68, 'rgba(2,6,23,0.62)', P.cyan, 4);
      D.rr(g, -46, -186, 92, 100, 18, 'rgba(2,6,23,0.58)');
      const skCol = '#e0f2fe';
      D.circle(g, weightShiftX * 0.3 + faceOffX * 0.5, -260 + headBobY, 38, null, skCol, 5);
      D.circle(g, weightShiftX * 0.3 + faceOffX * 0.5 - 14, -262 + headBobY, 8, skCol);
      D.circle(g, weightShiftX * 0.3 + faceOffX * 0.5 + 14, -262 + headBobY, 8, skCol);
      D.line(g, 0, -212 + headBobY, 0, -90, skCol, 7);
      for (let r = 0; r < 3; r++) {
        D.line(g, -26, -172 + r * 18, 26, -172 + r * 18, skCol, 5);
      }
      D.line(g, shL[0], shL[1], lEnd[0], lEnd[1], skCol, 5);
      D.line(g, shR[0], shR[1], rEnd[0], rEnd[1], skCol, 5);
      D.line(g, -22, -90, legFootL[0], legFootL[1], skCol, 5.5);
      D.line(g, 22, -90, legFootR[0], legFootR[1], skCol, 5.5);
      g.restore();
    }

    g.restore(); // fecha lean
    g.restore(); // fecha rig raiz
  };

  // =========================================================================
  // 4. LUA NARRADORA CANÔNICA + MICRO-FLUTUAÇÃO, 6 VISEMAS & TRAVA DE FALA V2
  // =========================================================================
  B.moon = function (g, o) {
    o = B.resolveCareta(o || {}, B.MOON_CARETAS);
    const LYT = root.Layout;
    const DS = root.DS;
    const isV2 = !!(o.v2 || (LYT && LYT.isV2()));
    const isV3 = !!(o.v3Hybrid || (LYT && typeof LYT.isV3Hybrid === 'function' && LYT.isV3Hybrid()));
    const isV4 = !!(o.v4Ultra || (LYT && typeof LYT.isV4Ultra === 'function' && LYT.isV4Ultra()));
    const charId = o.characterId || 'moon';
    const scale = o.scale ?? 1.25, t = o.t ?? 0;
    const rawOpen = M.clamp(o.open ?? 0, 0, 1);
    const hasTurns = !!(root.SPEAKER_TURNS && root.SPEAKER_TURNS.length);
    const activeSp = o.activeSpeaker !== undefined
      ? (o.activeSpeaker === null ? null : B.normalizeSpeakerId(o.activeSpeaker))
      : (hasTurns ? B.voiceState(t, root.VOICE_FPS || 60).activeSpeaker : null);
    const canSpeak = activeSp === null ? (rawOpen > 0.04) : (activeSp === charId);
    const open = canSpeak ? rawOpen : 0;
    const lockedClosed = !canSpeak && rawOpen > 0.04;
    const effectiveViseme = canSpeak ? B.normalizeViseme(o.viseme) : 'closed';

    let x = o.x ?? (isV2 && LYT ? 710 : 850), y = o.y ?? (isV2 && LYT ? 340 : 320);
    if (isV2 && LYT && o.autoClamp !== false) {
      const clamped = LYT.clampActorInView
        ? LYT.clampActorInView(g, x, y, 96 * scale, 96 * scale, 96 * scale, { allowBleed: !!o.allowBleed, floating: true })
        : LYT.clampActor(x, y, 86 * scale, 86 * scale, 86 * scale, { allowBleed: !!o.allowBleed });
      x = clamped.x;
      y = clamped.y;
    }

    const listenLookX = (!canSpeak && o.lookX == null && o.speakerX != null) ? M.clamp((o.speakerX - x) / 360, -0.85, 0.85) : -0.35;
    const lookX = M.clamp(o.lookX ?? listenLookX, -1, 1);
    const lookY = M.clamp(o.lookY ?? 0.35, -1, 1);
    const mood = o.mood || 'ironic';

    // Micro-flutuação contínua bi-harmônica + bounce de fala
    const floatX = Math.sin(t * 1.15) * 4.5 + Math.cos(t * 0.72) * 2.5;
    const floatY = Math.sin(t * 2.35) * 7.5 + Math.cos(t * 1.45) * 3.0;
    const speechBounce = open > 0.10 ? -Math.sin(Math.min(1, open * 1.15) * Math.PI) * 9.5 : 0;
    const cxFinal = x + floatX;
    const cyFinal = y + floatY + speechBounce;
    const rot = Math.sin(t * 1.35) * 0.042 + Math.cos(t * 0.85) * 0.015;
    const eyeInfo = B.resolveEyeExpression(o.eyeStyle, mood, 'normal', { v3Hybrid: isV3 });
    const blink = M.blink(t, 19) > 0.35 && mood !== 'shock' && !['pain_squint', 'bug_eyes', 'rage_fire', 'cry_gush', 'star_hype', 'soul_left'].includes(eyeInfo.expr);
    const sac = o.saccade === false ? { x: 0, y: 0 } : M.saccade(t, 29, 1.4);
    const px = M.clamp(lookX + sac.x * 0.15, -1, 1) * 5.5;
    const py = M.clamp(lookY + sac.y * 0.12, -1, 1) * 4.5;
    const moonInk = (isV2 && DS && o.flatOutline !== true) ? DS.strokeColor('#94a3b8', 0.45) : P.outline;

    if (isV2 && LYT) {
      const rWorld = 86 * scale;
      LYT.registerActor({
        id: charId,
        bbox: { x: cxFinal - rWorld, y: cyFinal - rWorld, w: rWorld * 2, h: rWorld * 2 },
        mouthOpen: open,
        viseme: effectiveViseme,
        activeSpeaker: activeSp,
        lockedClosed,
        eyeExpression: eyeInfo.expr,
        requestedEye: eyeInfo.requested,
        eyeViolating: eyeInfo.violated,
        mood,
        allowBleed: !!o.allowBleed
      }, g);
    }

    g.save();
    g.translate(cxFinal, cyFinal);
    g.scale(scale, scale);
    g.rotate(rot);

    if (o.rimLight) D.glow(g, 0, 0, 144 + open * 22, o.rimLight, 0.38 + open * 0.14);
    D.circle(g, 0, 0, 114 + open * 6, `rgba(254, 240, 138, ${(0.14 + open * 0.08).toFixed(3)})`);
    D.circle(g, 0, 0, 94 + open * 4, 'rgba(254, 240, 138, 0.22)');
    D.circle(g, 0, 0, 80, '#e2e8f0', moonInk, 7.5);
    g.fillStyle = '#cbd5e1';
    g.beginPath(); g.arc(-44, -28, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#94a3b8'; g.lineWidth = 2.5; g.stroke();
    D.circle(g, 44, 26, 16, 'rgba(148, 163, 184, 0.55)');
    D.circle(g, -28, 44, 9, '#cbd5e1', '#94a3b8', 2.5);

    if (blink) {
      g.strokeStyle = moonInk; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-40, -6); g.quadraticCurveTo(-26, 4, -12, -6); g.stroke();
      g.beginPath(); g.moveTo(12, -6); g.quadraticCurveTo(26, 4, 40, -6); g.stroke();
    } else if (eyeInfo.expr === 'pain_squint') {
      D.poly(g, [[-36, -12], [-16, -5], [-36, 3]], null, moonInk, 5.5, false);
      D.poly(g, [[36, -12], [16, -5], [36, 3]], null, moonInk, 5.5, false);
    } else if (eyeInfo.expr === 'bug_eyes') {
      const mPop = 1.35 + Math.sin(t * 26) * 0.08;
      [[-26, 16], [26, 18]].forEach(([ex, er], idx) => {
        g.save(); g.translate(ex, -6); g.scale(mPop, mPop);
        D.circle(g, 0, 0, er, P.white, moonInk, 4.8);
        D.circle(g, px * 0.38 + Math.sin(t * 50 + idx) * 1.2, py * 0.38, 2.8, P.outline);
        g.restore();
      });
    } else if (eyeInfo.expr === 'deadpan_glare') {
      [[-26, 16], [26, 18]].forEach(([ex, er]) => {
        D.circle(g, ex, -6, er, P.white, moonInk, 5.5);
        D.circle(g, ex + px * 0.85, -3 + py * 0.5, 6.2, P.outline);
        g.fillStyle = '#cbd5e1';
        g.beginPath(); g.arc(ex, -6, er + 0.5, Math.PI, 0); g.closePath(); g.fill();
        D.line(g, ex - er, -6, ex + er, -6, moonInk, 5);
      });
    } else if (eyeInfo.expr === 'smug_brow') {
      [[-26, 16], [26, 18]].forEach(([ex, er], idx) => {
        D.circle(g, ex, -6, er, P.white, moonInk, 5.5);
        D.circle(g, ex + px, -6 + py, 6.8, P.outline);
        D.circle(g, ex - 2.2 + px, -8.5 + py, 2.4, P.white);
        if (idx === 0) {
          g.fillStyle = '#cbd5e1'; g.strokeStyle = moonInk; g.lineWidth = 4;
          g.beginPath(); g.arc(ex, -6, er + 1, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        }
      });
    } else {
      [[-26, 16], [26, 18]].forEach(([ex, er]) => {
        D.circle(g, ex, -6, er, P.white, moonInk, 5.5);
        D.circle(g, ex + px, -6 + py, 6.8, P.outline);
        D.circle(g, ex - 2.5 + px, -9 + py, 2.5, P.white);
        if (mood !== 'shock' && eyeInfo.expr !== 'wide_shock' && eyeInfo.expr !== 'star_hype') {
          g.fillStyle = '#cbd5e1'; g.strokeStyle = moonInk; g.lineWidth = 4;
          g.beginPath(); g.arc(ex, -6, er + 1, Math.PI * 1.05, Math.PI * 1.95); g.closePath();
          g.fill(); g.stroke();
        }
      });
    }

    if (o.monoclePop) {
      const mx = 52 + Math.sin(t * 20) * 5;
      const my = -48 + Math.cos(t * 17) * 5;
      g.save(); g.strokeStyle = P.yellow; g.lineWidth = 4; g.setLineDash([5, 5]);
      g.beginPath(); g.moveTo(46, -2); g.quadraticCurveTo(72, -16, mx + 14, my + 10); g.stroke();
      g.restore();
      g.save(); g.translate(mx, my); g.rotate(0.28 + Math.sin(t * 16) * 0.14);
      D.circle(g, 0, 0, 23, 'rgba(56, 189, 248, 0.22)', P.yellow, 5);
      D.line(g, -11, -11, -4, -15, 'rgba(255,255,255,0.75)', 3);
      g.restore();
    } else {
      D.circle(g, 26, -6, 24, 'rgba(56, 189, 248, 0.16)', P.yellow, 5);
      g.save(); g.strokeStyle = P.yellow; g.lineWidth = 4; g.setLineDash([5, 5]);
      g.beginPath(); g.moveTo(50, 0); g.quadraticCurveTo(64, 34, 42, 74); g.stroke();
      g.restore();
    }

    if (o.prop === 'glasses') {
      D.rr(g, -48, -22, 42, 30, 8, 'rgba(34,211,238,0.14)', '#0f172a', 5);
      D.rr(g, 6, -22, 42, 30, 8, 'rgba(34,211,238,0.14)', '#0f172a', 5);
      D.line(g, -6, -8, 6, -8, '#0f172a', 5);
    } else if (o.prop === 'stopwatch') {
      g.save(); g.translate(-88, 38);
      D.rr(g, -6, -34, 12, 10, 3, '#cbd5e1', moonInk, 3.5);
      D.circle(g, 0, 0, 24, '#fbbf24', moonInk, 5);
      D.circle(g, 0, 0, 16, P.white, moonInk, 3);
      D.line(g, 0, 0, Math.sin(t * 7) * 12, -Math.cos(t * 7) * 12, P.red, 3.5);
      g.restore();
    } else if (o.prop === 'pointer') {
      if (isV4) {
        // Ponteiro holográfico flutuante limpo afastado da boca (zero bastão tipo charuto)
        const pulseOrb = 1 + Math.sin(t * 14) * 0.14;
        g.save(); g.translate(-86, 18); g.scale(pulseOrb, pulseOrb);
        D.glow(g, 0, 0, 26, '#38bdf8', 0.45);
        D.circle(g, 0, 0, 11, '#0c4a6e', '#67e8f9', 3.5);
        D.circle(g, 0, 0, 5, '#fef08a');
        g.restore();
      } else {
        g.save(); g.translate(-74, 34); g.rotate(-0.55);
        D.rr(g, -54, -6, 62, 12, 5, '#1e293b', moonInk, 4);
        D.circle(g, -56, 0, 6, P.red);
        g.restore();
      }
    }

    g.strokeStyle = moonInk; g.lineWidth = 5.5; g.lineCap = 'round';
    if (!canSpeak && activeSp && activeSp !== 'none') {
      D.line(g, -40, -25, -10, -22); D.line(g, 10, -22, 42, -28);
    } else if (mood === 'serious') {
      D.line(g, -42, -26, -10, -20); D.line(g, 10, -20, 44, -26);
    } else {
      D.line(g, -42, -26, -10, -30); D.line(g, 10, -35, 44, -24);
    }

    const mOpen = (canSpeak && open > 0.04) ? M.clamp(0.18 + open * 0.90 + Math.sin(t * 26) * 0.06 * open, 0.16, 1.0) : 0;
    if (mOpen > 0.04) {
      const vis = effectiveViseme;
      if (vis === 'closed' && open < 0.25) {
        g.strokeStyle = moonInk; g.lineWidth = 5.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-16, 33); g.quadraticCurveTo(0, 35, 16, 33); g.stroke();
      } else if (vis === 'F_V') {
        D.rr(g, -18, 29, 36, 9, 4, P.outline);
        g.fillStyle = P.white; g.fillRect(-16, 29.5, 32, 4.5);
      } else {
        const rxMul = vis === 'O' ? 0.65 : (vis === 'E' ? 1.25 : (vis === 'panic_open' ? 1.22 : 1.0));
        const ryMul = vis === 'O' ? 1.15 : (vis === 'E' ? 0.72 : (vis === 'panic_open' ? 1.25 : 1.0));
        const rx = (14 + mOpen * 9) * rxMul, ry = (5 + mOpen * 13.5) * ryMul, cy = 34 + mOpen * 2;
        g.save(); g.beginPath(); g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
        g.fillStyle = P.outline; g.fill(); g.clip();
        if (ry > 7.5) { g.fillStyle = P.white; g.fillRect(-rx, cy - ry, rx * 2, 5); }
        g.fillStyle = P.red; g.beginPath(); g.ellipse(0, cy + 4 + mOpen * 3, (7.5 + mOpen * 4) * rxMul, 3 + mOpen * 4, 0, 0, Math.PI * 2); g.fill();
        g.restore();
        g.strokeStyle = moonInk; g.lineWidth = 4; g.beginPath(); g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke();
      }
    } else if (mood === 'laugh') {
      g.save();
      g.beginPath(); g.moveTo(-20, 29); g.quadraticCurveTo(0, 26, 20, 29);
      g.quadraticCurveTo(16, 50, 0, 50); g.quadraticCurveTo(-16, 50, -20, 29); g.closePath();
      g.fillStyle = P.outline; g.fill(); g.clip();
      g.fillStyle = P.white; g.fillRect(-22, 27, 44, 6);
      g.fillStyle = P.red; g.beginPath(); g.ellipse(0, 46, 10, 5, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    } else {
      g.strokeStyle = moonInk; g.lineWidth = 5.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-16, 32); g.quadraticCurveTo(2, 40, 18, 28); g.stroke();
    }
    g.restore();

    // Ponteiro Laser V8 saindo do orbe/varinha do ponteiro (nunca do olho da Lua!)
    if (Array.isArray(o.laserTarget) && Number.isFinite(o.laserTarget[0]) && Number.isFinite(o.laserTarget[1])) {
      const lx = (o.prop === 'pointer' ? (isV4 ? -86 : -118) : -72) * scale;
      const ly = (o.prop === 'pointer' ? (isV4 ? 18 : 14) : 20) * scale;
      const sx = cxFinal + lx * Math.cos(rot) - ly * Math.sin(rot);
      const sy = cyFinal + lx * Math.sin(rot) + ly * Math.cos(rot);
      const tx = o.laserTarget[0], ty = o.laserTarget[1];
      const lCol = o.laserColor || P.red;
      g.save();
      g.strokeStyle = M.rgba(lCol, 0.32); g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(tx, ty); g.stroke();
      g.strokeStyle = lCol; g.lineWidth = 5;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(tx, ty); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(tx, ty); g.stroke();
      const pr = 12 + Math.sin(t * 22) * 4;
      D.glow(g, tx, ty, pr * 3.5, lCol, 0.55);
      D.circle(g, tx, ty, pr, lCol, '#ffffff', 3);
      g.restore();
    }
  };

  // =========================================================================
  // 5. ELENCO SECUNDÁRIO CANÔNICO (com trava activeSpeaker + telemetria V2)
  // =========================================================================
  B.scientist = function (g, o) {
    const LYT = root.Layout;
    const isV2 = !!(o.v2 || (LYT && LYT.isV2()));
    const charId = o.characterId || 'scientist';
    const scale = o.scale ?? 1.45, t = o.t ?? 0;
    const action = o.action || 'explain'; // explain|flask|facepalm|shock
    const rawOpen = M.clamp(o.open ?? 0, 0, 1);
    const hasTurns = !!(root.SPEAKER_TURNS && root.SPEAKER_TURNS.length);
    const activeSp = o.activeSpeaker !== undefined
      ? (o.activeSpeaker === null ? null : B.normalizeSpeakerId(o.activeSpeaker))
      : (hasTurns ? B.voiceState(t, root.VOICE_FPS || 60).activeSpeaker : null);
    const canSpeak = activeSp === null ? (rawOpen > 0.04) : (activeSp === charId);
    const open = canSpeak ? rawOpen : 0;
    let x = o.x ?? 300, y = o.y ?? (isV2 && LYT ? LYT.ACTOR_FLOOR_MAX : 1400);
    if (isV2 && LYT && o.autoClamp !== false) {
      const c = LYT.clampActorInView
        ? LYT.clampActorInView(g, x, y, 70 * scale, 260 * scale, 10 * scale, { allowBleed: !!o.allowBleed, headTop: 260 * scale, headChestFloor: 120 * scale })
        : LYT.clampActor(x, y, 70 * scale, 260 * scale, 10 * scale, { allowBleed: !!o.allowBleed });
      x = c.x; y = c.y;
    }
    if (isV2 && LYT) {
      LYT.registerActor({
        id: charId,
        bbox: { x: x - 70 * scale, y: y - 260 * scale, w: 140 * scale, h: 270 * scale },
        headBox: { x: x - 62 * scale, y: y - 260 * scale, w: 124 * scale, h: 140 * scale },
        mouthOpen: open,
        activeSpeaker: activeSp,
        lockedClosed: !canSpeak && rawOpen > 0.04,
        allowBleed: !!o.allowBleed
      }, g);
    }
    const lookX = M.clamp(o.lookX ?? 0.3, -1, 1);
    const lookY = M.clamp(o.lookY ?? 0, -1, 1);
    const b01 = 0.5 + 0.5 * Math.sin(t * 3.0);
    const by = 1 + b01 * 0.025, bx = 1 / Math.sqrt(by);
    const blink = M.blink(t, o.seed || 41) > 0.35 && action !== 'shock';

    let lArm = [[-38, -168], [-70, -130], [-55, -85]];
    let rArm = [[38, -168], [70, -130], [55, -85]];
    if (action === 'explain') {
      lArm = [[-38, -168], [-60, -130], [-25, -115]];
      rArm = [[38, -168], [75, -210], [50, -255]];
    } else if (action === 'facepalm') {
      rArm = [[38, -168], [65, -200], [12, -215]];
    } else if (action === 'flask') {
      rArm = [[38, -168], [82, -160], [65, -190]];
    }

    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    if (root.DS) root.DS.contactShadow(g, 0, 6, 65, 14, '#0f172a', 0.32);
    else D.shadowEllipse(g, 0, 6, 65, 14, 0.34);

    // Calça e sapatos
    g.strokeStyle = P.outline; g.lineWidth = 20; g.lineCap = 'round';
    D.line(g, -20, -80, -22, -16, P.outline, 20);
    D.line(g, 20, -80, 22, -16, P.outline, 20);
    g.fillStyle = '#451a03'; g.strokeStyle = P.outline; g.lineWidth = 4.5;
    g.beginPath(); g.ellipse(-22, -4, 22, 9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(22, -4, 22, 9, 0, 0, Math.PI * 2); g.fill(); g.stroke();

    // Jaleco
    g.save(); g.scale(bx, by);
    D.poly(g, [[-42, -170], [42, -170], [34, -65], [-34, -65]], '#f8fafc', P.outline, 6.5);
    D.poly(g, [[-16, -170], [0, -135], [16, -170]], '#38bdf8');
    D.poly(g, [[-12, -168], [12, -168], [0, -158]], '#ef4444', P.outline, 2.5);
    D.circle(g, 0, -163, 3, '#991b1b');
    D.rr(g, 14, -130, 16, 20, 3, '#e2e8f0', P.outline, 3);
    g.restore();

    const drawSleeve = (a) => {
      g.save(); g.lineCap = 'round';
      g.strokeStyle = P.outline; g.lineWidth = 18;
      g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
      g.strokeStyle = '#f8fafc'; g.lineWidth = 12;
      g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
      D.circle(g, a[2][0], a[2][1], 11, P.skin, P.outline, 4);
      g.restore();
    };
    drawSleeve(lArm);
    if (action === 'explain') {
      g.save(); g.translate(lArm[2][0] - 14, lArm[2][1] - 12); g.rotate(-0.26);
      D.rr(g, -18, -24, 36, 48, 4, '#d97706', P.outline, 4);
      D.rr(g, -14, -18, 28, 36, 2, '#ffffff');
      g.restore();
    }
    drawSleeve(rArm);
    if (action === 'flask') {
      g.save(); g.translate(rArm[2][0] + 6, rArm[2][1] - 18);
      D.poly(g, [[-10, -18], [10, -18], [22, 18], [-22, 18]], 'rgba(34,211,238,0.45)', P.outline, 4);
      g.restore();
    }

    // Cabeça Einstein + Óculos
    g.save(); g.translate(0, -212);
    D.circle(g, 0, 0, 45, P.skin, P.outline, 6.5);
    g.fillStyle = '#cbd5e1'; g.strokeStyle = P.outline; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-46, -6); g.bezierCurveTo(-62, -25, -55, -60, -30, -52);
    g.bezierCurveTo(-25, -75, 5, -78, 15, -58);
    g.bezierCurveTo(35, -72, 65, -45, 50, -12);
    g.bezierCurveTo(30, -30, -30, -30, -46, -6);
    g.closePath(); g.fill(); g.stroke();

    D.circle(g, -16, -2, 14, 'rgba(224,242,254,0.7)', P.outline, 4.5);
    D.circle(g, 16, -2, 14, 'rgba(224,242,254,0.7)', P.outline, 4.5);
    D.line(g, -2, -2, 2, -2, P.outline, 4.5);
    if (blink) {
      D.line(g, -24, -2, -8, -2, P.outline, 4);
      D.line(g, 8, -2, 24, -2, P.outline, 4);
    } else {
      D.circle(g, -16 + lookX * 4, -2 + lookY * 3, 5, P.outline);
      D.circle(g, 16 + lookX * 4, -2 + lookY * 3, 5, P.outline);
    }
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-3, 10); g.lineTo(4, 12); g.strokeStyle = P.outline; g.lineWidth = 4; g.stroke();
    if (canSpeak && open > 0.15) {
      g.fillStyle = P.outline; g.beginPath(); g.ellipse(0, 24, 10 + open * 6, 4 + open * 6, 0, 0, Math.PI * 2); g.fill();
    } else if (action === 'shock') {
      g.fillStyle = P.outline; g.beginPath(); g.ellipse(0, 24, 8, 6, 0, 0, Math.PI * 2); g.fill();
    } else {
      g.beginPath(); g.moveTo(-10, 24); g.quadraticCurveTo(0, 30, 10, 24); g.strokeStyle = P.outline; g.lineWidth = 4.5; g.stroke();
    }
    g.restore();
    g.restore();
  };

  B.bystander = function (g, o) {
    const LYT = root.Layout;
    const isV2 = !!(o.v2 || (LYT && LYT.isV2()));
    const charId = o.characterId || 'bystander';
    const scale = o.scale ?? 1.4, t = o.t ?? 0;
    const action = o.action || 'filming_phone'; // filming_phone|cheering|frozen|idle
    const frozen = action === 'frozen';
    const b01 = 0.5 + 0.5 * Math.sin(t * 3.5);
    const by = frozen ? 1 : 1 + b01 * 0.025;
    const rawOpen = M.clamp(o.open ?? 0, 0, 1);
    const hasTurns = !!(root.SPEAKER_TURNS && root.SPEAKER_TURNS.length);
    const activeSp = o.activeSpeaker !== undefined
      ? (o.activeSpeaker === null ? null : B.normalizeSpeakerId(o.activeSpeaker))
      : (hasTurns ? B.voiceState(t, root.VOICE_FPS || 60).activeSpeaker : null);
    const canSpeak = activeSp === null ? (rawOpen > 0.04) : (activeSp === charId);
    const open = canSpeak ? rawOpen : 0;

    let x = o.x ?? (isV2 && LYT ? 700 : 800), y = o.y ?? (isV2 && LYT ? LYT.ACTOR_FLOOR_MAX : 1400);
    if (isV2 && LYT && o.autoClamp !== false) {
      const c = LYT.clampActorInView
        ? LYT.clampActorInView(g, x, y, 66 * scale, 255 * scale, 10 * scale, { allowBleed: !!o.allowBleed, headTop: 255 * scale, headChestFloor: 118 * scale })
        : LYT.clampActor(x, y, 66 * scale, 255 * scale, 10 * scale, { allowBleed: !!o.allowBleed });
      x = c.x; y = c.y;
    }
    if (isV2 && LYT) {
      LYT.registerActor({
        id: charId,
        bbox: { x: x - 66 * scale, y: y - 255 * scale, w: 132 * scale, h: 265 * scale },
        headBox: { x: x - 58 * scale, y: y - 255 * scale, w: 116 * scale, h: 137 * scale },
        mouthOpen: open,
        activeSpeaker: activeSp,
        lockedClosed: !canSpeak && rawOpen > 0.04,
        allowBleed: !!o.allowBleed
      }, g);
    }

    const color = o.color || '#ea580c';
    const lookX = M.clamp(o.lookX ?? -0.4, -1, 1);
    const blink = M.blink(t, o.seed || 71) > 0.35 && !frozen;

    let lArm = [[-36, -165], [-65, -130], [-45, -95]];
    let rArm = [[36, -165], [65, -130], [45, -95]];
    if (action === 'filming_phone') {
      lArm = [[-36, -165], [-55, -160], [-18, -150]];
      rArm = [[36, -165], [55, -160], [18, -150]];
    } else if (action === 'cheering' || frozen) {
      lArm = [[-36, -165], [-85, -220], [-70, -260]];
      rArm = [[36, -165], [85, -220], [70, -260]];
    }

    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    if (root.DS) root.DS.contactShadow(g, 0, 6, 60, 13, '#0f172a', 0.30);
    else D.shadowEllipse(g, 0, 6, 60, 13, 0.32);

    D.line(g, -20, -80, -22, -16, P.outline, 20);
    D.line(g, 20, -80, 22, -16, P.outline, 20);
    D.circle(g, -22, -4, 14, '#1e293b', P.outline, 4.5);
    D.circle(g, 22, -4, 14, '#1e293b', P.outline, 4.5);

    g.save(); g.scale(1 / Math.sqrt(by), by);
    D.poly(g, [[-38, -168], [38, -168], [28, -78], [-28, -78]], color, P.outline, 6.5);
    g.restore();

    [lArm, rArm].forEach((a) => {
      g.save(); g.lineCap = 'round';
      g.strokeStyle = P.outline; g.lineWidth = 18;
      g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
      g.strokeStyle = color; g.lineWidth = 12;
      g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
      D.circle(g, a[2][0], a[2][1], 11, P.skin, P.outline, 4);
      g.restore();
    });

    if (action === 'filming_phone') {
      D.rr(g, -14, -174, 28, 48, 6, '#090c1d', '#38bdf8', 3);
      D.circle(g, 0, -166, 3, P.red);
    }

    g.save(); g.translate(0, -210);
    D.circle(g, 0, 0, 44, P.skin, P.outline, 6.5);
    g.fillStyle = '#0284c7'; g.strokeStyle = P.outline; g.lineWidth = 5;
    g.beginPath(); g.arc(0, -6, 44, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    if (blink) {
      D.line(g, -22, -2, -8, -2, P.outline, 4.5);
      D.line(g, 8, -2, 22, -2, P.outline, 4.5);
    } else {
      D.circle(g, -15, -2, 10, '#fff', P.outline, 4); D.circle(g, -15 + lookX * 4, -2, 5, P.outline);
      D.circle(g, 15, -2, 10, '#fff', P.outline, 4); D.circle(g, 15 + lookX * 4, -2, 5, P.outline);
    }
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-3, 10); g.lineTo(4, 12); g.strokeStyle = P.outline; g.lineWidth = 4; g.stroke();
    if (canSpeak && open > 0.1) {
      g.fillStyle = P.outline; g.beginPath(); g.ellipse(0, 24, 9 + open * 5, 4 + open * 5, 0, 0, Math.PI * 2); g.fill();
    } else if (frozen) {
      D.circle(g, 0, 24, 8, P.outline);
    } else {
      g.beginPath(); g.moveTo(-8, 22); g.quadraticCurveTo(0, 28, 8, 22); g.stroke();
    }
    g.restore();
    g.restore();
  };

  // =========================================================================
  // VOVÓ CANÔNICA ("Mitos da Vó" V7) — Coque prateado, óculos e chinelo na mão!
  // =========================================================================
  B.grandma = function (g, o) {
    const LYT = root.Layout;
    const isV2 = !!(o.v2 || (LYT && LYT.isV2()));
    const charId = o.characterId || 'grandma';
    const scale = o.scale ?? 1.38, t = o.t ?? 0;
    const action = o.action || 'scold_chinelo'; // scold_chinelo|shock|smug|faint|idle
    const rawOpen = M.clamp(o.open ?? 0, 0, 1);
    const hasTurns = !!(root.SPEAKER_TURNS && root.SPEAKER_TURNS.length);
    const activeSp = o.activeSpeaker !== undefined
      ? (o.activeSpeaker === null ? null : B.normalizeSpeakerId(o.activeSpeaker))
      : (hasTurns ? B.voiceState(t, root.VOICE_FPS || 60).activeSpeaker : null);
    const canSpeak = activeSp === null ? (rawOpen > 0.04) : (activeSp === charId);
    const open = canSpeak ? rawOpen : 0;

    let x = o.x ?? 690, y = o.y ?? (isV2 && LYT ? LYT.ACTOR_FLOOR_MAX : 1380);
    if (isV2 && LYT && o.autoClamp !== false) {
      const c = LYT.clampActorInView
        ? LYT.clampActorInView(g, x, y, 72 * scale, 260 * scale, 10 * scale, { allowBleed: !!o.allowBleed, headTop: 260 * scale, headChestFloor: 120 * scale })
        : LYT.clampActor(x, y, 72 * scale, 260 * scale, 10 * scale, { allowBleed: !!o.allowBleed });
      x = c.x; y = c.y;
    }
    if (isV2 && LYT) {
      LYT.registerActor({
        id: charId,
        bbox: { x: x - 72 * scale, y: y - 260 * scale, w: 144 * scale, h: 270 * scale },
        headBox: { x: x - 62 * scale, y: y - 260 * scale, w: 124 * scale, h: 140 * scale },
        mouthOpen: open,
        activeSpeaker: activeSp,
        lockedClosed: !canSpeak && rawOpen > 0.04,
        allowBleed: !!o.allowBleed
      }, g);
    }

    const dir = o.dir || 1;
    const lookX = M.clamp(o.lookX ?? -0.5, -1, 1);
    const lookY = M.clamp(o.lookY ?? 0, -1, 1);
    const b01 = 0.5 + 0.5 * Math.sin(t * 3.4);
    const by = 1 + b01 * 0.025, bx = 1 / Math.sqrt(by);
    const hop = action === 'scold_chinelo' ? -Math.abs(Math.sin(t * 14)) * 7 : 0;
    const blink = M.blink(t, o.seed || 83) > 0.35 && action !== 'shock' && action !== 'scold_chinelo';

    let lArm = [[-36, -162], [-66, -134], [-46, -96]];
    let rArm = [[36, -162], [72, -136], [52, -98]];
    if (action === 'scold_chinelo') {
      const sw = Math.sin(t * 22) * 16;
      lArm = [[-36, -162], [-72, -142], [-44, -108]];
      rArm = [[36, -162], [86, -210 + sw * 0.5], [64 + sw * 0.4, -252 + sw]];
    } else if (action === 'throw_chinelo') {
      lArm = [[-36, -162], [-80, -172], [-96, -184]];
      rArm = [[36, -162], [12, -184], [-64, -214 + Math.sin(t * 16) * 8]];
    } else if (action === 'shock') {
      lArm = [[-36, -162], [-86, -184], [-68, -218]];
      rArm = [[36, -162], [86, -184], [68, -218]];
    } else if (action === 'smug') {
      lArm = [[-36, -162], [-70, -138], [-44, -98]];
      rArm = [[36, -162], [74, -144], [52, -106]];
    }

    g.save();
    g.translate(x, y + hop);
    g.scale(scale * dir, scale);
    if (root.DS) root.DS.contactShadow(g, 0, 6, 62, 13, '#0f172a', 0.32);
    else D.shadowEllipse(g, 0, 6, 62, 13, 0.34);

    // Pernas & Pantufas roxas
    D.line(g, -18, -76, -20, -16, P.outline, 18);
    D.line(g, 18, -76, 20, -16, P.outline, 18);
    D.rr(g, -34, -14, 30, 14, 7, '#a855f7', P.outline, 4);
    D.rr(g, 6, -14, 30, 14, 7, '#a855f7', P.outline, 4);

    // Vestido violeta + avental creme
    g.save(); g.scale(bx, by);
    D.poly(g, [[-40, -166], [40, -166], [48, -56], [-48, -56]], '#7e22ce', P.outline, 6.2);
    D.poly(g, [[-26, -158], [26, -158], [32, -62], [-32, -62]], '#fef3c7', P.outline, 4);
    D.rr(g, -16, -112, 32, 24, 5, '#fde68a', P.outline, 3);
    g.restore();

    const drawSleeve = (a) => {
      g.save(); g.lineCap = 'round';
      g.strokeStyle = P.outline; g.lineWidth = 17;
      g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
      g.strokeStyle = '#9333ea'; g.lineWidth = 11.5;
      g.beginPath(); g.moveTo(a[0][0], a[0][1]); g.quadraticCurveTo(a[1][0], a[1][1], a[2][0], a[2][1]); g.stroke();
      D.circle(g, a[2][0], a[2][1], 10.5, P.skin, P.outline, 4);
      g.restore();
    };
    drawSleeve(lArm);
    drawSleeve(rArm);
    if (action === 'scold_chinelo' || o.prop === 'chinelo') {
      if (root.Acting) {
        root.Acting.drawDynamicProp(g, 'chinelo', rArm[2], t, { cupTilt: Math.sin(t * 24) * 0.45 }, D);
      }
    }

    // Cabeça + coque prateado saltitante com grampo + óculos que deslizam no choque + avental rendado (V8)
    const bunWobble = Math.sin(t * 14 - 0.6) * (action === 'scold_chinelo' || action === 'throw_chinelo' ? 5.5 : 1.5);
    const bunBounce = (canSpeak ? -open * 5 : 0) + (action === 'scold_chinelo' ? Math.cos(t * 14) * 3 : 0);
    g.save(); g.translate(0, -206);
    D.circle(g, bunWobble * 0.6, -56 + bunBounce, 26, '#e2e8f0', P.outline, 6); // coque prateado vivo
    D.line(g, -18 + bunWobble * 0.6, -66 + bunBounce, 18 + bunWobble * 0.6, -54 + bunBounce, '#facc15', 4.5); // grampo
    D.circle(g, 0, 0, 44, P.skin, P.outline, 6.5);
    g.fillStyle = '#e2e8f0'; g.strokeStyle = P.outline; g.lineWidth = 5;
    g.beginPath();
    g.arc(0, -8, 45, Math.PI, 0);
    g.quadraticCurveTo(22, -26, 0, -18);
    g.quadraticCurveTo(-22, -26, -45, -8);
    g.closePath(); g.fill(); g.stroke();

    if (blink) {
      D.line(g, -24, -4, -8, -4, P.outline, 4.5);
      D.line(g, 8, -4, 24, -4, P.outline, 4.5);
    } else {
      const pop = action === 'shock' || action === 'scold_chinelo' ? 1.15 : 1.0;
      D.circle(g, -15, -4, 11 * pop, '#fff', P.outline, 4.2);
      D.circle(g, -15 + lookX * 4, -4 + lookY * 3, 5.2, P.outline);
      D.circle(g, -17 + lookX * 4, -6 + lookY * 3, 1.8, '#fff');
      D.circle(g, 15, -4, 11 * pop, '#fff', P.outline, 4.2);
      D.circle(g, 15 + lookX * 4, -4 + lookY * 3, 5.2, P.outline);
      D.circle(g, 13 + lookX * 4, -6 + lookY * 3, 1.8, '#fff');
    }
    // Óculos redondos fofos (escorregam para a ponta do nariz em choque!)
    const glassDropY = action === 'shock' ? 11 + Math.sin(t * 28) * 2 : (action === 'smug' ? 4 : -2);
    D.circle(g, -15, glassDropY, 13.5, 'rgba(224,242,254,0.28)', '#090c1d', 3.6);
    D.circle(g, 15, glassDropY, 13.5, 'rgba(224,242,254,0.28)', '#090c1d', 3.6);
    D.line(g, -1.5, glassDropY, 1.5, glassDropY, '#090c1d', 3.6);
    D.line(g, -24, glassDropY - 5, -18, glassDropY + 1, 'rgba(255,255,255,0.65)', 2.4);
    D.line(g, 6, glassDropY - 5, 12, glassDropY + 1, 'rgba(255,255,255,0.65)', 2.4);

    // Sobrancelhas bravas / expressivas
    g.strokeStyle = '#cbd5e1'; g.lineWidth = 4.8; g.lineCap = 'round';
    if (action === 'scold_chinelo') {
      D.line(g, -26, -18, -7, -11); D.line(g, 7, -11, 26, -18);
    } else {
      D.line(g, -25, -16, -8, -19); D.line(g, 8, -19, 25, -16);
    }

    if (canSpeak && open > 0.1) {
      g.fillStyle = P.outline; g.beginPath(); g.ellipse(0, 22, 10 + open * 6, 4 + open * 6, 0, 0, Math.PI * 2); g.fill();
    } else if (action === 'shock' || action === 'scold_chinelo') {
      D.circle(g, 0, 23, 8.5, P.outline, P.outline, 3);
      D.circle(g, 0, 25, 4.2, P.red);
    } else {
      g.beginPath(); g.moveTo(-10, 22); g.quadraticCurveTo(0, 27, 10, 22); g.strokeStyle = P.outline; g.lineWidth = 4; g.stroke();
    }
    g.restore();
    g.restore();
  };

  // =========================================================================
  // 6. EFEITOS DE IMPACTO & AÇÃO (SUNBURST, SPEEDLINES, ESTRELAS, BAFO)
  // =========================================================================
  B.fx = {
    sunburst(g, W, H, t, opts = {}) {
      const dark = opts.dark, ray = opts.ray || 'rgba(255,255,255,0.08)', cy = opts.cy || H * 0.5;
      g.save();
      if (dark && dark !== 'transparent' && dark !== 'none') {
        g.fillStyle = dark; g.fillRect(-400, -400, W + 800, H + 800);
      }
      g.translate(opts.cx || W / 2, cy); g.rotate(t * (opts.speed || 0.45));
      const numRays = opts.rays || 18;
      for (let i = 0; i < numRays; i++) {
        g.rotate((Math.PI * 2) / numRays);
        if (i % 2 === 0) {
          g.fillStyle = ray;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(-180, -2400); g.lineTo(180, -2400); g.closePath(); g.fill();
        }
      }
      g.restore();
    },
    impactStars(g, cx, cy, t, count = 10, color = '#ffd23f') {
      g.save();
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + t * 2.2;
        const dist = 210 + Math.sin(t * 14 + i) * 65;
        const sx = cx + Math.cos(ang) * dist;
        const sy = cy + Math.sin(ang) * dist;
        const sc = 0.75 + Math.sin(t * 18 + i * 2) * 0.35;
        D.star(g, sx, sy, 22 * sc, 5, color, t * 3 + i, 0.45);
      }
      g.restore();
    },
    breathCloud(g, x, y, t, vx = 165, vy = -55, col = '#e0f2fe', n = 5) {
      for (let i = 0; i < n; i++) {
        const f = ((t * 2.4 + i / n) % 1);
        D.circle(g, x + f * vx, y + f * vy, 7 + f * 13, M.rgba(col, 0.56 * (1 - f)), M.rgba('#7dd3fc', 0.36 * (1 - f)), 1.8);
      }
    },
    vignettePulse(g, W, H, t, opts = {}) {
      const col = opts.color || '239, 68, 68';
      const base = opts.base ?? 0.14;
      const amp = opts.amp ?? 0.24;
      const speed = opts.speed ?? 10;
      const alpha = M.clamp(base + (0.5 + 0.5 * Math.sin(t * speed)) * amp, 0, 0.72);
      g.save();
      const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.hypot(W, H) * 0.56);
      gr.addColorStop(0, `rgba(${col}, 0)`);
      gr.addColorStop(1, `rgba(${col}, ${alpha})`);
      g.fillStyle = gr;
      g.fillRect(-300, -300, W + 600, H + 600);
      g.restore();
    },
    speedLines(g, W, H, t, opts = {}) {
      D.speedLines(g, W, H, t, {
        cx: opts.cx ?? W / 2,
        cy: opts.cy ?? H * 0.45,
        n: opts.n ?? 54,
        inner: opts.inner ?? 0.24,
        fps: opts.fps ?? 15,
        color: opts.color || 'rgba(255, 210, 63, 0.28)',
        seed: opts.seed || 7
      });
    },

    // Divisor diagonal V8 "MITO vs REALIDADE" / "BUGUI vs LUA" para gancho 0-1.8s ou Re-Hook
    splitVsBanner(g, W, H, t, opts = {}) {
      const cy = opts.y ?? H * 0.50;
      const tilt = opts.tilt ?? -155;
      const colA = opts.colA || 'rgba(14, 165, 233, 0.24)';
      const colB = opts.colB || 'rgba(239, 68, 68, 0.28)';
      const leftLabel = opts.leftLabel || 'O QUE VOCÊ ACHA';
      const rightLabel = opts.rightLabel || 'O QUE ACONTECE';
      const vsText = opts.vsText || 'VS';
      const sc = opts.scale == null ? M.clamp(0.82 + 0.18 * M.sp(t - (opts.t0 || 0), 'slam')) : opts.scale;
      if (sc <= 0.02) return;

      g.save();
      if (opts.drawPanels !== false) {
        D.poly(g, [[-260, -260], [W + 260, -260], [W + 260, cy + tilt], [-260, cy - tilt]], colA);
        D.poly(g, [[-260, cy - tilt], [W + 260, cy + tilt], [W + 260, H + 260], [-260, H + 260]], colB);
      }
      // Linha diagonal elétrica separando os dois mundos
      D.line(g, -180, cy - tilt, W + 180, cy + tilt, P.outline, 20);
      D.line(g, -180, cy - tilt, W + 180, cy + tilt, opts.lineColor || P.yellow, 9);
      D.lightning(g, 90, cy - tilt * 0.85, W - 90, cy + tilt * 0.85, Math.floor(t * 22) + 3, {
        w: 5, branches: 1, glow: opts.boltGlow || P.cyan, mid: '#e0f2fe', core: '#ffffff'
      });

      if (leftLabel) {
        B.tag(g, W * 0.30, opts.leftY ?? (cy - 105), leftLabel, {
          bg: opts.leftBg || P.cyan, color: P.outline, size: opts.labelSize || 26, h: 52, rot: -0.05, scale: sc
        });
      }
      if (rightLabel) {
        B.tag(g, W * 0.70, opts.rightY ?? (cy + 105), rightLabel, {
          bg: opts.rightBg || P.red, color: P.white, size: opts.labelSize || 26, h: 52, rot: -0.05, scale: sc
        });
      }
      if (vsText) {
        const pVs = sc * (1 + Math.sin(t * 12) * 0.06);
        g.save();
        g.translate(W * 0.5, cy);
        g.scale(pVs, pVs);
        D.circle(g, 0, 0, 44, P.yellow, P.outline, 7);
        D.text(g, vsText, 0, 3, { size: 32, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
        g.restore();
      }
      g.restore();
    },

    // Medidor de Perigo / Velocidade V8 com ponteiro vibrando no vermelho desde t = 0.00
    dangerMeter(g, x, y, pct, t, opts = {}) {
      const p = M.clamp(pct ?? 0.85, 0, 1);
      const r = opts.r || 108;
      const sc = opts.scale == null ? 1 : opts.scale;
      if (sc <= 0.02) return;
      const col = p > 0.72 ? P.red : (p > 0.42 ? P.yellow : P.green);
      const vib = p > 0.65 ? Math.sin(t * 48) * 0.055 * p : Math.sin(t * 6) * 0.015;
      const startA = Math.PI * 0.78;
      const spanA = Math.PI * 1.44;
      const needleA = startA + spanA * p + vib;

      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      D.circle(g, 4, 8, r + 14, 'rgba(0,0,0,0.42)');
      D.circle(g, 0, 0, r + 12, '#090c1d', P.outline, 7);

      // Arco de fundo + faixas verde/amarela/vermelha
      g.lineCap = 'round';
      g.lineWidth = 18;
      g.strokeStyle = '#1e293b';
      g.beginPath(); g.arc(0, 0, r - 18, startA, startA + spanA); g.stroke();
      [
        [0, 0.42, P.green],
        [0.42, 0.72, P.yellow],
        [0.72, 1.0, P.red]
      ].forEach(([a0, a1, c]) => {
        if (p <= a0) return;
        const e = Math.min(p, a1);
        g.strokeStyle = c;
        g.beginPath(); g.arc(0, 0, r - 18, startA + spanA * a0, startA + spanA * e); g.stroke();
      });

      // Ponteiro dinâmico
      g.save();
      g.rotate(needleA);
      D.poly(g, [[-12, -7], [r - 22, 0], [-12, 7]], P.white, P.outline, 4);
      g.restore();
      D.circle(g, 0, 0, 14, col, P.outline, 4);

      const valText = opts.valText || `${Math.round(p * 100)}%`;
      D.text(g, valText, 0, r * 0.56, {
        size: D.fit(g, valText, r * 1.5, { size: 30, weight: 900, family: F.display, min: 16 }),
        weight: 900, family: F.display, fill: col, stroke: P.outline, strokeW: 6, align: 'center'
      });
      if (opts.label) {
        B.tag(g, 0, r + 24, opts.label, { bg: col, color: col === P.yellow ? P.outline : P.white, size: 19, h: 38, maxWidth: r * 2.4 });
      }
      g.restore();
    },

    // Impact Frame V9 (3–4 frames de alto contraste no pico físico)
    impactFrame(g, W, H, T, tHit, opts = {}) {
      const dur = opts.dur ?? 0.065;
      const dt = T - tHit;
      if (dt < 0 || dt > dur) return;
      const invert = Math.floor(dt * 60) % 2 === 0;
      const bg = invert ? '#090c1d' : '#fef08a';
      const fg = invert ? '#fef08a' : '#090c1d';
      const accent = opts.color || P.red;
      g.save();
      g.fillStyle = bg;
      g.fillRect(-300, -300, W + 600, H + 600);
      g.translate(opts.cx ?? W / 2, opts.cy ?? H * 0.54);
      const n = 20;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * M.TAU + (invert ? 0.14 : 0);
        const wAng = i % 3 === 0 ? 0.11 : 0.055;
        g.fillStyle = i % 4 === 0 ? accent : fg;
        g.beginPath();
        g.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
        g.lineTo(Math.cos(a - wAng) * 2400, Math.sin(a - wAng) * 2400);
        g.lineTo(Math.cos(a + wAng) * 2400, Math.sin(a + wAng) * 2400);
        g.closePath();
        g.fill();
      }
      D.star(g, 0, 0, 210, 12, '#ffffff', invert ? 0.2 : 0, 0.36);
      g.restore();
    },

    // Barra compacta de 3 níveis V9 (Regra do Foco Único, Safe Zone >= 192px)
    levelBar(g, W, H, T, level = 1, label = '', opts = {}) {
      const lv = M.clamp(Math.round(level), 1, 3);
      const y = Math.max(198, opts.y ?? 214);
      const x = opts.x ?? W * 0.50;
      const maxW = opts.maxWidth ?? 720;
      const accent = opts.color || (lv === 3 ? P.red : (lv === 2 ? P.orange : P.yellow));
      const text = label ? String(label).toUpperCase() : `NÍVEL ${lv}`;
      const fSize = D.fit(g, text, maxW - 190, { size: 22, weight: 900, family: F.display, min: 15 });
      D.setFont(g, { size: fSize, weight: 900, family: F.display });
      const tw = g.measureText(text).width;
      const w = Math.min(maxW, Math.max(360, tw + 185));
      const h = 54;
      const sc = opts.t0 != null ? M.clamp(M.ease.outBack(M.clamp((T - opts.t0) / 0.18)), 0, 1.04) : 1;
      if (sc <= 0.02) return;

      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      D.rr(g, -w / 2 + 4, -h / 2 + 6, w, h, 18, 'rgba(0,0,0,0.42)');
      D.rr(g, -w / 2, -h / 2, w, h, 18, 'rgba(9,12,29,0.92)', accent, 4.5);
      // 3 pílulas de progresso à esquerda
      for (let i = 1; i <= 3; i++) {
        const px = -w / 2 + 16 + (i - 1) * 42;
        const done = i <= lv;
        const isCur = i === lv;
        const fill = isCur ? accent : (done ? P.cyan : '#1e293b');
        D.rr(g, px, -16, 36, 32, 9, fill, P.outline, 3);
        D.text(g, `${i}`, px + 18, 2, {
          size: 18, weight: 900, family: F.display,
          fill: (isCur && accent !== P.red) || (done && !isCur) ? P.outline : (isCur ? P.white : '#64748b'),
          align: 'center', base: 'middle'
        });
      }
      D.text(g, text, -w / 2 + 150, 2, {
        size: fSize, weight: 900, family: F.display, fill: P.white, align: 'left', base: 'middle'
      });
      g.restore();
    },

    // Cabeçalho Viral Mobile V10 (caixa branca alto-contraste estilo Igor Eckert + badge choque)
    viralHeadline(g, W, H, T, topLine, bottomLine = '', badgeText = '', opts = {}) {
      const dur = opts.dur == null ? 2.85 : opts.dur;
      if (T < 0 || T > dur) return;
      const enter = opts.instant === false ? M.sp(T, 'slam') : M.clamp(0.78 + 0.22 * M.sp(T, 'slam'));
      const exit = T > dur - 0.22 ? M.clamp((dur - T) / 0.22) : 1;
      const sc = enter * exit;
      if (sc <= 0.02) return;

      const cy = Math.max(198, opts.y ?? 235);
      const maxW = opts.maxWidth ?? Math.min(920, W * 0.88);
      const hasTwo = Boolean(bottomLine);
      const fs1 = D.fit(g, topLine, maxW - 72, { size: opts.size || 46, weight: 900, family: F.head, min: 24 });
      const fs2 = hasTwo ? D.fit(g, bottomLine, maxW - 72, { size: opts.size || 46, weight: 900, family: F.head, min: 24 }) : fs1;
      const w1 = D.measure(g, topLine, { size: fs1, weight: 900, family: F.head });
      const w2 = hasTwo ? D.measure(g, bottomLine, { size: fs2, weight: 900, family: F.head }) : 0;
      const boxW = Math.min(maxW, Math.max(w1, w2) + 84);
      const boxH = hasTwo ? 128 : 78;

      g.save();
      g.translate(opts.x ?? W / 2, cy);
      g.scale(sc, sc);
      D.rr(g, -boxW / 2 + 6, -boxH / 2 + 8, boxW, boxH, 24, 'rgba(0,0,0,0.46)');
      D.rr(g, -boxW / 2, -boxH / 2, boxW, boxH, 24, opts.bg || '#f8fafc', P.outline, 6);
      D.text(g, topLine, 0, hasTwo ? -22 : 2, {
        size: fs1, weight: 900, family: F.head, fill: opts.color || P.outline, align: 'center', base: 'middle'
      });
      if (hasTwo) {
        D.text(g, bottomLine, 0, 28, {
          size: fs2, weight: 900, family: F.head, fill: opts.accentColor || '#dc2626', align: 'center', base: 'middle'
        });
      }
      if (badgeText) {
        const bfs = D.fit(g, badgeText, maxW - 96, { size: 24, weight: 900, family: F.display, min: 16 });
        const bw = Math.min(maxW, D.measure(g, badgeText, { size: bfs, weight: 900, family: F.display }) + 56);
        const by = boxH / 2 + 26;
        D.rr(g, -bw / 2 + 4, by - 21 + 5, bw, 42, 13, 'rgba(0,0,0,0.45)');
        D.rr(g, -bw / 2, by - 21, bw, 42, 13, opts.badgeBg || '#ef4444', P.outline, 4.5);
        D.text(g, badgeText, 0, by + 1, {
          size: bfs, weight: 900, family: F.display, fill: opts.badgeColor || '#fef08a', align: 'center', base: 'middle'
        });
      }
      g.restore();
    },

    // Card Comparativo Visual Instantâneo V10 (Escala Real vs Potência Absurda)
    scaleComparison(g, cx, cy, T, opts = {}) {
      const w = opts.w ?? 860, h = opts.h ?? 230;
      const gap = 22, cw = (w - gap - 36) / 2, ch = h - 36;
      const pulse = 1 + Math.sin(T * 10) * 0.03;

      g.save();
      g.translate(cx - w / 2, cy - h / 2);
      B.card(g, 0, 0, w, h, { r: 24, fill: 'rgba(6, 15, 36, 0.94)', stroke: P.cyan, lw: 5.5 });

      // Lado Esquerdo (Escala Minúscula)
      const lx = 18, ly = 18;
      D.rr(g, lx, ly, cw, ch, 16, '#0f172a', P.cyan, 4);
      D.text(g, opts.leftTitle || 'TAMANHO REAL', lx + cw / 2, ly + 30, {
        size: 18, weight: 900, family: F.ui, fill: '#7dd3fc', align: 'center'
      });
      D.text(g, opts.leftVal || '5 CM', lx + cw / 2, ly + ch * 0.44, {
        size: 54, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle'
      });
      // Régua visual milimetrada simples (com respiro acima do subtítulo)
      D.line(g, lx + 46, ly + ch - 48, lx + cw - 46, ly + ch - 48, '#38bdf8', 3);
      for (let t = 0; t <= 5; t++) {
        const tx = M.lerp(lx + 46, lx + cw - 46, t / 5);
        D.line(g, tx, ly + ch - 55, tx, ly + ch - 42, '#38bdf8', 2.5);
      }
      D.text(g, opts.leftSub || 'CABE NO DEDO', lx + cw / 2, ly + ch - 15, {
        size: 16, weight: 900, family: F.mono, fill: P.cyan, align: 'center'
      });

      // Lado Direito (Impacto Absurdo Pulsante)
      const rx = lx + cw + gap;
      D.rr(g, rx, ly, cw, ch, 16, '#450a0a', P.red, 4.5);
      D.glow(g, rx + cw / 2, ly + ch / 2, 110 * pulse, P.orange, 0.25);
      D.text(g, opts.rightTitle || 'IMPACTO DO DISPARO', rx + cw / 2, ly + 30, {
        size: 18, weight: 900, family: F.ui, fill: '#fca5a5', align: 'center'
      });
      D.text(g, opts.rightVal || '4.700°C', rx + cw / 2, ly + ch * 0.48, {
        size: Math.round(52 * pulse), weight: 900, family: F.display, fill: P.yellow, stroke: P.outline, strokeW: 6, align: 'center', base: 'middle'
      });
      D.text(g, opts.rightSub || 'MAIS ALTO QUE UM TIRO', rx + cw / 2, ly + ch - 15, {
        size: 16, weight: 900, family: F.ui, fill: '#fef08a', align: 'center'
      });

      // Selo central "VS"
      D.circle(g, w / 2, h / 2, 26, P.yellow, P.outline, 5);
      D.text(g, 'VS', w / 2, h / 2 + 2, { size: 20, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
      g.restore();
    },

    // Micro-CTA de Inscrição V10 (dispara no clímax para converter 99,6% de não-inscritos sem quebrar loop)
    subCtaPill(g, W, H, T, tStart, tEnd, opts = {}) {
      if (T < tStart || T > tEnd) return;
      const enter = M.sp(T - tStart, 'playful');
      const exit = T > tEnd - 0.20 ? M.clamp((tEnd - T) / 0.20) : 1;
      const sc = enter * exit;
      if (sc <= 0.02) return;

      const text = opts.text || 'INSCREVA-SE PRA NÃO BUGAR! 🔔';
      const y = Math.max(198, opts.y ?? 214);
      const x = opts.x ?? W / 2;
      const maxW = opts.maxWidth ?? 780;
      const fSize = D.fit(g, text, maxW - 88, { size: 26, weight: 900, family: F.display, min: 17 });
      D.setFont(g, { size: fSize, weight: 900, family: F.display });
      const pw = Math.min(maxW, Math.max(380, D.measure(g, text, { size: fSize, weight: 900, family: F.display }) + 96));
      const ph = 58;
      const bellWob = Math.sin(T * 18) * 0.16;

      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      D.rr(g, -pw / 2 + 5, -ph / 2 + 7, pw, ph, 18, 'rgba(0,0,0,0.45)');
      D.rr(g, -pw / 2, -ph / 2, pw, ph, 18, opts.bg || '#ef4444', P.outline, 5);
      D.circle(g, -pw / 2 + 34, 0, 17, '#ffd23f', P.outline, 3.5);
      g.save();
      g.translate(-pw / 2 + 34, 0);
      g.rotate(bellWob);
      D.text(g, '!', 0, 2, { size: 22, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
      g.restore();
      D.text(g, text, 14, 2, { size: fSize, weight: 900, family: F.display, fill: opts.color || '#fef08a', align: 'center', base: 'middle' });
      g.restore();
    },

    // Camada 2.5D Foreground Bokeh V12 (profundidade cinematográfica em primeiro plano com parallax 1.45x)
    bokehLayer(g, W, H, T, opts = {}) {
      const count = opts.count ?? 14;
      const col = opts.color || '#ffffff';
      const alpha = opts.alpha ?? 0.16;
      const speed = opts.speed ?? 48;
      const seed = opts.seed ?? 42;
      const rnd = M.rng(seed);
      g.save();
      for (let i = 0; i < count; i++) {
        const bx = rnd() * (W + 240) - 120;
        const by = rnd() * (H + 240) - 120;
        const r = (opts.minR ?? 14) + rnd() * ((opts.maxR ?? 52) - (opts.minR ?? 14));
        const sp = (0.6 + rnd() * 0.9) * speed;
        const px = ((bx + T * sp * 0.45 + Math.sin(T * 1.3 + i) * 32) % (W + 240) + (W + 240)) % (W + 240) - 120;
        const py = ((by - T * sp + Math.cos(T * 1.1 + i) * 24) % (H + 240) + (H + 240)) % (H + 240) - 120;
        D.glow(g, px, py, r * 1.6, col, alpha * (0.65 + 0.35 * Math.sin(T * 2.2 + i)));
      }
      g.restore();
    },

    // Gancho V14 "Face-Fill Hook": 3 linhas soltas de alto contraste acima do rosto gigante (sem caixotão tampando a arte)
    faceFillHook(g, W, H, T, line1, line2 = '', line3 = '', opts = {}) {
      const dur = opts.dur == null ? 2.6 : opts.dur;
      if (T < 0 || T > dur) return;
      const enter = M.clamp(0.84 + 0.16 * M.sp(T, 'slam'));
      const exit = T > dur - 0.18 ? M.clamp((dur - T) / 0.18) : 1;
      const sc = enter * exit;
      if (sc <= 0.02) return;
      const cy = Math.max(210, opts.y ?? 265);
      const maxW = W * 0.88;
      g.save();
      g.translate(W / 2, cy);
      g.scale(sc, sc);
      const fs1 = D.fit(g, line1, maxW, { size: opts.size1 || 52, weight: 900, family: F.display, min: 26 });
      D.text(g, line1, 0, -56, { size: fs1, weight: 900, family: F.display, fill: opts.c1 || P.white, stroke: P.outline, strokeW: 14, shadow: { x: 0, y: 8, color: 'rgba(0,0,0,0.65)' }, align: 'center', base: 'middle' });
      if (line2) {
        const fs2 = D.fit(g, line2, maxW, { size: opts.size2 || 82, weight: 900, family: F.display, min: 34 });
        D.text(g, line2, 0, 14, { size: fs2, weight: 900, family: F.display, fill: opts.c2 || P.yellow, stroke: P.outline, strokeW: 18, shadow: { x: 0, y: 10, color: 'rgba(0,0,0,0.65)' }, align: 'center', base: 'middle' });
      }
      if (line3) {
        const fs3 = D.fit(g, line3, maxW, { size: opts.size3 || 56, weight: 900, family: F.display, min: 26 });
        D.text(g, line3, 0, 82, { size: fs3, weight: 900, family: F.display, fill: opts.c3 || P.cyan, stroke: P.outline, strokeW: 14, shadow: { x: 0, y: 8, color: 'rgba(0,0,0,0.65)' }, align: 'center', base: 'middle' });
      }
      g.restore();
    },

    // CTA V14 de 1 Palavra no Final (dispara comentários em massa sem derrubar retenção no meio)
    oneWordCta(g, W, H, T, tStart, tEnd, word = 'SONO', opts = {}) {
      if (T < tStart || T > tEnd) return;
      const enter = M.sp(T - tStart, 'playful');
      const exit = T > tEnd - 0.16 ? M.clamp((tEnd - T) / 0.16) : 1;
      const sc = enter * exit * (1 + Math.sin(T * 12) * 0.04);
      if (sc <= 0.02) return;
      const label = `COMENTA "${String(word).toUpperCase()}"`;
      const y = Math.max(205, opts.y ?? 225);
      const fSize = D.fit(g, label, 740, { size: 42, weight: 900, family: F.display, min: 24 });
      const pw = Math.min(820, D.measure(g, label, { size: fSize, weight: 900, family: F.display }) + 96);
      g.save();
      g.translate(W / 2, y);
      g.scale(sc, sc);
      D.rr(g, -pw / 2 + 6, -42 + 8, pw, 84, 24, 'rgba(0,0,0,0.48)');
      D.rr(g, -pw / 2, -42, pw, 84, 24, opts.bg || P.yellow, P.outline, 7);
      D.text(g, label, 0, 2, { size: fSize, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
      g.restore();
    },

    // Telemetria Limpa Flutuante V17 (zero caixotão escuro de PowerPoint; número gigante + linha guia)
    floatingStat(g, x, y, val, label = '', T = 0, opts = {}) {
      const col = opts.color || P.yellow;
      const sc = opts.t0 != null ? M.sp(T - opts.t0, 'slam') : (opts.scale ?? 1);
      if (sc <= 0.02) return;
      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      if (Array.isArray(opts.target)) {
        const lx = opts.target[0] - x, ly = opts.target[1] - y;
        D.line(g, 0, 26, lx, ly, P.outline, 8);
        D.line(g, 0, 26, lx, ly, col, 3.5);
        D.circle(g, lx, ly, 9, col, P.outline, 3.5);
      }
      D.glow(g, 0, 0, 95, col, 0.24);
      D.text(g, val, 0, 0, {
        size: opts.size || 72, weight: 900, family: F.display,
        fill: col, stroke: P.outline, strokeW: 16,
        shadow: { x: 0, y: 8, color: 'rgba(0,0,0,0.55)' },
        align: 'center', base: 'middle'
      });
      if (label) {
        B.tag(g, 0, 56, label, { bg: opts.labelBg || '#090c1d', color: opts.labelColor || P.white, size: 20, h: 40 });
      }
      g.restore();
    },

    // Túnel Radial de Velocidade V17 para cortes Zoom-Through (p = 0..1 dentro dos últimos 0.3s da cena)
    zoomTunnel(g, W, H, p, opts = {}) {
      if (p <= 0.02) return;
      const e = M.ease.inCubic(M.clamp(p));
      const col = opts.color || '#22d3ee';
      g.save();
      g.globalAlpha = e * 0.85;
      D.speedLines(g, W, H, p * 2, { cx: opts.fx ?? W * 0.5, cy: opts.fy ?? H * 0.5, n: 64, inner: 0.14 * (1 - e * 0.6), color: col });
      const gr = g.createRadialGradient(opts.fx ?? W * 0.5, opts.fy ?? H * 0.5, 40, opts.fx ?? W * 0.5, opts.fy ?? H * 0.5, Math.hypot(W, H) * 0.6);
      gr.addColorStop(0, `rgba(255,255,255,${e * 0.45})`);
      gr.addColorStop(0.5, 'rgba(9,12,29,0)');
      gr.addColorStop(1, `rgba(9,12,29,${e * 0.92})`);
      g.fillStyle = gr;
      g.fillRect(-200, -200, W + 400, H + 400);
      g.restore();
    },

    // Estalo Cinético de Palavra-Chave V17 (sem caixa: tipografia inclinada elástica no pico da palavra)
    kineticWordPop(g, cx, cy, word, T, tHit, opts = {}) {
      const dur = opts.dur ?? 1.1;
      const dt = T - tHit;
      if (dt < -0.02 || dt > dur) return;
      const k = M.anticipation(T, tHit, 0.06, 0.16, 0.10);
      const exit = dt > dur - 0.14 ? M.clamp((dur - dt) / 0.14) : 1;
      const sc = Math.max(0.01, (0.85 + 0.15 * k) * exit);
      g.save();
      g.translate(cx, cy);
      g.rotate(opts.rot ?? -0.06);
      g.scale(sc, sc);
      D.text(g, word, 0, 0, {
        size: opts.size || 68, weight: 900, family: F.display,
        fill: opts.color || P.yellow, stroke: P.outline, strokeW: 16,
        shadow: { x: 0, y: 10, color: 'rgba(0,0,0,0.62)' },
        align: 'center', base: 'middle'
      });
      g.restore();
    }
  };

  // =========================================================================
  // 5. COMPONENTES WIDESCREEN 16:9 V15 (HUD DE RETENÇÃO, TELÃO DIEGÉTICO & CARDS)
  // =========================================================================
  B.long16x9 = {
    progressHud(g, W, H, T, dur, chapters = [], activeIdx = 0) {
      const list = (chapters && chapters.length) ? chapters : [
        '1. O ERRO COMUM',
        '2. TEIMOSIA #1',
        '3. TEIMOSIA #2',
        '4. COLAPSO',
        '5. SOLUÇÃO REAL'
      ];
      const n = list.length;
      const barX = 140, barW = 1640, barY = 26, barH = 44;
      const gap = 10;
      const segW = (barW - gap * (n - 1)) / n;
      const globalP = M.clamp(dur > 0 ? T / dur : 0, 0, 1);

      g.save();
      D.rr(g, barX - 8, barY - 6, barW + 16, barH + 12, 16, 'rgba(6, 10, 28, 0.86)', '#090c1d', 4);
      for (let i = 0; i < n; i++) {
        const sx = barX + i * (segW + gap);
        const isDone = i < activeIdx;
        const isCur = i === activeIdx;
        const isLockedFinal = i === n - 1 && activeIdx < n - 1;
        const bg = isDone ? '#0284c7' : (isCur ? '#f59e0b' : '#1e293b');
        const stroke = isCur ? '#ffd23f' : (isLockedFinal ? '#ef4444' : '#334155');
        D.rr(g, sx, barY + 4, segW, barH - 8, 10, bg, stroke, isCur ? 3.5 : 2.5);
        if (isCur) {
          const fillW = Math.max(18, (segW - 6) * (0.35 + 0.65 * Math.abs(Math.sin(T * 2.2))));
          D.rr(g, sx + 3, barY + 7, fillW, barH - 14, 7, 'rgba(255,255,255,0.22)');
        }
        const label = isLockedFinal ? `🔒 ${list[i]}` : (isDone ? `✓ ${list[i]}` : list[i]);
        const fs = D.fit(g, label, segW - 18, { size: 17, weight: 900, family: F.ui, min: 11 });
        D.text(g, label, sx + segW * 0.5, barY + barH * 0.5 + 1, {
          size: fs, weight: 900, family: F.ui,
          fill: isCur ? '#090c1d' : (isLockedFinal ? '#fca5a5' : '#f8fafc'),
          align: 'center', base: 'middle'
        });
      }
      // Marcador fino de progresso contínuo abaixo dos segmentos
      D.rr(g, barX, barY + barH + 2, barW * globalP, 4, 2, P.cyan);
      g.restore();
    },

    chapterCard(g, W, H, T, tStart, num, title, sub = '', opts = {}) {
      const dur = opts.dur ?? 2.4;
      const dt = T - tStart;
      if (dt < 0 || dt > dur) return;
      const enter = M.sp(dt, 'slam');
      const exit = dt > dur - 0.25 ? M.clamp((dur - dt) / 0.25) : 1;
      const sc = M.clamp(enter, 0, 1.15) * exit;
      if (sc <= 0.02) return;

      const x = opts.x ?? 120, y = opts.y ?? 105, w = opts.w ?? 640, h = opts.h ?? 132;
      g.save();
      g.translate(x, y);
      g.scale(sc, sc);
      D.rr(g, 6, 8, w, h, 20, 'rgba(0,0,0,0.48)');
      D.rr(g, 0, 0, w, h, 20, 'rgba(9, 13, 30, 0.94)', opts.accent || P.cyan, 5);
      D.rr(g, 18, 16, 176, 32, 10, opts.badgeBg || P.cyan, P.outline, 3);
      D.text(g, `CAPÍTULO ${num}`, 106, 33, { size: 17, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle' });
      const tFs = D.fit(g, title, w - 44, { size: 34, weight: 900, family: F.display, min: 20 });
      D.text(g, title, 20, 74, { size: tFs, weight: 900, family: F.display, fill: P.white, base: 'middle' });
      if (sub) {
        const sFs = D.fit(g, sub, w - 44, { size: 20, weight: 800, family: F.ui, min: 13 });
        D.text(g, sub, 20, 108, { size: sFs, weight: 800, family: F.ui, fill: opts.subColor || P.yellow, base: 'middle' });
      }
      g.restore();
    },

    diegeticScreen(g, x, y, w = 560, h = 290, T = 0, opts = {}) {
      const accent = opts.accent || P.cyan;
      const header = opts.header || 'TELEMETRIA DO CORPO';
      const val = opts.value || '2.2M SHU';
      const sub = opts.sub || 'SINAL DE DOR TRPV1';
      const prog = opts.progress == null ? (0.5 + 0.4 * Math.sin(T * 2.5)) : M.clamp(opts.progress, 0, 1);

      g.save();
      g.translate(x - w * 0.5, y - h * 0.5);
      D.rr(g, -10, -10, w + 20, h + 20, 22, '#334155', P.outline, 6);
      D.rr(g, 0, 0, w, h, 16, '#090d1a', accent, 4);
      D.line(g, 20, 52, w - 20, 52, '#1e293b', 3);

      const hFs = D.fit(g, header, w - 48, { size: 20, weight: 900, family: F.ui, min: 12 });
      D.text(g, header, w * 0.5, 29, { size: hFs, weight: 900, family: F.ui, fill: '#94a3b8', align: 'center', base: 'middle' });

      const vFs = D.fit(g, val, w * 0.52, { size: 54, weight: 900, family: F.display, min: 22 });
      D.text(g, val, w * 0.31, h * 0.44, { size: vFs, weight: 900, family: F.display, fill: accent, align: 'center', base: 'middle' });

      // Gráfico de barras/onda animado à direita
      const gx = w * 0.62, gy = 74, gw = w * 0.32, gh = h - 142;
      D.rr(g, gx, gy, gw, gh, 10, '#0f172a', '#1e293b', 2.5);
      const bars = 7;
      const bw = (gw - 20) / bars;
      for (let i = 0; i < bars; i++) {
        const amp = 0.25 + 0.72 * Math.abs(Math.sin(T * 5.4 + i * 0.85));
        const bh = (gh - 18) * amp;
        D.rr(g, gx + 10 + i * bw + 2, gy + gh - 9 - bh, Math.max(6, bw - 5), bh, 4, accent);
      }

      // Barra de progresso inferior + sub-label
      D.rr(g, 26, h - 58, w - 52, 16, 8, '#1e293b');
      D.rr(g, 26, h - 58, Math.max(16, (w - 52) * prog), 16, 8, accent);
      const sFs = D.fit(g, sub, w - 48, { size: 18, weight: 800, family: F.ui, min: 12 });
      D.text(g, sub, w * 0.5, h - 22, { size: sFs, weight: 800, family: F.ui, fill: '#cbd5e1', align: 'center', base: 'middle' });
      g.restore();
    },

    stubbornPlanCard(g, x, y, w = 520, h = 230, T = 0, opts = {}) {
      const tStart = opts.tStart ?? 0;
      const dt = Math.max(0, T - tStart);
      const revealDelay = opts.revealDelay ?? 0.8;
      const verdictOn = dt >= revealDelay;
      const stampSc = verdictOn ? M.sp(dt - revealDelay, 'slam') : 0;

      g.save();
      g.translate(x - w * 0.5, y - h * 0.5);
      D.rr(g, 6, 8, w, h, 22, 'rgba(0,0,0,0.45)');
      D.rr(g, 0, 0, w, h, 22, 'rgba(9, 12, 29, 0.94)', verdictOn ? P.red : P.cyan, 5.5);

      const title = opts.title || 'PLANO TEIMOSO DO BUGUI';
      D.text(g, title, w * 0.5, 34, { size: 22, weight: 900, family: F.ui, fill: P.cyan, align: 'center', base: 'middle' });
      const fText = opts.formula || '0°C ÁGUA + FOGO';
      const fFs = D.fit(g, fText, w - 44, { size: 34, weight: 900, family: F.display, min: 18 });
      D.text(g, fText, w * 0.5, 92, { size: fFs, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });

      const claim = opts.claim || '= APAGA NA HORA?!';
      const cFs = D.fit(g, claim, w - 44, { size: 30, weight: 900, family: F.display, min: 16 });
      D.text(g, claim, w * 0.5, 148, { size: cFs, weight: 900, family: F.display, fill: P.yellow, align: 'center', base: 'middle' });

      if (verdictOn && stampSc > 0.05) {
        const verdict = opts.verdict || 'PIORA 3X!';
        g.save();
        g.translate(w * 0.5, h - 22);
        g.rotate(-0.04);
        g.scale(stampSc, stampSc);
        const vFs = D.fit(g, verdict, w * 0.72, { size: 28, weight: 900, family: F.display, min: 16 });
        const pw = Math.min(w - 40, D.measure(g, verdict, { size: vFs, weight: 900, family: F.display }) + 56);
        D.rr(g, -pw * 0.5, -24, pw, 48, 14, P.red, P.yellow, 4);
        D.text(g, verdict, 0, 2, { size: vFs, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });
        g.restore();
      }
      g.restore();
    },

    // Scanner Vertical de Profundidade V15.2 (Camada 1 -> Camada N 🔒 para vídeos longos 4–8+ min)
    depthLadder(g, W, H, T, layers = [], activeIdx = 0, opts = {}) {
      const list = (layers && layers.length) ? layers : [
        'CAMADA 1 · SUPERFÍCIE',
        'CAMADA 2 · SANGUE',
        'CAMADA 3 · NERVOS',
        'CAMADA 4 · CÉREBRO',
        'CAMADA 5 · COLAPSO',
        'CAMADA 6 · RESGATE'
      ];
      const n = list.length;
      const x = opts.x ?? 34, y = opts.y ?? 170, w = opts.w ?? 250, h = opts.h ?? 640;
      const padT = 56, padB = 18;
      const gap = 10;
      const itemH = Math.max(46, Math.floor((h - padT - padB - gap * (n - 1)) / n));

      g.save();
      D.rr(g, x + 5, y + 7, w, h, 20, 'rgba(0,0,0,0.45)');
      D.rr(g, x, y, w, h, 20, 'rgba(6, 10, 28, 0.90)', P.cyan, 4.5);
      D.rr(g, x + 12, y + 10, w - 24, 34, 10, '#0f172a', '#334155', 2.5);
      D.text(g, opts.header || 'NÍVEL DE PROFUNDIDADE', x + w * 0.5, y + 28, {
        size: 14, weight: 900, family: F.ui, fill: P.cyan, align: 'center', base: 'middle'
      });

      // Linha vertical conectora
      D.line(g, x + 28, y + padT + itemH * 0.5, x + 28, y + padT + (n - 1) * (itemH + gap) + itemH * 0.5, '#334155', 4);

      for (let i = 0; i < n; i++) {
        const iy = y + padT + i * (itemH + gap);
        const isDone = i < activeIdx;
        const isCur = i === activeIdx;
        const isLocked = i === n - 1 && activeIdx < n - 1;
        const bg = isCur ? '#f59e0b' : (isDone ? '#0369a1' : '#1e293b');
        const st = isCur ? '#ffd23f' : (isLocked ? '#ef4444' : '#334155');
        D.rr(g, x + 44, iy, w - 58, itemH, 12, bg, st, isCur ? 3.5 : 2.5);

        const dotR = isCur ? 10 + Math.sin(T * 10) * 2 : 8;
        D.circle(g, x + 28, iy + itemH * 0.5, dotR, isCur ? '#ffd23f' : (isDone ? P.green : '#475569'), P.outline, 3);

        const txt = isLocked ? `🔒 ${list[i]}` : (isDone ? `✓ ${list[i]}` : list[i]);
        const fs = D.fit(g, txt, w - 78, { size: 15, weight: 900, family: F.display, min: 10 });
        D.text(g, txt, x + 44 + (w - 58) * 0.5, iy + itemH * 0.5 + 1, {
          size: fs, weight: 900, family: F.display,
          fill: isCur ? P.outline : (isLocked ? '#fca5a5' : P.white),
          align: 'center', base: 'middle'
        });
      }
      g.restore();
    },

    // Tarja de Ponte Anti-Saída / Falso Alívio V15.2 (entra ~3s antes da troca de camada!)
    bridgeHookBanner(g, W, H, T, tStart, mainText, subText = '', opts = {}) {
      const dur = opts.dur ?? 2.6;
      const dt = T - tStart;
      if (dt < 0 || dt > dur) return;
      const enter = M.sp(dt, 'slam');
      const exit = dt > dur - 0.24 ? M.clamp((dur - dt) / 0.24) : 1;
      const sc = M.clamp(enter, 0, 1.12) * exit;
      if (sc <= 0.02) return;

      const cx = opts.x ?? W * 0.50, cy = opts.y ?? 142;
      const w = opts.w ?? 860, h = subText ? 92 : 66;
      const accent = opts.accent || P.yellow;
      g.save();
      g.translate(cx, cy);
      g.scale(sc, sc);
      D.rr(g, -w * 0.5 + 5, -h * 0.5 + 7, w, h, 20, 'rgba(0,0,0,0.48)');
      D.rr(g, -w * 0.5, -h * 0.5, w, h, 20, opts.bg || 'rgba(127, 29, 29, 0.95)', accent, 5);
      const mFs = D.fit(g, mainText, w - 56, { size: 28, weight: 900, family: F.display, min: 16 });
      D.text(g, mainText, 0, subText ? -15 : 1, { size: mFs, weight: 900, family: F.display, fill: accent, align: 'center', base: 'middle' });
      if (subText) {
        const sFs = D.fit(g, subText, w - 56, { size: 19, weight: 800, family: F.ui, min: 12 });
        D.text(g, subText, 0, 21, { size: sFs, weight: 800, family: F.ui, fill: P.white, align: 'center', base: 'middle' });
      }
      g.restore();
    },

    // Selo de Vocabulário Canônico do Canal V15.2 ("TERMO DO CANAL": FALSO ALÍVIO, LÓGICA TORTA...)
    channelTermBadge(g, x, y, term, desc, T = 0, opts = {}) {
      const w = opts.w ?? 460, h = opts.h ?? 116;
      const accent = opts.accent || P.yellow;
      const label = opts.tag || 'TERMO DO CANAL';
      g.save();
      g.translate(x - w * 0.5, y - h * 0.5);
      D.rr(g, 5, 7, w, h, 18, 'rgba(0,0,0,0.45)');
      D.rr(g, 0, 0, w, h, 18, 'rgba(9, 13, 30, 0.94)', accent, 4.5);
      D.rr(g, 16, 12, 180, 26, 8, accent, P.outline, 2.5);
      D.text(g, label, 106, 26, { size: 13, weight: 900, family: F.ui, fill: P.outline, align: 'center', base: 'middle' });
      const tFs = D.fit(g, term, w - 36, { size: 28, weight: 900, family: F.display, min: 16 });
      D.text(g, term, 18, 60, { size: tFs, weight: 900, family: F.display, fill: P.white, base: 'middle' });
      const dFs = D.fit(g, desc, w - 36, { size: 17, weight: 800, family: F.ui, min: 11 });
      D.text(g, desc, 18, 93, { size: dFs, weight: 800, family: F.ui, fill: '#cbd5e1', base: 'middle' });
      g.restore();
    },

    // Portal de Retenção no Canal / Ponte de Maratona V15.2 (Tela Final sem tela morta)
    nextEpisodeBridge(g, W, H, T, tStart, nextTitle, nextHook, opts = {}) {
      const dt = Math.max(0, T - tStart);
      const sc = M.sp(dt, 'slam');
      if (sc <= 0.02) return;
      const cx = opts.x ?? 1340, cy = opts.y ?? 470, w = opts.w ?? 860, h = opts.h ?? 430;
      const pulse = 1 + Math.sin(T * 7) * 0.03;

      g.save();
      g.translate(cx, cy);
      g.scale(sc, sc);
      D.rr(g, -w * 0.5 + 7, -h * 0.5 + 9, w, h, 26, 'rgba(0,0,0,0.50)');
      D.rr(g, -w * 0.5, -h * 0.5, w, h, 26, 'rgba(9, 13, 30, 0.94)', P.cyan, 6);

      D.rr(g, -w * 0.5 + 24, -h * 0.5 + 18, 390, 40, 12, P.yellow, P.outline, 4);
      D.text(g, opts.header || 'PRÓXIMA CAMADA NO CANAL ➔', -w * 0.5 + 219, -h * 0.5 + 39, {
        size: 19, weight: 900, family: F.display, fill: P.outline, align: 'center', base: 'middle'
      });

      // Zona limpa reservada à direita para o card clicável de Tela Final 16:9 do YouTube
      const boxW = 380, boxH = 214, boxX = w * 0.5 - boxW - 28, boxY = -88;
      D.rr(g, boxX, boxY, boxW, boxH, 16, '#0f172a', P.cyan, 4);
      D.text(g, '▶ PRÓXIMO EPISÓDIO', boxX + boxW * 0.5, boxY + boxH * 0.5, {
        size: 24 * pulse, weight: 900, family: F.display, fill: P.cyan, align: 'center', base: 'middle'
      });

      // Texto de gancho à esquerda da caixa de Tela Final
      const leftW = w - boxW - 92;
      const leftCx = -w * 0.5 + 28 + leftW * 0.5;
      const tFs = D.fit(g, nextTitle, leftW, { size: 32, weight: 900, family: F.display, min: 18 });
      D.text(g, nextTitle, leftCx, -24, { size: tFs, weight: 900, family: F.display, fill: P.white, align: 'center', base: 'middle' });
      if (nextHook) {
        const hFs = D.fit(g, nextHook, leftW, { size: 22, weight: 800, family: F.ui, min: 13 });
        D.text(g, nextHook, leftCx, 48, { size: hFs, weight: 800, family: F.ui, fill: P.yellow, align: 'center', base: 'middle' });
      }
      D.text(g, opts.cta || 'CLICA NA TELA E DESCE A CAMADA!', 0, h * 0.5 - 32, {
        size: 20, weight: 900, family: F.display, fill: P.cyan, align: 'center', base: 'middle'
      });
      g.restore();
    }
  };

  // =========================================================================
  // 8. LONG-FORM STUDIO V2 (16:9 "VIDEOGAME NARRADO" — PILARES 2 & 3, ZERO SAAS)
  // =========================================================================
  function drawHudIcon(g, icon, r, accent, strokeInk, T) {
    g.save();
    if (icon === 'can' || icon === 'energy') {
      D.rr(g, -11, -18, 22, 36, 5, '#0f172a', strokeInk, 3);
      D.rr(g, -9, -7, 18, 15, 2.5, accent);
      D.poly(g, [[3, -10], [-4, 1], [1, 1], [-2, 10], [5, -1], [0, -1]], '#ffd23f');
    } else if (icon === 'water') {
      g.fillStyle = '#38bdf8'; g.strokeStyle = strokeInk; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, -18); g.bezierCurveTo(15, -2, 14, 16, 0, 17);
      g.bezierCurveTo(-14, 16, -15, -2, 0, -18);
      g.closePath(); g.fill(); g.stroke();
      D.circle(g, -4, 4, 3, '#e0f2fe');
    } else if (icon === 'banana') {
      g.strokeStyle = strokeInk; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.arc(4, -2, 14, Math.PI * 0.35, Math.PI * 1.18); g.stroke();
      g.strokeStyle = '#ffd23f'; g.lineWidth = 5;
      g.beginPath(); g.arc(4, -2, 14, Math.PI * 0.35, Math.PI * 1.18); g.stroke();
    } else if (icon === 'coffee') {
      D.rr(g, -11, -10, 20, 22, 5, '#f8fafc', strokeInk, 3);
      D.rr(g, -8, -8, 14, 5, 2, '#78350f');
      g.strokeStyle = '#f8fafc'; g.lineWidth = 3;
      g.beginPath(); g.arc(9, 1, 5.5, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
    } else if (icon === 'pepper' || icon === 'fire') {
      g.fillStyle = '#ef4444'; g.strokeStyle = strokeInk; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, -18); g.bezierCurveTo(14, -4, 13, 15, 0, 17);
      g.bezierCurveTo(-13, 15, -14, -4, 0, -18);
      g.closePath(); g.fill(); g.stroke();
      D.circle(g, 0, 5, 5, '#ffd23f');
    } else {
      D.circle(g, 0, 0, r * 0.68, '#0f172a', accent, 3.2);
      const a = T * 2.8;
      D.line(g, 0, 0, Math.sin(a) * r * 0.45, -Math.cos(a) * r * 0.45, accent, 3);
      D.line(g, 0, 0, r * 0.32, 0, '#f8fafc', 2.5);
    }
    g.restore();
  }

  B.longV2 = {
    // HUD Único Orgânico para Pilar 2 ("Quantos X Você Aguenta?": dose + 1 sinal vital ao vivo)
    counterHud(g, x, y, opts = {}) {
      const LYT = root.Layout;
      const DS = root.DS;
      const T = opts.T ?? 0;
      const danger = M.clamp(opts.dangerPct ?? 0.15, 0, 1);
      const countVal = opts.count ?? 1;
      const countStr = opts.countLabel || `x${String(countVal).padStart(2, '0')}`;
      const unitStr = opts.unit ? String(opts.unit).toUpperCase() : '';
      const vitalStr = opts.bpm != null ? `${Math.round(opts.bpm)} BPM` : (opts.vital || '');
      const accent = danger > 0.72 ? '#ef4444' : (danger > 0.38 ? '#ffd23f' : '#38bdf8');
      const stroke = DS ? DS.strokeColor(accent, 0.42) : P.outline;
      const pop = opts.popT != null ? M.clamp(1 + 0.18 * Math.exp(-Math.max(0, T - opts.popT) * 9) * Math.cos(Math.max(0, T - opts.popT) * 24), 0.94, 1.22) : 1;
      const pulse = danger > 0.72 ? (1 + Math.sin(T * 14) * 0.035) : 1;
      const jitX = danger > 0.78 ? Math.sin(T * 46) * 2.2 : 0;

      const hasVital = Boolean(vitalStr);
      const w = opts.w ?? (hasVital ? 344 : 226);
      const h = opts.h ?? 76;
      const box = LYT ? LYT.clampBox(x, y, w, h, { allowSubtitleLane: false }) : { x, y, w, h };

      g.save();
      g.translate(box.x + w * 0.5 + jitX, box.y + h * 0.5);
      g.scale(pop * pulse, pop * pulse);
      if (DS) DS.contactShadow(g, 0, h * 0.5 + 6, w * 0.44, 10, '#090c1d', 0.30);
      D.rr(g, -w * 0.5, -h * 0.5, w, h, 22, 'rgba(11, 15, 38, 0.88)', stroke, 4.5);
      if (danger > 0.65) {
        D.rr(g, -w * 0.5 + 3, -h * 0.5 + 3, w - 6, h - 6, 19, null, M.rgba(accent, 0.38 + Math.sin(T * 12) * 0.2), 2.5);
      }

      // Ícone físico orgânico à esquerda
      g.save();
      g.translate(-w * 0.5 + 36, 0);
      drawHudIcon(g, opts.icon || 'can', 24, accent, stroke, T);
      g.restore();

      // Dose principal grande
      const doseX = -w * 0.5 + 68;
      D.text(g, countStr, doseX, unitStr ? -6 : 2, {
        size: 34, weight: 900, family: F.display, fill: danger > 0.38 ? accent : '#ffffff',
        stroke: '#090c1d', strokeW: 5, align: 'left', base: 'middle'
      });
      if (unitStr) {
        D.text(g, unitStr, doseX + 2, 21, {
          size: 13, weight: 800, family: F.ui, fill: '#cbd5e1', align: 'left', base: 'middle'
        });
      }

      // Sinal vital único à direita (ex.: BPM com pulso orgânico)
      if (hasVital) {
        const divX = -w * 0.5 + 184;
        D.line(g, divX, -h * 0.30, divX, h * 0.30, 'rgba(148, 163, 184, 0.28)', 2);
        const bpmRate = opts.bpm ? (opts.bpm / 60) : (1.3 + danger * 1.8);
        const beat = Math.pow(0.5 + 0.5 * Math.sin(T * M.TAU * bpmRate), 4);
        D.circle(g, divX + 22, -8, 6.5 + beat * 2.8, danger > 0.65 ? '#ef4444' : accent);
        const vFs = D.fit(g, vitalStr, w - 226, { size: 22, weight: 900, family: F.display, min: 15 });
        D.text(g, vitalStr, divX + 38, -7, {
          size: vFs, weight: 900, family: F.display, fill: '#f8fafc', align: 'left', base: 'middle'
        });
        // Mini-traçado orgânico de ECG vivo
        g.strokeStyle = accent;
        g.lineWidth = 2.6;
        g.beginPath();
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const px = divX + 16 + u * (w * 0.5 - (divX + 30));
          const ph = ((u * 2.2 - T * bpmRate * 0.9) % 1 + 1) % 1;
          const spike = ph < 0.12 ? Math.sin((ph / 0.12) * Math.PI) * -12 : (ph < 0.22 ? Math.sin(((ph - 0.12) / 0.10) * Math.PI) * 6 : 0);
          const py = 18 + spike;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.stroke();
      }
      g.restore();

      if (LYT) LYT.registerElement('counterHud', box, { count: countStr, vital: vitalStr, danger }, g);
    },

    // HUD Único de Cronômetro Dominó para Pilar 3 ("E Se..." Física Caótica: 00:01s -> 24:00h + 1 grandeza física)
    chronoHud(g, x, y, opts = {}) {
      const LYT = root.Layout;
      const DS = root.DS;
      const T = opts.T ?? 0;
      const danger = M.clamp(opts.dangerPct ?? 0.25, 0, 1);
      const timeLabel = opts.timeLabel || 'T+ 00:01s';
      const metricLabel = opts.metricLabel || '';
      const accent = danger > 0.72 ? '#ef4444' : (danger > 0.38 ? '#ffd23f' : '#22d3ee');
      const stroke = DS ? DS.strokeColor(accent, 0.42) : P.outline;
      const pulse = danger > 0.75 ? (1 + Math.sin(T * 14) * 0.03) : 1;

      const w = opts.w ?? (metricLabel ? 356 : 244);
      const h = opts.h ?? 74;
      const box = LYT ? LYT.clampBox(x, y, w, h, { allowSubtitleLane: false }) : { x, y, w, h };

      g.save();
      g.translate(box.x + w * 0.5, box.y + h * 0.5);
      g.scale(pulse, pulse);
      if (DS) DS.contactShadow(g, 0, h * 0.5 + 6, w * 0.44, 10, '#090c1d', 0.30);
      D.rr(g, -w * 0.5, -h * 0.5, w, h, 22, 'rgba(11, 15, 38, 0.88)', stroke, 4.5);

      g.save();
      g.translate(-w * 0.5 + 34, 0);
      drawHudIcon(g, 'clock', 24, accent, stroke, T);
      g.restore();

      const tFs = D.fit(g, timeLabel, metricLabel ? 156 : (w - 82), { size: 27, weight: 900, family: F.mono || F.display, min: 18 });
      D.text(g, timeLabel, -w * 0.5 + 64, 2, {
        size: tFs, weight: 900, family: F.mono || F.display, fill: '#ffffff',
        stroke: '#090c1d', strokeW: 4, align: 'left', base: 'middle'
      });

      if (metricLabel) {
        const divX = -w * 0.5 + 224;
        D.line(g, divX, -h * 0.28, divX, h * 0.28, 'rgba(148, 163, 184, 0.28)', 2);
        const mFs = D.fit(g, metricLabel, w * 0.5 - (divX + 20), { size: 21, weight: 900, family: F.display, min: 14 });
        D.text(g, metricLabel, divX + 14, 2, {
          size: mFs, weight: 900, family: F.display, fill: accent, align: 'left', base: 'middle'
        });
      }
      g.restore();

      if (LYT) {
        LYT.registerElement('chronoHud', box, { timeLabel, metricLabel, danger }, g);
        if (root.__QA_TELEMETRY__ && Array.isArray(root.__QA_TELEMETRY__.huds)) {
          root.__QA_TELEMETRY__.huds.push({ kind: 'chronoHud', timeLabel: String(timeLabel || ''), metricLabel: String(metricLabel || '') });
        }
      }
    },

    // Ponte de Sessão de 5 Segundos (16:9 End-Screen limpa, zero "tchau/inscreva-se")
    endBridgeCard(g, W, H, T, tStart, opts = {}) {
      const LYT = root.Layout;
      if ((LYT && !LYT.isWidescreen()) || W <= H) {
        return B.longV2.loopBridge(g, W, H, T, tStart, opts);
      }
      const dt = T - tStart;
      if (dt < 0) return;
      const DS = root.DS;
      const sc = M.spring(dt, 175, 14, 1.0);
      if (sc <= 0.02) return;

      const accent = opts.accent || '#ffd23f';
      const stroke = DS ? DS.strokeColor(accent, 0.42) : P.outline;
      // Slot oficial reservado para o Card 16:9 de Tela Final do YouTube (à direita, acima da SUBTITLE_LANE_16X9 e fora do relógio YT)
      const slotW = opts.slotW ?? 512;
      const slotH = opts.slotH ?? 288;
      const rawX = opts.x ?? (W - slotW - 140);
      const rawY = opts.y ?? 210;
      const box = LYT ? LYT.clampBox(rawX, rawY, slotW, slotH, { allowSubtitleLane: false }) : { x: rawX, y: rawY, w: slotW, h: slotH };
      const pulse = 1 + Math.sin(T * 6.5) * 0.018;

      g.save();
      g.translate(box.x + slotW * 0.5, box.y + slotH * 0.5);
      g.scale(sc * pulse, sc * pulse);
      if (DS) DS.contactShadow(g, 0, slotH * 0.5 + 12, slotW * 0.45, 16, '#090c1d', 0.38);
      D.rr(g, -slotW * 0.5, -slotH * 0.5, slotW, slotH, 24, 'rgba(9, 14, 34, 0.92)', stroke, 5.5);
      D.rr(g, -slotW * 0.5 + 6, -slotH * 0.5 + 6, slotW - 12, slotH - 12, 19, null, M.rgba(accent, 0.55), 2.5);

      const hookTitle = (opts.hookTitle || 'PRÓXIMA SIMULAÇÃO EXTREMA').toUpperCase();
      const tFs = D.fit(g, hookTitle, slotW - 56, { size: 28, weight: 900, family: F.display, min: 18 });
      D.text(g, hookTitle, 0, -slotH * 0.5 + 42, {
        size: tFs, weight: 900, family: F.display, fill: accent, stroke: '#090c1d', strokeW: 5, align: 'center', base: 'middle'
      });

      // Moldura interna limpa onde o card real do YouTube sobrepõe no upload
      D.rr(g, -slotW * 0.5 + 24, -slotH * 0.5 + 74, slotW - 48, slotH - 96, 14, 'rgba(15, 23, 42, 0.72)', 'rgba(103, 232, 249, 0.35)', 2.5);
      D.circle(g, 0, 26, 30, accent, stroke, 4);
      D.poly(g, [[-8, 12], [14, 26], [-8, 40]], '#090c1d');
      g.restore();

      if (LYT) LYT.registerElement('endBridgeCard', box, { hookTitle }, g);
    },

    // Ponte de Loop 9:16 para Shorts Pilares 2 & 3 (emenda direto no Frame 0 sem Tela Final)
    loopBridge(g, W, H, T, tStart, opts = {}) {
      const dt = T - tStart;
      if (dt < 0) return;
      const LYT = root.Layout;
      const DS = root.DS;
      const sc = M.spring(dt, 175, 14, 1.0);
      if (sc <= 0.02) return;

      const bnd = LYT ? LYT.getBounds(W, H) : { safeRect: { centerX: W * 0.5, width: 830 }, subtitleLane: { top: H - 600 } };
      const rawWords = String(opts.text || opts.hookTitle || 'VOLTA PRO INÍCIO').trim().split(/\s+/).filter(Boolean);
      const label = (rawWords.length > 3 ? rawWords.slice(0, 3).join(' ') : rawWords.join(' ')).toUpperCase();
      const accent = opts.accent || '#ffd23f';
      const stroke = DS ? DS.strokeColor(accent, 0.42) : P.outline;

      const fs = D.fit(g, label, 360, { size: 24, weight: 900, family: F.display, min: 16 });
      const tw = D.measure(g, label, { size: fs, weight: 900, family: F.display });
      const w = Math.min(bnd.safeRect.width - 40, Math.max(270, tw + 132));
      const h = 62;
      const cx = opts.x ?? bnd.safeRect.centerX;
      const cy = opts.y ?? (bnd.subtitleLane.top - 110);
      const box = LYT ? LYT.clampBox(cx - w * 0.5, cy - h * 0.5, w, h, { allowSubtitleLane: false }) : { x: cx - w * 0.5, y: cy - h * 0.5, w, h };

      const drawCx = box.x + w * 0.5;
      const drawCy = box.y + h * 0.5;
      const pulse = 1 + Math.sin(T * 8.0) * 0.025;

      g.save();
      g.translate(drawCx, drawCy);
      g.scale(sc * pulse, sc * pulse);
      if (DS) DS.contactShadow(g, 0, h * 0.5 + 8, w * 0.42, 10, '#090c1d', 0.34);
      D.rr(g, -w * 0.5, -h * 0.5, w, h, 22, 'rgba(9, 14, 34, 0.92)', stroke, 4.5);

      // Ícone de rewind (dois triângulos apontando para a esquerda)
      g.save();
      g.translate(-w * 0.5 + 36, 0);
      D.circle(g, 0, 0, 18, accent, stroke, 3);
      D.poly(g, [[-10, 0], [-1, -8], [-1, 8]], '#090c1d');
      D.poly(g, [[-1, 0], [8, -8], [8, 8]], '#090c1d');
      g.restore();

      D.text(g, label, 28, 2, {
        size: fs, weight: 900, family: F.display, fill: '#f8fafc',
        stroke: '#090c1d', strokeW: 4, align: 'center', base: 'middle'
      });
      g.restore();

      // Flash branco radial crescente nos últimos 0.35s até tEnd para emendar no Frame 0
      const tEnd = opts.tEnd ?? (tStart + 1.8);
      const flashStart = tEnd - 0.35;
      if (T > flashStart) {
        const fp = M.clamp((T - flashStart) / 0.35);
        const alpha = M.ease.inCubic(fp) * 0.85;
        const maxR = Math.hypot(W, H) * (0.28 + fp * 0.72);
        g.save();
        const gr = g.createRadialGradient(drawCx, drawCy, 20, drawCx, drawCy, maxR);
        gr.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15)})`);
        gr.addColorStop(0.55, `rgba(224, 242, 254, ${alpha * 0.88})`);
        gr.addColorStop(1, `rgba(255, 255, 255, ${alpha * 0.45})`);
        g.fillStyle = gr;
        g.fillRect(-40, -40, W + 80, H + 80);
        g.restore();
      }

      if (LYT) LYT.registerElement('loopBridge', box, { text: label }, g);
    }
  };
  B.pillarV2 = B.longV2;

  // Impact Frame Anime 2-quadros reutilizável (alto contraste radial nos picos de impacto!)
  B.animeImpactFrame = function (g, W, H, fx, fy, intensity = 0.85, accent = '#ef4444') {
    const k = M.clamp(intensity, 0, 1);
    if (k <= 0.05) return;
    g.save();
    g.fillStyle = M.rgba('#070815', 0.72 * k);
    g.fillRect(0, 0, W, H);
    const rays = 24;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * M.TAU;
      const a1 = a0 + (M.TAU / rays) * (i % 2 === 0 ? 0.46 : 0.22);
      const rIn = (i % 3 === 0 ? 110 : 195);
      const rOut = Math.hypot(W, H) * 0.92;
      g.fillStyle = i % 4 === 0 ? M.rgba(accent, 0.92 * k) : M.rgba('#ffffff', 0.92 * k);
      g.beginPath();
      g.moveTo(fx + Math.cos(a0) * rIn, fy + Math.sin(a0) * rIn);
      g.lineTo(fx + Math.cos(a0) * rOut, fy + Math.sin(a0) * rOut);
      g.lineTo(fx + Math.cos(a1) * rOut, fy + Math.sin(a1) * rOut);
      g.closePath();
      g.fill();
    }
    D.glow(g, fx, fy, 260, accent, 0.65 * k);
    g.restore();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = B;
  root.B = B;
})(typeof globalThis !== 'undefined' ? globalThis : this);
