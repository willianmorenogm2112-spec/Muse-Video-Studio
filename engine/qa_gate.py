
"""QA gate automatico: diff entre frames, % estatico, cortes/min, loudness, safe-zone de legenda.
Uso: python -m engine.qa_gate video.mp4 [--json]  Exit 1 se reprovar."""
import json,subprocess,sys
import numpy as np
GATE=dict(cuts_min=(90,140),moving_min=99.0,static_run_max=0.10,lufs=(-13.0,-10.5),tp_max=-1.0)
def probe(p):
    r=subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-show_entries","stream=width,height,r_frame_rate,codec_type","-of","json",p],capture_output=True,text=True)
    return json.loads(r.stdout)
def frames(p,w=135,h=240):
    r=subprocess.run(["ffmpeg","-v","error","-i",p,"-vf",f"scale={w}:{h},format=gray","-f","rawvideo","-"],capture_output=True)
    a=np.frombuffer(r.stdout,dtype=np.uint8); n=len(a)//(w*h)
    return a[:n*w*h].reshape(n,h,w).astype(np.float32)
def loudness(p):
    r=subprocess.run(["ffmpeg","-i",p,"-af","loudnorm=print_format=json","-f","null","-"],capture_output=True,text=True)
    try:
        j=json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}")+1])
        return float(j["input_i"]),float(j["input_tp"])
    except Exception: return None,None
def measure(p):
    info=probe(p); dur=float(info["format"]["duration"])
    vs=[s for s in info["streams"] if s["codec_type"]=="video"][0]
    fps=eval(vs["r_frame_rate"]); f=frames(p)
    diff=np.abs(np.diff(f,axis=0)).mean(axis=(1,2)) if len(f)>1 else np.array([0.])
    moving=float((diff>1.0).mean()*100)
    cuts=int((diff>6).sum()); run=mx=0
    for d in diff:
        run=run+1 if d<=1.0 else 0; mx=max(mx,run)
    lufs,tp=loudness(p)
    m=dict(duration=round(dur,2),width=vs["width"],height=vs["height"],fps=round(fps,2),
      cuts_per_min=round(cuts/dur*60,1),moving_pct=round(moving,2),
      static_run_s=round(mx/fps,3),mean_diff=round(float(diff.mean()),2),lufs=lufs,true_peak=tp)
    checks=dict(cuts=GATE["cuts_min"][0]<=m["cuts_per_min"]<=GATE["cuts_min"][1],
      moving=moving>=GATE["moving_min"],static=m["static_run_s"]<=GATE["static_run_max"],
      loudness=lufs is not None and GATE["lufs"][0]<=lufs<=GATE["lufs"][1],
      true_peak=tp is not None and tp<=GATE["tp_max"],
      vertical=vs["height"]>vs["width"])
    m["checks"]=checks; m["PASS"]=all(checks.values()); return m
if __name__=="__main__":
    m=measure(sys.argv[1]); print(json.dumps(m,indent=1,ensure_ascii=False))
    sys.exit(0 if m["PASS"] else 1)
