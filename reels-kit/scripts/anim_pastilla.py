# "No hay ninguna pastilla ni ninguna terapia": cápsula y electrodo (terapia pasiva) que aparecen al decirlos y
# se tachan con la señal de prohibido coral (mismo estilo que anim_sin). pulses = [pastilla, terapia].
# scene = "PASTILLA|TERAPIA" (electrodo) o "PASTILLA|INFILTRACIÓN" (jeringa)
import math, numpy as np
from PIL import Image, ImageDraw
from anim_base import *
from anim_sin import electrode, no_sign
from anim_infiltracion import syringe
FONT=None; CY=920; OY=CY-450
def pill(c,cx,cy,sc,rot=-35):
    """Cápsula plana: mitad coral, mitad blanco hueso, con brillo."""
    L,Rr=150,58
    p=Image.new('RGBA',(int(2*(L+Rr+20)*SS),int(2*(Rr+20)*SS)),(0,0,0,0)); d=ImageDraw.Draw(p)
    ox,oy=(L+Rr+20)*SS,(Rr+20)*SS
    d.rounded_rectangle([ox-(L+Rr)*SS,oy-Rr*SS,ox+(L+Rr)*SS,oy+Rr*SS],radius=Rr*SS,fill=BONE+(255,))
    d.rounded_rectangle([ox-(L+Rr)*SS,oy-Rr*SS,ox,oy+Rr*SS],radius=Rr*SS,fill=CORAL+(255,))
    d.rectangle([ox-Rr*SS,oy-Rr*SS,ox,oy+Rr*SS],fill=CORAL+(255,))
    d.rounded_rectangle([ox-(L+Rr-30)*SS,oy-(Rr-16)*SS,ox-60*SS,oy-(Rr-34)*SS],radius=9*SS,fill=(255,255,255,120))
    p=p.rotate(rot,resample=Image.BICUBIC,expand=True)
    p=p.resize((max(1,int(p.width*sc)),max(1,int(p.height*sc))),Image.BICUBIC)
    c.alpha_composite(p,(int(cx*SS-p.width/2),int(cy*SS-p.height/2)))
def draw(t,scene,t0,t1,pulses,broken):
    A=fade_io(t,t0,t1)
    if A<=0: return None
    labs=(scene or "PASTILLA|TERAPIA").split('|')
    img=canvas(); d=ImageDraw.Draw(img); glow=canvas(); g=ImageDraw.Draw(glow)
    f=font(FONT,54*SS)
    for i,(cx,ti) in enumerate(((285,pulses[0]),(795,pulses[1]))):
        u=t-ti
        if u<0: continue
        sc=back(u/0.35)
        d.ellipse([(cx-215*sc)*SS,(CY-215*sc)*SS,(cx+215*sc)*SS,(CY+215*sc)*SS],fill=(0,0,0,90))
        if i==0: pill(img,cx,CY,0.82*sc)
        elif 'INFILTR' in labs[1].upper():                       # segunda: jeringa (infiltración)
            syr,R=syringe(0.85); syr=syr.rotate(45,resample=Image.BICUBIC,center=(R,R))
            k=0.8*sc; syr=syr.resize((max(1,int(syr.width*k)),max(1,int(syr.height*k))),Image.BICUBIC); Rk=R*k
            img.alpha_composite(syr,(int((cx-160)*SS-Rk),int((CY+160)*SS-Rk)))
        else: electrode(img,cx,CY+25,1.22*sc)                    # segunda: electrodo (terapia pasiva)
        no_sign(d,g,cx,CY,200,(u-0.3)/0.4)
        a=int(255*eo(u/0.3)); w=d.textlength(labs[i],font=f)
        d.text((cx*SS-w/2,(CY+250)*SS),labs[i],font=f,fill=(255,255,255,a),stroke_width=4*SS,stroke_fill=(0,0,0,140))
    return to_full(img,A,glow)
