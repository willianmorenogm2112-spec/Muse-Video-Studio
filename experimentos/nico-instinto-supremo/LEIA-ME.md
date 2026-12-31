# Nico · Instinto Supremo

Para episódios novos, siga o [padrão de direção da série](PADRAO-NICO.md) e use o [episódio 01](episodio-01/README.md) como base.

Teste original de 12 segundos em 720 × 1280, 60 quadros por segundo.

## Reprodução
No Windows com Python 3.12, fonte Arial Black e ffmpeg no PATH, execute na pasta extraída

```powershell
python -m pip install -r requirements.txt
python mix.py
python quadra.py preview
python quadra.py
python conferir.py
```

A animação usa desenhos vetoriais construídos em Skia. A tabela keys de quadra.py controla quadril, inclinação, salto, abertura dos braços e olhar. A função shot monta a câmera, o cenário, as bolas e as legendas. A sequência tem 720 quadros.

## Áudio
Voz Mako no Gemini 3.8 Flash TTS, gerada no Google AI Studio. mako.wav preserva a interpretação com cabeçalho normalizado e amostragem de 48 kHz. O mix divide a gravação em três partes para abrir as pausas. A música instrumental original foi gerada com Sound. Os efeitos de pulso, deslocamento e impacto foram sintetizados no código.

## Narração
Cinco bolas na sua direção! E só sobrou você na queimada. Fecha os olhos... INSTINTO SUPREMO! Ele desviou de todas!

## Direção
Abertura urgente, respiração curta, sussurro no close dos olhos e grito no despertar. Aumentar o espaço da música durante as cinco esquivas. A frase final entra quando Nico recupera o equilíbrio.
