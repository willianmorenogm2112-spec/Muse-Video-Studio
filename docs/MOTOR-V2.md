
# Motor v2 — o que mudou (31/12/2026)
Antes: kit de docs/templates, nenhum motor executavel, QA manual por checklist.
Agora:
- `engine/motion.py` camera por beat (push/whip/orbit/impact/track), punch com overshoot teto 1.08x, beat grid, SFX ancorado na palavra.
- `engine/captions.py` blocos 2-4 palavras, .ass safe-zone (base 22%, direita 15%, topo 12%).
- `engine/qa_gate.py` gate automatico: cortes/min, % frames em movimento, maior trecho estatico, LUFS/TP, vertical. Exit 1 reprova.
- `engine/proof_render.py` prova 6s renderizavel sem assets externos.
- `tests/test_engine.py` 6 testes. Templates EASTER/Bugasse/Pombo em channels/.
Uso: `python -m engine.proof_render` depois `python -m engine.qa_gate exports/prova-motor-v2.mp4`
Contexto do exemplo: o render de prova usa formas geométricas para testar o motor, sem fingir que já é um episódio com personagem ilustrado. Revisões e commits acompanham o fluxo autorizado da produção.

## Expansão (branch feat/motor-v2)
- `engine/story.py`: valida beats antes de gastar geração (frame 0, buracos, plano >2s, cena reusada >2x, palavras/duração).
- `engine/audio.py`: loudnorm/ducking/pausas mortas como comandos testáveis.
- `scripts/*.py`: check_tools/new_project/media_info multiplataforma (paridade com .ps1).
- CI GitHub Actions rodando 12 testes unittest a cada push/PR.

