"""Verifica vídeo e áudio decodificados e detecta congelamentos."""

import json
from subprocess import check_output
import numpy as np

file = "Nico-01.mp4"
info = json.loads(
    check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", file])
)
video, audio = info["streams"]
assert video["codec_name"] == "h264" and audio["codec_name"] == "aac"
assert (video["width"], video["height"], video["avg_frame_rate"]) == (720, 1280, "60/1")
assert abs(float(audio["duration"]) - 60) < 0.05


def decode(args):
    return check_output(
        ["ffmpeg", "-xerror", "-loglevel", "error", "-i", file, *args.split(), "-"]
    )


frames = np.frombuffer(
    decode("-an -vf scale=90:160 -pix_fmt gray -f rawvideo"), np.uint8
).reshape(-1, 160, 90)
assert len(frames) == 3600
cut = np.flatnonzero(np.any(frames[1:] != frames[:-1], axis=(1, 2))) + 1
hold = max(np.diff(np.r_[0, cut, len(frames)]))
assert hold < 12, hold
samples = np.frombuffer(decode("-vn -ar 48000 -ac 2 -f f32le"), "<f4")
assert np.isfinite(samples).all() and 0.1 < np.max(abs(samples)) < 1
print(
    f"{len(frames)} frames, maior sequência idêntica: {hold}, pico de áudio: {20 * np.log10(np.max(abs(samples))):.2f} dBFS"
)
