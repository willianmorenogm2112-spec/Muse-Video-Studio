
"""Render de prova 6s: camera por beat + punch + legenda safe-zone + SFX no beat.
Sem assets externos: formas geometricas so pra provar o motor (personagem final = asset ilustrado)."""
import math,subprocess,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,".")
from engine.motion import camera,beat_grid
W,H,FPS,DUR=540,960,30,6.0
def font(s):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]:
        try: return ImageFont.truetype(p,s)
        except Exception: pass
    return ImageFont.load_default()
def frame(t):
    mode=["impact","push","whip","orbit","track","impact"][int(t)%6]
    sc,dx,dy=camera(t%1,1,mode)
    bg=[(18,10,48),(48,10,30),(10,40,48),(40,30,5)][int(t*2.5)%4]
    img=Image.new("RGB",(W,H),bg); d=ImageDraw.Draw(img)
    cx,cy=W//2+int(dx*W),H//2+int(dy*H); r=int(150*sc)
    for i in range(12):
        a=t*2+i*math.pi/6
        d.line([cx,cy,cx+int(math.cos(a)*420),cy+int(math.sin(a)*420)],fill=(70,40,140),width=6)
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(255,209,102),outline=(255,255,255),width=8)
    d.ellipse([cx-55,cy-40,cx-15,cy],fill=(20,20,30)); d.ellipse([cx+15,cy-40,cx+55,cy],fill=(20,20,30))
    d.arc([cx-70,cy-10,cx+70,cy+90],0,180,fill=(20,20,30),width=10)
    words=["ZA WARUDO!","450 ms!","ELE SALVOU?","TEMPO PARADO!","200 ms!","LOOP!"]
    txt=words[int(t)%6]; f=font(54)
    tw=d.textlength(txt,font=f); y=int(H*0.68)
    d.rounded_rectangle([(W-tw)/2-18,y-10,(W+tw)/2+18,y+72],18,fill=(0,0,0))
    d.text(((W-tw)/2,y),txt,font=f,fill=(255,230,0))
    return np.asarray(img)
def main(out="exports/prova-motor-v2.mp4"):
    beats=beat_grid(150,DUR)
    tt=np.arange(int(44100*DUR))/44100; audio=(0.25*np.sin(2*np.pi*110*tt)+0.15*np.sin(2*np.pi*220*tt)).astype(np.float32)
    for b in beats[::2]:
        i=int(b*44100); n=int(0.09*44100)
        audio[i:i+n]+=0.5*np.sin(2*np.pi*90*np.arange(n)/44100)*np.exp(-np.arange(n)/900)
    p=subprocess.Popen(["ffmpeg","-y","-v","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-f","f32le","-ar","44100","-ac","1","-i","-","-shortest","-c:v","libx264","-pix_fmt","yuv420p","-af","loudnorm=I=-11.5:TP=-1.2","-c:a","aac",out],stdin=subprocess.PIPE)
    # video e audio em pipes separados nao cabem num stdin: grava audio temp
    p.kill(); open("/tmp/prova.wav","wb").write(b"")
    import wave
    with wave.open("/tmp/prova.wav","wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(44100)
        wf.writeframes((np.clip(audio,-1,1)*32767).astype("<i2").tobytes())
    p=subprocess.Popen(["ffmpeg","-y","-v","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-i","/tmp/prova.wav","-shortest","-c:v","libx264","-pix_fmt","yuv420p","-af","loudnorm=I=-11.5:TP=-1.2","-c:a","aac",out],stdin=subprocess.PIPE)
    for i in range(int(FPS*DUR)): p.stdin.write(frame(i/FPS).tobytes())
    p.stdin.close(); p.wait(); print(out)
if __name__=="__main__": main(*sys.argv[1:])
