# "La clave está en la dosis de carga": medidor (velocímetro) con tres zonas — POCA (gris), JUSTA (menta) y
# DEMASIADA (coral) — y una aguja que se mueve a cada momento de la frase.
# pulses = tiempos absolutos de cada movimiento; scene = ángulos de destino en grados (180 = todo a la izquierda,
# 90 = centro/JUSTA, 0 = todo a la derecha), separados por comas, uno por pulso. Ej.: "170,25,92".
# La zona JUSTA brilla cuando la aguja está dentro; la zona POCA parpadea apagada si la aguja se queda en ella.
import math, numpy as np
from PIL import Image, ImageDraw
from anim_base import *
FONT=None; CY=920; OY=CY-450
DARKG=(95,92,90)
def draw(t,scene,t0,t1,pulses,broken):
    A=fade_io(t,t0,t1,0.25,0.22)
    if A<=0: return None
    angs=[float(x) for x in scene.split(',')] if scene else [90]
    # aguja: integra los movimientos en orden
    cur=180.0
    for tp,ang in zip(pulses,angs):
        if t<tp: break
        u=(t-tp)/0.5
        k=1-math.exp(-u*5)*math.cos(u*6.5)
        cur=cur+(ang-cur)*k if u<2 else ang
    cx,cy,R,Wd=540,CY+150,360,78
    k_in=back((t-t0)/0.4,1.4)
    R*=k_in
    img=canvas(); d=ImageDraw.Draw(img); glow=canvas(); g=ImageDraw.Draw(glow)
    S=lambda v:v*SS
    box=[S(cx-R),S(cy-R),S(cx+R),S(cy+R)]
    inside=60<=cur<=120
    # zonas (PIL: 0° = derecha, sentido horario; el arco superior va de 180 a 360)
    d.arc(box,180,240,fill=(200,196,190,255),width=int(S(Wd)))
    d.arc(box,300,360,fill=CORAL+(255,),width=int(S(Wd)))
    (g if inside else d).arc(box,240,300,fill=MINT+(255,),width=int(S(Wd)))
    # separadores
    for a in (240,300):
        r0,r1=R-Wd-4,R+4; ar=math.radians(a)
        d.line([(S(cx+math.cos(ar)*r0),S(cy+math.sin(ar)*r0)),(S(cx+math.cos(ar)*r1),S(cy+math.sin(ar)*r1))],fill=(20,20,20,255),width=int(S(8)))
    # rótulos de zona
    f=font(FONT,int(S(40*max(0.3,k_in))))
    for a,txt in ((210,"POCA"),(270,"JUSTA"),(330,"MUCHA")):
        ar=math.radians(a); rr=R+52
        x,y=cx+math.cos(ar)*rr,cy+math.sin(ar)*rr
        w=d.textlength(txt,font=f)
        col=(255,255,255,255) if not (txt=="JUSTA" and inside) else MINT+(255,)
        d.text((S(x)-w/2,S(y)-S(22)),txt,font=f,fill=col,stroke_width=int(S(3)),stroke_fill=(0,0,0,150))
    # aguja
    ar=math.radians(360-cur)   # cur 180 -> izquierda, 0 -> derecha
    L=R-Wd/2-10
    tip=(cx+math.cos(ar)*L,cy+math.sin(ar)*L); n=(-math.sin(ar),math.cos(ar)); bw=20
    base1=(cx+n[0]*bw,cy+n[1]*bw); base2=(cx-n[0]*bw,cy-n[1]*bw)
    d.polygon([(S(tip[0]),S(tip[1])),(S(base1[0]),S(base1[1])),(S(base2[0]),S(base2[1]))],fill=BONE+(255,))
    d.ellipse([S(cx-44),S(cy-44),S(cx+44),S(cy+44)],fill=BONE+(255,))
    d.ellipse([S(cx-20),S(cy-20),S(cx+20),S(cy+20)],fill=CORAL+(255,))
    return to_full(img,A,glow)
