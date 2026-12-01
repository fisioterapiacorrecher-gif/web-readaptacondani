# "Es lo primero que recomiendan todas las guías científicas": pila de 3 documentos (guías/artículos) que se
# despliegan en abanico, con líneas de texto, un pequeño gráfico y un sello coral con ✓ que se estampa.
# pulses = [aparecen las guías, se estampa el sello]. scene = rótulo opcional bajo la pila ("GUÍAS CIENTÍFICAS").
import math, numpy as np
from PIL import Image, ImageDraw
from anim_base import *
FONT=None; CY=920; OY=CY-450
PW,PH=300,390
def paper(sc,kind):
    c=Image.new('RGBA',(int((PW+40)*SS),int((PH+40)*SS)),(0,0,0,0)); d=ImageDraw.Draw(c)
    o=20*SS; P=lambda x,y:(o+x*SS,o+y*SS)
    d.rounded_rectangle([*P(0,0),*P(PW,PH)],radius=22*SS,fill=BONE+(255,))
    d.polygon([P(PW-70,0),P(PW,0),P(PW,70)],fill=(0,0,0,0))           # esquina doblada
    d.polygon([P(PW-70,0),P(PW-70,70),P(PW,70)],fill=(225,221,206,255))
    d.rounded_rectangle([*P(30,36),*P(PW-100,58)],radius=8*SS,fill=CORAL+(255,))   # título
    d.rounded_rectangle([*P(30,74),*P(PW-130,88)],radius=6*SS,fill=(200,195,180,255))
    y=118
    if kind==1:                                                         # mini gráfico de barras
        for k,h in enumerate((40,70,105)):
            d.rounded_rectangle([*P(40+k*62,250-h),*P(80+k*62,250)],radius=6*SS,fill=(CORAL if k==2 else (255,150,150))+(255,))
        y=275
    for k in range(6 if kind!=1 else 3):
        x1=PW-30-(60 if k%3==2 else 0)
        d.rounded_rectangle([*P(30,y+k*34),*P(x1,y+k*34+13)],radius=6*SS,fill=(200,195,180,255))
    return c
def draw(t,scene,t0,t1,pulses,broken):
    A=fade_io(t,t0,t1)
    if A<=0: return None
    img=canvas(); d=ImageDraw.Draw(img)
    tp=pulses[0] if pulses else t0; ts=pulses[1] if len(pulses)>1 else tp+0.8
    u=t-tp
    if u<0: return to_full(img,A)
    sc=back(u/0.4,1.4)
    d.ellipse([(540-330*sc)*SS,(CY-300*sc)*SS,(540+330*sc)*SS,(CY+300*sc)*SS],fill=(0,0,0,90))
    fan=eo((u-0.15)/0.45)
    for i,(rot,dx) in enumerate(((14,-150),(-12,150),(0,0))):          # dos detrás en abanico + una delante
        p=paper(sc,i).rotate(rot*fan,resample=Image.BICUBIC,expand=True)
        p=p.resize((max(1,int(p.width*sc)),max(1,int(p.height*sc))),Image.BICUBIC)
        cx=540+dx*fan; cy=CY-10+abs(dx)*0.1*fan
        img.alpha_composite(p,(int(cx*SS-p.width/2),int(cy*SS-p.height/2)))
    # sello: círculo coral con ✓ que cae y rebota sobre la guía delantera
    v=t-ts
    if v>0:
        k=back(v/0.3,2.2); r=78*(1.6-0.6*k) if v<0.3 else 78
        al=int(255*eo(v/0.12)); sx,sy=540+95,CY+130
        d.ellipse([(sx-r)*SS,(sy-r)*SS,(sx+r)*SS,(sy+r)*SS],fill=CORAL+(al,))
        d.ellipse([(sx-r+9)*SS,(sy-r+9)*SS,(sx+r-9)*SS,(sy+r-9)*SS],outline=(255,255,255,al),width=4*SS)
        q=eo((v-0.15)/0.3); P1,P2,P3=(sx-30,sy+2),(sx-8,sy+26),(sx+34,sy-24)
        pts=[P1,(P1[0]+(P2[0]-P1[0])*min(1,q*2),P1[1]+(P2[1]-P1[1])*min(1,q*2))]
        if q>0.5: pts.append((P2[0]+(P3[0]-P2[0])*(q-0.5)*2,P2[1]+(P3[1]-P2[1])*(q-0.5)*2))
        if q>0: d.line([(x*SS,y*SS) for x,y in pts],fill=(255,255,255,al),width=13*SS,joint='curve')
    if scene:
        f=font(FONT,60*SS); a=int(255*eo((u-0.2)/0.3)); w=d.textlength(scene,font=f)
        d.text((540*SS-w/2,(CY+300)*SS),scene,font=f,fill=(255,255,255,a),stroke_width=4*SS,stroke_fill=(0,0,0,140))
    return to_full(img,A)
