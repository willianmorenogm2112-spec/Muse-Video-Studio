---
name: nico-engine-v5
description: Pipeline profissional de animação 2.5D estilo anime (NICO ENGINE V5) com malhas deformáveis, IK com pole vector temporal, 12 expressões, 9 poses de mão, cinematografia, VFX ModernGL GPU e sound design EBU R128. Use ao criar ou evoluir episódios animados 2D/2.5D no estilo Nico.
---

# NICO ENGINE V5 — Skill Reutilizável de Animação 2.5D Anime

Consulte a documentação completa em `experimentos/nico-instinto-supremo/engine_v5/documentation/RELATORIO-TECNICO-V5.md` e `SKILL-NICO-V5.md`.

## Regras Essenciais
- Membros sempre via `engine_v5.mesh_deformation.deformer.draw_deformable_limb` e `draw_deformable_torso_mesh`.
- IK com continuidade temporal via `solve_arm_3d` (slerp pole vector `<= 16°/step`) e `solve_leg_2d` (foot locking + `compensate_hip_for_feet`).
- Transições de cor de transformação via `energy_transition_rgb` (nunca RGB linear entre cores complementares).
- Pós-processamento GPU via `GLCompositorV5` (ModernGL) com `bloom_thresh >= 0.74` e legendas desenhadas após o shader.
- Áudio via `engine_v5.sound_design.mixer_v5` com sidechain ducking na narração e `loudnorm=I=-15:TP=-1.2:LRA=8`.
- Validação obrigatória com `python ..\engine_v5\validation\qa_v5.py -v` + inspeção visual das pranchas e comparativo em 1x e 0.5x.
