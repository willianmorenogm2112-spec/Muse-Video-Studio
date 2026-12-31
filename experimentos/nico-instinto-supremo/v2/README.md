# Queimada V2 · Instinto Supremo

Teste original de transformação e cinco esquivas, renderizado em 1080×1920 a 60 FPS.

- src: 13 componentes do motor procedural.
- assets/audio: vozes e trilha a 48 kHz.
- out/Instinto-Supremo-V2.mp4: teste de 12 segundos.
- qa: comparação corrigida, poses e trajetórias.
- docs: avaliação técnica e roteiro.

No Windows, com o ambiente local configurado:

    .venv\Scripts\python.exe src\sound_director.py
    .venv\Scripts\python.exe srcender_pipeline.py
    .venv\Scripts\python.exe src\quality_control.py

A comparação de ritmo usa amostragem fixa a 30 FPS. Métricas de quadros avaliam atividade visual. Atuação e naturalidade ainda exigem revisão humana.
