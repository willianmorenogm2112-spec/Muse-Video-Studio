# Configuração de Voz no Google Flow / Gemini TTS — Episódio 02 ("Sempre no Mesmo Lugar")

Este arquivo contém o roteiro de voz formatado para você gerar e baixar no **Google Flow** (ou **Gemini 3.8 Flash TTS — voz Mako, Português Brasileiro**).

---

## 1. Como configurar no Flow / Gemini TTS

- **Voz:** `Mako` (Português Brasileiro — mesma voz aprovada do Episódio 01).
- **Estilo / Direção de Atuação (cole no campo de instruções de estilo):**
  > Narração e diálogos de anime brasileiro de ação e comédia (ritmo rápido de YouTube Shorts). Comece em tensão explosiva no gancho, faça a aposta com tom provocador, acelere com empolgação na super velocidade e nos teletransportes, abra pausa dramática e silenciosa quando o Um para de correr, e termine COMPLETAMENTE SECO na frase final.
- **Onde salvar o áudio baixado:**
  Salve o arquivo baixado como:
  `experimentos/nico-instinto-supremo/episodio-02/voz.wav` *(ou `voz.mp3` — o motor V5 detecta automaticamente ambos, calcula o lip-sync da boca e aplica sidechain ducking na trilha e nos efeitos!)*.

---

## 2. Texto Pronto para Colar — Prévia de 15 Segundos

*(Cole exatamente o bloco abaixo se quiser gerar primeiro só o áudio da prévia de 15s)*:

```text
[Tenso, provocador] Aposto que te pego... sem dar um passo!
[Confiante, provocando] Já perdeu!
[Narrador acelerado] No pega-pega de hoje, cada um escolhe um poder de anime!
O Um escolheu... super velocidade!
[Empolgado, rápido] Mas o Nico ativou o Teletransporte do Relâmpago!
Sumiu! Atrás de você!
[Misterioso, baixando o tom] Só que o Um... percebeu um padrão.
```

---

## 3. Texto Pronto para Colar — Episódio Completo (60 Segundos)

```text
[Tenso, provocador] Aposto que te pego... sem dar um passo!
[Confiante, provocando] Já perdeu!
[Narrador dinâmico] No pega-pega de hoje, cada um escolhe um poder de anime. Só tem uma regra: tocou no ombro, tá pego!
[Acelerado] O Um escolheu super velocidade!
[Rápido] Quase! Muito lento!
[Épico] Porque o Nico escolheu... o Teletransporte do Relâmpago!
Um flash... sumiu! Aqui em cima! Atrás de você! Nem chegou perto!
[Curioso, diminuindo ritmo] Só que o Um percebeu um padrão. Olha de cima! Toda vez que o Nico foge pra se exibir... ele aparece exatamente atrás das costas do rival!
[Silêncio tenso, calmo] Então o Um parou de correr.
[Nico confuso] Ué... desistiu?
[Sussurro tenso] Silêncio na quadra. O Nico sorriu... e sumiu num raio!
[Nico confiante] Tô aqui!
[Rival #1 seco, impacto] PEGO!
[Nico em choque, gritando] QUÊ?! Eu teletransportei na velocidade da luz! Como você me pegou sem sair do lugar?!
[Rival #1 completamente seco] Você sempre aparece no mesmo lugar.
```

---

## 4. Depois de Baixar o Áudio

Basta colocar `voz.wav` (ou `voz.mp3`) dentro de `experimentos/nico-instinto-supremo/episodio-02/` e rodar:

```powershell
cd experimentos/nico-instinto-supremo/episodio-02
python filme_ep02.py
```

O `filme_ep02.py` detecta o arquivo automaticamente, sincroniza a boca dos personagens pelo envelope da voz e mixa com sidechain ducking em `-15 LUFS`.
