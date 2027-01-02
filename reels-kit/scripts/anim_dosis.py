# Medidor de carga: POCA / ADECUADA / DEMASIADA. pulses = [adecuada, demasiada, poca, vuelve a la adecuada]
from sk import *
FONT=None; CX,CY,R=540,1080,330
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); k=back((t-t0)/.4,1.1); c.translate(CX,CY); c.scale(k,k); c.translate(-CX,-CY)
    pos=[(t0,-62),(pulses[0],0),(pulses[1],64),(pulses[2],-64),(pulses[3],0)]; an=-62
    for i,(tt,v) in enumerate(pos):
        if t>=tt: ini=pos[i-1][1] if i else v; an=ini+(v-ini)*back((t-tt)/.45,1.2)
    an+=1.2*math.sin(t*11); z=0 if an<-30 else (2 if an>30 else 1)
    rect=skia.Rect.MakeLTRB(CX-R,CY-R,CX+R,CY+R); oval(c,CX,CY-60,R+40,R,P((0,0,0),.25,blur=50))
    for i,(a0,cc) in enumerate(((180,GREY),(242,MINT),(302,CORAL))):
        p=P(cc,1 if z==i else .42,92); p.setStrokeCap(skia.Paint.kButt_Cap)
        if z==i: g=P(cc,.6,104,22); g.setStrokeCap(skia.Paint.kButt_Cap); c.drawArc(rect,a0,56,False,g)
        c.drawArc(rect,a0,56,False,p)
    x=lambda q,r:(CX+r*math.sin(math.radians(q)),CY-r*math.cos(math.radians(q)))
    e=x(an,R-70); l=x(an-90,20); r_=x(an+90,20)
    c.drawPath(path([l,e,r_],True),P((0,0,0),.35,blur=10)); c.drawPath(path([l,e,r_],True),P(BONE)); oval(c,CX,CY,42,42,P(BONE)); oval(c,CX,CY,18,18,P(CORAL))
    for i,(tx,px,py) in enumerate((("POCA",230,1160),("ADECUADA",540,1240),("DEMASIADA",842,1160))):
        text(c,tx,px,py,54 if z==i else 40,(WHITE,MINT,CORAL)[i] if z==i else WHITE,1 if z==i else .55,.6)
    if z==2 and t>pulses[1]+.15: dolor(c,*x(66,R+6),34,t,cl((t-pulses[1]-.15)/.15))
    return sale(s,A)
