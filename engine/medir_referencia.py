#!/usr/bin/env python3
"""Mede fluidez/dinamismo e áudio de um Short de referência (análise interna).
Uso: medir_referencia.py video.mp4 [video.pt-orig.vtt]
Saída: JSON com cortes (frame-diff), trechos quase-estáticos, LUFS, silêncios, wpm.
"""
import json, re, subprocess, sys
import numpy as np

W, H, FPS = 180, 320, 30

def frames_gray(path):
    p = subprocess.run(["ffmpeg","-v","error","-i",path,"-vf",f"fps={FPS},scale={W}:{H},format=gray",
                        "-f","rawvideo","-"], capture_output=True)
    a = np.frombuffer(p.stdout, dtype=np.uint8)
    n = len(a)//(W*H)
    return a[:n*W*H].reshape(n, H, W).astype(np.int16)

def motion(path):
    f = frames_gray(path)
    diff = np.abs(np.diff(f, axis=0)).mean(axis=(1,2))  # diff[i]: frame i -> i+1
    dur = len(f)/FPS
    # corte: salto grande de imagem (calibrado p/ animação 2D com legenda)
    cuts = [i for i,d in enumerate(diff) if d > 16 and (i==0 or diff[i-1] <= 16)]
    bounds = [0]+[c+1 for c in cuts]+[len(f)]
    shots = [(bounds[i+1]-bounds[i])/FPS for i in range(len(bounds)-1)]
    # trecho quase-estático: diff médio < 0.35 (só legenda/respiração mínima)
    static, run = [], 0
    for d in diff:
        run = run+1 if d < 0.35 else 0
        static.append(run)
    longest_static = max(static)/FPS if static else 0
    # micro-eventos: picos locais de diff acima de 1.2, separados >=0.2s
    events, last = 0, -99
    for i in range(1,len(diff)-1):
        if diff[i] > 1.2 and diff[i] >= diff[i-1] and diff[i] >= diff[i+1] and i-last >= 6:
            events += 1; last = i
    return {
        "duracao_s": round(dur,2), "frames": int(len(f)),
        "cortes_detectados": len(cuts),
        "cortes_por_min": round(len(cuts)/dur*60,1),
        "plano_mediano_s": round(float(np.median(shots)),2) if shots else None,
        "plano_max_s": round(max(shots),2) if shots else None,
        "planos_ate_2s_pct": round(100*np.mean([s<=2 for s in shots]),0) if shots else None,
        "maior_trecho_quase_estatico_s": round(longest_static,2),
        "pct_frames_movimento_visivel_diff_gt1": round(100*float(np.mean(diff>1)),1),
        "pct_frames_quase_parados_diff_lt0.35": round(100*float(np.mean(diff<0.35)),1),
        "diff_medio": round(float(diff.mean()),2),
        "micro_eventos_por_s": round(events/dur,2),
        "timestamps_cortes_s": [round((c+1)/FPS,2) for c in cuts],
    }

def audio(path):
    ln = subprocess.run(["ffmpeg","-i",path,"-af","loudnorm=print_format=json","-f","null","-"],
                        capture_output=True, text=True).stderr
    m = re.search(r"\{\s*\"input_i\".*?\}", ln, re.S)
    loud = json.loads(m.group(0)) if m else {}
    sil = subprocess.run(["ffmpeg","-i",path,"-af","silencedetect=noise=-38dB:d=0.22","-f","null","-"],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", sil)]
    durs = [float(x) for x in re.findall(r"silence_duration: ([\d.]+)", sil)]
    return {"lufs_integrado": loud.get("input_i"), "true_peak_dbtp": loud.get("input_tp"),
            "lra": loud.get("input_lra"),
            "silencios_gt_0.22s": len(durs),
            "maior_silencio_s": round(max(durs),2) if durs else 0,
            "silencios": [{"inicio":s,"dur":round(d,2)} for s,d in zip(starts,durs)]}

def vtt_words(path):
    txt = open(path, encoding="utf-8").read()
    words = []
    first = re.search(r"00:00:00\.\d+ -->[^\n]*\n\s*\n([^\n<]+)<", txt)
    if first and first.group(1).strip():
        words.append((0.08, first.group(1).strip()))
    for t,w in re.findall(r"<(\d+:\d+:\d+\.\d+)><c>\s*([^<]+)</c>", txt):
        h,m,s = t.split(":"); sec = int(h)*3600+int(m)*60+float(s)
        w = w.strip()
        if w and (not words or abs(sec-words[-1][0])>0.01 or w!=words[-1][1]):
            words.append((sec,w))
    words = [(t,w) for t,w in words if w not in ("[música]","[Música]")]
    gaps = [round(words[i+1][0]-words[i][0],2) for i in range(len(words)-1)]
    return {"palavras": len(words),
            "primeira_palavra_s": words[0][0] if words else None,
            "ultima_palavra_s": words[-1][0] if words else None,
            "pausas_entre_palavras_gt_0.45s": sum(1 for g in gaps if g>0.45),
            "maior_gap_palavras_s": max(gaps) if gaps else None,
            "transcricao": " ".join(w for _,w in words)}

if __name__ == "__main__":
    out = {"video": sys.argv[1], "movimento": motion(sys.argv[1]), "audio": audio(sys.argv[1])}
    if len(sys.argv) > 2:
        v = vtt_words(sys.argv[2]); out["voz"] = v
        span = (v["ultima_palavra_s"] or 0) - (v["primeira_palavra_s"] or 0)
        out["voz"]["wpm_span_fala"] = round(v["palavras"]/span*60) if span else None
    print(json.dumps(out, ensure_ascii=False, indent=1))

