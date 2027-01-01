"""Validate the EP02 master and export matched full-speed clips for review."""
from pathlib import Path
import json
import subprocess as sp

BASE = Path(__file__).resolve().parent
OUT = BASE / "v57_final"
MASTER = OUT / "Nico-02-V5.7.mp4"
OLD = BASE / "v5_out" / "Nico-02-V5.6.mp4"


def check_master(path):
    data = json.loads(sp.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)]))
    video = next(s for s in data["streams"] if s["codec_type"] == "video")
    audio = next(s for s in data["streams"] if s["codec_type"] == "audio")
    assert (video["width"], video["height"], video["r_frame_rate"]) == (720,1280,"60/1")
    assert int(video["nb_frames"]) == 2880
    assert abs(float(video["duration"]) - 48.) < .001
    assert abs(float(audio["duration"]) - 48.) < .03
    sp.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-f","null","-"],check=True)


def compare():
    check_master(MASTER)
    check_master(OLD)
    # Cuts at exact 60 Hz boundaries. Each pair has identical source time.
    clips = [(561,825),(825,1347),(2172,2685)]
    parts = []
    order = ""
    for i,(start,end) in enumerate(clips):
        for stream in (0,1):
            parts.append(f"[{stream}:v]trim=start_frame={start}:end_frame={end},setpts=PTS-STARTPTS,scale=504:896[p{i}_{stream}]")
        parts.append(f"[p{i}_0][p{i}_1]hstack[p{i}]")
        parts.append(f"[1:a]atrim=start={start/60}:end={end/60},asetpts=PTS-STARTPTS[a{i}]")
        order += f"[p{i}][a{i}]"
    parts.append(order+f"concat=n={len(clips)}:v=1:a=1[v][a]")
    sp.run(["ffmpeg","-v","error","-y","-i",str(OLD),"-i",str(MASTER),
            "-filter_complex",";".join(parts),"-map","[v]","-map","[a]",
            "-c:v","libx264","-preset","veryfast","-crf","17","-c:a","aac",
            "-b:a","192k","-movflags","+faststart",str(OUT/"Comparativo-57.mp4")],check=True)


if __name__ == "__main__":
    compare()
