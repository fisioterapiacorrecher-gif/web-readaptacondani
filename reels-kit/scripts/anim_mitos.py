# Lista tipo anim_lista con aspas. scene = "TÍTULO|fila1|fila2…", pulses = [fila1, fila2, …, tachar]
#   "mito:TÍTULO|…": las filas entran con punto y al final se tachan todas de golpe (último pulso).
#   "no:TÍTULO|…":   cada fila entra ya con su aspa (cosas que NO pasan).   "@1100;…" cambia la altura.
from sk import *
FONT=None
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1,.2,.2)
    if A<=0: return None
    Y=1035
    if scene[0]=='@': y_,scene=scene[1:].split(';',1); Y=int(y_)
    modo,scene=scene.split(':',1); tit,*it=scene.split('|'); s,c=lienzo(); sz=80
    while max(tw(x,sz) for x in it)>800: sz-=2
    wm=max(tw(x,sz) for x in it)+120; x0=540-wm/2; tx=pulses[len(it)] if modo=='mito' else None
    rr(c,x0-50,Y-40,wm+100,130+len(it)*118,60,P((0,0,0),.30,blur=34))
    text(c,tit,x0,Y+24,46,BONE,eo((t-t0)/.25),.5,'l')
    for i,(tt,tp) in enumerate(zip(it,pulses)):
        u=(t-tp)/.32
        if u<0: continue
        k=eo(u); y=Y+126+i*118; dx=-40*(1-k); cx=x0+44+dx; r=40*(.6+.4*back(u)); q=cl((t-(tx+i*.08))/.3) if tx else 1
        cc=mix(BONE,CORAL,1 if modo=='no' else eo(q*2 if t>(tx or 0) else 0)); oval(c,cx,y,r,r,P(cc,k))
        if modo=='no': cruz(c,cx,y,16,(u-.3)/1.0,10,WHITE)
        elif t>tx: cruz(c,cx,y,16,q,10,WHITE)
        else: oval(c,cx,y,11,11,P(CORAL,k))
        ap=.55 if modo=='mito' and t>tx else 1
        text(c,tt,x0+110+dx,y,sz,WHITE,k*(1-(1-ap)*q),.6,'l')
        if modo=='mito' and q>0 and t>tx: w=tw(tt,sz); c.drawLine(x0+102,y+2,x0+102+(w+16)*eo(q),y+2,P(CORAL,1,13))
    return sale(s,A)
