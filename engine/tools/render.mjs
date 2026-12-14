// render.mjs — HTML(seek) -> frames -> ffmpeg -> MP4 (+ áudio sintetizado e mixado em -14 LUFS)
//
//   node tools/render.mjs projects/meu-video              render normal (fps do filme, multi-worker paralelo)
//   node tools/render.mjs projects/meu-video --draft      rascunho rápido (meia resolução, 24fps, webp)
//   node tools/render.mjs projects/meu-video --final      final (60fps, 4 subframes de motion blur, CRF 16, png)
//   opções: --fps 60 --sub 4 --shutter 0.5 --scale 1 --crf 16 --preset medium --workers 6 --fmt png|webp --fast --from 3 --to 6 --no-audio --out arquivo.mp4
//   vários formatos: --q format=16:9 --tag 16x9   (o index.html lê ?format= e ajusta W/H)
import { parseArgs, num, resolveProject, launch, openFilm, grabFrame, ffmpegOk, fs, path, os, rel, runFFmpeg } from './lib.mjs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { finishAudio } from './audio.mjs';

const a = parseArgs(process.argv.slice(2));
const html = resolveProject(a._[0]);
const projDir = path.dirname(html), outDir = path.join(projDir, 'out');
fs.mkdirSync(outDir, { recursive: true });
if (!ffmpegOk()) { console.error('ffmpeg não encontrado no PATH. Instale: https://ffmpeg.org/download.html'); process.exit(1); }

const mode = a.f.draft ? 'draft' : a.f.final ? 'final' : 'normal';
const query = 'render=1' + (a.f.q && a.f.q !== true ? '&' + a.f.q : '');            // --q format=16:9  (o HTML lê com URLSearchParams)
const tag = a.f.tag && a.f.tag !== true ? '_' + a.f.tag : '';                       // --tag 16x9  -> silent_16x9.mp4 / final_16x9.mp4
const isWorker = a.f['worker-idx'] !== undefined;

const browser = await launch();
const { page, film, errors } = await openFilm(browser, html, query);
const D = {
  draft:  { scale: 0.5, fps: 24,            sub: 1, crf: 24, preset: 'veryfast', fmt: 'webp' },
  final:  { scale: 1,   fps: 60,            sub: 4, crf: 16, preset: 'slow',     fmt: 'png'  },
  normal: { scale: 1,   fps: film.fps || 30, sub: 1, crf: 18, preset: 'medium',   fmt: 'png'  }
}[mode];
const fps = num(a.f.fps, D.fps), sub = Math.max(1, Math.round(num(a.f.sub, D.sub))), scale = num(a.f.scale, D.scale), crf = num(a.f.crf, D.crf), shutter = num(a.f.shutter, 0.5);
const preset = (a.f.preset && a.f.preset !== true) ? String(a.f.preset) : D.preset;
const fmt = (a.f.fmt && a.f.fmt !== true) ? String(a.f.fmt).toLowerCase() : (a.f.fast ? 'webp' : D.fmt);
const demuxFmt = fmt === 'webp' ? 'webp_pipe' : fmt === 'jpeg' ? 'mjpeg' : 'image2pipe';
const t0 = num(a.f.from, 0), t1 = Math.min(film.dur, num(a.f.to, film.dur)), partial = a.f.from !== undefined || a.f.to !== undefined;
const W = Math.round(film.w * scale) & ~1, H = Math.round(film.h * scale) & ~1;
const outName = a.f.out && a.f.out !== true ? a.f.out : partial ? `part_${t0}-${t1}${tag}.mp4` : `silent${tag}.mp4`;
const silent = path.isAbsolute(outName) ? outName : path.join(outDir, outName);
const i0 = Math.round(num(a.f['frame-from'], Math.floor(t0 * fps)));
const i1 = Math.round(num(a.f['frame-to'], Math.ceil(t1 * fps)));
const total = Math.max(1, i1 - i0);
const defaultWorkers = Math.min(6, Math.max(1, Math.floor(os.cpus().length / 2)));
const workers = isWorker ? 1 : Math.max(1, Math.round(num(a.f.workers, (partial || total < fps * 4) ? 1 : defaultWorkers)));

if (!isWorker && workers > 1) {
  await browser.close();
  console.log(`▶ ${film.title}  ${film.w}x${film.h} → ${W}x${H}  ${fps}fps  sub=${sub}  fmt=${fmt}  workers=${workers}  ${t0.toFixed(2)}s..${t1.toFixed(2)}s  (${total} frames)  modo=${mode}`);
  const scriptSelf = fileURLToPath(import.meta.url);
  const startedAt = Date.now();
  const chunkPaths = [];
  const baseArgs = [scriptSelf, a._[0], '--fps', String(fps), '--sub', String(sub), '--shutter', String(shutter), '--scale', String(scale), '--crf', String(crf), '--preset', preset, '--fmt', fmt, '--no-audio'];
  if (mode !== 'normal') baseArgs.push('--' + mode);
  if (a.f.q && a.f.q !== true) baseArgs.push('--q', String(a.f.q));
  if (a.f.tag && a.f.tag !== true) baseArgs.push('--tag', String(a.f.tag));

  const workerProcs = [];
  const chunkProgress = new Array(workers).fill(0);
  for (let w = 0; w < workers; w++) {
    const c0 = i0 + Math.floor((total * w) / workers);
    const c1 = i0 + Math.floor((total * (w + 1)) / workers);
    if (c1 <= c0) continue;
    const chunkOut = path.join(outDir, `_chunk_${w}_${Date.now()}.mp4`);
    chunkPaths.push(chunkOut);
    workerProcs.push(new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [...baseArgs, '--worker-idx', String(w), '--frame-from', String(c0), '--frame-to', String(c1), '--out', chunkOut], { stdio: ['ignore', 'pipe', 'pipe'] });
      let errBuf = '';
      child.stdout.on('data', (buf) => {
        const lines = String(buf).split(/\r?\n/);
        for (const ln of lines) {
          const m = /^PROGRESS:(\d+)/.exec(ln.trim());
          if (m) {
            chunkProgress[w] = parseInt(m[1], 10);
            const done = chunkProgress.reduce((s, v) => s + v, 0);
            const el = Math.max(0.01, (Date.now() - startedAt) / 1000);
            const curFps = done / el;
            process.stdout.write(`\r  ${done}/${total} frames (${((done / total) * 100).toFixed(0)}%)   ${curFps.toFixed(1)} fps   ETA ${Math.max(0, (total - done) / curFps).toFixed(0)}s   `);
          }
        }
      });
      child.stderr.on('data', (d) => { errBuf += String(d); });
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Worker ${w} falhou (code ${code}):\n${errBuf}`));
      });
    }));
  }

  await Promise.all(workerProcs);
  process.stdout.write('\n');
  const listFile = path.join(outDir, `_chunks_${Date.now()}.txt`);
  fs.writeFileSync(listFile, chunkPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const cc = runFFmpeg(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', '-movflags', '+faststart', silent]);
  for (const p of chunkPaths) if (fs.existsSync(p)) fs.unlinkSync(p);
  if (fs.existsSync(listFile)) fs.unlinkSync(listFile);
  if (cc.status !== 0) throw new Error('concat dos workers falhou:\n' + cc.stderr);
  console.log(`✔ vídeo mudo (${((Date.now() - startedAt) / 1000).toFixed(1)}s):`, rel(silent));
} else {
  if (!isWorker) console.log(`▶ ${film.title}  ${film.w}x${film.h} → ${W}x${H}  ${fps}fps  sub=${sub}  fmt=${fmt}  ${t0}s..${t1.toFixed(2)}s  (${total} frames)  modo=${mode}`);
  const vf = sub > 1 ? ['-vf', `tmix=frames=${sub},select=eq(mod(n\\,${sub})\\,${sub - 1}),setpts=N/${fps}/TB`] : [];
  const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', demuxFmt, '-framerate', String(fps * sub), '-i', '-', ...vf, '-r', String(fps), '-video_track_timescale', '60000', '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((r, rej) => { ff.on('close', (code) => (code === 0 ? r() : rej(new Error('ffmpeg falhou: code ' + code)))); });
  const startedAt = Date.now();
  const reportStep = Math.max(1, Math.round(fps / 2));
  for (let i = i0; i < i1; i++) {
    for (let j = 0; j < sub; j++) {
      let t = i / fps + (sub > 1 ? ((j + 0.5) / sub - 0.5) * (shutter / fps) : 0);
      t = Math.min(film.dur - 1e-4, Math.max(0, t));
      const frameBuf = await grabFrame(page, t, scale, fmt, fmt === 'webp' ? 0.96 : 0.95);
      if (!ff.stdin.write(frameBuf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    const done = i - i0 + 1;
    if (done % reportStep === 0 || i === i1 - 1) {
      if (isWorker) {
        process.stdout.write(`PROGRESS:${done}\n`);
      } else {
        const el = Math.max(0.01, (Date.now() - startedAt) / 1000);
        process.stdout.write(`\r  ${(i / fps).toFixed(1)}s / ${t1.toFixed(1)}s   ${(done / el).toFixed(1)} fps   ETA ${Math.max(0, ((total - done) / (done / el))).toFixed(0)}s   `);
      }
    }
  }
  ff.stdin.end(); await ffDone; await browser.close();
  if (!isWorker) {
    process.stdout.write('\n');
    if (errors.length) console.warn('⚠ erros no navegador:\n  ' + [...new Set(errors)].join('\n  '));
    console.log('✔ vídeo mudo:', rel(silent));
  }
}

if (!isWorker && !partial && !a.f['no-audio']) {
  const fin = path.join(outDir, (mode === 'draft' ? 'draft' : 'final') + tag + '.mp4');
  await finishAudio(film, projDir, outDir, silent, fin);
  console.log('✔ final com áudio (-14 LUFS):', rel(fin));
}
