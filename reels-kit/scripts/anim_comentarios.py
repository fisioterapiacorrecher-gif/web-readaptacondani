# CTA "déjamelo en comentarios": casilla de comentario donde se escribe solo + botón de enviar, y van saltando comentarios.
# scene = texto que se escribe; pulses = [empieza a escribir, se envía]. No desaparece: pon en > END. Bajo los subtítulos.
from sk import *
FONT=None; Y=1480
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); k=back((t-t0)/.4); te,tv=pulses; X,WW,HH=540,800,118
    c.save(); c.translate(X,Y); c.scale(k,k); rr(c,-WW/2,-HH/2+8,WW,HH,59,P((0,0,0),.4,blur=18)); rr(c,-WW/2,-HH/2,WW,HH,59,P(BONE))
    n=int(cl((t-te)/max(.1,tv-te-.15))*len(scene)); tx=scene[:n]; sz=44; x=-WW/2+48
    if n: text(c,tx,x,0,sz,DARK,1,0,'l')
    if (t*2.2)%1<.6: cx=x+tw(tx,sz)+8; c.drawLine(cx,-26,cx,26,P(CORAL,1,6))
    pr=1-.16*math.sin(cl((t-tv+.1)/.25)*math.pi); bx=WW/2-59
    if 0<t-tv<.6: u=(t-tv)/.6; oval(c,bx,0,50+70*u,50+70*u,P(CORAL,1-u,9))
    if t>tv: pr+=.05*math.sin((t-tv)*7)
    oval(c,bx,0,48*pr,48*pr,P(CORAL)); c.save(); c.translate(bx,0); c.scale(pr,pr); c.drawPath(path([(-9,-22),(0,-30),(9,-22)],False),P(WHITE,1,0)); c.drawLine(0,22,0,-20,P(WHITE,1,9)); c.drawPath(path([(-17,-5),(0,-22),(17,-5)]),P(WHITE,1,9)); c.restore(); c.restore()
    for i in range(6):                                            # burbujas de comentario que suben
        tb=tv+.1+i*.42; u=(t-tb)/1.5
        if 0<u<1:
            xx=(770,300,650,420,820,540)[i]; yy=Y-80-130*eo(u); a=math.sin(cl(u*1.15)*math.pi)**.6; q=back(u/.25)*.9
            c.save(); c.translate(xx,yy); c.scale(q,q); cc=(CORAL,BONE,MINT)[i%3]; c.drawPath(path([(-26,20),(-36,56),(8,30)],True),P(cc,a)); rr(c,-56,-38,112,74,32,P(cc,a))
            for d in (-24,0,24): oval(c,d,-1,7.5,7.5,P(WHITE if i%3==0 else DARK,a))
            c.restore()
    return sale(s,A)
