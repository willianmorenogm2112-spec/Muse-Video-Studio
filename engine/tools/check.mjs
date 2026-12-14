// check.mjs — portão de qualidade AUTOMÁTICO (rode antes de mostrar qualquer coisa ao usuário).
//
//   node tools/check.mjs <projeto>            todos os testes
//   node tools/check.mjs <projeto> --quick    sem o scan frame a frame
//   node tools/check.mjs <projeto> --json     saída em JSON
//
// Testes: 1) erros no navegador  2) APIs proibidas no código  3) determinismo (mesmo frame = mesmo hash)
//         4) quadros vazios / bordas pretas  5) saltos de frame NÃO planejados e quadro parado > 1s
//         6) cues de som dentro da duração  7) loudness do final.mp4 (alvo -14 LUFS)
import crypto from 'node:crypto';
import { parseArgs, resolveProject, launch, openFilm, grabPNG, runFFmpeg, fs, path, rel } from './lib.mjs';

const a = parseArgs(process.argv.slice(2));
const html = resolveProject(a._[0]);
const projDir = path.dirname(html);
const results = []; const add = (name, ok, detail = '') => { results.push({ name, ok, detail }); };

const browser = await launch();
const { page, film, errors } = await openFilm(browser, html, 'render=1' + (a.f.q && a.f.q !== true ? '&' + a.f.q : ''));

// 1) erros
add('sem erros no navegador', errors.length === 0, [...new Set(errors)].slice(0, 6).join(' | '));

// 2) APIs proibidas no código do projeto (não nos arquivos do motor)
{
  const src = [html, ...fs.readdirSync(projDir).filter((f) => /\.(js|html|css)$/.test(f)).map((f) => path.join(projDir, f))];
  let text = [...new Set(src)].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  text = text.replace(/MINI-MOTOR \(arquivo[\s\S]*?FIM DO MINI-MOTOR/g, '');   // o player do modo Lite usa rAF/performance de propósito
  const bans = [[/Math\.random\s*\(/, 'Math.random (use M.rng/M.hash)'], [/Date\.now\s*\(/, 'Date.now'], [/performance\.now\s*\(/, 'performance.now'], [/setTimeout\s*\(/, 'setTimeout'], [/setInterval\s*\(/, 'setInterval'], [/requestAnimationFrame\s*\(/, 'requestAnimationFrame'], [/transition\s*:/, 'CSS transition'], [/@keyframes|animation\s*:/, 'CSS animation'], [/new Date\s*\(/, 'new Date']];
  const isBundle = path.basename(projDir) === 'out';   // bundle.mjs embute o motor (que tem rAF/performance no player): não escaneia
  const hit = isBundle ? [] : bans.filter(([re]) => re.test(text)).map((b) => b[1]);
  add('sem APIs não-determinísticas', hit.length === 0, isBundle ? 'bundle: scan ignorado (rode no projeto de origem)' : hit.join(', '));
}

// 3) determinismo
{
  const ts = [0.37, film.dur * 0.5, Math.max(0, film.dur - 0.2)]; let bad = [];
  for (const t of ts) {
    const h1 = crypto.createHash('sha1').update(await grabPNG(page, t)).digest('hex');
    await grabPNG(page, (t + film.dur / 3) % film.dur);             // vai para outro tempo e volta
    const h2 = crypto.createHash('sha1').update(await grabPNG(page, t)).digest('hex');
    if (h1 !== h2) bad.push(t.toFixed(2) + 's');
  }
  add('determinismo (frame idêntico ao revisitar)', bad.length === 0, bad.length ? 'frames diferentes em ' + bad.join(', ') + ' — algo depende de estado/ordem' : '');
}

// 4) vazios e bordas
const stats = await page.evaluate(([dur]) => {
  const cv = document.getElementById('c'), s = document.createElement('canvas'); s.width = 96; s.height = Math.round(96 * cv.height / cv.width); const g = s.getContext('2d', { willReadFrequently: true });
  const out = []; for (let t = 0; t < dur; t += 0.25) {
    window.seek(t, 1); g.drawImage(cv, 0, 0, s.width, s.height); const d = g.getImageData(0, 0, s.width, s.height).data; let sum = 0, sq = 0, n = 0, edge = 0, en = 0;
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { const i = (y * s.width + x) * 4, l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += l; sq += l * l; n++; if (x < 2 || y < 2 || x >= s.width - 2 || y >= s.height - 2) { edge += l; en++; } }
    const m = sum / n; out.push({ t, mean: m, std: Math.sqrt(Math.max(0, sq / n - m * m)), edge: edge / en });
  } return out;
}, [film.dur]);
{
  const cutsAt = film.cuts || [];   // quadros uniformes colados num corte planejado (pico de wipe/flash) são aceitos
  const blank = stats.filter((s) => s.std < 2.5 && !cutsAt.some((c) => Math.abs(c - s.t) <= 0.3)).map((s) => s.t.toFixed(2));
  add('sem quadros vazios (variação mínima)', blank.length === 0, blank.length ? 'frames quase uniformes em: ' + blank.slice(0, 12).join(', ') + 's  (se for wipe/flash intencional, marque com Film.cut(t))' : '');
  const blackEdge = stats.filter((s) => s.edge < 6 && s.mean > 40).map((s) => s.t.toFixed(2));
  add('sem bordas pretas', blackEdge.length === 0, blackEdge.length ? 'borda preta com centro claro em: ' + blackEdge.slice(0, 10).join(', ') + 's' : '');
}

// 5) saltos e quadros parados
if (!a.f.quick) {
  const fps = film.fps || 30, N = Math.floor(film.dur * fps);
  const diffs = await page.evaluate(([N, fps]) => {
    const cv = document.getElementById('c'), s = document.createElement('canvas'); s.width = 64; s.height = Math.round(64 * cv.height / cv.width); const g = s.getContext('2d', { willReadFrequently: true });
    let prev = null; const out = [];
    for (let i = 0; i < N; i++) { window.seek(i / fps, 1); g.drawImage(cv, 0, 0, s.width, s.height); const d = g.getImageData(0, 0, s.width, s.height).data; if (prev) { let sum = 0, ch = 0; for (let k = 0; k < d.length; k += 4) { const dd = Math.abs(d[k] - prev[k]) + Math.abs(d[k + 1] - prev[k + 1]) + Math.abs(d[k + 2] - prev[k + 2]); sum += dd; if (dd > 24) ch++; } out.push([sum / (d.length / 4) / 765, ch / (d.length / 4)]); } else out.push([0, 0]); prev = d.slice(); }
    return out;
  }, [N, fps]);
  const jumps = []; for (let i = 1; i < diffs.length; i++) if (diffs[i][0] > 0.12) jumps.push(i / fps);
  const cutsT = film.cuts || []; const near = (t) => cutsT.some((c) => Math.abs(c - t) <= 3 / fps + 0.02) || (film.scenes || []).some((s) => Math.abs(s.to - t) <= 3 / fps + 0.02);
  // um corte pode durar 2-3 frames (wipe): agrupa saltos vizinhos
  const groups = []; jumps.forEach((t) => { const g = groups[groups.length - 1]; if (g && t - g.end < 0.15) g.end = t; else groups.push({ start: t, end: t }); });
  const unplanned = groups.filter((gp) => !near(gp.start) && !cutsT.some((c) => c >= gp.start - 0.2 && c <= gp.end + 0.2));
  add('sem saltos de frame não planejados', unplanned.length === 0, unplanned.length ? 'salto em ' + unplanned.map((x) => x.start.toFixed(2) + 's').slice(0, 10).join(', ') + ' — registre com Film.cut(t) se for corte intencional' : `${groups.length} corte(s)/wipe(s), todos planejados`);
  // quadro parado > 1s
  const dead = []; let run = 0; for (let i = 1; i < diffs.length; i++) { if (diffs[i][0] < 0.0004 && diffs[i][1] < 0.0015) { run++; if (run === Math.round(fps)) dead.push(((i - run) / fps).toFixed(2)); } else run = 0; }
  add('nenhum quadro parado por mais de 1s', dead.length === 0, dead.length ? 'parado a partir de: ' + dead.slice(0, 10).join(', ') + 's — adicione deriva de câmera/respiração' : '');
  // janela deslizante de 6s (Padrão V6: variação calmo vs pico >= 40%)
  if (diffs.length >= fps * 6) {
    const win = Math.round(fps * 6), step = Math.round(fps);
    const badWin = []; let winTotal = 0;
    for (let s0 = 0; s0 <= diffs.length - win; s0 += step) {
      winTotal++;
      const chunk = diffs.slice(s0, s0 + win).map((d) => d[0]).sort((x, y) => x - y);
      const calm = chunk[Math.floor(chunk.length * 0.1)] || 0;
      const peak = chunk[Math.floor(chunk.length * 0.9)] || 0;
      const varPct = peak > 1e-6 ? ((peak - calm) / peak) * 100 : 0;
      if (varPct < 40) badWin.push(`${(s0 / fps).toFixed(0)}-${((s0 + win) / fps).toFixed(0)}s (${varPct.toFixed(0)}%)`);
    }
    const v6Strict = Boolean(a.f.v6);
    add(
      'contraste janela deslizante 6s >= 40% (V6)',
      !v6Strict || badWin.length === 0,
      badWin.length ? `${badWin.length}/${winTotal} janelas planas: ${badWin.slice(0, 6).join(', ')}${v6Strict ? '' : ' (aviso — passe --v6 para bloquear)'}` : `${winTotal}/${winTotal} janelas aprovadas`
    );
  }
}

// 6) cues
{
  const out = (film.cues || []).filter((c) => c.t < 0 || c.t > film.dur).map((c) => c.type + '@' + c.t);
  add('cues de som dentro da duração', out.length === 0, out.join(', '));
  const hasTrack = !!(film.music || (Array.isArray(film.musicTracks) && film.musicTracks.length > 0) || film.voice);
  add('há trilha ou voz', hasTrack, hasTrack ? '' : 'sem Film.music(...) nem Film.voice(...)');
}

// 7) loudness (Broadcast V12: faixa -15.0 a -12.0 LUFS + verificação de balanço voz vs SFX quando disponíveis)
{
  const fin = ['final.mp4', 'draft.mp4'].map((f) => path.join(projDir, 'out', f)).find((f) => fs.existsSync(f));
  const readEbu = (fPath) => {
    const p = runFFmpeg(['-i', fPath, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
    const out = p.stderr || '';
    const mi = /Integrated loudness:[\s\S]*?I:\s+(-?\d+(\.\d+)?)\s+LUFS/.exec(out);
    const mp = /True peak:[\s\S]*?Peak:\s+(-?\d+(\.\d+)?)\s+dBFS/.exec(out);
    return { i: mi ? parseFloat(mi[1]) : undefined, tp: mp ? parseFloat(mp[1]) : undefined };
  };
  if (fin) {
    const { i: last, tp } = readEbu(fin);
    add('loudness integrado ≈ -13.5 LUFS (' + path.basename(fin) + ')', last !== undefined && last >= -15.5 && last <= -12.0, last !== undefined ? `${last.toFixed(1)} LUFS${tp !== undefined ? ` (TP ${tp.toFixed(1)} dB)` : ''}` : 'não medido');
    const vProc = path.join(projDir, 'out', 'audio', 'voice_proc.wav');
    const sProc = path.join(projDir, 'out', 'audio', 'sfx_proc.wav');
    if (fs.existsSync(vProc) && fs.existsSync(sProc)) {
      const vM = readEbu(vProc), sM = readEbu(sProc);
      const okBal = vM.i !== undefined && sM.i !== undefined && vM.i >= sM.i + 2.0 && (sM.tp === undefined || sM.tp <= -1.0);
      add('balanço broadcast voz > SFX sem clipping (V12)', okBal, `Voz ${vM.i?.toFixed(1)} LUFS vs SFX ${sM.i?.toFixed(1)} LUFS (TP ${sM.tp?.toFixed(1)} dB)`);
    }
    // V9 Audio Dip Check: detecta buracos sonoros > 10.5 dB abaixo da mediana ativa por >= 0.30s
    const tmpWav = path.join(projDir, 'out', '_check_audio_probe.wav');
    const dp = runFFmpeg(['-y', '-i', fin, '-ac', '1', '-ar', '16000', '-f', 'wav', tmpWav]);
    if (dp.status === 0 && fs.existsSync(tmpWav)) {
      const raw = fs.readFileSync(tmpWav);
      fs.rmSync(tmpWav, { force: true });
      const dataOff = raw.indexOf(Buffer.from('data'));
      const pcmOff = dataOff >= 0 ? dataOff + 8 : 44;
      const sr = 16000, hop = 1600; // 100 ms
      const bins = [];
      for (let off = pcmOff; off + hop * 2 <= raw.length; off += hop * 2) {
        let sq = 0;
        for (let k = 0; k < hop; k++) { const s = raw.readInt16LE(off + k * 2) / 32768; sq += s * s; }
        const db = 20 * Math.log10(Math.max(Math.sqrt(sq / hop), 1e-6));
        bins.push({ t: ((off - pcmOff) / 2) / sr, db });
      }
      const act = bins.map((b) => b.db).filter((d) => d > -45).sort((x, y) => x - y);
      const med = act.length ? act[Math.floor(act.length * 0.5)] : -60;
      const dips = [];
      let rs = null, md = 0;
      for (const b of bins) {
        if (b.t < 0.25 || b.t > film.dur - 0.25) continue;
        const drop = med - b.db;
        if (drop > 10.5) { if (rs === null) rs = b.t; md = Math.max(md, drop); }
        else if (rs !== null) { if (b.t - rs >= 0.30) dips.push(`${rs.toFixed(1)}s(-${md.toFixed(0)}dB)`); rs = null; md = 0; }
      }
      if (rs !== null && bins.length && bins[bins.length - 1].t - rs >= 0.30) dips.push(`${rs.toFixed(1)}s(-${md.toFixed(0)}dB)`);
      const v9Strict = Boolean(a.f.v9 || film.v9Viral);
      add('piso sonoro sem buracos > 10.5dB (V9)', !v9Strict || dips.length === 0, dips.length ? `${dips.length} buraco(s): ${dips.slice(0, 5).join(', ')}${v9Strict ? '' : ' (aviso — passe --v9 para bloquear)'}` : `mediana ${med.toFixed(1)} dB, 0 buracos`);
    }
  }
}
await browser.close();

if (a.f.json) console.log(JSON.stringify({ film: { w: film.w, h: film.h, dur: film.dur }, results }, null, 2));
else {
  console.log(`\nCHECK  ${film.title}  ${film.w}x${film.h}  ${film.dur}s\n`);
  for (const r of results) console.log((r.ok ? ' ✔ ' : ' ✘ ') + r.name + (r.detail ? '  →  ' + r.detail : ''));
  const bad = results.filter((r) => !r.ok); console.log('\n' + (bad.length ? `✘ ${bad.length} problema(s). Corrija e rode de novo.` : '✔ tudo certo.'));
  process.exitCode = bad.length ? 1 : 0;
}
