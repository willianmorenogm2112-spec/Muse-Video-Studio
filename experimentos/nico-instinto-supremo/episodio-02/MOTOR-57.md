# EP02 · Motor 5.7

O arquivo final fica em `v57_final/Nico-02-V5.7.mp4`. A montagem mantém a voz de `voz.wav`, usa a trilha instrumental original `trilha57.flac` e recua a música durante as falas. A versão 5.6 continua em `v5_out`.

## Reproduzir

Na pasta deste episódio, com o ambiente Python do projeto, FFmpeg, ffprobe, GPU com NVENC e o compositor disponíveis, execute em ordem.

```sh
python ../engine_v5/validation/qa_v5.py
python qa_contact.py
python montar_ep02.py
python comparar57.py
```

Use `--juntar` em montar_ep02.py somente se as sete partes já correspondem ao código atual. O comparativo mostra a versão anterior à esquerda e a atual à direita. O som vem da atual.

## Animar os próximos planos

* Em `skeleton/rig_v5.py`, a compressão vira deslocamento do quadril e flexão da coluna. Não multiplique a escala do rosto ou dos braços para simular peso.
* Em `animation/acting57.py`, as poses de preparação, provocação e protesto usam segundos relativos ao plano. O pulso é um alvo espacial. Verifique a silhueta com a rotação do tórax aplicada.
* Na corrida, a fase depende da distância. A calibração atual usa 131 unidades por radiano e escala de 1,48. Recalibre ambos juntos se mudar a escala do rival.
* No toque, resolva a palma após o desenho de Nico e antes da composição. O alvo é uma aproximação da manga a partir da articulação do ombro. A distância geométrica não mede a oclusão visual dos dedos.
* Em saltos de posição maiores que 170 unidades locais, o motor descarta a inércia anterior. Confira os primeiros quadros após cada corte.
* A câmera e os movimentos da roupa precisam ser avaliados em sequência. A folha de quadros isolados reinicia a física e serve apenas para enquadramento.

## Revisão em velocidade normal

Observe a mão explicando a regra entre 7 e 9 s, o apoio do tênis em 9 a 12 s, a mudança de pose em 12,6 s, a aterrissagem após 15 s, os saltos entre 17 e 22 s, o toque aos 39,35 s e a reação até 44,75 s. Confira se o silêncio deixa a virada legível e se o acorde final respeita a última fala.
