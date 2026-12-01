# "Habrá días que estés mejor y otros peor": flecha menta hacia arriba (MEJOR) y flecha coral hacia abajo (PEOR)
# que entran al decirlas y se quedan balanceándose suavemente. pulses = [mejor, peor]. scene = "MEJOR|PEOR"
import math, numpy as np
from PIL import Image, ImageDraw
from anim_base import *
FONT=None; CY=920; OY=CY-450
def arrow(d,cx,cy,sc,up,col,alpha):
    s=-1 if up else 1                                         # dirección de la punta
    w=46*sc; hw=105*sc; L=150*sc; hl=110*sc
    tip=cy+s*(L)
    base=cy-s*(L)
    neck=tip-s*hl
    pts=[(cx-w,base),(cx+w,base),(cx+w,neck),(cx+hw,neck),(cx,tip),(cx-hw,neck),(cx-w,neck)]
    d.polygon([(x*SS,y*SS) for x,y in pts],fill=col+(alpha,))
def draw(t,scene,t0,t1,pulses,broken):
    A=fade_io(t,t0,t1)
    if A<=0: return None
    labs=(scene or "MEJOR|PEOR").split('|')
    img=canvas(); d=ImageDraw.Draw(img); glow=canvas(); g=ImageDraw.Draw(glow)
    f=font(FONT,60*SS)
    for i,(cx,ti) in enumerate(((300,pulses[0]),(780,pulses[1]))):
        u=t-ti
        if u<0: continue
        up=(i==0); col=MINT if up else CORAL
        sc=back(u/0.35)
        d.ellipse([(cx-205*sc)*SS,(CY-205*sc)*SS,(cx+205*sc)*SS,(CY+205*sc)*SS],fill=(0,0,0,95))
        # entra desde abajo (sube) o desde arriba (baja) y luego se balancea suave en su dirección
        enter=(1-eo(u/0.4))*(90 if up else -90)
        bob=math.sin(max(0,u-0.4)*4.2)*10*(1 if up else -1)
        cy=CY+enter-bob
        arrow(g,cx,cy,0.95*sc,up,col,int(255*eo(u/0.2)))
        a=int(255*eo(u/0.3)); w=d.textlength(labs[i],font=f)
        d.text((cx*SS-w/2,(CY+235)*SS),labs[i],font=f,fill=(255,255,255,a),stroke_width=4*SS,stroke_fill=(0,0,0,140))
    return to_full(img,A,glow)
