// new.mjs — cria um projeto novo a partir do template.
//   node tools/new.mjs meu-video --preset explainer|bugui --format 9:16|16:9|1:1 [--pillar 2|3] [--mode v3-hybrid|v2] --dur 45 --bpm 105
//   presets: reel | explainer | anime | dark | intro | bugui      formatos: 9:16 | 16:9 | 1:1      pilares: 2 | 3      modos: v3-hybrid | v2
import { parseArgs, num, resolvePythonBin, ENGINE, PACK, fs, path, spawnSync } from './lib.mjs';

const a = parseArgs(process.argv.slice(2));
const name = a._[0];
if (!name) { console.error('Uso: node tools/new.mjs <nome> [--preset bugui|reel|explainer|anime|dark|intro] [--format 9:16|16:9|1:1] [--pillar 2|3] [--mode v3-hybrid|v2] [--dur 45] [--bpm 105] [--fps 60]'); process.exit(1); }
const preset = a.f.preset || 'reel';
const fmt = a.f.format || (preset === 'reel' || preset === 'intro' || preset === 'bugui' ? '9:16' : '16:9');
const hasPillar = a.f.pillar != null && a.f.pillar !== true;
const pillar = num(a.f.pillar, 2);
const modeArg = a.f.mode && a.f.mode !== true ? String(a.f.mode).toLowerCase() : (preset === 'bugui' ? 'v4-ultra' : 'v2');
const isV4Ultra = modeArg === 'v4-ultra' || modeArg === 'v4';
const isV3Hybrid = isV4Ultra || modeArg === 'v3-hybrid' || modeArg === 'v3';
const [W, H] = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] }[fmt] || [1920, 1080];
const PAL = {
  bugui: { p: "{ bg: '#0b0e29', alt: '#1a1f4b', ink: '#ffffff', accent: '#ffd23f', teal: '#2ec4b6', cyan: '#22d3ee', coral: '#ff6b50' }", style: 'doc', scale: 'major', bpm: 106, fps: 60 },
  reel: { p: "{ bg: '#F0EEE6', alt: '#E4DFD2', ink: '#141413', accent: '#D97757' }", style: 'hype', scale: 'minor', bpm: 120 },
  explainer: { p: "{ bg: '#a9bccb', alt: '#e8d5b7', ink: '#2b2d42', accent: '#e2552f', red: '#d62828', orange: '#f4a261', purple: '#5b3fa6' }", style: 'doc', scale: 'major', bpm: 100 },
  anime: { p: "{ bg: '#6db3ff', alt: '#d4efff', ink: '#14213d', accent: '#4fd4ff', shade: '#b7b4f0' }", style: 'cinematic', scale: 'minor', bpm: 70 },
  dark: { p: "{ bg: '#0d0f14', alt: '#171a22', ink: '#f2f2f2', accent: '#ff5d3b' }", style: 'tension', scale: 'minor', bpm: 90 },
  intro: { p: "{ bg: '#101014', alt: '#1b1b22', ink: '#ffffff', accent: '#7c5cff' }", style: 'hype', scale: 'minor', bpm: 128 },
}[preset] || {};
const isLongBugui = preset === 'bugui' && fmt === '16:9';
const isShortPillar = preset === 'bugui' && fmt === '9:16' && hasPillar;
const dur = num(a.f.dur, preset === 'intro' ? 6 : (isLongBugui ? 480 : (isShortPillar ? 42 : (preset === 'bugui' ? 45 : 30)))), bpm = num(a.f.bpm, PAL.bpm || 120), fps = num(a.f.fps, PAL.fps || 30);
const dir = path.join(PACK, 'projects', name);
if (fs.existsSync(dir)) { console.error('Já existe: ' + dir); process.exit(1); }
fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
const tplName = isLongBugui ? 'project-bugui-long-v2.html' : (isShortPillar ? 'project-bugui-short-v2.html' : (preset === 'bugui' ? 'project-bugui.html' : 'project.html'));
const sub = (s) => s.replace(/__TITLE__/g, name).replace(/__SLUG__/g, name).replace(/__W__/g, W).replace(/__H__/g, H).replace(/__DUR__/g, dur).replace(/__BPM__/g, bpm).replace(/__FPS__/g, fps).replace(/__PRESET__/g, preset).replace(/__PILLAR__/g, pillar).replace(/__V3_HYBRID__/g, String(isV3Hybrid)).replace(/__V4_ULTRA__/g, String(isV4Ultra))
  .replace(/__PALETTE__/g, PAL.p || "{ bg:'#fff', alt:'#eee', ink:'#111', accent:'#e2552f' }").replace(/__STYLE__/g, PAL.style || 'hype').replace(/__SCALE__/g, PAL.scale || 'minor')
  .replace(/__T1__/g, Math.min(3.5, Math.max(1.5, dur / 6)).toFixed(1)).replace(/__BEAT__/g, (60 / bpm).toFixed(3));
fs.writeFileSync(path.join(dir, 'index.html'), sub(fs.readFileSync(path.join(ENGINE, 'templates', tplName), 'utf8')));
if (preset === 'bugui') {
  fs.writeFileSync(path.join(dir, 'words.js'), 'window.WORDS = [];\n');
  fs.writeFileSync(path.join(dir, 'voice_envelope.js'), 'window.AUDIO_DUR = 0;\nwindow.VOICE_FPS = 60;\nwindow.SPEAKER_TURNS = [];\nwindow.VOICE_AMP = [];\n');
  const scriptTpl = isLongBugui ? {
    title: name,
    episodeId: name,
    format: '16:9',
    pillar,
    studioV2: true,
    v3Hybrid: isV3Hybrid,
    turns: [
      { index: 0, id: 'N1', chapter: '00:00 O Limite Oculto', speaker: 'narrator', energy: 'normal', speed: 1.02, overlapMs: 0, environment: 'kitchen', cameraPreset: 'closeup', text: 'Quase todo mundo acha que o perigo começa na última dose. Errado: hoje vamos simular no Bugui da dose um até o colapso real pra descobrir o número exato em que o corpo desliga.' },
      { index: 1, id: 'B1', chapter: '01:15 Zona Segura e Falso Alívio', speaker: 'bugui', energy: 'normal', speed: 1.03, overlapMs: -140, outfit: 'casual', state: 'normal', damageLevel: 1, text: 'Na dose dois eu tô voando, foco no talo, zero cansaço! Pode mandar mais quatro que meu corpo aguenta fácil!' },
      { index: 2, id: 'N2', chapter: '01:15 Zona Segura e Falso Alívio', speaker: 'narrator', energy: 'normal', speed: 1.04, overlapMs: -120, environment: 'bodyInterior', cameraPreset: 'wide', text: 'Esse pico é só o bloqueio temporário dos sensores de cansaço. Enquanto você comemora por fora, a pressão nos vasos já subiu pra cento e quarenta batimentos.' },
      { index: 3, id: 'B2', chapter: '04:30 A Gambiarra Piora Tudo', speaker: 'bugui', energy: 'panic', speed: 1.08, overlapMs: -150, outfit: 'casual', state: 'sweating', damageLevel: 4, cameraPreset: 'dutchPanic', text: 'Tá tudo girando! Vou virar água gelada pra diluir isso agora!' },
      { index: 4, id: 'N3', chapter: '07:40 O Número Exato e Próximo Teste', speaker: 'narrator', energy: 'normal', speed: 1.02, overlapMs: 0, environment: 'bedroomNight', cameraPreset: 'wide', text: 'A meia-vida acumulada trava o ritmo elétrico antes de você conseguir filtrar. E se acha que água pura não tem limite mortal, clica nesse teste de seis litros aqui na tela.' }
    ]
  } : (isShortPillar ? {
    title: name,
    episodeId: name,
    format: '9:16',
    pillar,
    studioV2: true,
    v3Hybrid: isV3Hybrid,
    turns: pillar === 3 ? [
      { index: 0, id: 'N1', speaker: 'narrator', energy: 'normal', speed: 1.04, overlapMs: 0, environment: 'kitchen', cameraPreset: 'closeup', damageLevel: 0.2, text: 'Nos filmes você afunda devagar. Na física real o choque começa em segundos.' },
      { index: 1, id: 'B1', speaker: 'bugui', energy: 'normal', speed: 1.04, overlapMs: -140, outfit: 'workout', state: 'normal', damageLevel: 1.2, text: 'Relaxa! Eu pulo com roupa reforçada e resolvo tudo antes do primeiro minuto.' },
      { index: 2, id: 'N2', speaker: 'narrator', energy: 'normal', speed: 1.05, overlapMs: -130, environment: 'bodyInterior', cameraPreset: 'medium', damageLevel: 2.0, text: 'Em quinze segundos a densidade e o calor viram a conta contra você.' },
      { index: 3, id: 'B2', speaker: 'bugui', energy: 'normal', speed: 1.06, overlapMs: -150, outfit: 'casual', state: 'sweating', damageLevel: 2.8, cameraPreset: 'closeup', text: 'Então eu prendo o fôlego e empurro a parede até sair por cima!' },
      { index: 4, id: 'N3', speaker: 'narrator', energy: 'normal', speed: 1.06, overlapMs: -150, environment: 'brainNeural', cameraPreset: 'medium', damageLevel: 3.6, text: 'Sua gambiarra piora dez vezes: a pressão dobra e trava qualquer tentativa.' },
      { index: 5, id: 'B3', speaker: 'bugui', energy: 'panic', speed: 1.09, overlapMs: -160, outfit: 'casual', state: 'flushed', damageLevel: 4.5, cameraPreset: 'dutchPanic', text: 'Caramba, tá fervendo tudo por fora e a gravidade tá me esmagando!' },
      { index: 6, id: 'N4', speaker: 'narrator', energy: 'panic', speed: 1.06, overlapMs: -130, environment: 'bedroomNight', cameraPreset: 'wide', damageLevel: 5.0, text: 'Em vinte e quatro horas não sobra mito em pé, diferente dos filmes.' }
    ] : [
      { index: 0, id: 'N1', speaker: 'narrator', energy: 'normal', speed: 1.04, overlapMs: 0, environment: 'kitchen', cameraPreset: 'closeup', damageLevel: 0.2, text: 'Quase todo mundo acha que o limite começa na última dose. Errado.' },
      { index: 1, id: 'B1', speaker: 'bugui', energy: 'normal', speed: 1.04, overlapMs: -140, outfit: 'workout', state: 'normal', damageLevel: 1.2, text: 'Na dose dois eu tô voando, foco total! Pode mandar mais quatro.' },
      { index: 2, id: 'N2', speaker: 'narrator', energy: 'normal', speed: 1.05, overlapMs: -130, environment: 'bodyInterior', cameraPreset: 'medium', damageLevel: 2.0, text: 'Isso é só bloqueio de cansaço. Lá dentro o coração já bate forte.' },
      { index: 3, id: 'B2', speaker: 'bugui', energy: 'normal', speed: 1.06, overlapMs: -150, outfit: 'casual', state: 'sweating', damageLevel: 2.8, cameraPreset: 'closeup', text: 'Tá acelerando demais! Vou beber água gelada pra cortar o efeito agora.' },
      { index: 4, id: 'N3', speaker: 'narrator', energy: 'normal', speed: 1.06, overlapMs: -150, environment: 'brainNeural', cameraPreset: 'medium', damageLevel: 3.6, text: 'Pior ideia: a meia-vida acumula no sangue antes do rim conseguir filtrar.' },
      { index: 5, id: 'B3', speaker: 'bugui', energy: 'panic', speed: 1.09, overlapMs: -160, outfit: 'casual', state: 'flushed', damageLevel: 4.5, cameraPreset: 'dutchPanic', text: 'Que pancada, minha mão tá tremendo e tudo tá girando sem parar!' },
      { index: 6, id: 'N4', speaker: 'narrator', energy: 'panic', speed: 1.06, overlapMs: -130, environment: 'bedroomNight', cameraPreset: 'wide', damageLevel: 5.0, text: 'Na dose catorze o sistema desliga de vez, igual começou esse teste.' }
    ]
  } : {
    title: name,
    episodeId: name,
    studioV2: true,
    v3Hybrid: isV3Hybrid,
    turns: [
      { index: 0, id: 'N1', speaker: 'narrator', energy: 'normal', speed: 1.0, overlapMs: 0, environment: 'kitchen', cameraPreset: 'medium', text: 'T0 Gancho direto no Frame 0: coloque o Bugui na ação e lance a consequência real logo no primeiro segundo.' },
      { index: 1, id: 'B1', speaker: 'bugui', energy: 'normal', speed: 1.02, overlapMs: -120, outfit: 'casual', state: 'normal', text: 'T1 Reação natural em português cotidiano do Bugui desafiando o limite em um único impulso.' },
      { index: 2, id: 'N2', speaker: 'narrator', energy: 'normal', speed: 1.04, overlapMs: 0, environment: 'bodyInterior', cameraPreset: 'wide', text: 'T2 Explicação científica orgânica: traduza mecanismos reais com escala palpável, sem jargão artificial.' },
      { index: 3, id: 'B2', speaker: 'bugui', energy: 'panic', speed: 1.08, overlapMs: -140, outfit: 'casual', state: 'sweating', cameraPreset: 'dutchPanic', text: 'T3 Escalada física com pânico real e contraste entre percepção e efeito no corpo.' },
      { index: 4, id: 'N3', speaker: 'narrator', energy: 'normal', speed: 1.0, overlapMs: 0, environment: 'bedroomNight', cameraPreset: 'medium', text: 'T4 Fechamento em Open-Loop: puxe o último detalhe de volta para o início sem despedida fria nem CTA longo.' }
    ]
  });
  const scriptPath = path.join(dir, 'script.json');
  fs.writeFileSync(scriptPath, JSON.stringify(scriptTpl, null, 2) + '\n');
  const phonPy = path.join(ENGINE, 'tools', 'phonetic_dictionary.py');
  if (fs.existsSync(phonPy)) {
    spawnSync(resolvePythonBin(), [phonPy, scriptPath, '--out', path.join(dir, 'script_tts.json'), '--prompt', path.join(dir, 'tts_prompt.txt')], { encoding: 'utf8' });
  }
}
for (const f of fs.readdirSync(path.join(ENGINE, 'templates', 'docs'))) fs.writeFileSync(path.join(dir, 'docs', f), sub(fs.readFileSync(path.join(ENGINE, 'templates', 'docs', f), 'utf8')));
console.log(`✔ projects/${name}/  (${W}x${H}, ${dur}s, ${bpm} BPM, preset ${preset})`);
console.log('  próximo: editar roteiro em script.json e ajustar cenas Studio V2 no index.html');
if (preset === 'bugui') {
  if (isLongBugui) {
    console.log(`  áudio:   python engine/tools/build_long_audio.py projects/${name} --fps 60`);
  } else {
    console.log(`  áudio:   python engine/tools/sync_audio.py --narr narrador.wav --bugui bugui.wav --script projects/${name}/script.json --fps 60 --max-pause 0.16 --keep-pause 0.08 --turn-pause 0.10 --out projects/${name}`);
  }
}
console.log(`  qa:      npm run qa:check -- projects/${name}`);
console.log(`  render:  node engine/tools/render.mjs projects/${name} --workers 6`);
