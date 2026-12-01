# "El mejor ejercicio... no existe": cruz roja que tacha de golpe lo que hay en pantalla (título + clip).
# Dos trazos de pincel coral con halo, el segundo 0,16 s después del primero; al cerrar la cruz, pequeño rebote.
# pulses = [primer trazo]; scene = "cx,cy,tamaño" opcional (por defecto centro 540,CY y 640 px).
import math, numpy as np
from PIL import Image, ImageDraw
from anim_base import *
FONT=None; CY=920; OY=CY-450
def stroke(d,p0,p1,k,w):
    if k<=0: return
    x=p0[0]+(p1[0]-p0[0])*k; y=p0[1]+(p1[1]-p0[1])*k
    # pincel: un poco más fino al principio y al final del trazo
    n=24
    for i in range(n):
        a=i/n*k; b=(i+1)/n*k; q=(i+0.5)/n
        ww=w*(0.78+0.22*math.sin(math.pi*min(1,q*k/max(k,1e-3))))
        d.line([((p0[0]+(p1[0]-p0[0])*a)*SS,(p0[1]+(p1[1]-p0[1])*a)*SS),((p0[0]+(p1[0]-p0[0])*b)*SS,(p0[1]+(p1[1]-p0[1])*b)*SS)],
               fill=CORAL+(255,),width=int(ww*SS))
    for (cx,cy) in (p0,(x,y)):
        r=w*0.39; d.ellipse([(cx-r)*SS,(cy-r)*SS,(cx+r)*SS,(cy+r)*SS],fill=CORAL+(255,))
def draw(t,scene,t0,t1,pulses,broken):
    A=fade_io(t,t0,t1,0.05,0.08)
    if A<=0: return None
    cx,cy,S=540,CY,640
    if scene:
        v=[float(x) for x in scene.split(',')]; cx,cy=v[0],v[1]; S=v[2] if len(v)>2 else S
    tp=pulses[0] if pulses else t0
    k1=eo((t-tp)/0.14); k2=eo((t-tp-0.16)/0.14)
    u=t-tp-0.30                       # rebote al cerrar la cruz
    sc=1.0+(0.10*math.exp(-u*9)*math.cos(u*22) if u>0 else 0)
    sh=(8*math.exp(-max(0,t-tp)*12)*math.sin((t-tp)*90)) if t>=tp else 0   # temblor del impacto
    h=S/2*sc; w=S*0.17
    glow=canvas(); g=ImageDraw.Draw(glow)
    stroke(g,(cx-h+sh,cy-h),(cx+h+sh,cy+h),k1,w)
    stroke(g,(cx+h+sh,cy-h),(cx-h+sh,cy+h),k2,w)
    img=canvas()
    return to_full(img,A,glow)
