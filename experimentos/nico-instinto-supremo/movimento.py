import numpy as np
from scipy.interpolate import CubicHermiteSpline
from math import sin,pi

# 8 units of ground contact, 18 units of recovery per foot.
arc=CubicHermiteSpline([8,11,15,19,23,26],
    [[80,0],[133,62],[107,139],[-48,108],[-113,43],[-80,0]],
    [[20,0],[12,29],[-22,0],[-38,-20],[0,-19],[20,0]])
def passada(q):
    q=q%26
    return (20*q-80,0) if q<=8 else arc(q)

def articula(a,b,l1,l2,side=1):
    d=b-a
    dist=max(.0001,float(np.linalg.norm(d)))
    e=d/dist
    span=np.clip(dist,abs(l1-l2)+.001,l1+l2-.001)
    off=(l1*l1-l2*l2+span*span)/(2*span)
    h=max(0,l1*l1-off*off)**.5
    return a+off*e+side*h*np.array([-e[1],e[0]]),a+span*e

def salto(q,start,end,height):
    x=np.clip((q-start)/(end-start),0,1)
    return 4*height*x*(1-x)

def percurso(scene,u):
    if scene=='gol':
        z=np.clip((u-78)/65,0,1)
        return 708*z*z*(3-2*z)/20
    if scene=='chuva':
        return (.94*min(u,178)+.94*(1-np.exp(-max(0,u-178)/12))*12)
    if scene=='lanche':return (u-60)*1.12
    if scene=='mar':return u*1.28
    return 0

def contatos(scene,frames):
    pos=np.array([percurso(scene,u) for u in range(frames)])
    return np.flatnonzero(np.diff(np.floor(pos/13))>0)+1

