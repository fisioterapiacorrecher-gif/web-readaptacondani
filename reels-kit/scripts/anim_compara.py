# Dos barras que llegan al mismo nivel: scene = "RÓTULO 1|RÓTULO 2". pulses = [sube la 1, sube la 2, línea de igualdad]
from sk import *
FONT=None; YB=1230; HB=430
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); a,b=scene.split('|'); k=eo((t-t0)/.3)
    c.drawLine(540-360*k,YB,540+360*k,YB,P(BONE,1,10))
    for i,(tx,x,cc) in enumerate(((a,340,MINT),(b,740,CORAL))):
        u=t-pulses[i]; h=HB*back(u/.55,1.1) if u>0 else 0
        if i==1 and u>.55: h+=26*max(0,math.sin((u-.55)*7))*math.exp(-(u-.55)*1.6)           # intenta pasar y no puede
        if h>4:
            rr(c,x-95,YB-h+6,190,h-10,26,P((0,0,0),.3,blur=16)); rr(c,x-95,YB-h,190,h-5,26,P(cc))
            rr(c,x-75,YB-h+20,24,max(0,h-50),12,P(WHITE,.25))
        sz=46
        for j,ln in enumerate(tx.split('/')): text(c,ln,x,YB+52+j*50,sz,WHITE,cl(u/.2),.6)
    q=eo((t-pulses[2])/.4)
    if q>0:
        x0,x1=170,170+740*q; x=x0
        while x<x1: c.drawLine(x,YB-HB,min(x+26,x1),YB-HB,P(BONE,1,9)); x+=48
    return sale(s,A)
