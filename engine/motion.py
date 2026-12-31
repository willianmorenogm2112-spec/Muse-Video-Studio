
"""Camera/easing/amplitude — fluidez = amplitude x frequencia, nao velocidade."""
import math
def clamp(x,a=0,b=1): return max(a,min(b,x))
def ease_out_cubic(t): return 1-(1-clamp(t))**3
def ease_in_out(t): t=clamp(t); return t*t*(3-2*t)
def overshoot(t,s=1.70158): t=clamp(t)-1; return 1+(s+1)*t**3+s*t**2
def punch(t,amount=0.12):
    """Zoom de impacto: entra rapido com overshoot, assenta. Retorna escala>=1, teto 1.08 anti fake-zoom borrado."""
    return min(1.08, 1+amount*overshoot(clamp(t*1.4))*(1-0.45*ease_in_out(t)))
def camera(t,dur,mode="push"):
    """(escala,x_frac,y_frac) por beat. Vetor continuo, nunca plano parado."""
    u=clamp(t/max(dur,1e-6))
    if mode=="push": return 1+0.06*ease_out_cubic(u),0,0
    if mode=="whip": return 1.04,0.08*(1-ease_out_cubic(u)),0
    if mode=="orbit": return 1.05,0.03*math.sin(u*math.pi),0.02*math.cos(u*math.pi)
    if mode=="impact": return punch(u),0,0
    if mode=="track": return 1.03,0.05*(u-0.5),0
    raise ValueError(mode)
def beat_grid(bpm,dur):
    step=60/bpm; return [round(i*step,3) for i in range(int(dur/step)+1)]
def sfx_on_word(word_times,keywords):
    """Ancora SFX no frame da palavra falada, nao no inicio do plano."""
    return [(t,w) for t,w in word_times if w.lower().strip(".,!?") in keywords]
