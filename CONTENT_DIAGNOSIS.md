# Diagnóstico de canal e melhoria de conteúdo

Use este fluxo quando o pedido for “melhore meu canal/conteúdo”, escolha de nicho, estilo, formato recorrente ou pauta seguinte. **Outlier Lab** reúne dados e experimentos no navegador; **viral-scout** descobre tendências/outliers por tema; esta pasta preserva evidência, contexto e decisão editorial.

## Antes da análise

Peça material que permita observar o canal real: URL/handles, público/idioma/região, 5–10 vídeos recentes (incluindo os melhores e os medianos), duração/formato, e métricas disponíveis. Para diagnóstico de conteúdo, use roteiro/transcrição e timestamps; para entender retenção, impressões, CTR, duração média e gráfico de retenção do YouTube Studio são mais úteis que visualizações totais isoladas. Se ainda não há canal, use 3–5 ideias por nicho e identifique a análise como hipótese pré-lançamento.

Não peça senha, cookies, refresh token nem chave de API no chat. O usuário deve conectar as contas no próprio aplicativo e manter chaves em armazenamento local. Sem dados próprios, não afirme que o diagnóstico cobre o público real do usuário.

## Roteiro de análise

1. **Contexto do canal:** resuma promessa, público, assuntos recorrentes, formatos e estilo. Registre o que está confirmado e o que ainda é palpite.
2. **Desempenho relativo:** no Outlier Lab, compare Shorts com Shorts e vídeos longos com vídeos longos. Procure vídeos que superam a mediana recente do próprio canal, não apenas os de maior visualização acumulada. Confira quantidade de amostras e janela usada.
3. **Assista ao conteúdo:** observe primeiros segundos, progressão, ritmo, densidade visual, clareza da promessa, cortes, áudio, narrativa e conclusão. Use transcrições, notas com timestamps, cenas e retenção do dono do canal. Não conclua estilo só pelo título ou views.
4. **Explique o desempenho com evidência:** ligue cada hipótese a vídeos/timestamps/métricas. Separe o que co-ocorreu do que pode ter causado a diferença; não declare que um padrão “fez viralizar”.
5. **Nicho e lacunas:** use pesquisa de palavras-chave/outliers e comentários para ver demanda, concorrência e perguntas sem boa resposta. Avalie se o tema encaixa na promessa e se o canal tem uma contribuição própria.
6. **Teste alternativas:** use Idea Board/Audience Lab para comparar ideias, ganchos, títulos, aberturas, roteiros e thumbnails. Trate avatares/reação simulada como hipótese exploratória, não como substituto de público real ou teste A/B.
7. **Recomende poucos passos:** entregue 3 ideias priorizadas, cada uma com evidência, ângulo próprio, formato, estilo visual, custo/esforço, risco e métrica para avaliar. Inclua 1 experimento pequeno para a próxima publicação.
8. **Feche o ciclo:** depois de publicar, compare previsão com dados reais de 48h/7d ou janelas disponíveis e registre aprendizado em `research/RESULTS.csv` e no perfil do canal. Atualize a estratégia somente quando o sinal se repetir.

## Instalar Outlier Lab

O código-fonte foi clonado em `repos/outlier-lab/`. Para usar como extensão, siga o README e `docs/getting-started.md` do repositório: baixe o ZIP de release, extraia numa pasta permanente **fora do OneDrive** e carregue-a em `chrome://extensions` (Developer mode → Load unpacked). O projeto recomenda esse caminho externo para a extensão manter o mesmo ID e seus dados locais. Funciona também no Edge e Brave.

A busca de dados públicos pede uma chave própria do YouTube Data API v3. Insights de IA são opcionais; para seus próprios dados de retenção/CTR, conecte o canal via Google no próprio Outlier Lab. Leia a tela de privacidade do provedor antes de enviar roteiro inédito; para manter rascunhos locais, use Ollama/LM Studio ou deixe IA desligada.

## Relatório a entregar

### O que os dados mostram

Tabela: vídeo | formato/duração | desempenho vs. mediana | observação no vídeo/retention | confiança.

### O que testar agora

Tabela: hipótese | versão/ideia | público | custo | métrica | condição para manter ou descartar.

Evite receitas universais e previsões de algoritmo. Recomendações devem variar com formato, fase do canal, língua, região e objetivo.
