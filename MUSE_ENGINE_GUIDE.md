# Muse Engine Sync Pack — E Se Bugasse? (Canvas 2D + Playwright + QA V6/V17/Studio V3)

Pacote preparado para ser copiado para a raiz de `willianmorenogm2112-spec/Muse-Video-Studio` **sem sobrescrever** `README.md`, `AGENTS.md`, `channels/e-se-bugasse.md`, `scripts/*.ps1` ou arquivos existentes.

## Conteúdo incluído
- `engine/`: motor determinístico completo (`runtime/` com `bugui_rig.js`, `rig_v4_anatomy.js`, `camera_rig.js`, `bugui_scenes.js`, `design_system.js`, `acting_choreo.js`, `motion.js`, `draw.js`, `audio.mjs`, `render.mjs`, `qa_check.mjs`, `check.mjs`, `sync_audio.py`, `phonetic_dictionary.py`), 38 SFX `.wav` em `engine/assets/sfx/` e fontes em `engine/fonts/`.
- `presets/`, `docs/`, `prompts/`, `VIDEO_STYLE_GUIDE.md`, `MASTER_PROMPT_BUGUI.md`: regras V6/V6.2/V7/V17/Studio V2 & V3 e guias completos do canal.
- `.agents/skills/bugui-motion-studio-v62/SKILL.md`: skill operacional completa do estúdio.
- `scripts/audit_animation_holds.py` & `scripts/audit_event_map.py`: portões determinísticos Zero-Holds e janela deslizante 6s (usam Python + NumPy + FFmpeg/FFprobe).
- `examples/`: projetos de exemplo sem artefatos binários pré-renderizados.

## Bootstrap dentro do container do Muse (Linux)
```bash
# 1. Na raiz de ~/workspace/Muse-Video-Studio (ou onde o repo estiver clonado):
cd engine
npm install --no-audit --no-fund
npx playwright install chromium
cd ..

# 2. Verificar ambiente:
node engine/tools/doctor.mjs

# 3. Smoke test opcional (~5s):
node engine/tools/render.mjs examples/01-reel-9x16 --draft --workers 2
```

> Nota: `engine/tools/lib.mjs` procura automaticamente Chromium em `PLAYWRIGHT_BROWSERS_PATH`, `~/.cache/ms-playwright`, `~/workspace/ms-playwright` e `CHROME`. Caso use Chrome for Testing em caminho personalizado, exporte `CHROME=/caminho/para/chrome`.

## Fluxo rápido para episódio do Bugui 100% em código
1. Leia `channels/e-se-bugasse.md`, `VIDEO_STYLE_GUIDE.md` e `presets/e-se-bugasse.md`.
2. Crie o projeto:
   ```bash
   node engine/tools/new.mjs <slug> --preset bugui --format 9:16 --pillar 2
   ```
3. Gere áudio real (2 vozes PT-BR, Bugui com G duro + trilha/SFX de `engine/assets/sfx/`) e sincronize timestamps em `words.js` e `voice_envelope.js` (`python3 engine/tools/sync_audio.py ...` ou JSON compatível com `B.voiceState(T, FPS)`).
4. Valide Safe Zones e layout antes do render:
   ```bash
   npm run qa:check -- projects/<slug>
   ```
5. Renderize e audite:
   ```bash
   node engine/tools/render.mjs projects/<slug> --workers 4
   node engine/tools/check.mjs projects/<slug>
   python3 scripts/audit_animation_holds.py projects/<slug>/out/final.mp4
   ```
