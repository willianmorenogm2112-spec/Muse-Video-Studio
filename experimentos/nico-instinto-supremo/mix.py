import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
R=48000
def load(name):
    r,x=wavfile.read(name+'.wav')
    return resample_poly(x.astype(float)/32768,R,r)
v=load('mako').reshape(-1)
m=load('trilha')
T=np.arange(len(m))/R
y=m*np.interp(T,[0,3.7,4.15,5.23,6.13,6.32,7.33,7.64,9.93,10.15,11.55,11.98],[.6,.68,.035,.025,.6,.43,.38,.91,.85,.34,.35,0])[:,None]
for a,b,c in [(0,5.02,0),(5.02,6.69,5.79),(6.69,8.3,10.05)]:
    x=v[round(a*R):round(b*R)].copy()
    x*=np.minimum(1,np.minimum(np.arange(len(x)),np.arange(len(x))[::-1])/260)
    x=.63*np.tanh(x*.27/x.std())
    for lag,g in [(0,1),(.13,.14 if c==5.79 else .038),(.28,.07 if c==5.79 else .02)]:
        p=round((c+lag)*R)
        y[p:p+len(x)]+=g*x[:,None]
rng=np.random.default_rng(3)
def fx(a,d,g,hz=0,pan=0):
    n=int(d*R)
    t=np.arange(n)/R
    if hz:x=np.sin(6.283*hz*t*(1-.4*t/d))*np.exp(-5*t/d)*np.minimum(1,500*t)
    else:
        x=np.convolve(rng.standard_normal(n),np.ones(28)/5,'same')*np.sin(np.pi*t/d)**3
    y[round(a*R):round(a*R)+n]+=g*x[:,None]*[1-pan,1+pan]
for a in [4.02,5.12,5.62]:
    fx(a,.23,.36,66)
    fx(a+.13,.14,.17,86)
for i,a in enumerate([.03,.59,1.42,2.67,3.48,5.68,7.48,7.92,8.37,8.82,9.34,10.12]):
    fx(a,.38,.11 if i<6 else .195,0,.69*(-1)**i)
for a in [.03,1.68,3.84,6.32,7.41,9.93,11.49]:
    fx(a,.5,.46,86)
    fx(a,.27,.11)
fx(6.12,.68,.19)
y[-3300:]*=np.linspace(1,0,3300)[:,None]
wavfile.write('mix.wav',R,(np.tanh(y*1.45)*31300).astype(np.int16))


