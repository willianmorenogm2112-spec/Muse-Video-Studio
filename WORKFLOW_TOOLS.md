# Qual ferramenta usar em cada etapa

Esta sequência atende formatos diferentes mantendo o mesmo controle editorial. Repositórios em `repos/` são fonte ou apoio; só `viral-scout` tem dependências locais instaladas, e as três habilidades em `.agents/skills/` estão disponíveis a agentes compatíveis.

## 1. Descobrir e verificar pautas

**Comece com:** fontes oficiais em `research/SOURCES.md`, pesquisa manual nas plataformas e `research/PLAYBOOK.md`.

**Use viral-scout** quando já houver uma categoria/palavra-chave para acompanhar desempenho público, comparar posts de um canal com a própria mediana e observar crescimento ao longo de coletas. Configure um perfil por canal em `repos/viral-scout/profiles/`; complete palavras-chave, idioma e região. Rode `./scripts/start-research.ps1 -Profile nome`. Busca por palavras-chave no YouTube pede uma chave Data API local em `repos/viral-scout/.env`; integrações de outras redes podem pedir tokens ou serviços pagos. Um relatório de uma coleta não demonstra velocidade. Não interprete score como previsão de viralização.

**Use Laya, opcionalmente**, para classificar ou ordenar um conjunto explícito de alternativas (por exemplo, qual das 5 pautas combina mais com as regras editoriais). Dê critérios e exemplos; permita “não sei”. Laya é um motor de decisão/modelo, não fonte de fatos, detector de tendência ou garantia de acerto. Só instale a biblioteca e baixe checkpoints quando houver um caso repetido que justifique dependências de PyTorch e modelos. O clone está em `repos/laya/`; o runtime/pesos não estão instalados.

**Use Outlier Lab** quando a tarefa for entender o próprio canal: comparar vídeos com a mediana do canal, ver lacunas, estruturar ideias/títulos/roteiros, analisar audiência/retention e aprender com resultados pós-publicação. O app usa dados locais no navegador; para dados privados do canal é preciso fazer a conexão Google no próprio app. Para abrir na extensão, carregue o pacote baixado para uma pasta permanente fora do OneDrive, seguindo `CONTENT_DIAGNOSIS.md`. AI opcional: confira privacidade e prefira modelo local para roteiros inéditos. Scores, avatar de audiência e previsões são sinais de teste; ancore cada recomendação em métricas/timestamps e valide com o desempenho real.

## 2. Definir o canal ou decidir uma série

**Use Grill Me sob comando explícito**, como `/grill-me`, quando o dono estiver escolhendo posicionamento, público, formato recorrente, regras de uma série ou outra decisão ainda ambígua e quiser responder perguntas por rodadas. É uma entrevista deliberada que pausa pelo usuário; não a dispare em toda pauta nem em tarefa com requisitos já definidos. A versão para perguntas está em `.agents/skills/grill-me/`; seu mecanismo auxiliar está em `.agents/skills/grilling/`.

## 3. Escrever e revisar

Escreva o roteiro com `templates/PROJECT_TEMPLATE/script.md`, usando fatos e fontes já conferidos.

**Use Humanizer depois do primeiro rascunho**, se a narração ou os textos parecerem genéricos e precisarem soar como a voz descrita no perfil do canal. Ele revisa prosa; não deve mudar fatos, números, citações, nomes, referências nem ambiguidades sustentadas pelas fontes. Leia a versão final e compare com a ficha de evidências. O objetivo é voz e clareza, nunca burlar detector de IA. Skill instalado em `.agents/skills/humanizer/`; repositório original em `repos/humanizer/`.

## 4. Planejar cenas e voz

**Use Flow** para gerar takes com base no roteiro aprovado; siga `templates/FLOW_PROMPTS.md` e registre prompts/versões. Gere em tomadas que possam ser cortadas e não descreva cenas artificiais como filmagem de acontecimento real.

**Use VoiceStudio** depois de fechar roteiro e pronúncia, para gravar/sintetizar narração, transcrever ou dublar localmente quando houver necessidade de voz multilíngue. Comece com voz projetada ou voz própria. Clone uma voz identificável apenas com consentimento explícito do titular; confira também a licença do checkpoint e do uso comercial. O código está em `repos/VoiceStudio/`; app, pesos e modelos não foram instalados porque variam com GPU, armazenamento e licença.

## 5. Editar e finalizar

**Use Auto-Editor** para uma primeira versão de cortes por silêncio/ritmo em material autorizado. Sempre reveja ritmo, pausas que dão sentido, sincronização e cortes. O código está em `repos/auto-editor/`; o executável não está instalado. A documentação atual recomenda binário oficial e avisa que não publica mais CLI via pip.

**Use FFmpeg** para transcodificar, normalizar, extrair metadados ou executar operações repetíveis; use `scripts/media-info.ps1` para inspecionar arquivo. **Use Kdenlive ou DaVinci Resolve** para revisão visual, timeline, cor, títulos e mix final. Remotion (`repos/remotion/`) é para animação ou cenas guiadas por dados feitas em React, não para a montagem manual padrão. Confira a licença do Remotion antes do uso comercial.

## 6. Extras que não são parte da rotina de vídeo

**Scroll-Craft** atende uma página de lançamento/portfólio com narrativa acionada pela rolagem. Use quando pedirem um microsite que acompanhe filme, temporada ou canal. Não substitui Flow ou editor. Recursos de geração de imagem dependem de chave externa e podem custar; não rode scripts nem use a chave sem revisar custos e arquivos. Skill completo em `.agents/skills/scroll-craft/`, clone em `repos/scroll-craft/`.

**REA** ajuda um agente de desenvolvimento a investigar comportamento de software ou sites e mostrar evidências técnicas. Use somente em aplicações e sistemas que o usuário tenha direito de analisar, para entender padrões de interação de alto nível. Não é ferramenta para descobrir trends, extrair/copiar vídeos ou contornar controles. O clone está em `repos/rea/`; configuração MCP e ferramentas nativas não foram ativadas.

**OpenCut** está em `repos/opencut/` como referência; o README diz que a nova versão ainda está em desenvolvimento. Não dependa dele como editor principal. O repositório `repos/mattpocock-skills/` contém o conjunto original do qual Grill Me foi copiado.

## 7. Fechar e aprender

Use `templates/FINAL_REVIEW.md`, assista ao export completo, confirme disclosure e direitos e guarde tudo dentro do projeto. Depois da publicação, preencha `research/RESULTS.csv` com métricas reais da conta. Recomece pelo que os dados dizem; ferramentas não substituem uma decisão editorial.
