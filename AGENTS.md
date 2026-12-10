# Regras para agentes de IA

Leia `README.md`, `WORKFLOW_TOOLS.md`, `CONTENT_DIAGNOSIS.md` e `research/PLAYBOOK.md` antes de criar conteúdo. Consulte o perfil do canal e o briefing do projeto.

## Fluxo obrigatório

1. Pesquise oportunidades e registre sinais, links, região, período e data em `research/IDEAS.csv`. Tendência é pista, não promessa de viralização.
2. Confirme afirmações com fontes primárias; em temas atuais ou sensíveis, cruze fontes independentes. Separe fatos, inferências e hipóteses.
3. Escreva briefing e roteiro originais. Defina promessa verdadeira, abertura, progressão narrativa e conclusão. Não copie roteiro, cenas, thumbnails, áudio ou identidade de outro canal.
4. Ao revisar narração e textos de tela, use o skill local `.agents/skills/humanizer/SKILL.md` quando ajudar a aproximar a escrita da voz do canal. Preserve afirmações, números, citações, fontes e nuances; depois compare com as fontes. O objetivo é clareza e voz editorial, não escapar de detectores de IA.
5. Planeje as tomadas antes de gerar no Flow. Use `templates/FLOW_PROMPTS.md`, registre versões e selecione apenas cenas revisadas.
6. Registre cada asset, origem, licença e atribuição em `library/ASSET_LOG.csv`. Não presuma que material encontrado online pode ser reutilizado. Não baixe/republique vídeos alheios sem autorização.
7. Edite e assista ao arquivo exportado inteiro. Confira fatos, áudio, legendas, ritmo, continuidade, leitura no celular, proporção, título, thumbnail e disclosure exigido pela plataforma.
8. Organize o projeto em `projects/AAAA-MM-DD_slug/`. Preserve originais e fontes. Entregue briefing, fontes, roteiro, lista de tomadas, prompts, assets, render e revisão.
9. Após publicar, registre métricas fornecidas pelo dono do canal em `research/RESULTS.csv` e uma hipótese para o próximo experimento.

## Qualidade e limites

- Não invente fontes, fatos, números ou resultados.
- Em saúde, finanças, política, notícias e alegações sobre pessoas, aumente a verificação e peça revisão especializada quando necessário.
- Não clone rosto/voz de pessoa real nem apresente cena sintética como registro documental. Confira disclosure atual.
- Cada publicação precisa de valor editorial próprio; não produza séries em massa com variações cosméticas do mesmo template.
- Repositórios em `repos/` têm instruções e licenças próprias. Leia README e licença antes de instalar dependências, executar código ou usar comercialmente. Não altere os clones sem necessidade.
- Escolha cada ferramenta pela etapa indicada em `WORKFLOW_TOOLS.md`; repositório presente não significa que runtime, modelos ou integrações estão instalados.
- Para auditoria de nicho/estilo/desempenho, siga `CONTENT_DIAGNOSIS.md`. Sem acesso ou dados do canal do usuário, peça amostras/analytics ou identifique explicitamente as conclusões como preliminares.
- Ferramentas de download/transcrição só para material próprio/autorizado e usos permitidos. Não contorne DRM, paywall, login ou limite técnico.

Se faltar informação, avance com hipótese explícita e reversível; pergunte somente quando a decisão bloquear a produção. Ao finalizar, diga o que foi feito, o que falta e qual revisão humana é necessária.
