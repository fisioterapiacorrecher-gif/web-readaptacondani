# Rótulo de capítulo para vídeos de "N cosas": número grande en círculo coral + título en 2-3 líneas.
# Marca con claridad dónde empieza cada punto (p. ej. «3 verdades difíciles de asumir»).
# scene = "@1250;1|NO SIRVEN LOS|*TRATAMIENTOS|*PASIVOS"  (altura opcional; número | líneas; las líneas con * van en coral)
# Sin desenfoque del fondo ("blur": false): sombra negra suave detrás para leerlo sobre el vídeo.
import math, numpy as np, cv2
from PIL import Image, ImageDraw
from anim_base import *
FONT=None; CY=960
def draw(t,scene,t0,t1,pulses,broken):
    A=fade_io(t,t0,t1,0.18,0.25)
    if A<=0: return None
    CY_=CY
    if scene.startswith('@'): y_,scene=scene[1:].split(';',1); CY_=int(y_)      # "@1250;..." baja el rótulo
    parts=(scene or "1|VERDAD").split('|'); num,lines=parts[0],parts[1:]
    img=canvas(); d=ImageDraw.Draw(img)
    u=t-t0
    # tamaño de las líneas: que la más larga quepa en ~900 px
    sz=118
    while sz>60 and max(d.textlength(l.lstrip('*'),font=font(FONT,sz*SS)) for l in lines)/SS>900: sz-=2
    f=font(FONT,sz*SS); lh=sz*0.98
    R=92; cyN=CY_-(len(lines)*lh)/2-R-10                      # número encima del bloque de texto
    hT=len(lines)*lh; top=cyN-R-40; bot=CY_+hT/2+40
    sh=canvas(); ImageDraw.Draw(sh).rounded_rectangle([90*SS,top*SS,990*SS,bot*SS],80*SS,fill=(0,0,0,120))
    sh=Image.fromarray(cv2.GaussianBlur(np.array(sh),(0,0),40*SS))
    # número: círculo coral que entra con rebote + "VERDAD" pequeño
    k=back(u/0.35,1.6); r=R*k
    if r>1:
        d.ellipse([(540-r)*SS,(cyN-r)*SS,(540+r)*SS,(cyN+r)*SS],fill=CORAL+(255,))
        fn=font(FONT,int(120*k)*SS) if k>0.05 else None
        if fn:
            w=d.textlength(num,font=fn); bb=d.textbbox((0,0),num,font=fn)
            d.text((540*SS-w/2,cyN*SS-(bb[1]+bb[3])/2),num,font=fn,fill=BONE+(255,))
    # líneas que entran una tras otra desde abajo
    for i,l in enumerate(lines):
        red=l.startswith('*'); l=l.lstrip('*')
        q=eo((u-0.18-i*0.12)/0.3)
        if q<=0: continue
        y=CY_-hT/2+i*lh+(1-q)*30
        w=d.textlength(l,font=f)
        d.text((540*SS-w/2,y*SS),l,font=f,fill=(CORAL if red else (255,255,255))+(int(255*q),),stroke_width=3*SS,stroke_fill=(0,0,0,90))
    out=to_full(img,A); s=to_full(sh,A*eo(u/0.25))
    a2=out[...,3:4]; s[...,:3]=s[...,:3]*(1-a2)+out[...,:3]*a2; s[...,3:4]=np.maximum(s[...,3:4],a2)
    return s
