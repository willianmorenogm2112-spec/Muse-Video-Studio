# Repositórios incluídos

Os clones foram baixados dentro desta pasta. Este arquivo resume o papel de cada um; o README original e a licença de cada projeto são a fonte para instalação, uso e atualizações.

Ao clonar este estúdio, carregue os projetos vinculados com `git submodule update --init --recursive`.

## Pesquisa

### viral-scout — pronto em ambiente Python local

Encontra vídeos públicos por tema, sinaliza outliers em relação ao próprio canal e compara métricas entre execuções. Está em `viral-scout/` e suas dependências ficam em `viral-scout/.venv/` (sem alterar o Python global). O perfil modelo deste estúdio fica em `channels/viral-scout-muse.yaml`.

1. Copie `channels/viral-scout-muse.yaml` para `viral-scout/profiles/<nome-do-canal>.yaml` e preencha palavras-chave, idioma e região. Uma fila ampla com temas sem relação não representa uma audiência clara.
2. Se quiser dados do YouTube, crie sua chave do YouTube Data API e coloque `YOUTUBE_API_KEY=...` no arquivo local `repos/viral-scout/.env` (ignorado pelo Git). Não cole a chave no chat, no perfil ou em arquivo versionado.
3. Execute `./scripts/start-research.ps1 -Profile muse-studio` na raiz do estúdio. Sem as fontes/chaves configuradas, os relatórios podem ficar vazios.
4. Rode mais de uma vez para comparar crescimento; uma primeira coleta não mede velocidade histórica.

Instagram/TikTok e análise de IA podem exigir serviços, tokens e custos adicionais. Ative apenas o que entender e tiver direito de acessar. O repositório também contém funções opcionais de publicação e agendamento: elas não estão configuradas nem ativadas neste kit. Não habilite sem revisar escopos, destinos e passos de aprovação.

### outlier-lab — diagnóstico do próprio canal e ideias

Código MIT em `outlier-lab/`. A extensão traz outliers vs. mediana do próprio canal, lacunas, banco de ideias, análise de roteiro/thumbnail, notas com timestamps e teste de audiência baseado em analytics/comentários. Consulte [CONTENT_DIAGNOSIS.md](../CONTENT_DIAGNOSIS.md) para o fluxo de análise e instalação.

O clone do código está nesta pasta. O autor recomenda instalar o pacote de release em uma pasta permanente fora do OneDrive antes de carregar como extensão em Chrome, Edge ou Brave. A chave do YouTube Data API e conexão Google são opcionais conforme o recurso; nunca envie chaves no chat. Dados vão para o armazenamento local do navegador; IA de terceiros pode enviar o texto ao provedor escolhido. Comece com IA desligada ou local e conecte sua conta somente pelo app.

## Edição e composição

- `auto-editor/`: automatiza cortes com base em áudio/vídeo. Use os comandos do README e instalação oficial; confira o resultado na timeline.
- `remotion/`: framework React para animações e vídeos guiados por dados. Para começar um vídeo, o README sugere `npx create-video@latest`; a licença prevê elegibilidade diferente conforme tipo/tamanho da organização.
- `opencut/`: clone do editor em desenvolvimento. O README atual diz que a versão nova ainda não substitui a versão clássica em opencut.app; trate este código como experimental.

Kdenlive ou DaVinci Resolve são alternativas de editor visual de desktop; o código-fonte deles não foi clonado porque isso exigiria dependências de compilação e não instala o aplicativo. FFmpeg e yt-dlp já existem no sistema; yt-dlp também é dependência isolada do pesquisador.

## Texto e roteiro

`humanizer/` contém o repositório e a licença MIT. A skill também foi instalada para este projeto em `.agents/skills/humanizer/SKILL.md`, então agentes compatíveis podem consultá-la ao revisar narração e textos. Use para clareza e voz própria; não para tentar contornar detectores. Confira que fatos, citações, números e referências permaneceram intactos.

`mattpocock-skills/` contém a coleção original. A skill `grill-me` e o auxiliar `grilling` foram copiados para `.agents/skills/`. Acione Grill Me apenas quando o usuário pedir uma entrevista para pensar decisões ainda abertas. Ela faz perguntas em rodadas e espera respostas; não é uma etapa automática de cada roteiro.

## Outros recursos opcionais

- `laya/` (Apache-2.0): modelo para decisões classificadas/ranqueadas com critérios explícitos; potencialmente útil para comparar pautas. A biblioteca e os pesos não foram instalados; depende de PyTorch e downloads de checkpoints. Não use para verificar fatos ou prever viralização.
- `scroll-craft/` (MIT): skill e recursos para páginas web com scrollytelling; habilidade local instalada em `.agents/skills/scroll-craft/`. Use para uma landing page de série/campanha, não para editar o vídeo. Recursos com geração de mídia podem chamar serviços externos pagos.
- `VoiceStudio/` (AGPL-3.0): app local para síntese, dublagem e transcrição; o código está clonado, mas app e pesos não foram instalados. O uso comercial depende dos termos do código e, separadamente, da licença do modelo/voz; exija consentimento para clonagem.
- `rea/` (MIT): ferramenta de agente para investigar software e reunir evidências técnicas. Está clonado; MCP e provedores de engenharia reversa não foram ativados. Use somente em software que você está autorizado a analisar; não é ferramenta de pesquisa de tendências.

OpenCut está em desenvolvimento; seu README sinaliza que a versão atual não substitui a clássica. Nenhum clone foi alterado. Auto-Editor e outros repositórios também podem exigir runtimes específicos; veja a documentação oficial antes de executar.

## Atualizar os clones

Cada subpasta é um clone Git independente. Antes de atualizar, salvar trabalho local; depois, conferir README, mudanças e licenças. Não executar scripts de repositório por rotina sem conferir o que fazem.
