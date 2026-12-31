#!/usr/bin/env python3
"""Versao multiplataforma de check-tools.ps1 (Windows/Linux/macOS)."""
import shutil, subprocess, sys
TOOLS = ["ffmpeg", "ffprobe", "git", "node", "npm", "python3", "yt-dlp"]
def main():
    missing = []
    for t in TOOLS:
        path = shutil.which(t) or (shutil.which("python") if t == "python3" else None)
        print(f"{'OK  ' if path else 'FALTA'} {t} {path or ''}")
        if not path:
            missing.append(t)
    try:
        import numpy  # noqa
        print("OK   numpy (qa_gate)")
    except ImportError:
        print("FALTA numpy — pip install numpy (qa_gate)")
        missing.append("numpy")
    return 1 if missing else 0
if __name__ == "__main__":
    sys.exit(main())
