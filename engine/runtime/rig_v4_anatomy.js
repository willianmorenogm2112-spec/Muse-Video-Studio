/* rig_v4_anatomy.js — Anatomia V4 Cel-Shaded para Studio V4 Ultra.
 * Expõe window.RigV4: membros cônicos, 2-bone IK nas pernas com foot-locking,
 * blend de braços em arco polar, turnaround real em 5 ângulos, mandíbula deformável,
 * cel-shading de 2 tons e cabelo dirigido pela física Verlet do PhysicsSim.
 */
(function (root) {
  'use strict';
  const M = root.M || (typeof require !== 'undefined' ? require('./motion.js') : null);
  const D = root.D || (typeof require !== 'undefined' ? require('./draw.js') : null);

  const ACTIONS = Object.freeze([
    'idle', 'run', 'walk', 'sit', 'crouch_jump', 'lie_flat', 'star_pose', 'wring',
    'point_nose', 'hands_on_ears', 'puff_chest', 'thinking', 'wave', 'shock_freeze',
    'reach_prop', 'point_argue', 'flail_panic', 'shiver', 'cold_huddle', 'neck_hold',
    'wind_brace', 'smug_hip',
    // Novas ações físicas V4 (Show, Don't Tell)
    'eat', 'eat_scoop', 'swallow_gulp', 'pinch_nose_blow', 'yawn_pop',
    'cover_ears_pain', 'pour_on_forehead', 'burn_recoil', 'tongue_press_palate',
    'grip_armrests', 'slam_table', 'check_watch',
    // Ações Cinema 2D V5 (atuação espacial + câmera over-the-shoulder)
    'chug_bottle', 'toss_aside', 'clutch_back', 'open_fridge',
    // Ações Comédia & Mitos V6
    'bite_mango', 'eat_fruit', 'belly_clutch', 'dodge_slipper', 'point_smug',
    // Ações Cinema & Expressão V8
    'laugh_hard', 'facepalm', 'shield_face', 'flex_muscles', 'shrug_smug', 'sip_straw',
    // Ações Atuação Físicas V9 ("Mostrar > Escrever")
    'shiver_teeth', 'heartbeat_chest', 'apply_prop'
  ]);

  function lerpAngle(a, b, k) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * k;
  }

  // Blend polar de braços em arco (nunca atravessa o peito em linha reta)
  function blendArmPointPolar(sh, prevPt, curPt, k) {
    const a0 = Math.atan2(prevPt[1] - sh[1], prevPt[0] - sh[0]);
    const r0 = Math.hypot(prevPt[0] - sh[0], prevPt[1] - sh[1]);
    const a1 = Math.atan2(curPt[1] - sh[1], curPt[0] - sh[0]);
    const r1 = Math.hypot(curPt[0] - sh[0], curPt[1] - sh[1]);
    const a = lerpAngle(a0, a1, k);
    const r = M.lerp(r0, r1, k);
    return [sh[0] + Math.cos(a) * r, sh[1] + Math.sin(a) * r];
  }

  // Segmento cônico anatômico (ombro->cotovelo->punho ou coxa->joelho->tornozelo) com cel-shading
  function drawTaperedSegment(g, p0, p1, r0, r1, fillCol, shadeCol, strokeInk, outlineW = 5.5) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.max(1e-4, Math.hypot(dx, dy));
    const nx = -dy / len, ny = dx / len;
    const ux = dx / len, uy = dy / len;

    g.save();
    g.beginPath();
    g.moveTo(p0[0] + nx * r0, p0[1] + ny * r0);
    g.lineTo(p1[0] + nx * r1, p1[1] + ny * r1);
    g.arc(p1[0], p1[1], r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    g.lineTo(p0[0] - nx * r0, p0[1] - ny * r0);
    g.arc(p0[0], p0[1], r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    g.closePath();
    g.fillStyle = fillCol;
    g.fill();

    // Faixa cel-shaded sutil na borda oposta à luz principal
    if (shadeCol) {
      g.save();
      g.clip();
      g.fillStyle = shadeCol;
      g.beginPath();
      g.moveTo(p0[0] - nx * (r0 * 0.36), p0[1] - ny * (r0 * 0.36));
      g.lineTo(p1[0] - nx * (r1 * 0.36), p1[1] - ny * (r1 * 0.36));
      g.lineTo(p1[0] - nx * (r1 + 4) + ux * 4, p1[1] - ny * (r1 + 4) + uy * 4);
      g.lineTo(p0[0] - nx * (r0 + 4) - ux * 4, p0[1] - ny * (r0 + 4) - uy * 4);
      g.closePath();
      g.fill();
      g.restore();
    }

    g.strokeStyle = strokeInk;
    if (outlineW > 0) {
      g.lineWidth = outlineW;
      g.lineJoin = 'round';
      g.stroke();
    }
    g.restore();
  }

  function computeV4ArmPose(actName, o, t, opts = {}) {
    const canSpeak = !!opts.canSpeak;
    const open = opts.open || 0;
    const torsoTurnX = opts.torsoTurnX || 0;
    const armSway = Math.sin(t * 2.1 - 0.4) * 4.5;

    if (actName === 'eat' || actName === 'eat_scoop') {
      // Ciclo de colherada: desce ao pote/taça -> sobe até a boca -> abaixa
      const ph = (t * 2.2) % 1;
      const lift = M.ease.inOutCubic(Math.sin(ph * Math.PI));
      return {
        lCtrl: [-80, -134], lEnd: [-48, -96],
        rCtrl: [92, M.lerp(-144, -196, lift)],
        rEnd: [M.lerp(72, 16 + torsoTurnX * 0.6, lift), M.lerp(-134, -212, lift)]
      };
    }
    if (actName === 'swallow_gulp') {
      const gulp = Math.sin(t * 14) * 3;
      return {
        lCtrl: [-78, -136], lEnd: [-48, -96],
        rCtrl: [84, -172], rEnd: [22 + torsoTurnX * 0.4, -196 + gulp]
      };
    }
    if (actName === 'pinch_nose_blow') {
      const blow = Math.sin(t * 14) * 2.2;
      return {
        lCtrl: [-82, -138], lEnd: [-66, -104],
        rCtrl: [84, -184], rEnd: [6 + torsoTurnX * 0.6, -236 + blow]
      };
    }
    if (actName === 'yawn_pop') {
      const stretch = Math.sin(t * 3.8) * 6;
      return {
        lCtrl: [-98, -190], lEnd: [-86, -258 - stretch],
        rCtrl: [98, -190], rEnd: [86, -258 - stretch]
      };
    }
    if (actName === 'cover_ears_pain') {
      const vib = Math.sin(t * 28) * 3.0;
      return {
        lCtrl: [-98, -196], lEnd: [-66 - vib, -252],
        rCtrl: [98, -196], rEnd: [66 + vib, -252]
      };
    }
    if (actName === 'pour_on_forehead') {
      const tilt = M.ease.outBack(M.clamp(Math.sin(t * 3.2) * 0.5 + 0.5));
      return {
        lCtrl: [-78, -134], lEnd: [-46, -96],
        rCtrl: [96, -214], rEnd: [46 - tilt * 14, -296]
      };
    }
    if (actName === 'burn_recoil') {
      const shake = Math.sin(t * 34) * 18;
      return {
        lCtrl: [-88, -162], lEnd: [-76, -138],
        rCtrl: [96, -186], rEnd: [98 + shake, -214 - Math.abs(shake) * 0.4]
      };
    }
    if (actName === 'tongue_press_palate') {
      return {
        lCtrl: [-76, -136], lEnd: [-46, -94],
        rCtrl: [86, -172], rEnd: [26 + torsoTurnX * 0.5, -202 + Math.sin(t * 6) * 2]
      };
    }
    if (actName === 'grip_armrests') {
      const j = Math.sin(t * 28) * 3.0;
      return {
        lCtrl: [-86, -142], lEnd: [-72 + j, -98],
        rCtrl: [86, -142], rEnd: [72 - j, -98]
      };
    }
    if (actName === 'slam_table') {
      const hit = Math.sin(t * 8) * 18;
      return {
        lCtrl: [-88, -148], lEnd: [-60, -104 + Math.max(0, hit)],
        rCtrl: [92, -148], rEnd: [62, -104 + Math.max(0, hit)]
      };
    }
    if (actName === 'check_watch') {
      return {
        lCtrl: [-80, -158], lEnd: [-24, -152 + Math.sin(t * 5) * 3],
        rCtrl: [76 + armSway * 0.4, -138], rEnd: [54, -96]
      };
    }
    if (actName === 'chug_bottle') {
      const chug = Math.sin(t * 14) * 3.5;
      return {
        lCtrl: [-82, -138], lEnd: [-54, -98],
        rCtrl: [86, -212 + chug * 0.5], rEnd: [18 + torsoTurnX * 0.5, -228 + chug]
      };
    }
    if (actName === 'toss_aside') {
      const sw = Math.sin(t * 12) * 5;
      return {
        lCtrl: [-98, -172], lEnd: [-118, -192 + sw],
        rCtrl: [90, -150], rEnd: [84, -126]
      };
    }
    if (actName === 'clutch_back') {
      const throb = Math.sin(t * 18) * 2.5;
      return {
        lCtrl: [-84, -148], lEnd: [-66, -118],
        rCtrl: [78, -118], rEnd: [38, -108 + throb]
      };
    }
    if (actName === 'open_fridge') {
      const reach = Math.sin(t * 6) * 3;
      return {
        lCtrl: [-78, -142], lEnd: [-58, -104],
        rCtrl: [86, -176], rEnd: [96 + reach, -182]
      };
    }
    if (actName === 'bite_mango' || actName === 'eat_fruit') {
      const chomp = M.ease.inOutCubic(0.5 + 0.5 * Math.sin(t * 15));
      return {
        lCtrl: [-82, -138], lEnd: [-56, -104 + chomp * 4],
        rCtrl: [88, M.lerp(-172, -206, chomp)], rEnd: [M.lerp(42, 16 + torsoTurnX * 0.6, chomp), M.lerp(-186, -214, chomp)]
      };
    }
    if (actName === 'belly_clutch') {
      const rumble = Math.sin(t * 32) * 4.2;
      return {
        lCtrl: [-82, -136], lEnd: [-20 + rumble, -112],
        rCtrl: [82, -136], rEnd: [20 - rumble, -110]
      };
    }
    if (actName === 'dodge_slipper') {
      const jit = Math.sin(t * 28) * 6;
      return {
        lCtrl: [-102, -202], lEnd: [-76 + jit, -256],
        rCtrl: [104, -204], rEnd: [84 - jit, -252]
      };
    }
    if (actName === 'point_smug') {
      const bob = Math.sin(t * 8) * 4;
      return {
        lCtrl: [-78, -142], lEnd: [-48, -98],
        rCtrl: [92, -178 + bob * 0.4], rEnd: [122, -188 + bob]
      };
    }
    if (actName === 'laugh_hard') {
      const ch = Math.sin(t * 22) * 8;
      return {
        lCtrl: [-84, -138], lEnd: [-22, -114 + ch * 0.5],
        rCtrl: [92, -172], rEnd: [76 + Math.cos(t * 16) * 8, -196 + ch]
      };
    }
    if (actName === 'facepalm') {
      return {
        lCtrl: [-78, -136], lEnd: [-48, -98],
        rCtrl: [92, -196], rEnd: [6 + torsoTurnX * 0.6, -242 + Math.sin(t * 6) * 2]
      };
    }
    if (actName === 'shield_face') {
      const sh = Math.sin(t * 24) * 5;
      return {
        lCtrl: [-90, -194], lEnd: [-24 - sh * 0.5, -238],
        rCtrl: [90, -194], rEnd: [26 + sh * 0.5, -242]
      };
    }
    if (actName === 'flex_muscles') {
      const fl = Math.sin(t * 12) * 4;
      return {
        lCtrl: [-98, -174], lEnd: [-76, -222 - fl],
        rCtrl: [98, -174], rEnd: [76, -222 - fl]
      };
    }
    if (actName === 'shrug_smug') {
      const sg = Math.sin(t * 6) * 5;
      return {
        lCtrl: [-90, -146], lEnd: [-106, -158 + sg],
        rCtrl: [90, -146], rEnd: [106, -158 + sg]
      };
    }
    if (actName === 'sip_straw') {
      const sip = Math.sin(t * 10) * 3;
      return {
        lCtrl: [-78, -136], lEnd: [-48, -98],
        rCtrl: [86, -184], rEnd: [28 + torsoTurnX * 0.4, -204 + sip]
      };
    }
    if (actName === 'shiver_teeth') {
      const ch = Math.sin(t * 42) * 4.5;
      return {
        lCtrl: [-92, -162], lEnd: [22 + ch, -158 + Math.abs(ch) * 0.4],
        rCtrl: [92, -162], rEnd: [-22 - ch, -142 - Math.abs(ch) * 0.4]
      };
    }
    if (actName === 'heartbeat_chest') {
      const thump = Math.pow(Math.max(0, Math.sin(t * 11)), 4) * 9;
      return {
        lCtrl: [-84, -152], lEnd: [-16 - thump * 0.4, -156 - thump],
        rCtrl: [90, -164], rEnd: [48 + torsoTurnX * 0.4, -142 + thump * 0.6]
      };
    }
    if (actName === 'apply_prop') {
      const rub = Math.sin(t * 14);
      const rubY = Math.cos(t * 14);
      return {
        lCtrl: [-88, -158], lEnd: [-54, -142],
        rCtrl: [76 + rub * 6, -184 + rubY * 5], rEnd: [-32 + rub * 16 + torsoTurnX * 0.5, -162 + rubY * 11]
      };
    }
    return null;
  }

  // Solucionador 2-Bone IK das Pernas com Foot-Locking no Piso (elimina patinação!)
  function solveLegsIK(t, action, airborne, isLying, turn, weightShiftX) {
    const hipL = [-20 + weightShiftX * 0.65 + turn * 5, -90];
    const hipR = [20 + weightShiftX * 0.65 + turn * 5, -90];
    const isDynamic = action === 'walk' || action === 'run' || action === 'crouch_jump' || airborne || action === 'sit' || action === 'grip_armrests' || action === 'belly_clutch' || action === 'dodge_slipper' || action === 'laugh_hard';
    const thighLen = isDynamic ? 46 : 43.2, shinLen = isDynamic ? 46 : 43.2;

    let footL = [-26 + weightShiftX * 0.4, -8];
    let footR = [26 + weightShiftX * 0.4, -8];
    let angL = -0.06 + turn * 0.05;
    let angR = 0.06 + turn * 0.05;

    if (airborne && !isLying) {
      const kick = Math.sin(t * 16) * 20;
      footL = [-46 - kick * 0.45, -20 + kick * 0.45];
      footR = [46 + kick * 0.45, -16 - kick * 0.45];
      angL = -0.25 + kick * 0.01;
      angR = 0.25 - kick * 0.01;
    } else if (action === 'crouch_jump' || action === 'dodge_slipper') {
      const sp = action === 'dodge_slipper' ? Math.sin(t * 16) * 6 : Math.sin(t * 9) * 5;
      hipL[1] = -74 + sp; hipR[1] = -74 + sp;
      footL = [-38, -6]; footR = [38, -6];
      angL = -0.18; angR = 0.18;
    } else if (action === 'belly_clutch' || action === 'laugh_hard') {
      const b = Math.sin(t * (action === 'laugh_hard' ? 20 : 14)) * 4;
      hipL[1] = -81 + b; hipR[1] = -81 + b;
      footL = [-28, -6]; footR = [30, -6];
    } else if (action === 'star_pose') {
      footL = [-54, -14]; footR = [54, -14];
      angL = -0.34; angR = 0.34;
    } else if (action === 'sit' || action === 'grip_armrests') {
      hipL[1] = -82; hipR[1] = -82;
      footL = [-22, -6]; footR = [28, -6];
    } else if (action === 'run' || action === 'walk') {
      const speed = action === 'run' ? 3.5 : 1.85;
      const stride = action === 'run' ? 40 : 24;
      const liftMax = action === 'run' ? 24 : 13;
      const solveStep = (phase) => {
        const u = ((phase % 1) + 1) % 1;
        // Fase 0..0.52 = apoio travado no chão (stance com rolagem calcanhar->ponta); 0.52..1.0 = balanço em arco (swing)
        if (u < 0.52) {
          const st = u / 0.52;
          const fx = M.lerp(stride, -stride, st);
          const heelRoll = st < 0.18 ? M.lerp(-0.22, 0.0, st / 0.18) : (st > 0.78 ? M.lerp(0.0, 0.18, (st - 0.78) / 0.22) : 0);
          return { x: fx, y: -6, ang: heelRoll };
        }
        const sw = (u - 0.52) / 0.48;
        const arc = Math.sin(sw * Math.PI);
        const fx = M.lerp(-stride, stride, M.ease.inOutCubic(sw));
        return { x: fx, y: -6 - arc * liftMax, ang: M.lerp(-0.26, 0.20, sw) };
      };
      const ph = t * speed;
      const sL = solveStep(ph + 0.5);
      const sR = solveStep(ph);
      footL = [sL.x - 10, sL.y];
      footR = [sR.x + 10, sR.y];
      angL = sL.ang;
      angR = sR.ang;
      const bodyBounce = Math.abs(Math.sin(ph * Math.PI * 2)) * (action === 'run' ? -7 : -3);
      hipL[1] += bodyBounce;
      hipR[1] += bodyBounce;
    } else {
      // Stance em contrapposto limpo com flexão simétrica sutil nos joelhos
      const hipTurnBias = turn * 6;
      footL = [-24 + hipTurnBias * 0.4, -6];
      footR = [24 + hipTurnBias * 0.4, -6];
    }

    const bendL = (action === 'walk' || action === 'run') ? 1 : -1;
    const bendR = 1;
    const ikL = M.ik2(hipL[0], hipL[1], footL[0], footL[1], thighLen, shinLen, bendL);
    const ikR = M.ik2(hipR[0], hipR[1], footR[0], footR[1], thighLen, shinLen, bendR);

    return {
      left: { hip: hipL, knee: [ikL.ex, ikL.ey], ankle: [ikL.hx, ikL.hy], footAng: angL },
      right: { hip: hipR, knee: [ikR.ex, ikR.ey], ankle: [ikR.hx, ikR.hy], footAng: angR }
    };
  }

  function drawV4Leg(g, leg, fillUpper, fillLower, strokeInk, outlineW = 5.5) {
    // Primeiro passo: contorno contínuo da perna inteira para zerar linha dura no joelho
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = strokeInk;
    g.lineWidth = 25 + outlineW * 1.1;
    g.beginPath();
    g.moveTo(leg.hip[0], leg.hip[1]);
    g.lineTo(leg.knee[0], leg.knee[1]);
    g.lineTo(leg.ankle[0], leg.ankle[1]);
    g.stroke();
    // Preenchimento sólido unificado + cel-shading suave
    drawTaperedSegment(g, leg.hip, leg.knee, 13.8, 11.4, fillUpper, M.shade(fillUpper, -0.09), strokeInk, 0);
    drawTaperedSegment(g, leg.knee, leg.ankle, 11.2, 9.4, fillLower, M.shade(fillLower, -0.09), strokeInk, 0);
    // Dobra sutil de tecido apenas no vinco do joelho
    g.strokeStyle = strokeInk;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(leg.knee[0] - 4, leg.knee[1] + 2);
    g.quadraticCurveTo(leg.knee[0], leg.knee[1] + 5, leg.knee[0] + 5, leg.knee[1] + 1);
    g.stroke();
    g.restore();
  }

  function drawV4Arm(g, sh, elbow, end, fillCol, strokeInk, cuffCol, pose, handFn, strain, t, smearAmt = 0) {
    // Rastro smear 2D frame-by-frame em movimentos rápidos do braço (V8)
    if (smearAmt > 0.12) {
      const trail = M.clamp(smearAmt, 0, 1);
      const sw = Math.sin((t || 0) * 28);
      const offX = -sw * 16 * trail;
      const offY = Math.cos((t || 0) * 24) * 14 * trail;
      g.save();
      g.globalAlpha = 0.24 * trail;
      D.line(g, elbow[0], elbow[1], end[0] + offX, end[1] + offY, fillCol, 15);
      D.circle(g, end[0] + offX, end[1] + offY, 9.5, fillCol);
      g.globalAlpha = 0.36 * trail;
      D.line(g, elbow[0] + offX * 0.4, elbow[1] + offY * 0.4, end[0] + offX * 1.15, end[1] + offY * 1.15, '#ffffff', 3.5);
      g.restore();
    }
    const shade = M.shade(fillCol, -0.20);
    drawTaperedSegment(g, sh, elbow, 11.5, 9.2, fillCol, shade, strokeInk, 5.2);
    drawTaperedSegment(g, elbow, end, 9.0, 7.6, fillCol, shade, strokeInk, 5.2);
    // Punho do moletom quando vestido
    if (cuffCol) {
      const dx = end[0] - elbow[0], dy = end[1] - elbow[1];
      const ang = Math.atan2(dy, dx);
      g.save();
      g.translate(end[0] - Math.cos(ang) * 4, end[1] - Math.sin(ang) * 4);
      g.rotate(ang);
      D.rr(g, -6, -9.5, 9, 19, 4, cuffCol, strokeInk, 3.2);
      g.restore();
    }
    if (typeof handFn === 'function') handFn(end, elbow, pose);
    if (strain) {
      D.circle(g, end[0], end[1], 21 + Math.sin(t * 28) * 3, null, '#ffd23f', 3);
    }
  }

  // Cabeça V4 com turnaround 5 ângulos, cel-shading 2 tons, mandíbula deformável e cabelo Verlet limpo
  function drawV4HeadBase(g, opts) {
    const {
      skinColor, skinInk, turn, jawStretch, rimLight, rimSide, cinemaLight, outlineW = 7.5
    } = opts;
    const tAbs = Math.abs(turn);
    const backShift = -turn * 10;
    const rx = 66 - tAbs * 5.5;
    const ryBot = 62 + jawStretch;

    // Orelha traseira desaparece gradualmente em ângulo 3/4 / perfil
    if (turn > -0.58) {
      const sL = 1 - Math.max(0, turn) * 0.65;
      D.circle(g, -64 + turn * 12, -2, 12 * sL, skinColor, skinInk, 6.5);
    }
    if (turn < 0.58) {
      const sR = 1 - Math.max(0, -turn) * 0.65;
      D.circle(g, 64 + turn * 12, -2, 12 * sR, skinColor, skinInk, 6.5);
    }

    // Crânio + mandíbula deformável pela abertura da boca
    const traceCranium = () => {
      g.beginPath();
      g.moveTo(-rx + backShift * 0.25, -4);
      g.bezierCurveTo(-rx + backShift * 0.25, -46, -34, -70, 0, -70);
      g.bezierCurveTo(34, -70, rx + backShift * 0.25, -46, rx + backShift * 0.25, -4);
      g.bezierCurveTo(rx, 42 + jawStretch * 0.6, 30, ryBot, 0, ryBot);
      g.bezierCurveTo(-30, ryBot, -rx, 42 + jawStretch * 0.6, -rx + backShift * 0.25, -4);
      g.closePath();
    };

    g.save();
    traceCranium();
    g.fillStyle = skinColor;
    g.fill();

    // Iluminação direcional cinematográfica opt-in (crescente limpa na borda oposta + duplo rim highlight)
    if (cinemaLight) {
      const cDir = (cinemaLight.dir ?? 1) >= 0 ? 1 : -1;
      const cInt = M.clamp(cinemaLight.intensity ?? 1, 0, 1.5);
      const shCol = cinemaLight.shadowColor || '#1e1b4b';
      const rmCol = cinemaLight.rimColor || rimLight || '#fef08a';
      g.save();
      traceCranium();
      g.clip();
      // Crescente curva suave apenas na borda oposta à luz (nunca mancha o rosto)
      g.fillStyle = M.rgba(shCol, 0.16 * cInt);
      g.beginPath();
      g.rect(-rx - 20, -80, rx * 2 + 40, ryBot + 90);
      g.arc(cDir * 16, -8, rx - 4, 0, M.TAU, true);
      g.fill('evenodd');
      // Duplo recorte luminoso na borda iluminada
      g.strokeStyle = M.rgba(rmCol, 0.85 * Math.min(1, cInt));
      g.lineWidth = 6.0;
      g.lineCap = 'round';
      g.beginPath();
      if (cDir >= 0) g.arc(0, -4, rx - 5, -0.82, 0.88);
      else g.arc(0, -4, rx - 5, Math.PI - 0.88, Math.PI + 0.82);
      g.stroke();
      g.strokeStyle = M.rgba('#ffffff', 0.45 * Math.min(1, cInt));
      g.lineWidth = 2.4;
      g.stroke();
      g.restore();
    } else if (rimLight) {
      g.save();
      traceCranium();
      g.clip();
      g.strokeStyle = rimLight;
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      g.beginPath();
      if (rimSide >= 0) g.arc(0, -4, rx - 5, -0.75, 0.82);
      else g.arc(0, -4, rx - 5, Math.PI - 0.82, Math.PI + 0.75);
      g.stroke();
      g.restore();
    }

    traceCranium();
    g.strokeStyle = skinInk;
    g.lineWidth = outlineW;
    g.lineJoin = 'round';
    g.stroke();
    g.restore();
  }

  function drawV4HairVerlet(g, opts) {
    const {
      t, hairCol, hairInk, faceOffX, airborne, hairFollow, hairShock, tufts, freezeCrust, damageLevel, cinemaLight, outlineW = 7.5
    } = opts;
    const hs = M.clamp(hairShock || 0, 0, 1);
    const breeze0 = Math.sin(t * 2.8) * 0.08;
    const breeze1 = Math.sin(t * 3.2 + 0.9) * 0.09;
    const breeze2 = Math.cos(t * 2.9 + 1.7) * 0.09;
    const breeze3 = Math.sin(t * 2.6 + 2.4) * 0.08;
    const a0 = ((tufts && tufts[0]) || 0) + breeze0;
    const a1 = ((tufts && tufts[1]) || 0) + breeze1;
    const a2 = ((tufts && tufts[2]) || 0) + breeze2;
    const a3 = ((tufts && tufts[3]) || 0) + breeze3;
    const spk = hs * 26 + (damageLevel >= 2 ? (damageLevel - 1.5) * 4 : 0);

    g.save();
    g.translate(faceOffX * 0.28, -45 + (airborne ? -5 : 0));
    g.rotate(hairFollow + a1 * 0.18);
    g.translate(0, 45);

    g.fillStyle = hairCol;
    g.strokeStyle = hairInk;
    g.lineWidth = outlineW;
    g.lineJoin = 'round';

    const c0x = -78 + a0 * 22 - spk * 0.45, c0y = -52 - spk * 0.65;
    const c1x = -30 + a1 * 26 - spk * 0.25, c1y = -94 - spk * 0.95;
    const c2x = 18 + a2 * 26 + spk * 0.25,  c2y = -96 - spk * 0.95;
    const c3x = 66 + a3 * 22 + spk * 0.45,  c3y = -70 - spk * 0.65;

    g.beginPath();
    g.moveTo(-62, -16);
    g.bezierCurveTo(c0x, c0y, -52 + a0 * 10, -72 - spk * 0.4, -36, -56);
    g.bezierCurveTo(c1x, c1y, -4 + a1 * 12, -92 - spk * 0.5, 4, -62);
    g.bezierCurveTo(c2x, c2y, 48 + a2 * 10, -90 - spk * 0.5, 42, -56);
    g.bezierCurveTo(c3x, c3y, 80 + a3 * 12, -42 - spk * 0.3, 62, -14);
    g.bezierCurveTo(36, -38, -36, -38, -62, -16);
    g.closePath();
    g.fill();

    // Brilho cel-shaded elegante no topete + rim colorido quando cinemaLight ativo
    g.save();
    g.clip();
    const hairHi = cinemaLight && cinemaLight.rimColor
      ? M.rgba(cinemaLight.rimColor, 0.46)
      : 'rgba(129, 140, 248, 0.28)';
    g.strokeStyle = hairHi;
    g.lineWidth = cinemaLight ? 7.5 : 6;
    g.lineCap = 'round';
    g.beginPath();
    if (cinemaLight && (cinemaLight.dir ?? 1) < 0) {
      g.moveTo(-48, -46 - spk * 0.25);
      g.quadraticCurveTo(-18, -74 - spk * 0.45, 16, -62 - spk * 0.35);
    } else {
      g.moveTo(-26, -64 - spk * 0.35);
      g.quadraticCurveTo(6, -74 - spk * 0.45, 32, -56 - spk * 0.25);
    }
    g.stroke();
    g.restore();

    g.stroke();

    // Cristais de gelo limpos presos apenas nas pontas (sem bola cinza na testa)
    if (freezeCrust > 0.22) {
      g.save();
      g.globalAlpha = M.clamp(freezeCrust, 0, 1);
      [[-42, -64 - spk * 0.4, -0.3], [14, -76 - spk * 0.5, 0.2], [50, -52 - spk * 0.3, 0.45]].forEach(([fx, fy, rot]) => {
        g.save(); g.translate(fx, fy); g.rotate(rot);
        D.poly(g, [[-9, 4], [0, -14], [9, 4]], '#e0f2fe', '#38bdf8', 2.5);
        g.restore();
      });
      g.restore();
    }
    g.restore();
  }

  const RigV4 = {
    ACTIONS,
    blendArmPointPolar,
    drawTaperedSegment,
    computeV4ArmPose,
    solveLegsIK,
    drawV4Leg,
    drawV4Arm,
    drawV4HeadBase,
    drawV4HairVerlet
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RigV4;
  root.RigV4 = RigV4;
})(typeof globalThis !== 'undefined' ? globalThis : this);
