# Padrão V15.2 — Vídeo Longo Widescreen (`16:9`, `1920x1080`, 60 FPS) + Arquitetura Multi-Camadas (`4–8+ Minutos`)

Este guia consolida a evolução do motor `motion-studio-pack` para episódios longos curtos (`~2 min`) e **episódios longos maiores (`4 a 8+ min`)** capazes de sustentar retenção média acima de `55%–65%` e gerar maratona no canal.

---

## 1. Lições Empíricas dos Dados Reais (Shorts V15 -> Vídeo Longo V15.2)

1. **O que funcionou em `Nunca Beba Água Depois de Pimenta!` (`Ru4T7uKapDA`):**
   - `3,0 mil` views em ~8h (`68,3%` continuaram assistindo, `+117` likes, `+18` inscritos), puxado por erro universal cotidiano + **Bugui Teimoso com lógica aparentemente inteligente** + corte microscópico interno (`TRPV1`).
2. **Regras aprendidas para reter vídeos longos inteiros:**
   - **Proibido resolver antes dos últimos 8–10%:** O objetivo final (`🔒`) precisa ficar visualmente trancado no HUD (`progressHud` e `depthLadder`).
   - **Zero palavrão desviando comentários:** Usar bordões físicos absurdos para que comentários debatam os mitos e camadas do vídeo.
   - **Substituir encerramento morto por Ponte de Maratona:** Nos últimos 8–10s usar `B.long16x9.nextEpisodeBridge` ligando a última camada ao próximo episódio na Tela Final.

---

## 2. Estrutura de 6 Camadas para Vídeos Longos Maiores (`4 a 8 Minutos`)

Em vez de 1 única pergunta esticada, o episódio longo desce progressivamente por **6 Camadas de Profundidade** (tempo recomendado: **40s–75s por camada**, com corte visual a cada **3–5s**):

| Camada | % do Vídeo | Função Dramática & Visual | Ferramentas do Motor `16:9` |
|---|---|---|---|
| **Camada 1 — Superfície / O Erro Comum** | `0% – 14%` | Gancho *In Media Res* no erro que 90% faz + mostra as **6 Camadas no scanner** (`depthLadder` com a 6ª trancada `🔒`) | `testArenaLab`, `depthLadder(0)`, `chapterCard` |
| **Camada 2 — Lógica Torta #1 (Tempo / Entrada)** | `14% – 30%` | Bugui aplica o 1º atalho "inteligente" (`channelTermBadge`: *"LÓGICA TORTA #1"*). Parece aliviar por 3s (**"Falso Alívio"**), depois inverte | `kitchenWidescreen`, `stubbornPlanCard`, `channelTermBadge` |
| **Camada 3 — Descida ao Sistema / Pressão** | `30% – 48%` | O fenômeno sai da superfície e entra no sangue/digestão/circuito. **Ponte Anti-Saída (`bridgeHookBanner`)** 3s antes da virada! | `layeredCutaway16x9(activeLayer: 1..2)`, `bridgeHookBanner` |
| **Camada 4 — Nervos, Órgãos & Reação em Cadeia** | `48% – 66%` | Tela dividida ao vivo: teimosia do Bugui à esquerda × colapso interno à direita (**"Alarme Falso do Cérebro"**) | `splitShowdown16x9`, `bodyMicro16x9` |
| **Camada 5 — Limite Crítico & Escalada no Tempo** | `66% – 86%` | Sinais vitais no extremo (`timelineEscalation16x9`: `BPM`, `TEMP`, `ENERGIA ATP`, `RISCO`), corte seco de música no bordão cômico | `timelineEscalation16x9(stageIdx: 3..4)`, `close_bugui` |
| **Camada 6 — Protocolo Real (`🔓`) + Ponte de Maratona** | `86% – 100%` | Destrava o cadeado no momento final, explica o mecanismo exato que resolve sem efeito rebote e conecta à **Próxima Camada no Canal** | `two_shot`, `nextEpisodeBridge` |

---

## 3. Dicionário Oficial de Termos & Gatilhos de Retenção do Canal

Repetir estes 5 termos em narração e com `B.long16x9.channelTermBadge` / `bridgeHookBanner` cria identidade própria no canal e combate quedas de retenção:

1. **`LÓGICA TORTA DO BUGUI`** — O argumento pseudo-lógico e confiante que quase todo mundo acredita (*"gelo apaga fogo"*, *"banho frio baixa febre"*, *"refrigerante empurra pimenta"*).
2. **`FALSO ALÍVIO`** — Quando a solução errada parece melhorar nos primeiros 3–10 segundos (ex.: frescor momentâneo), criando o gancho perfeito: *"Só que isso é Falso Alívio na Camada 1 — na Camada 2 piora o triplo!"*.
3. **`ALARME FALSO DO CÉREBRO`** — Quando o receptor/sensor engana o sistema nervoso e o próprio corpo causa o estrago (suor extremo, pânico, taquicardia, vasoconstrição).
4. **`CADEADO DA CAMADA FINAL (🔒)`** — Símbolo permanente em `progressHud` e `depthLadder` lembrando que o método real só abre após testar todas as armadilhas.
5. **`PONTE DE MARATONA`** — Fechamento ativo que transforma o fim da história no prólogo do próximo vídeo (`B.long16x9.nextEpisodeBridge` + card 16:9 clicável).

---

## 4. Pipeline Áudio/Vídeo para Episódios Longos de 4–8 Minutos

1. Estruture `projects/<slug>/script.json` marcando `"chapter"` ou `"layer"` em cada fala.
2. Gere o áudio AI Studio (`Charon` + `Puck`) em lotes de ~45–60s (`voice_part1_raw.wav`, `voice_part2_raw.wav`, `voice_part3_raw.wav`...).
3. Execute `python engine/tools/build_long_audio.py projects/<slug> --fps 60` — gera automaticamente `voice.wav`, `words.js`, `voice_envelope.js`, `legendas.srt` e **`youtube_chapters.txt`** com timestamps `MM:SS` para colar na descrição do YouTube.
4. Adicione trilhas pontuais com `Film.musicTracks([...])` (silêncio no gancho `0–2s` e no clímax).
5. Valide com `snap.mjs` e `check.mjs projects/<slug> --v6` antes de publicar, e configure o `Vídeo relacionado` de 2–3 Shorts derivados apontando para este vídeo longo.

---

## 5. Matriz de 12 Temas Multi-Camadas (`4 Arquétipos`, Ideais para `4–8+ Minutos`)

### Arquétipo A — Mitos Domésticos com "Falso Alívio" (4 Camadas de Erro Humano)
1. **Por Que Quase Tudo Que Você Faz Pra Apagar Pimenta PIORA Tudo?** *(Boca ➔ Papilas TRPV1 ➔ Cérebro/Adrenalina ➔ Caso Carolina Reaper ➔ Caseína)*
2. **Por Que Pasta de Dente, Manteiga e Gelo PIORAM Queimaduras?** *(Superfície ➔ Isolamento térmico retendo calor na derme ➔ Necrose celular ➔ Bolha & infecção ➔ Água corrente a 15–20°C)*
3. **Por Que Banho Gelado e Álcool Disparam Ainda Mais a Febre?** *(Pele esfria [Falso Alívio] ➔ Hipotálamo interpreta ataque ➔ Tremores musculares elevam calor interno ➔ Taquicardia ➔ Dissipação correta)*

### Arquétipo B — Cascata Química & Metabólica (Escalada Temporal)
4. **O Que Acontece Camada por Camada Se Você Tomar 5 Energéticos + Café?** *(Minuto 5: Boca/Estômago ➔ Minuto 30: Bloqueio de Adenosina ➔ Hora 1: Pico de Insulina + Coração ➔ Hora 4: Rebote de Exaustão ➔ Limite Seguro)*
5. **O Que Acontece Se Você Ficar 48h Só Bebendo Refrigerante Sem Água Pura?** *(Glicose & Ácido ➔ Sangue hiperosmolar ➔ Rins sequestrando água celular ➔ Cérebro desidratado ➔ Colapso metabólico)*
6. **Por Que Comer Gordura + Açúcar Juntos Bugam Seu Cérebro Igual Vício?** *(Língua ➔ Dupla via de recompensa ➔ Dopamina x Insulina ➔ Queda de saciedade ➔ Como reequilibrar)*

### Arquétipo C — Física Extrema Aplicada ao Corpo (Pressão, Inércia & Eletricidade)
7. **Segurar Espirro, Bocejo e Tosse: As 5 Camadas da Pressão Interna** *(Nariz fechado ➔ Seios nasais ➔ Tímpano/Ouvido médio ➔ Vasos oculares/Garganta ➔ Técnica real sem bloqueio)*
8. **O Que Acontece Quando Um Raio Cai Perto de Você em 5 Camadas de Microssegundos?** *(Ionização do ar ➔ Corrente de passo no solo ➔ Pele/Arco superficial ➔ Coração/Sistema nervoso ➔ Abrigo físico correto)*
9. **Mergulhar Sem Soltar o Ar ou Subir Rápido Demais: O Bug da Pressão (Lei de Boyle)** *(1m piscina ➔ 10m pressão dobrada ➔ Alvéolos pulmonares ➔ Bolhas no sangue ➔ Regra real da descompressão)*

### Arquétipo D — Engenharia do Limite & Desastres Cotidianos (Causa × Raio-X)
10. **Por Que Jogar Água em Óleo Quente ou Bateria de Lítio Vira Explosão?** *(Faísca ➔ Vapor instantâneo 1.700× ➔ Gás H₂ inflamável ➔ Frente térmica ➔ Abafamento químico correto)*
11. **O Que Acontece Com Seu Celular a 60°C, -20°C e 100% Todo Dia?** *(Tela/Sensor ➔ Cátodo/Ânodo ➔ Separador derretendo ➔ Fuga térmica ➔ Faixa 20%–80%)*
12. **O Que Acontece Se Todo Mundo Pular Junto ou Parar Todos os Relógios/Satélites GPS?** *(Solo/Sismo ➔ Atmosfera/Órbita ➔ Sincronização atômica em bancos/aviões ➔ Colapso logístico ➔ Redundância real)*
