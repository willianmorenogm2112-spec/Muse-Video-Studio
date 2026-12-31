# NICO ENGINE V5 — Relatório Artístico e Comparativo V4 vs V5

## 1. Evolução Perceptível (Inspeção Quadro a Quadro)

A comparação direta entre `Nico-01.mp4` (V4 — commit `dc62458`) e os renders da V5 no mesmo intervalo prioritário (**29–44s**), além dos testes de rivais e câmera aérea, demonstra melhorias imediatamente visíveis em velocidade normal (1x) e câmera lenta (0.5x):

1. **Anatomia e Malhas Deformáveis:**
   - **V4:** Braços e pernas desenhados como trapézios retos com círculos sobrepostos nas articulações, gerando aparência de boneco articulado com emendas visíveis nas dobras (especialmente em `t=39.83s`, `40.48s` e `41.97s`).
   - **V5:** Malha contínua de 2 segmentos (`draw_deformable_limb`) com preservação de volume e bulge muscular corretivo nas flexões + malha 9x5 no tronco com dobras dinâmicas + pescoço com sombra de mandíbula + clavículas independentes. As articulações dobram de forma orgânica e contínua.

2. **Design de Personagens, Expressões e Mãos:**
   - **Nico:** Mandíbula anime mais elegante, olhos com 3 camadas de íris + filamentos radiais + cílios caligráficos de espessura variável, 12 expressões reutilizáveis e 9 poses de mão com dedos esculpidos e polegar sem inversão. Corrigida a piscada espremida de `t=43.77s`.
   - **Rivais (#5 Cinco e #8 Oito):** Redesenhados do zero com rostos anime esculpidos, olhos expressivos com brilho especular, cabelo cacheado orgânico no #5 (substituindo as 7 bolinhas da V4), malhas de membros e mãos articuladas.
   - **Câmera Aérea (`t=17.8s`, `26.6s`, `47.2s`):** Reconstruída com Nico articulado de cima (ombros, braços, mãos, cabelo multicamada com grampo dourado, faixa esvoaçante e tênis em perspectiva).

3. **Transformação de 10 Estágios e VFX GPU:**
   - Eliminada a camisa cinza opaca no meio da transformação (`t=36.20s`), substituída por transição energética luminosa (`energy_transition_rgb`).
   - Adicionados: **impact frames sakuga em P&B** no pico da detonação (`t=35.58s` e `36.55s`), ondas de choque no chão, rachaduras iluminadas, detritos levitando e voando, silhueta espectral, ghost echo afterimages nas 5 esquivas, e pipeline **ModernGL RTX 4060** (bloom seletivo calibrado para preservar tons de pele, distorção de calor, DOF nas bordas, motion blur, aberração cromática nos impactos e color grading).

4. **Sound Design Cinematográfico:**
   - Preservadas integralmente a narração aprovada (Gemini 3.8 Flash TTS — voz Mako) e a trilha original (Lyria).
   - Adicionados whooshes com efeito Doppler estéreo, sub-bass impacts com transientes metálicos, riser de tensão, crepitar elétrico da aura, rachaduras/detritos, atrito de tênis na quadra e sidechain ducking dinâmico sob a voz.
   - Medição EBU R128 verificada: **-14.3 LUFS** integrado e **-1.1 dBTP** true peak (dentro das metas -16 a -14 LUFS e <= -1 dBTP).

## 2. Entregáveis Visuais e de Vídeo Gerados

- Prancha de personagens (turnarounds, 12 expressões e 9 mãos): `episodio-01/v5_out/prancha-personagens-v5.jpg`
- Prancha de quadros-chave (29–44s): `episodio-01/v5_out/quadros-chave-29-44-v5.jpg`
- Prancha de rivais e câmera aérea: `episodio-01/v5_out/quadros-rivais-e-aerea-v5.jpg`
- Prancha do episódio completo: `episodio-01/v5_out/quadros-chave-episodio-v5.jpg`
- Vídeo de teste prioritário (15s, 29–44s): `episodio-01/v5_out/Teste-15s-V5.mp4`
- Testes de rivais: `episodio-01/v5_out/Teste-Cinco-V5.mp4` e `Teste-Oito-Clones-V5.mp4`
- Comparativo V4 vs V5 (1x): `episodio-01/v5_out/Comparativo-V4-vs-V5-15s.mp4`
- Comparativo V4 vs V5 (0.5x câmera lenta): `episodio-01/v5_out/Comparativo-V4-vs-V5-SlowMo-0.5x.mp4`
- Episódio completo V5 (60s, 60fps): `episodio-01/v5_out/Nico-01-V5.mp4`
