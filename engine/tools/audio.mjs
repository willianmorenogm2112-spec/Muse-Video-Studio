// audio.mjs — Motor de Áudio Broadcast V12 (Voice Bus -13.5 LUFS, Music Bus sem duplo ganho, SFX Híbrido Foley + Limiter, Master -13.2 LUFS).
//   node tools/audio.mjs projects/meu-video            (refaz só o áudio a partir de out/silent.mp4)
import { parseArgs, resolveProject, openFilm, launch, require, fs, path, runFFmpeg, rel, num } from './lib.mjs';
import { fileURLToPath } from 'node:url';

const Synth = require('../runtime/synth.js');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FOLEY_DIR = path.resolve(__dirname, '../assets/sfx');
const FOLEY_MAP = {
  boom: 'boom.wav',
  bubble_pop: 'bubble_pop.wav',
  can_open: 'can_open.wav',
  click: 'click.wav',
  count_tick: 'count_tick.wav',
  ding: 'ding.wav',
  ecg_beep: 'ecg_beep.wav',
  fizz: 'fizz.wav',
  glitch: 'glitch.wav',
  gulp: 'gulp.wav',
  plug_snap: 'plug_snap.wav',
  pop: 'pop.wav',
  power_down: 'power_down.wav',
  riser: 'riser.wav',
  smear_zip: 'smear_zip.wav',
  sparkle: 'shimmer.wav',
  stamp: 'stamp.wav',
  swish: 'swoosh.wav',
  tick: 'tick.wav',
  key: 'type.wav',
  whoosh: 'whoosh.wav',
  zoom_tunnel: 'zoom_tunnel.wav',
  // SFX Comédia & Mitos V8
  vine_boom: 'vine_boom.wav',
  cartoon_boing: 'cartoon_boing.wav',
  slide_whistle_up: 'slide_whistle_up.wav',
  slide_whistle_down: 'slide_whistle_down.wav',
  bite_squish: 'bite_squish.wav',
  stomach_gurgle: 'stomach_gurgle.wav',
  slap_thwack: 'slap_thwack.wav',
  sad_trombone: 'sad_trombone.wav',
  milk_pour: 'milk_pour.wav',
  record_stop: 'record_stop.wav',
  gasp_shock: 'gasp_shock.wav',
  chinelo_fly: 'chinelo_fly.wav',
  brass_sting: 'brass_sting.wav',
  ding_idea: 'ding_idea.wav',
  cartoon_slip: 'cartoon_slip.wav',
  sweat_drip: 'sweat_drip.wav',
  chomp: 'chomp.wav',
};

function readWavResampled(filePath, targetSr = 44100) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return null;
  let off = 12, ch = 1, sr = targetSr, bits = 16, dataOff = -1, dataLen = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') {
      ch = buf.readUInt16LE(off + 10);
      sr = buf.readUInt32LE(off + 12);
      bits = buf.readUInt16LE(off + 22);
    } else if (id === 'data') {
      dataOff = off + 8;
      dataLen = Math.min(sz, buf.length - dataOff);
      break;
    }
    off += 8 + sz + (sz & 1);
  }
  if (dataOff < 0 || bits !== 16 || ch < 1) return null;
  const nFrames = Math.floor(dataLen / (2 * ch));
  const rawL = new Float32Array(nFrames), rawR = new Float32Array(nFrames);
  for (let i = 0; i < nFrames; i++) {
    const p = dataOff + i * 2 * ch;
    const l = buf.readInt16LE(p) / 32768;
    const r = ch > 1 ? buf.readInt16LE(p + 2) / 32768 : l;
    rawL[i] = l; rawR[i] = r;
  }
  if (sr === targetSr) return { L: rawL, R: rawR };
  const nOut = Math.max(1, Math.round(nFrames * targetSr / sr));
  const L = new Float32Array(nOut), R = new Float32Array(nOut);
  const ratio = nFrames / nOut;
  for (let i = 0; i < nOut; i++) {
    const srcPos = i * ratio;
    const i0 = Math.min(nFrames - 1, Math.floor(srcPos));
    const i1 = Math.min(nFrames - 1, i0 + 1);
    const f = srcPos - i0;
    L[i] = rawL[i0] + (rawL[i1] - rawL[i0]) * f;
    R[i] = rawR[i0] + (rawR[i1] - rawR[i0]) * f;
  }
  return { L, R };
}

export function buildStems(film, outDir, sr = 44100, projDir = null) {
  fs.mkdirSync(outDir, { recursive: true });
  // Renderiza música a ganho unitário (1.0) para eliminar o antigo bug de ganho duplicado; o balanço final é feito em LUFS no mixAndMux.
  const musicSpec = film.music ? Object.assign({}, film.music, { gain: 1 }) : null;
  const cues = film.cues || [];
  const foleyCache = {};
  const synthCues = [];
  const foleyCues = [];
  for (const c of cues) {
    const mapped = FOLEY_MAP[c.type];
    const fPath = mapped ? path.join(FOLEY_DIR, mapped) : null;
    if (fPath && fs.existsSync(fPath) && !c.synthOnly) {
      foleyCues.push({ c, fPath });
      // Para riser/boom/thunder mantemos camada sutil de synth (25%) para subgrave cinematográfico
      if (c.type === 'boom' || c.type === 'riser') synthCues.push(Object.assign({}, c, { gain: (c.gain == null ? 1 : c.gain) * 0.25 }));
    } else {
      synthCues.push(c);
    }
  }

  const r = Synth.render({ dur: film.dur, cues: synthCues, music: musicSpec, foleyLoops: film.foleyLoops, bpm: film.bpm }, sr);
  const cut = r.sfx.L.length;

  // Suporte V15 a faixas musicais pontuais (Lyria/WAV/MP3 externos ou segmentos Synth por janela [start, end])
  if (Array.isArray(film.musicTracks) && film.musicTracks.length) {
    r.music.L.fill(0);
    r.music.R.fill(0);
    for (const tr of film.musicTracks) {
      const t0 = Math.max(0, Number(tr.start || 0));
      const t1 = Math.min(film.dur, tr.end != null ? Number(tr.end) : film.dur);
      if (t1 <= t0 + 0.05) continue;
      const segDur = t1 - t0;
      const fi = Math.max(0.02, Number(tr.fadeIn ?? 0.6));
      const fo = Math.max(0.02, Number(tr.fadeOut ?? 0.8));
      const trGain = tr.gain == null ? 1.0 : Number(tr.gain);

      let srcWav = null;
      if (tr.file && projDir) {
        const fAbs = path.resolve(projDir, tr.file);
        if (fs.existsSync(fAbs)) {
          const tmpW = path.join(outDir, `_track_${path.basename(fAbs, path.extname(fAbs))}.wav`);
          runFFmpeg(['-i', fAbs, '-ac', '2', '-ar', String(sr), '-c:a', 'pcm_s16le', tmpW]);
          srcWav = readWavResampled(tmpW, sr);
          fs.rmSync(tmpW, { force: true });
        }
      }
      if (!srcWav) {
        const sub = Synth.render({
          dur: segDur,
          cues: [],
          music: {
            bpm: tr.bpm || (film.music && film.music.bpm) || 120,
            bars: Math.max(1, Math.ceil(segDur / ((60 / (tr.bpm || 120)) * 4))),
            style: tr.style || 'chill',
            root: tr.root || 'E',
            scale: tr.scale || 'minor',
            gain: 1,
            fadeOut: 0.05
          }
        }, sr);
        srcWav = sub.music;
      }

      const startIdx = Math.floor(t0 * sr);
      const endIdx = Math.min(cut, Math.floor(t1 * sr));
      const nSeg = endIdx - startIdx;
      for (let i = 0; i < nSeg; i++) {
        const sIdx = i % srcWav.L.length; // loop suave caso o stem Lyria seja mais curto que a janela
        const dt = i / sr;
        const envIn = dt < fi ? dt / fi : 1;
        const envOut = (segDur - dt) < fo ? Math.max(0, (segDur - dt) / fo) : 1;
        const env = envIn * envOut * trGain;
        r.music.L[startIdx + i] += srcWav.L[sIdx] * env;
        r.music.R[startIdx + i] += srcWav.R[sIdx] * env;
      }
    }
  }
  for (const { c, fPath } of foleyCues) {
    const wav = foleyCache[fPath] || (foleyCache[fPath] = readWavResampled(fPath, sr));
    if (!wav) continue;
    const gBase = (c.gain == null ? 1 : c.gain) * (Synth.gains[c.type] == null ? 0.65 : Synth.gains[c.type]) * 0.85;
    const pan = c.pan || 0;
    const pitch = Math.max(0.35, Math.min(2.8, Number(c.pitch || c.rate || 1)));
    const gl = Math.cos((pan + 1) * Math.PI / 4) * 1.4142;
    const gr = Math.sin((pan + 1) * Math.PI / 4) * 1.4142;
    const at = Math.floor(c.t * sr);
    if (Math.abs(pitch - 1) < 0.01) {
      for (let i = 0; i < wav.L.length && at + i < cut; i++) {
        if (at + i < 0) continue;
        r.sfx.L[at + i] += wav.L[i] * gBase * gl;
        r.sfx.R[at + i] += wav.R[i] * gBase * gr;
      }
    } else {
      const outLen = Math.max(1, Math.floor(wav.L.length / pitch));
      for (let i = 0; i < outLen && at + i < cut; i++) {
        if (at + i < 0) continue;
        const pos = i * pitch;
        const i0 = Math.min(wav.L.length - 1, Math.floor(pos));
        const i1 = Math.min(wav.L.length - 1, i0 + 1);
        const f = pos - i0;
        const sL = wav.L[i0] + (wav.L[i1] - wav.L[i0]) * f;
        const sR = wav.R[i0] + (wav.R[i1] - wav.R[i0]) * f;
        r.sfx.L[at + i] += sL * gBase * gl;
        r.sfx.R[at + i] += sR * gBase * gr;
      }
    }
  }
  // Ambiência externa opcional via foleyLoops[].file
  if (Array.isArray(film.foleyLoops) && film.foleyLoops.length) {
    for (const lp of film.foleyLoops) {
      if (!lp.file || !projDir) continue;
      const fAbs = path.resolve(projDir, lp.file);
      if (!fs.existsSync(fAbs)) continue;
      const src = readWavResampled(fAbs, sr);
      if (!src || !src.L.length) continue;
      if (!r.ambience) r.ambience = { L: new Float32Array(cut), R: new Float32Array(cut) };
      const t0 = Math.max(0, Number(lp.t != null ? lp.t : 0));
      const dur = Math.max(0.1, Number(lp.dur != null ? lp.dur : (film.dur - t0)));
      const s0 = Math.floor(t0 * sr), nSeg = Math.min(cut - s0, Math.floor(dur * sr));
      const g = Math.pow(10, (Number(lp.gainDb != null ? lp.gainDb : 0) / 20)) * (lp.gain == null ? 1 : Number(lp.gain));
      const fi = Math.min(Math.floor(nSeg / 4), Math.floor(Number(lp.fadeIn != null ? lp.fadeIn : 0.25) * sr));
      const fo = Math.min(Math.floor(nSeg / 4), Math.floor(Number(lp.fadeOut != null ? lp.fadeOut : 0.25) * sr));
      for (let i = 0; i < nSeg; i++) {
        const sIdx = i % src.L.length;
        let env = 1;
        if (fi > 0 && i < fi) env *= i / fi;
        if (fo > 0 && i >= nSeg - fo) env *= (nSeg - 1 - i) / fo;
        r.ambience.L[s0 + i] += src.L[sIdx] * g * Math.max(0, env);
        r.ambience.R[s0 + i] += src.R[sIdx] * g * Math.max(0, env);
      }
    }
  }

  // Studio V2: musicCuts (silêncio seco de impacto ou troca para sub-bass / batimento cardíaco)
  if (Array.isArray(film.musicCuts) && film.musicCuts.length) {
    for (const mc of film.musicCuts) {
      const t0 = Math.max(0, Number(mc.t || 0));
      const dur = Math.max(0.05, Number(mc.dur || 0.3));
      const fadeSamp = Math.max(8, Math.floor(((mc.fadeMs != null ? mc.fadeMs : 6) / 1000) * sr));
      const s0 = Math.floor(t0 * sr);
      const s1 = Math.min(cut, Math.floor((t0 + dur) * sr));
      for (let i = Math.max(0, s0 - fadeSamp); i < Math.min(cut, s1 + fadeSamp); i++) {
        let keep = 0;
        if (i < s0) keep = 0.5 * (1 - Math.cos(Math.PI * (s0 - i) / fadeSamp));
        else if (i >= s1) keep = 0.5 * (1 - Math.cos(Math.PI * (i - s1) / fadeSamp));
        r.music.L[i] *= keep;
        r.music.R[i] *= keep;
      }
      const mode = String(mc.mode || 'silence').toLowerCase();
      if (mode === 'sub_bass' || mode === 'sub' || mode === 'heartbeat') {
        const vName = mode === 'heartbeat' ? 'heartbeat' : 'sub_drop_bed';
        const vFn = Synth.voices && Synth.voices[vName];
        if (vFn) {
          const g = (mc.gain == null ? 0.9 : Number(mc.gain)) * (Synth.gains[vName] || 0.75);
          if (mode === 'heartbeat') {
            const step = Math.max(0.32, Number(mc.period || 0.52));
            for (let ht = t0; ht < t0 + dur - 0.05; ht += step) {
              const hb = vFn(sr, { freq: 58, dur: 0.28 });
              const hi0 = Math.floor(ht * sr);
              for (let k = 0; k < hb.length && hi0 + k < cut; k++) {
                r.sfx.L[hi0 + k] += hb[k] * g;
                r.sfx.R[hi0 + k] += hb[k] * g;
              }
            }
          } else {
            const sb = vFn(sr, { dur: Math.max(dur, 0.35), freq: mc.freq || 56, endFreq: 34 });
            for (let k = 0; k < sb.length && s0 + k < cut; k++) {
              r.sfx.L[s0 + k] += sb[k] * g;
              r.sfx.R[s0 + k] += sb[k] * g;
            }
          }
        }
      }
    }
  }

  for (let i = 0; i < cut; i++) {
    r.sfx.L[i] = Math.tanh(r.sfx.L[i] * 0.88);
    r.sfx.R[i] = Math.tanh(r.sfx.R[i] * 0.88);
  }

  const mp = path.join(outDir, 'music.wav'), sp = path.join(outDir, 'sfx.wav');
  fs.writeFileSync(mp, Synth.wav(r.music.L, r.music.R, sr));
  fs.writeFileSync(sp, Synth.wav(r.sfx.L, r.sfx.R, sr));
  let ap = null;
  if (r.ambience) {
    let peakA = 0;
    for (let i = 0; i < r.ambience.L.length; i++) {
      const a = Math.max(Math.abs(r.ambience.L[i]), Math.abs(r.ambience.R[i]));
      if (a > peakA) peakA = a;
    }
    if (peakA > 1e-4) {
      ap = path.join(outDir, 'ambience.wav');
      fs.writeFileSync(ap, Synth.wav(r.ambience.L, r.ambience.R, sr));
    }
  }
  return { music: mp, sfx: sp, ambience: ap };
}

function measureLufs(wavPath) {
  const p = runFFmpeg(['-i', wavPath, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const out = p.stderr || '';
  const mi = /Integrated loudness:[\s\S]*?I:\s+(-?\d+(\.\d+)?)\s+LUFS/.exec(out);
  const mp = /True peak:[\s\S]*?Peak:\s+(-?\d+(\.\d+)?)\s+dBFS/.exec(out);
  return { i: mi ? parseFloat(mi[1]) : null, tp: mp ? parseFloat(mp[1]) : null };
}

function loudnorm(inWav, outWav, I = -13.2, TP = -1.0, LRA = 9) {
  const f = `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}`;
  const p1 = runFFmpeg(['-i', inWav, '-af', f + ':print_format=json', '-f', 'null', '-']);
  const m = /\{[\s\S]*"target_offset"[\s\S]*?\}/.exec(p1.stderr || '');
  let af = f;
  if (m) { try { const j = JSON.parse(m[0]); af = `${f}:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`; } catch (e) { /* usa 1 passada */ } }
  const p2 = runFFmpeg(['-i', inWav, '-af', af, '-ar', '48000', outWav]);
  if (p2.status !== 0) throw new Error('loudnorm falhou:\n' + p2.stderr);
}

// stems + (voz) -> voice_proc (-13.5 LUFS) + music_proc (-29.5 LUFS, -16dB sob a voz) + ambience (-24dB / ~-36 LUFS) + sfx_proc (-19 LUFS) -> master (-13.2 LUFS) -> mux
function applyVoiceSpatialAndInterior(wavPath, outPath, bodyFilters = [], panZones = []) {
  const sr = 48000;
  const buf = readWavResampled(wavPath, sr);
  if (!buf || !buf.L.length) return false;
  const n = buf.L.length;
  const outL = new Float32Array(buf.L);
  const outR = new Float32Array(buf.R);

  // Filtro submerso/intra-corpóreo (lowpass 1350 Hz + blend suave 45ms nas bordas [t0, t1])
  if (Array.isArray(bodyFilters) && bodyFilters.length) {
    const lpL = Synth.filter(outL, 'lp', 1350, 0.78, sr);
    const lpR = Synth.filter(outR, 'lp', 1350, 0.78, sr);
    const fadeN = Math.max(1, Math.round(0.045 * sr));
    for (const seg of bodyFilters) {
      const t0 = Array.isArray(seg) ? Number(seg[0]) : Number(seg.from ?? seg.t0 ?? 0);
      const t1 = Array.isArray(seg) ? Number(seg[1]) : Number(seg.to ?? seg.t1 ?? 0);
      const s0 = Math.max(0, Math.floor(t0 * sr));
      const s1 = Math.min(n, Math.floor(t1 * sr));
      for (let i = s0; i < s1; i++) {
        let wet = 0.86;
        if (i - s0 < fadeN) wet *= (i - s0) / fadeN;
        else if (s1 - i < fadeN) wet *= (s1 - i) / fadeN;
        outL[i] = outL[i] * (1 - wet) + lpL[i] * wet * 1.12;
        outR[i] = outR[i] * (1 - wet) + lpR[i] * wet * 1.12;
      }
    }
  }

  // Pan estéreo sutil por posição X na tela (máx ±0.22 para nunca esvaziar no celular)
  if (Array.isArray(panZones) && panZones.length) {
    const fadeN = Math.max(1, Math.round(0.035 * sr));
    for (const pz of panZones) {
      const t0 = Array.isArray(pz) ? Number(pz[0]) : Number(pz.from ?? pz.t0 ?? 0);
      const t1 = Array.isArray(pz) ? Number(pz[1]) : Number(pz.to ?? pz.t1 ?? 0);
      const panRaw = Array.isArray(pz) ? Number(pz[2] ?? 0) : Number(pz.pan ?? 0);
      const pan = Math.max(-0.22, Math.min(0.22, panRaw));
      const gl = Math.cos((pan + 1) * Math.PI / 4) * 1.4142;
      const gr = Math.sin((pan + 1) * Math.PI / 4) * 1.4142;
      const s0 = Math.max(0, Math.floor(t0 * sr));
      const s1 = Math.min(n, Math.floor(t1 * sr));
      for (let i = s0; i < s1; i++) {
        let w = 1;
        if (i - s0 < fadeN) w = (i - s0) / fadeN;
        else if (s1 - i < fadeN) w = (s1 - i) / fadeN;
        const m = (outL[i] + outR[i]) * 0.5;
        outL[i] = outL[i] * (1 - w) + m * gl * w;
        outR[i] = outR[i] * (1 - w) + m * gr * w;
      }
    }
  }

  fs.writeFileSync(outPath, Synth.wav(outL, outR, sr));
  return true;
}

export function mixAndMux({ video, stems, voicePath, voiceStart = 0, bodyFilters = [], panZones = [], out, dir, musicDb, musicDips }) {
  const mix = path.join(dir, 'mix.wav'), master = path.join(dir, 'master.wav');
  const voiceProc = path.join(dir, 'voice_proc.wav');
  const musicProc = path.join(dir, 'music_proc.wav');
  const sfxProc = path.join(dir, 'sfx_proc.wav');
  const ambProc = path.join(dir, 'ambience_proc.wav');
  const hasAmb = Boolean(stems.ambience && fs.existsSync(stems.ambience));

  // 1) SFX Bus Broadcast: highpass sub-rumble + compressão leve + limiter limpo mantendo >= 2.5 dB abaixo da voz
  {
    const p = runFFmpeg(['-i', stems.sfx, '-af', 'aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=38,acompressor=threshold=-14dB:ratio=2.4:attack=2:release=45:makeup=1.2,alimiter=limit=0.56:attack=2:release=45,volume=-5.5dB', sfxProc]);
    if (p.status !== 0) throw new Error('sfx_proc falhou:\n' + p.stderr);
  }

  // 1b) Ambience / FoleyLoop Bus (-24dB relativo à faixa dinâmica de voz = bed sutil e imersivo)
  if (hasAmb) {
    const aNorm = path.join(dir, '_amb_norm.wav');
    loudnorm(stems.ambience, aNorm, -24.0, -9.0, 9);
    const p = runFFmpeg(['-i', aNorm, '-af', 'aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=65,volume=-12.0dB', ambProc]);
    fs.rmSync(aNorm, { force: true });
    if (p.status !== 0) throw new Error('ambience_proc falhou:\n' + p.stderr);
  }

  // 2) Music Bus: piso vivo sem buraco sonoro (-26.2 LUFS sob voz = -12.7dB base; sidechain abre nas pausas para evitar quedas >10dB)
  {
    const targetM = voicePath ? (-26.2 + (musicDb || 0)) : (-16.0 + (musicDb || 0));
    const mTmp = path.join(dir, '_music_norm.wav');
    loudnorm(stems.music, mTmp, targetM, -6.0, 11);
    const dips = Array.isArray(musicDips) ? musicDips : [];
    if (dips.length) {
      const dipFilters = dips.map(([t0, t1, db = -24]) => `volume=volume=${db}dB:enable='between(t,${Number(t0).toFixed(3)},${Number(t1).toFixed(3)})'`).join(',');
      const p = runFFmpeg(['-i', mTmp, '-af', dipFilters, musicProc]);
      if (p.status !== 0) throw new Error('music_dips falhou:\n' + p.stderr);
    } else {
      fs.copyFileSync(mTmp, musicProc);
    }
    fs.rmSync(mTmp, { force: true });
  }

  let args;
  if (voicePath) {
    // 3) Voice Bus Broadcast: highpass 85Hz + EQ de presença celular (+3dB @ 3.2kHz) + brilho (+1.5dB @ 9kHz) + compressão 3:1 -> loudnorm -13.5 LUFS
    const d = Math.round(voiceStart * 1000);
    const vRaw = path.join(dir, '_voice_eq.wav');
    const vChain = [
      `adelay=${d}|${d}`,
      'aformat=sample_rates=48000:channel_layouts=stereo',
      'highpass=f=85',
      'equalizer=f=220:t=q:w=1.2:g=-1.5',
      'equalizer=f=3200:t=q:w=1.1:g=3.0',
      'highshelf=f=9000:g=1.5',
      'acompressor=threshold=-18dB:ratio=3:attack=5:release=60:makeup=2.5'
    ].join(',');
    let pv = runFFmpeg(['-i', voicePath, '-af', vChain, vRaw]);
    if (pv.status !== 0) throw new Error('voice_eq falhou:\n' + pv.stderr);
    let vForNorm = vRaw;
    const vSpatial = path.join(dir, '_voice_spatial.wav');
    if ((bodyFilters && bodyFilters.length) || (panZones && panZones.length)) {
      if (applyVoiceSpatialAndInterior(vRaw, vSpatial, bodyFilters, panZones)) {
        vForNorm = vSpatial;
      }
    }
    loudnorm(vForNorm, voiceProc, -13.5, -2.0, 7);
    fs.rmSync(vRaw, { force: true });
    fs.rmSync(vSpatial, { force: true });

    // Sidechain musical ativo (ratio 3.8:1, release rápido 155ms preenche pausas sem buraco >10dB)
    if (hasAmb) {
      args = ['-i', musicProc, '-i', sfxProc, '-i', voiceProc, '-i', ambProc, '-filter_complex',
        '[2:a]asplit=2[v1][v2];' +
        '[0:a][v1]sidechaincompress=threshold=0.024:ratio=3.8:attack=14:release=155[md];' +
        '[md][1:a][v2][3:a]amix=inputs=4:normalize=0:duration=longest[a]', '-map', '[a]', mix];
    } else {
      args = ['-i', musicProc, '-i', sfxProc, '-i', voiceProc, '-filter_complex',
        '[2:a]asplit=2[v1][v2];' +
        '[0:a][v1]sidechaincompress=threshold=0.024:ratio=3.8:attack=14:release=155[md];' +
        '[md][1:a][v2]amix=inputs=3:normalize=0:duration=longest[a]', '-map', '[a]', mix];
    }
  } else if (hasAmb) {
    args = ['-i', musicProc, '-i', sfxProc, '-i', ambProc, '-filter_complex', '[0:a][1:a][2:a]amix=inputs=3:normalize=0:duration=longest[a]', '-map', '[a]', mix];
  } else {
    args = ['-i', musicProc, '-i', sfxProc, '-filter_complex', '[0:a][1:a]amix=inputs=2:normalize=0:duration=longest[a]', '-map', '[a]', mix];
  }
  let p = runFFmpeg(args); if (p.status !== 0) throw new Error('mix falhou:\n' + p.stderr);
  loudnorm(mix, master, -13.2, -1.0, 9);

  // Log de telemetria Broadcast V12/Studio V2
  const mMaster = measureLufs(master), mSfx = measureLufs(sfxProc), mMus = measureLufs(musicProc);
  const mVoc = voicePath ? measureLufs(voiceProc) : null;
  const mAmb = hasAmb ? measureLufs(ambProc) : null;
  console.log(`  [Audio V2] Master: ${mMaster.i} LUFS (TP ${mMaster.tp} dB) | Voz: ${mVoc ? `${mVoc.i} LUFS` : 'n/a'} | SFX: ${mSfx.i} LUFS (TP ${mSfx.tp} dB) | Música: ${mMus.i} LUFS${mAmb ? ` | Ambience: ${mAmb.i} LUFS` : ''}`);

  p = runFFmpeg(['-i', video, '-i', master, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
  if (p.status !== 0) throw new Error('mux falhou:\n' + p.stderr);
  return out;
}

export async function finishAudio(film, projDir, outDir, videoPath, finalPath) {
  const stems = buildStems(film, path.join(outDir, 'audio'), 44100, projDir);
  let voicePath = null, voiceStart = 0, bodyFilters = [], panZones = [];
  if (film.voice && film.voice.file) {
    voicePath = path.resolve(projDir, film.voice.file);
    voiceStart = film.voice.start || 0;
    bodyFilters = Array.isArray(film.voice.bodyFilters) ? film.voice.bodyFilters : [];
    panZones = Array.isArray(film.voice.panZones) ? film.voice.panZones : [];
    if (!fs.existsSync(voicePath)) { console.warn('! voz não encontrada: ' + voicePath + ' (seguindo sem voz)'); voicePath = null; }
  }
  const autoDips = Array.isArray(film.music && film.music.dips) ? [...film.music.dips] : [];
  for (const c of (film.cues || [])) {
    if (['vine_boom', 'slap_thwack', 'record_stop', 'gasp_shock'].includes(c.type)) {
      const t0 = Math.max(0, Number(c.t || 0) - 0.015);
      autoDips.push([t0, t0 + 0.22, -5.5]);
    }
  }
  return mixAndMux({
    video: videoPath,
    stems,
    voicePath,
    voiceStart,
    bodyFilters,
    panZones,
    out: finalPath,
    dir: path.join(outDir, 'audio'),
    musicDb: film.music && film.music.db,
    musicDips: autoDips
  });
}

// CLI
if (process.argv[1] && /audio\.mjs$/.test(process.argv[1])) {
  const a = parseArgs(process.argv.slice(2));
  const html = resolveProject(a._[0]); const projDir = path.dirname(html), outDir = path.join(projDir, 'out');
  const silent = path.join(outDir, 'silent.mp4');
  if (!fs.existsSync(silent)) { console.error('Falta ' + rel(silent) + ' — rode primeiro tools/render.mjs'); process.exit(1); }
  const browser = await launch();
  const { film } = await openFilm(browser, html, 'render=1' + (a.f.q && a.f.q !== true ? '&' + a.f.q : '')); await browser.close();
  const fin = path.join(outDir, 'final.mp4');
  await finishAudio(film, projDir, outDir, silent, fin);
  console.log('ok ->', rel(fin));
}
