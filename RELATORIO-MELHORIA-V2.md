# Melhoria absurda — relatório (31/12/2026)
Auditoria: repo era kit de docs/templates/skills, ZERO motor executável, QA só checklist manual, scripts só .ps1 (Windows), canais só Bugasse.
Entregue:
- engine/motion.py câmera por beat + punch overshoot teto 1.08x + beat grid + SFX na palavra
- engine/captions.py karaokê .ass safe-zone (base 22%, direita 15%)
- engine/qa_gate.py gate automático cortes/min, % movimento, trecho estático, LUFS/TP — exit 1 reprova
- engine/proof_render.py prova 6s; tests/ 6 testes passando
- channels/ templates EASTER, Bugasse, Pombo; docs/MOTOR-V2.md
Evidência: prova renderizada exports/prova-motor-v2.mp4, gate PASS (140 cortes/min, 100% movimento, 0,00s estático, -11,65 LUFS, TP -1,17). Gate reprovou as 2 primeiras provas (cortes/loudness) antes de passar — ele morde.
Defeitos restantes: prova usa forma geométrica (personagem final continua asset ilustrado, regra absoluta); sem Whisper embutido (timestamps entram por fora); debate Gemini não executado nesta melhoria de código (login/regra de criação — declarar); submódulos repos/ não inicializados; nada commitado/publicado.
