# voice.wav via FLAC Base64 (48kHz mono, lossless)

Partes: 4 arquivos voice_flac_01.b64 .. voice_flac_04.b64 (Base64 UTF-8, ~350KB cada)
FLAC: 948880 bytes, sha256 9888e4f046b897cdfa1927e94c90e039d96e773e585ec20d98131b7b6fe30b4a
Original: voice.wav 48000Hz mono 16-bit, 27.91s (2 vozes limpas, sem trilha)

Decodificar (Linux/macOS/Git Bash):
  cat assets_3d/voice_flac_*.b64 | tr -d '\n' | base64 -d > voice.flac
  ffmpeg -i voice.flac -ac 1 -ar 48000 -c:a pcm_s16le voice.wav

PowerShell:
  $b64 = (Get-Content assets_3d/voice_flac_*.b64 -Raw) -replace '\s',''
  [IO.File]::WriteAllBytes('voice.flac',[Convert]::FromBase64String($b64))
  ffmpeg -i voice.flac -ac 1 -ar 48000 -c:a pcm_s16le voice.wav
