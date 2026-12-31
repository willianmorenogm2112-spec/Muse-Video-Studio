#!/usr/bin/env python3
"""Info de midia multiplataforma: python scripts/media_info.py video.mp4"""
import json, subprocess, sys
def main(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate",
                        "-of", "json", path], capture_output=True, text=True)
    if r.returncode:
        print(r.stderr); return 1
    d = json.loads(r.stdout)
    print(f"duracao {float(d['format']['duration']):.2f}s  tamanho {int(d['format']['size'])/1e6:.1f}MB")
    for s in d["streams"]:
        extra = f" {s.get('width')}x{s.get('height')} @{s.get('r_frame_rate')}" if s["codec_type"] == "video" else ""
        print(f"{s['codec_type']}: {s['codec_name']}{extra}")
    return 0
if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
