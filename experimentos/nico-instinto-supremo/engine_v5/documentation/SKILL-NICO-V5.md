---
name: nico-engine-v5
description: Pipeline profissional de animação 2.5D estilo anime (NICO ENGINE V5) com malhas deformáveis, IK com pole vector temporal, 12 expressões, 9 poses de mão, cinematografia, VFX ModernGL GPU e sound design EBU R128. Use ao criar ou evoluir episódios animados 2D/2.5D no estilo Nico.
---

# NICO ENGINE V5 — Skill Reutilizável de Animação 2.5D Anime

Use esta skill ao dirigir, animar ou evoluir episódios 2D/2.5D estilizados no repositório `Muse-Video-Studio` (`experimentos/nico-instinto-supremo/engine_v5/`).

## Regras Comprovadas na V5

1. **Nunca use tubos rígidos desconectados para membros:** Use `engine_v5.mesh_deformation.deformer.draw_deformable_limb` (malha contínua de 2 segmentos com bulge muscular corretivo na flexão) e `draw_deformable_torso_mesh` (malha 9x5 validada com `validate_mesh_triangles`).
2. **Garanta continuidade temporal no IK:** Use `solve_arm_3d` (slerp temporal de pole vector limitado a `<= 16°/frame`) e `solve_leg_2d` com `compute_foot_target` + `compensate_hip_for_feet` para travamento exato dos pés no chão.
3. **Nunca interpole cores opostas em RGB linear durante transformações:** Amarelo + azul em RGB gera cinza morto. Use `energy_transition_rgb(c_base, c_ui, t, flash_col)` para rotear a transição por energia ciano/branca.
4. **Calibre o Bloom GPU para preservar tons de pele:** Em `GLCompositorV5.process_bgra`, mantenha `bloom_thresh >= 0.74` (UI) e `0.84` (normal) com `bloom_amt <= 0.42`, aplicando legendas **após** o shader GPU para que texto nunca borre.
5. **Preserve voz e trilha aprovadas com sidechain ducking:** Em `engine_v5.sound_design.mixer_v5`, aplique sidechain ducking sob a narração e masterize com `loudnorm=I=-15:TP=-1.2:LRA=8`.
6. **Prove execução real via instrumentação:** Verifique `PROFILER.summary()` e rode `engine_v5/validation/qa_v5.py` antes de declarar qualquer melhoria.
7. **Inspecione visualmente em 1x e 0.5x:** Gere sempre pranchas de quadros-chave e comparativo lado a lado contra a versão anterior.

## Comandos Rápidos

```powershell
cd experimentos/nico-instinto-supremo/episodio-01
python ..\engine_v5\validation\qa_v5.py -v
python filme_v5.py modelsheet
python filme_v5.py test15
python montar_v5.py
python comparar_v4_v5.py
```
