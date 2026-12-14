/* acting_choreo.js — Máquina de Estados Físicos, Sequências de Antecipação->Contato->Reação & Props V4.
 * Expõe window.Acting. Garante que toda ação narrada gere contato e transformação visual real.
 */
(function (root) {
  'use strict';
  const M = root.M || (typeof require !== 'undefined' ? require('./motion.js') : null);
  const D = root.D || (typeof require !== 'undefined' ? require('./draw.js') : null);

  const PROPS = Object.freeze([
    'pastel', 'stopwatch', 'coffee_hot', 'coffee_frozen', 'phone', 'flashlight',
    'phone_hot', 'pillow', 'water_bucket', 'thermometer', 'ice_pack', 'alcohol_bottle',
    'pepper', 'reaper_pepper', 'water_glass', 'soda_can', 'milk_glass', 'energy_can',
    'energy_can_crushed', 'coffee_shot', 'icecream_cup',
    // Novos props V4 com estado contínuo (propState: 0..1)
    'gum_pack', 'plastic_bottle_dp', 'earplugs', 'airplane_pillow', 'ice_scoop_spoon',
    // Props Cinema 2D V5
    'soda_bottle_2l', 'soda_can_zero', 'water_glass_glow',
    // Props Comédia & Mitos V6
    'mango_bite', 'milk_cup_big', 'chinelo',
    // Props Cotidiano & Humor V8
    'toothbrush', 'mirror_hand', 'megaphone', 'spoon_giant'
  ]);

  // Sequenciador de beats físicos intra-cena com antecipação + impacto
  // stages = [{ at, action, mood, eyeStyle, careta, prop, propFill, turn, lean, squashAt }]
  function evaluateSequence(t, stages = []) {
    if (!stages.length) return {};
    let idx = 0;
    for (let i = 0; i < stages.length; i++) {
      if (t >= stages[i].at) idx = i;
      else break;
    }
    const cur = stages[idx];
    const prev = idx > 0 ? stages[idx - 1] : cur;
    const dt = t - cur.at;
    const blendDur = cur.blendDur ?? 0.22;
    const rawK = blendDur > 0 ? M.clamp(dt / blendDur) : 1;
    const k = M.ease.outBack(rawK);

    // Antecipação de recuo 3-5 frames antes do próximo estágio
    const next = idx + 1 < stages.length ? stages[idx + 1] : null;
    let antic = 0;
    if (next) {
      const timeToNext = next.at - t;
      if (timeToNext > 0 && timeToNext <= 0.11) {
        antic = M.ease.outCubic(1 - timeToNext / 0.11);
      }
    }

    const numLerp = (key, defVal = 0) => {
      const a = prev[key] ?? defVal;
      const b = cur[key] ?? defVal;
      return idx === 0 ? b : M.lerp(a, b, M.clamp(k));
    };

    const baseTurn = numLerp('turn', 0);
    const baseLean = numLerp('lean', 0) - antic * 0.08;

    return {
      action: cur.action || 'idle',
      prevAction: idx > 0 && dt < blendDur * 1.4 ? (prev.action || 'idle') : undefined,
      actionBlend: idx > 0 && dt < blendDur * 1.4 ? M.clamp(dt / Math.max(0.08, blendDur), 0, 1) : 1,
      mood: cur.mood,
      eyeStyle: cur.eyeStyle,
      careta: cur.careta,
      faceAct: cur.faceAct,
      bubbleGum: !!cur.bubbleGum,
      bubbleProgress: cur.bubbleProgress != null ? cur.bubbleProgress : (numLerp('bubbleProgress', 0)),
      frontArms: cur.frontArms,
      armSmear: cur.armSmear ?? (idx > 0 && dt < 0.16 && prev.action !== cur.action ? M.clamp(1 - dt / 0.16, 0, 0.85) : 0),
      cinemaLight: cur.cinemaLight,
      backView: !!cur.backView,
      teethTint: numLerp('teethTint', 0),
      sugarJitter: numLerp('sugarJitter', 0),
      prop: cur.prop,
      propFill: numLerp('propFill', 1),
      propTilt: numLerp('propTilt', 0),
      turn: baseTurn,
      lean: baseLean,
      lookX: numLerp('lookX', 0.2),
      lookY: numLerp('lookY', -0.1),
      damageLevel: numLerp('damageLevel', 0),
      squashImpulseT: cur.squashAt ?? (idx > 0 ? cur.at : undefined),
      squashImpulseStrength: cur.squashStrength ?? -0.16
    };
  }

  // Desenha props reativos V4 ancorados ao pulso da mão
  function drawDynamicProp(g, propName, handPt, t, state = {}, DRef = D) {
    if (!DRef || !handPt) return false;
    const fill = M.clamp(state.propFill ?? 1, 0, 1);
    const pDelta = M.clamp(state.pressureDelta ?? 0, -1, 1);
    const cupTilt = state.cupTilt ?? 0;

    if (propName === 'plastic_bottle_dp') {
      // Garrafa PET que amassa de verdade na descida do avião (pDelta < 0) ou estufa na subida!
      const pinch = pDelta < 0 ? M.clamp(-pDelta * 9.5, 0, 10) : -M.clamp(pDelta * 5.0, 0, 5);
      g.save();
      g.translate(handPt[0] + 15, handPt[1] - 18);
      g.rotate(-0.18 + cupTilt);
      g.scale(1.32, 1.32);
      DRef.poly(g, [
        [-13, -24], [13, -24], [14 - pinch, -4], [11 - pinch * 0.7, 8], [13, 25],
        [-13, 25], [-11 + pinch * 0.7, 8], [-14 + pinch, -4]
      ], 'rgba(186, 230, 253, 0.88)', '#0f172a', 3.8);
      DRef.poly(g, [
        [-10 + pinch * 0.5, 6], [10 - pinch * 0.5, 6], [10, 22], [-10, 22]
      ], '#38bdf8');
      if (pinch > 2.5) {
        DRef.line(g, -9 + pinch * 0.4, -7, 8 - pinch * 0.4, -2, '#0284c7', 2.4);
        DRef.line(g, 8 - pinch * 0.4, 3, -8 + pinch * 0.4, 8, '#0284c7', 2.4);
      }
      DRef.rr(g, -7, -32, 14, 9, 3, '#ef4444', '#0f172a', 3);
      DRef.line(g, -7, -14, -4, 12, 'rgba(255,255,255,0.8)', 2.2);
      g.restore();
      return true;
    }

    if (propName === 'gum_pack') {
      g.save();
      g.translate(handPt[0] + 10, handPt[1] - 10);
      g.rotate(0.18 + cupTilt);
      DRef.rr(g, -16, -11, 32, 22, 5, '#f43f5e', '#0f172a', 3.8);
      DRef.rr(g, -10, -5, 20, 10, 3, '#fef08a');
      g.restore();
      return true;
    }

    if (propName === 'soda_bottle_2l') {
      // Garrafa PET 2L rechonchuda de refrigerante caramelo espumando
      g.save();
      g.translate(handPt[0] + 12, handPt[1] - 18);
      g.rotate(state.action === 'chug_bottle' ? -0.95 : (-0.16 + cupTilt));
      g.scale(1.18, 1.18);
      // Corpo PET translúcido + líquido escuro
      DRef.poly(g, [[-17, -18], [-8, -34], [8, -34], [17, -18], [18, 28], [-18, 28]], 'rgba(224,242,254,0.34)', '#0f172a', 4);
      const liqY = M.lerp(24, -20, fill);
      g.save();
      g.beginPath();
      g.moveTo(-16, -16); g.lineTo(-7, -32); g.lineTo(7, -32); g.lineTo(16, -16); g.lineTo(16, 26); g.lineTo(-16, 26); g.closePath();
      g.clip();
      DRef.rr(g, -20, liqY, 40, 60, 4, '#451a03');
      // Espuma caramelada no topo do líquido
      for (let b = 0; b < 5; b++) {
        const bx = -11 + b * 5.5 + Math.sin(t * 9 + b) * 1.5;
        DRef.circle(g, bx, liqY + 2, 3.8, '#fde68a', '#92400e', 1.2);
      }
      g.restore();
      DRef.rr(g, -17, -6, 34, 18, 3, '#dc2626', '#0f172a', 2.8);
      DRef.text(g, 'REFRI', 0, 3, { size: 9, weight: 900, family: DRef.FONT.display, fill: '#ffffff', align: 'center', base: 'middle' });
      DRef.rr(g, -7, -41, 14, 8, 2.5, '#ef4444', '#0f172a', 3);
      DRef.line(g, -11, -14, -9, 20, 'rgba(255,255,255,0.68)', 2.4);
      g.restore();
      return true;
    }

    if (propName === 'soda_can_zero') {
      // Lata metálica preta "ZERO" com faixa vermelha/prata e bolhas efervescentes
      g.save();
      g.translate(handPt[0] + 10, handPt[1] - 14);
      g.rotate(-0.18 + Math.sin(t * 16) * 0.05 + cupTilt);
      DRef.glow(g, 0, -4, 34, '#ef4444', 0.35);
      DRef.rr(g, -14, -27, 28, 52, 7, '#0f172a', '#090c1d', 4.2);
      DRef.rr(g, -12, -9, 24, 18, 3, '#dc2626', '#ffffff', 1.6);
      DRef.text(g, 'ZERO', 0, 1, { size: 9.5, weight: 900, family: DRef.FONT.display, fill: '#ffffff', align: 'center', base: 'middle' });
      DRef.rr(g, -12, -30, 24, 6, 3, '#e2e8f0', '#090c1d', 3);
      DRef.line(g, -8, -20, -8, 18, 'rgba(255,255,255,0.45)', 2.2);
      for (let fb = 0; fb < 3; fb++) {
        const bp = (t * 3.8 + fb * 0.33) % 1;
        DRef.circle(g, -6 + fb * 6, -34 - bp * 24, 3.2 * (1 - bp * 0.4), '#f8fafc', '#475569', 1.5);
      }
      g.restore();
      return true;
    }

    if (propName === 'water_glass_glow') {
      // Copo de vidro brilhante com água cristalina pura + cubos de gelo + aura ciano
      g.save();
      g.translate(handPt[0] + 10, handPt[1] - 12);
      g.rotate(0.06 + cupTilt);
      DRef.glow(g, 0, -4, 42, '#38bdf8', 0.44 + Math.sin(t * 6) * 0.14);
      DRef.poly(g, [[-19, -26], [19, -26], [14, 24], [-14, 24]], 'rgba(224,242,254,0.92)', '#0f172a', 4.5);
      DRef.poly(g, [[-15, -10], [15, -10], [12, 21], [-12, 21]], '#22d3ee');
      DRef.rr(g, -9, -16, 10, 10, 2, '#f0f9ff', '#0284c7', 2.2);
      DRef.rr(g, 2, -13, 9, 9, 2, '#ffffff', '#0284c7', 2.2);
      DRef.star(g, 14, -22, 8, 4, '#ffffff', t * 3.5, 0.4);
      g.restore();
      return true;
    }

    if (propName === 'icecream_cup' && state.propFill != null) {
      g.save();
      g.translate(handPt[0] + 10, handPt[1] - 12);
      g.rotate(-0.14 + cupTilt);
      DRef.poly(g, [[-19, -8], [19, -8], [12, 22], [-12, 22]], '#f43f5e', '#0f172a', 4);
      DRef.rr(g, -14, 20, 28, 6, 3, '#fda4af', '#0f172a', 3.2);
      if (fill > 0.65) DRef.circle(g, -10, -16, 13, '#f9a8d4', '#0f172a', 3.8);
      if (fill > 0.35) DRef.circle(g, 10, -16, 13, '#67e8f9', '#0f172a', 3.8);
      if (fill > 0.12) DRef.circle(g, 0, -28, 13 * Math.min(1, fill * 1.4), '#fef08a', '#0f172a', 3.8);
      g.restore();
      return true;
    }

    if (propName === 'mango_bite') {
      // Manga tropical dourada/avermelhada com marca de mordida + caldo pingando!
      const bite = M.clamp(state.propFill ?? 0.75, 0.15, 1);
      g.save();
      g.translate(handPt[0] + 10, handPt[1] - 12);
      g.rotate(state.action === 'bite_mango' ? -0.35 + Math.sin(t * 15) * 0.16 : (-0.22 + cupTilt));
      g.scale(1.22, 1.22);
      DRef.glow(g, 0, 0, 34, '#f59e0b', 0.34);
      const gr = g.createLinearGradient(-16, -24, 16, 22);
      gr.addColorStop(0, '#dc2626');
      gr.addColorStop(0.5, '#f97316');
      gr.addColorStop(1, '#facc15');
      g.fillStyle = gr; g.strokeStyle = '#090c1d'; g.lineWidth = 4.2;
      g.beginPath();
      g.moveTo(-4, -24);
      g.bezierCurveTo(18, -22, 22, 8, 8, 22);
      g.bezierCurveTo(-4, 28, -20, 14, -17, -6);
      g.bezierCurveTo(-15, -18, -10, -24, -4, -24);
      g.closePath();
      g.fill(); g.stroke();
      // Polpa amarela exposta da mordida
      if (bite < 0.92) {
        g.fillStyle = '#fef08a';
        g.beginPath(); g.arc(10, -6, 9, 0, M.TAU); g.fill();
        g.strokeStyle = '#090c1d'; g.lineWidth = 2.8; g.stroke();
      }
      // Folhinha verde no topo + gota de caldo escorrendo
      DRef.poly(g, [[-4, -24], [-14, -33], [-1, -35], [2, -25]], '#22c55e', '#090c1d', 3);
      const drip = (t * 2.6) % 1;
      DRef.circle(g, 6, 18 + drip * 22, 3.6 * (1 - drip * 0.4), '#facc15', '#b45309', 1.4);
      g.restore();
      return true;
    }

    if (propName === 'milk_cup_big') {
      // Copão de leite cremoso balançando líquido dinamicamente com cupTilt!
      g.save();
      g.translate(handPt[0] + 12, handPt[1] - 14);
      g.rotate(cupTilt * 0.8 + Math.sin(t * 9) * 0.05);
      g.scale(1.18, 1.18);
      DRef.poly(g, [[-19, -28], [19, -28], [14, 24], [-14, 24]], 'rgba(224,242,254,0.88)', '#090c1d', 4.4);
      const ly = M.lerp(18, -16, fill);
      g.save();
      g.beginPath(); g.moveTo(-16, -24); g.lineTo(16, -24); g.lineTo(12, 21); g.lineTo(-12, 21); g.closePath(); g.clip();
      DRef.poly(g, [[-20, ly + Math.sin(t * 14) * 3], [20, ly - Math.sin(t * 14) * 3], [20, 28], [-20, 28]], '#ffffff');
      g.restore();
      DRef.line(g, -11, -18, -9, 14, 'rgba(255,255,255,0.9)', 3.2);
      g.restore();
      return true;
    }

    if (propName === 'chinelo') {
      // Chinelo havaiana clássico da Vovó (usado na mão ou voando com rastro cômico!)
      const spin = state.spinSpeed ? t * state.spinSpeed : (cupTilt + Math.sin(t * 18) * 0.08);
      g.save();
      g.translate(handPt[0] + 8, handPt[1] - 14);
      if (state.spinSpeed) {
        g.save();
        g.globalAlpha = 0.28;
        g.rotate(spin - 0.55);
        DRef.rr(g, -13, -30, 26, 56, 12, '#38bdf8');
        g.restore();
      }
      g.rotate(spin);
      DRef.rr(g, -13, -30, 26, 56, 12, '#38bdf8', '#090c1d', 4.4);
      DRef.line(g, -11, -6, 11, -6, '#ffffff', 2.6);
      DRef.line(g, 0, -20, -10, 4, '#ffffff', 5.5);
      DRef.line(g, 0, -20, 10, 4, '#ffffff', 5.5);
      DRef.circle(g, 0, -20, 4.2, '#fef08a', '#090c1d', 2);
      g.restore();
      return true;
    }

    if (propName === 'toothbrush') {
      g.save();
      g.translate(handPt[0] + 10, handPt[1] - 12);
      g.rotate(-0.35 + cupTilt + Math.sin(t * 18) * 0.12);
      DRef.rr(g, -4, -30, 8, 56, 4, '#38bdf8', '#090c1d', 3.5);
      DRef.rr(g, -6, -34, 15, 16, 4, '#ffffff', '#090c1d', 3.2);
      DRef.rr(g, 2, -33, 10, 14, 3, '#a7f3d0', '#090c1d', 2.2);
      g.restore();
      return true;
    }

    if (propName === 'mirror_hand') {
      g.save();
      g.translate(handPt[0] + 14, handPt[1] - 16);
      g.rotate(-0.18 + cupTilt);
      DRef.rr(g, -4, 4, 8, 24, 4, '#f43f5e', '#090c1d', 3.5);
      DRef.circle(g, 0, -12, 20, '#e0f2fe', '#090c1d', 4.2);
      DRef.line(g, -10, -20, 6, -4, '#ffffff', 4);
      g.restore();
      return true;
    }

    if (propName === 'megaphone') {
      g.save();
      g.translate(handPt[0] + 14, handPt[1] - 10);
      g.rotate(-0.12 + cupTilt);
      DRef.poly(g, [[-12, -8], [26, -24], [26, 20], [-12, 6]], '#ef4444', '#090c1d', 4.2);
      DRef.rr(g, -18, -8, 12, 14, 4, '#fef08a', '#090c1d', 3.5);
      DRef.rr(g, -6, 6, 8, 16, 3, '#0f172a');
      g.restore();
      return true;
    }

    if (propName === 'spoon_giant') {
      g.save();
      g.translate(handPt[0] + 12, handPt[1] - 16);
      g.rotate(-0.28 + cupTilt);
      DRef.rr(g, -3.5, -6, 7, 36, 3.5, '#cbd5e1', '#090c1d', 3.5);
      DRef.circle(g, 0, -14, 15, '#e2e8f0', '#090c1d', 4);
      DRef.circle(g, -4, -17, 4, '#ffffff');
      g.restore();
      return true;
    }

    return false;
  }

  const Acting = {
    PROPS,
    evaluateSequence,
    drawDynamicProp
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Acting;
  root.Acting = Acting;
})(typeof globalThis !== 'undefined' ? globalThis : this);
