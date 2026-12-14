// qa_check.mjs — Validação determinística Studio V2 (Safe Zones, SUBTITLE_LANE, Lip-Sync Lock, Enum Ocular, Poluição & Fonética) + Folha de Contato Visual.
// Uso:
//   npm run qa:check -- projects/<nome>
//   node engine/tools/qa_check.mjs projects/<nome> [--times 0.1,1.2,2.8] [--no-images]

import crypto from 'node:crypto';
import { parseArgs, resolveProject, launch, openFilm, grabPNG, resolvePythonBin, PACK, ENGINE, fs, path, rel, spawnSync } from './lib.mjs';

const a = parseArgs(process.argv.slice(2));
if (!a._[0]) {
  console.error('Uso: node engine/tools/qa_check.mjs <projeto> [--times t1,t2,...] [--no-images]');
  process.exit(1);
}

const htmlPath = resolveProject(a._[0]);
const projDir = path.dirname(htmlPath);
const qaDir = path.join(projDir, 'out', 'qa');
fs.mkdirSync(qaDir, { recursive: true });

const failures = [];
const warnings = [];

// 1) Auditoria estática de poluição visual/narrativa
const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
const BANNED_PATTERNS = [
  { name: 'BS.env.gridFloor (piso quadriculado padrão proibido no V2)', re: /\bBS\.env\.gridFloor\b/ },
  { name: 'B.hookBanner (banner meta legado)', re: /\bB\.hookBanner\b/ },
  { name: 'TERMO DO CANAL (jargão proibido)', re: /TERMO\s+DO\s+CANAL/i },
  { name: 'LÓGICA TORTA (jargão proibido)', re: /L[ÓO]GICA\s+TORTA/i },
  { name: 'NÍVEL 1/2/3 (rótulo meta proibido)', re: /\bN[ÍI]VEL\s+[123]\b/ },
  { name: 'progressHud / stepper / depthLadder (painel SaaS legado)', re: /\bprogressHud\b|\bstepperHud\b|\bdepthLadder\b|\bchannelTermBadge\b/i },
  { name: 'CTA longo (Curta, comente e se inscreva)', re: /Curta,\s*comente\s*(?:e\s*)?se\s*inscreva/i },
];
for (const rule of BANNED_PATTERNS) {
  if (rule.re.test(htmlSrc)) {
    failures.push(`[POLLUTION] ${rule.name}`);
  }
}

// 2) Auditoria fonética pré-TTS
const scriptJsonPath = path.join(projDir, 'script.json');
const scriptTtsPath = path.join(projDir, 'script_tts.json');
const phonDictPy = path.join(ENGINE, 'tools', 'phonetic_dictionary.py');
let phoneticReport = { checked: false, status: 'skip' };

if (fs.existsSync(scriptJsonPath)) {
  if (!fs.existsSync(scriptTtsPath)) {
    failures.push(`[PHONETICS] script.json presente em ${rel(projDir)}, mas falta script_tts.json gerado por phonetic_dictionary.py.`);
    phoneticReport = { checked: true, status: 'fail', reason: 'missing_script_tts_json' };
  } else {
    try {
      const ttsObj = JSON.parse(fs.readFileSync(scriptTtsPath, 'utf8'));
      if (!ttsObj.phoneticsApplied) {
        failures.push('[PHONETICS] script_tts.json está sem phoneticsApplied: true.');
      }
      if (fs.existsSync(phonDictPy)) {
        const chk = spawnSync(resolvePythonBin(), [phonDictPy, '--check', scriptTtsPath], { encoding: 'utf8' });
        if (chk.status !== 0) {
          failures.push(`[PHONETICS] Tokens sem conversão fonética em script_tts.json: ${(chk.stdout || chk.stderr || '').trim()}`);
          phoneticReport = { checked: true, status: 'fail', stdout: (chk.stdout || '').trim() };
        } else {
          phoneticReport = { checked: true, status: 'pass', stdout: (chk.stdout || '').trim() };
        }
      } else {
        phoneticReport = { checked: true, status: ttsObj.phoneticsApplied ? 'pass' : 'fail' };
      }
    } catch (e) {
      failures.push(`[PHONETICS] Erro ao ler script_tts.json: ${e.message}`);
    }
  }
} else {
  const metaFiles = fs.readdirSync(projDir).filter((f) => f.endsWith('.phonetics.json'));
  if (metaFiles.length) {
    const meta = JSON.parse(fs.readFileSync(path.join(projDir, metaFiles[0]), 'utf8'));
    if (!meta.phoneticsApplied) failures.push(`[PHONETICS] ${metaFiles[0]} sem phoneticsApplied: true.`);
    if (Array.isArray(meta.unexpandedTokens) && meta.unexpandedTokens.length) {
      failures.push(`[PHONETICS] Tokens não convertidos em ${metaFiles[0]}: ${meta.unexpandedTokens.join(', ')}`);
    }
    phoneticReport = { checked: true, status: 'pass', file: metaFiles[0] };
  } else {
    warnings.push('[PHONETICS] Projeto sem script.json ou *.phonetics.json — ignorado.');
  }
}

// 3) Inspeção em runtime via Playwright (Safe Zones, SUBTITLE_LANE, Lip-Sync Lock, Eye Enum, PostProcess)
const browser = await launch();
const frameSamples = [];
const tileBuffers = [];

try {
  const { page, film, errors } = await openFilm(browser, htmlPath);
  if (errors.length) {
    failures.push(...errors.map((e) => `[RUNTIME_ERR] ${e}`));
  }

  let sampleTimes = [];
  if (a.f.times && a.f.times !== true) {
    sampleTimes = String(a.f.times).split(',').map((s) => parseFloat(s.trim())).filter((n) => !isNaN(n) && n >= 0 && n < film.dur);
  } else {
    const N = 9;
    for (let i = 0; i < N; i++) {
      const frac = i === 0 ? 0.02 : (i === N - 1 ? 0.96 : i / (N - 1));
      sampleTimes.push(Math.max(0.02, Math.min(film.dur - 0.08, +(frac * film.dur).toFixed(3))));
    }
    for (const c of (film.cuts || [])) {
      const tc = Math.min(film.dur - 0.1, c + 0.18);
      if (tc > 0.05 && tc < film.dur - 0.05) sampleTimes.push(+tc.toFixed(3));
    }
    sampleTimes = Array.from(new Set(sampleTimes.map((x) => +x.toFixed(2)))).sort((x, y) => x - y);
  }

  // Escolhe 6 instantes representativos para a folha visual qa_safezones_contact.png
  const visualIndices = [];
  if (sampleTimes.length <= 6) {
    for (let i = 0; i < sampleTimes.length; i++) visualIndices.push(i);
  } else {
    for (let k = 0; k < 6; k++) {
      visualIndices.push(Math.round((k * (sampleTimes.length - 1)) / 5));
    }
  }
  const visualSet = new Set(visualIndices);

  const v4Strict = Boolean(a.f.v4 || film.v4Ultra);
  const v9Strict = Boolean(a.f.v9 || film.v9Viral);
  const rigManifest = await page.evaluate(() => (window.B && window.B.RIG_MANIFEST) ? {
    actions: window.B.RIG_MANIFEST.actions || [],
    props: window.B.RIG_MANIFEST.props || [],
    caretas: window.B.RIG_MANIFEST.caretas || [],
    moonCaretas: window.B.RIG_MANIFEST.moonCaretas || []
  } : null);
  const v4HudHistory = [];
  const v4CaptionHistory = [];

  for (let idx = 0; idx < sampleTimes.length; idx++) {
    const t = sampleTimes[idx];
    const tel = await page.evaluate((tt) => {
      window.seek(tt, 1);
      return window.__QA_TELEMETRY__ ? JSON.parse(JSON.stringify(window.__QA_TELEMETRY__)) : null;
    }, t);

    const frameIssues = [];
    if (!tel) {
      frameIssues.push('telemetry_ausente');
    } else {
      if (!tel.v2) frameIssues.push('studioV2_nao_ativado');
      if (tel.v2 && !tel.postProcess) frameIssues.push('PostProcessOverlay_ausente');
      if (Array.isArray(tel.violations) && tel.violations.length) {
        frameIssues.push(...tel.violations);
      }
      for (const act of (tel.actors || [])) {
        if (act.activeSpeaker !== null && act.activeSpeaker !== undefined && act.id !== act.activeSpeaker && act.mouthOpen > 0.001) {
          frameIssues.push(`lipsync_vazando(${act.id} open=${act.mouthOpen} active=${act.activeSpeaker})`);
        }
        if (act.eyeViolating) {
          frameIssues.push(`eye_proibido_em_crise(${act.id}:${act.requestedEye}/${act.mood})`);
        }
      }
      if (v4Strict && rigManifest) {
        for (const rc of (tel.rigCalls || [])) {
          if (rc.action && !rigManifest.actions.includes(rc.action)) {
            frameIssues.push(`STRICT_RIG_ACTION_INVALID(${rc.actorId}:${rc.action})`);
          }
          if (rc.prop && !rigManifest.props.includes(rc.prop)) {
            frameIssues.push(`STRICT_RIG_PROP_INVALID(${rc.actorId}:${rc.prop})`);
          }
          if (rc.careta && !rigManifest.caretas.includes(rc.careta)) {
            frameIssues.push(`STRICT_RIG_CARETA_INVALID(${rc.actorId}:${rc.careta})`);
          }
        }
      }
      if (v4Strict) {
        for (const hd of (tel.huds || [])) v4HudHistory.push({ t, timeLabel: hd.timeLabel, metricLabel: hd.metricLabel });
        for (const cp of (tel.captions || [])) v4CaptionHistory.push({ t, text: cp.text });
      }
    }

    if (frameIssues.length) {
      failures.push(`[t=${t.toFixed(2)}s] ${frameIssues.join(' ; ')}`);
    }

    frameSamples.push({
      t,
      activeSpeaker: tel ? tel.activeSpeaker : null,
      actorCount: tel ? (tel.actors || []).length : 0,
      elementCount: tel ? (tel.elements || []).length : 0,
      captionCount: tel ? (tel.captions || []).length : 0,
      postProcess: tel ? !!tel.postProcess : false,
      issues: frameIssues,
    });

    if (!a.f['no-images'] && visualSet.has(idx)) {
      const buf = await grabPNG(page, t, 1);
      tileBuffers.push({
        t,
        b64: buf.toString('base64'),
        telemetry: tel,
        issues: frameIssues,
      });
    }
  }

  // V9 Viral Metrics & Gates (Frame 0 Face Ratio, Close-up Share, Stimulus Density / 10s)
  const v9Metrics = await page.evaluate((dur) => {
    const faceRatioAt = (tel) => {
      if (!tel || !tel.h) return 0;
      let mx = 0;
      for (const act of (tel.actors || [])) {
        const box = act.focusScreenBox || act.screenBox;
        if (box && box.h) {
          const r = act.focusScreenBox ? (box.h / tel.h) : ((box.h * 0.45) / tel.h);
          if (r > mx) mx = r;
        }
      }
      return mx;
    };
    window.seek(0, 1);
    const f0Tel = window.__QA_TELEMETRY__ ? JSON.parse(JSON.stringify(window.__QA_TELEMETRY__)) : null;
    const frame0FaceRatio = +faceRatioAt(f0Tel).toFixed(3);

    const step = 0.5;
    let total = 0, closeCnt = 0, stim = 0;
    let prevSig = '';
    for (let tt = 0; tt <= dur; tt += step) {
      window.seek(Math.min(dur - 0.02, tt), 1);
      const tel = window.__QA_TELEMETRY__;
      if (!tel) continue;
      total++;
      if (faceRatioAt(tel) >= 0.20) closeCnt++;
      const rigSig = (tel.rigCalls || []).map((r) => `${r.actorId}:${r.action}:${r.prop || ''}:${r.careta || ''}:${r.mood || ''}`).join('|');
      const elSig = (tel.elements || []).map((e) => e.kind).join(',');
      const sig = `${tel.activeSpeaker || ''};${rigSig};${elSig}`;
      if (prevSig && sig !== prevSig) stim++;
      prevSig = sig;
    }
    const cutsCnt = (window.FILM && Array.isArray(window.FILM.cuts)) ? window.FILM.cuts.length : 0;
    const totalStim = stim + Math.round(cutsCnt * 0.5);
    const stim10s = dur > 0 ? +((totalStim / dur) * 10).toFixed(2) : 0;
    const closeupShare = total > 0 ? +(closeCnt / total).toFixed(3) : 0;
    return { frame0FaceRatio, closeupShare, stimulusRate10s: stim10s, cutsCount: cutsCnt, stateTransitions: stim };
  }, film.dur);

  if (v9Strict) {
    if (v9Metrics.frame0FaceRatio < 0.30) {
      failures.push(`[V9_FRAME0_FACE] Rosto no quadro 0 ocupa ${(v9Metrics.frame0FaceRatio * 100).toFixed(1)}% (< 30% mínimo; use preset 'hookFace').`);
    }
    if (v9Metrics.closeupShare < 0.25) {
      failures.push(`[V9_CLOSEUP_SHARE] Close no rosto em ${(v9Metrics.closeupShare * 100).toFixed(1)}% do vídeo (< 25% mínimo).`);
    }
    if (v9Metrics.stimulusRate10s < 9.0) {
      failures.push(`[V9_STIMULUS_RATE] Densidade visual ${v9Metrics.stimulusRate10s}/10s (< 9.0/10s mínimo).`);
    }
  }

  // V4 Blocking Gates (Pilar 12): Voice Tail & Pause, Semantic Captions, Live HUD & WebGL2 Multi-Worker Determinism
  if (v4Strict) {
    // 1) Voice Tail & Pause Gate
    const voiceDiag = await page.evaluate(() => {
      const w = window.WORDS || [];
      if (!w.length) return { count: 0, gaps: [], tailGap: 0, tailRaw: '' };
      const gaps = [];
      for (let i = 0; i < w.length - 1; i++) {
        const g = w[i + 1].start - w[i].end;
        if (g > 0.48) gaps.push({ at: +w[i].end.toFixed(2), dur: +g.toFixed(2), after: w[i].raw, before: w[i + 1].raw });
      }
      const last = w[w.length - 1];
      return {
        count: w.length,
        gaps,
        tailGap: +(window.FILM.dur - last.end).toFixed(2),
        tailRaw: String(last.raw || '')
      };
    });
    if (voiceDiag.gaps.length) {
      failures.push(`[V4_VOICE_PAUSE] ${voiceDiag.gaps.length} buraco(s) > 0.48s no áudio: ${voiceDiag.gaps.map((g) => `${g.at}s(+${g.dur}s)`).join(', ')}`);
    }
    if (voiceDiag.count > 0 && /[.…]{3}$/.test(voiceDiag.tailRaw) && !/loopComplete\s*:\s*true/i.test(htmlSrc)) {
      failures.push(`[V4_VOICE_TAIL] Última palavra cortada em reticências ("${voiceDiag.tailRaw}") sem ponte sintática completa.`);
    }

    // 2) Semantic Caption Gate
    const CAP_STOP_TAIL = /^(de|da|do|dos|das|no|na|nos|nas|em|para|pra|com|e|o|a|os|as|que|se|um|uma|ao|à|por|pro)$/i;
    for (const c of v4CaptionHistory) {
      const txt = String(c.text || '').trim();
      if (/\S+[.!?]\s+\S+/.test(txt)) {
        failures.push(`[V4_CAPTION_SENTENCE_MIX @ ${c.t.toFixed(2)}s] Bloco mistura sentenças diferentes: "${txt}"`);
        break;
      }
      const parts = txt.split(/\s+/).filter(Boolean);
      const lastRaw = parts[parts.length - 1] || '';
      const lastTok = lastRaw.toLowerCase().replace(/[^a-zà-ÿ0-9]/g, '');
      const isSentenceVerbPara = /^para[.!?…]+$/i.test(lastRaw);
      if (parts.length >= 2 && CAP_STOP_TAIL.test(lastTok) && !isSentenceVerbPara) {
        failures.push(`[V4_CAPTION_ORPHAN_PREPOSITION @ ${c.t.toFixed(2)}s] Termina em preposição/artigo solto: "${txt}"`);
        break;
      }
    }

    // 3) Live HUD Gate (não congelar mesmo string numérica por > 1.5s)
    const hudSpanByVal = new Map();
    for (const h of v4HudHistory) {
      const k = `${h.timeLabel}|${h.metricLabel}`;
      if (!/[0-9]/.test(k)) continue;
      if (!hudSpanByVal.has(k)) hudSpanByVal.set(k, { minT: h.t, maxT: h.t });
      else {
        const s = hudSpanByVal.get(k);
        s.minT = Math.min(s.minT, h.t);
        s.maxT = Math.max(s.maxT, h.t);
      }
    }
    for (const [k, sp] of hudSpanByVal.entries()) {
      if (sp.maxT - sp.minT > 1.55) {
        failures.push(`[V4_LIVE_HUD_FROZEN] chronoHud congelado em "${k}" durante ${(sp.maxT - sp.minT).toFixed(2)}s (>1.55s).`);
        break;
      }
    }

    // 4) WebGL2 / Multi-Worker Determinism Gate (browser instance #1 vs #2)
    const glProbe = await page.evaluate(() => ({
      hasStage3D: !!window.Stage3D,
      stage3DOk: window.Stage3D ? window.Stage3D.isSupported() : false,
      hasPostFX: !!window.PostFXGL,
      postFXOk: window.PostFXGL ? window.PostFXGL.isSupported() : false
    }));
    if (!glProbe.hasStage3D || !glProbe.stage3DOk || !glProbe.hasPostFX || !glProbe.postFXOk) {
      failures.push(`[V4_WEBGL2_MISSING] Stage3D/PostFXGL indisponível no contexto Chromium: ${JSON.stringify(glProbe)}`);
    } else {
      const tTest = Math.min(film.dur * 0.45, Math.max(0.25, film.dur - 0.5));
      const hW1 = crypto.createHash('sha1').update(await grabPNG(page, tTest, 1)).digest('hex');
      const browser2 = await launch();
      try {
        const { page: p2 } = await openFilm(browser2, htmlPath);
        const hW2 = crypto.createHash('sha1').update(await grabPNG(p2, tTest, 1)).digest('hex');
        if (hW1 !== hW2) {
          failures.push(`[V4_MULTIWORKER_NONDETERMINISTIC @ ${tTest.toFixed(2)}s] Worker1(${hW1.slice(0, 8)}) != Worker2(${hW2.slice(0, 8)})`);
        }
      } finally {
        await browser2.close();
      }
    }
  }

  // 4) Monta folha de contato visual qa_safezones_contact.png (2x3) com guias Safe Zone + SUBTITLE_LANE + BBoxes (suporta 9:16 e 16:9)
  if (!a.f['no-images'] && tileBuffers.length) {
    const isWideFilm = film.w > film.h;
    const sheetW = isWideFilm ? 1920 : 1080;
    const sheetH = isWideFilm ? 1620 : 2880;
    const stitchPage = await browser.newPage({ viewport: { width: sheetW, height: sheetH }, deviceScaleFactor: 1 });
    await stitchPage.setContent(`<!doctype html><html><body style="margin:0;background:#050712"><canvas id="out" width="${sheetW}" height="${sheetH}"></canvas></body></html>`);
    const outB64 = await stitchPage.evaluate(async ({ tiles, filmW, filmH }) => {
      const c = document.getElementById('out');
      const isWide = filmW > filmH;
      const cols = 2;
      const rows = Math.max(1, Math.ceil(tiles.length / cols));
      const sc = 0.5;
      const tw = Math.round(filmW * sc);
      const th = Math.round(filmH * sc);
      c.width = cols * tw;
      c.height = rows * th;
      const g = c.getContext('2d');
      g.fillStyle = '#050712';
      g.fillRect(0, 0, c.width, c.height);

      const safeL = isWide ? 84 : 60;
      const safeR = isWide ? (filmW - 84) : 890;
      const safeT = isWide ? 64 : 220;
      const safeB = isWide ? (filmH - 136) : 1540;
      const subL = isWide ? 160 : 60;
      const subW = isWide ? 1500 : 830;
      const subT = isWide ? 948 : 1320;
      const subH = isWide ? 96 : 140;

      for (let i = 0; i < tiles.length; i++) {
        const tl = tiles[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const ox = col * tw;
        const oy = row * th;

        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/png;base64,' + tl.b64; });
        g.save();
        g.translate(ox, oy);
        g.drawImage(img, 0, 0, tw, th);

        // Áreas proibidas (9:16 Shorts UI ou 16:9 Widescreen + Relógio do Player YouTube)
        g.fillStyle = 'rgba(239, 68, 68, 0.18)';
        g.fillRect(0, 0, tw, safeT * sc);
        g.fillRect(0, safeB * sc, tw, (filmH - safeB) * sc);
        g.fillRect(0, safeT * sc, safeL * sc, (safeB - safeT) * sc);
        g.fillRect(safeR * sc, safeT * sc, (filmW - safeR) * sc, (safeB - safeT) * sc);
        if (isWide) {
          g.fillStyle = 'rgba(239, 68, 68, 0.28)';
          g.fillRect(filmW * 0.875 * sc, filmH * 0.85 * sc, filmW * 0.125 * sc, filmH * 0.15 * sc);
        }

        // SAFE_RECT magenta
        g.strokeStyle = '#f472b6';
        g.lineWidth = 2;
        g.setLineDash([7, 5]);
        g.strokeRect(safeL * sc, safeT * sc, (safeR - safeL) * sc, (safeB - safeT) * sc);

        // SUBTITLE_LANE ciano
        g.fillStyle = 'rgba(34, 211, 238, 0.13)';
        g.fillRect(subL * sc, subT * sc, subW * sc, subH * sc);
        g.strokeStyle = '#22d3ee';
        g.strokeRect(subL * sc, subT * sc, subW * sc, subH * sc);
        g.setLineDash([]);
        g.fillStyle = '#67e8f9';
        g.font = 'bold 11px sans-serif';
        g.fillText(`SUBTITLE_LANE (y:${subT}..${subT + subH})`, (subL + 8) * sc, (subT + 18) * sc);

        const tel = tl.telemetry || {};
        const ok = tl.issues.length === 0;

        // Desenha BBoxes reais em tela (focusScreenBox || screenBox)
        const drawBox = (box, label, color) => {
          if (!box) return;
          g.save();
          g.strokeStyle = color;
          g.lineWidth = 2;
          g.strokeRect(box.x * sc, box.y * sc, box.w * sc, box.h * sc);
          if (label) {
            g.fillStyle = color;
            g.font = 'bold 10px sans-serif';
            g.fillText(label, box.x * sc + 3, Math.max(12, box.y * sc - 4));
          }
          g.restore();
        };

        for (const act of (tel.actors || [])) {
          const useFocus = act.screenBox && act.focusScreenBox && (act.screenBox.zoom >= 1.26 || (isWide && act.screenBox.h > (safeB - safeT) * 0.85));
          const box = useFocus ? act.focusScreenBox : (act.screenBox || act.bbox);
          const colA = (tl.issues.some((s) => s.includes(act.id))) ? '#ef4444' : '#22c55e';
          const dmgLbl = act.damageLevel ? ` dmg=${act.damageLevel}` : '';
          drawBox(box, `${act.id} [${act.viseme || (act.mouthOpen > 0 ? 'open' : 'closed')}]${dmgLbl}`, colA);
        }
        for (const el of (tel.elements || [])) {
          const colE = (tl.issues.some((s) => s.includes(el.kind))) ? '#ef4444' : '#eab308';
          drawBox(el.screenBox || el.bbox, el.kind, colE);
        }
        for (const cap of (tel.captions || [])) {
          drawBox(cap.bbox, `cap(${cap.wordCount}w)`, '#38bdf8');
        }

        // Tag de estado no topo da célula
        g.fillStyle = ok ? 'rgba(6, 78, 59, 0.88)' : 'rgba(127, 29, 29, 0.92)';
        g.fillRect(8, 8, tw - 16, 28);
        g.fillStyle = '#ffffff';
        g.font = 'bold 13px sans-serif';
        g.fillText(`t=${tl.t.toFixed(2)}s | sp=${tel.activeSpeaker || '-'} | ${ok ? 'PASS' : 'FAIL: ' + tl.issues[0]}`, 16, 27);

        g.strokeStyle = '#334155';
        g.lineWidth = 2;
        g.strokeRect(0, 0, tw, th);
        g.restore();
      }
      const url = c.toDataURL('image/png');
      return url.slice(url.indexOf(',') + 1);
    }, { tiles: tileBuffers, filmW: film.w, filmH: film.h });
    await stitchPage.close();
    const contactPath = path.join(qaDir, 'qa_safezones_contact.png');
    fs.writeFileSync(contactPath, Buffer.from(outB64, 'base64'));
  }

  const report = {
    project: rel(projDir),
    ok: failures.length === 0,
    title: film.title,
    dur: film.dur,
    studioV2: !!film.studioV2,
    v9Viral: !!film.v9Viral,
    v9: v9Metrics,
    phonetics: phoneticReport,
    warnings,
    failures,
    samples: frameSamples,
    contactSheet: tileBuffers.length ? rel(path.join(qaDir, 'qa_safezones_contact.png')) : null,
  };
  fs.writeFileSync(path.join(qaDir, 'qa_report.json'), JSON.stringify(report, null, 2) + '\n');

  console.log(`\n=== Studio V2 QA Check: ${report.project} ===`);
  console.log(`  Duração: ${film.dur.toFixed(2)}s | StudioV2: ${film.studioV2} | Fonética: ${phoneticReport.status}`);
  console.log(`  V9 Métricas: Frame0 rosto=${(v9Metrics.frame0FaceRatio * 100).toFixed(1)}% | Close-up=${(v9Metrics.closeupShare * 100).toFixed(1)}% | Estímulos=${v9Metrics.stimulusRate10s}/10s`);
  if (report.contactSheet) console.log(`  Folha Safe Zones: ${report.contactSheet}`);
  for (const w of warnings) console.warn(`  WARN: ${w}`);
  if (failures.length) {
    console.error(`  FAIL (${failures.length} erro(s)):`);
    for (const f of failures) console.error(`   - ${f}`);
    process.exitCode = 1;
  } else {
    console.log(`  PASS (${frameSamples.length} quadros verificados sem violações de Safe Zone, SUBTITLE_LANE, lip-sync ou enum ocular)`);
  }
} finally {
  await browser.close();
}
