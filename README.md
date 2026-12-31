# Estúdio de vídeo: pesquisa, Flow, edição e publicação

Kit local para criar canais e conteúdo original em vários formatos: Shorts/Reels/TikTok, vídeos longos, mini documentários, ficção, explicadores, listas, tutoriais, animação, ambientação e motion graphics.

## Comece aqui

1. Leia `AGENTS.md` e `research/PLAYBOOK.md`.
2. Crie o perfil em `channels/CHANNEL_TEMPLATE.md`.
3. Pesquise pautas e registre sinais em `research/IDEAS.csv`.
4. Crie um projeto: `./scripts/new-project.ps1 -Slug "tema-do-video"`.
5. Preencha briefing, fontes e roteiro; planeje takes e prompts antes de abrir o Flow.
6. Edite, confira `templates/FINAL_REVIEW.md`, exporte e registre resultados.

Veja `WORKFLOW_TOOLS.md` para saber em que etapa usar cada repositório e skill.

Para análise do seu canal, ideias, nicho e estilo, comece por `CONTENT_DIAGNOSIS.md`.

## Nico: queimada 2.5D\n\nA versão 2.5D, seu render de 12 segundos, a revisão de qualidade e o roteiro do episódio completo estão em [experimentos/nico-instinto-supremo/v2](experimentos/nico-instinto-supremo/v2/README.md).\n\n## Estrutura

- `channels/`: posicionamento, público, promessa e formatos de cada canal.
- `research/`: playbook, pautas, resultados e fontes oficiais.
- `templates/`: projeto copiável, briefing, roteiro, prompts e revisão final.
- `scripts/`: criação de projetos, verificação de ferramentas e inspeção de mídia.
- `projects/`: produção ativa; `exports/`: arquivos finais; `archive/`: encerrados.
- `library/`: assets aprovados e prova de licença.
- `repos/`: código de terceiros, com licenças próprias.
- `.agents/skills/humanizer/`: skill de escrita para agentes deste projeto.
- `.agents/skills/grill-me/`, `.agents/skills/grilling/` e `.agents/skills/scroll-craft/`: skills locais.

## Ferramentas neste computador

`ffmpeg`, `yt-dlp`, `git`, `node`, `npm` e `python` já estão disponíveis. Rode `./scripts/check-tools.ps1` para conferir. O kit não altera instalações globais nem credenciais.

| Tarefa | Opção | Situação |
|---|---|---|
| Edição visual na timeline | Kdenlive ou DaVinci Resolve | Instale o editor desktop de sua preferência. |
| Conversão, cortes e áudio | FFmpeg | Disponível no sistema. |
| Cortes automáticos | Auto-Editor | Código em `repos/auto-editor`; revisar manualmente. |
| Motion graphics/vídeo por código | Remotion | Código em `repos/remotion`; verifique licença/termos comerciais. |
| Editor open source em evolução | OpenCut | Código em `repos/opencut`; confirme estabilidade e instruções. |
| Pesquisa de outliers e sinais multiplataforma | viral-scout | Código em `repos/viral-scout`; consulte `docs/setup.md`, exige configuração de fontes/API conforme plataforma. |
| Revisão de narração e textos | Humanizer | Skill local em `.agents/skills/humanizer/SKILL.md`; preserve fatos e fontes. |
| Entrevista de definição | Grill Me | Skill local; use somente quando o usuário pedir uma rodada de perguntas. |
| Página de lançamento com rolagem narrativa | Scroll-Craft | Skill local; caso opcional de microsite, não de edição de vídeo. |
| Decisão textual estruturada | Laya | Código em `repos/laya`; opcional, depende de biblioteca e checkpoints não instalados. |
| Diagnóstico do canal e teste de ideias | Outlier Lab | Código em `repos/outlier-lab`; extensão deve ser carregada de uma pasta local fora do OneDrive. |
| Locução, transcrição ou dublagem local | VoiceStudio | Código em `repos/VoiceStudio`; app/modelos não instalados; veja licença de cada voz/modelo. |
| Investigar software autorizado | REA | Código em `repos/rea`; integração MCP não configurada e não faz parte da rotina de vídeo. |
| Pesquisa de tendências | Google Trends, TikTok Creative Center, YouTube Charts/Search | Playbook em `research/PLAYBOOK.md`. |
| Geração de cenas | Google Flow | Guia em `templates/FLOW_PROMPTS.md`. |

Os repositórios listados em `repos/` são submódulos vinculados aos projetos originais; obtenha-os com `git submodule update --init --recursive`. São códigos-fonte, não aplicativos desktop já compilados. Confira dependências e licença antes de instalar ou executar. Código aberto não concede direito sobre vídeos, músicas ou imagens de terceiros. As regras de plataformas e recursos do Flow mudam; use as páginas oficiais em `research/SOURCES.md`.

## Motor v2 (executável)

Antes o kit era só docs/templates. Agora tem motor Python testado:

- `engine/motion.py` — câmera por beat, punch teto 1,08x, SFX na palavra
- `engine/captions.py` — legenda karaokê .ass na safe zone
- `engine/story.py` — valida plano de beats (gancho frame 0, cena por fala, sem reuso)
- `engine/audio.py` — loudnorm -11,7 LUFS/TP -1,2, ducking, pausas mortas
- `engine/qa_gate.py` — gate automático: `python -m engine.qa_gate video.mp4` (exit 1 reprova)
- Scripts multiplataforma: `scripts/check_tools.py`, `scripts/new_project.py`, `scripts/media_info.py` (os .ps1 continuam valendo no Windows)
- Testes: `python -m unittest discover -s tests -v` · CI em `.github/workflows/ci.yml`
- Templates de canal: `channels/easter.md`, `channels/bugasse-template.md`, `channels/pombo.md`

Detalhes em `docs/MOTOR-V2.md` e `RELATORIO-MELHORIA-V2.md`.

