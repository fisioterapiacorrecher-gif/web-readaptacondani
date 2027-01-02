# Pie pronador visto desde atrás (pie derecho): un lado de la musculatura más potente que el otro y el pie que colapsa.
# pulses = [se inclina, MÁS POTENTE, MÁS DÉBIL, colapsa]
from sk import *
FONT=None
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); pr,pf,pd,pc=pulses; k=eo((t-t0)/.35)
    col_=back((t-pc)/.4,1.4) if t>pc else 0; inc=7*eio((t-pr)/.6)+13*col_
    if t>pc: inc+=1.6*math.sin((t-pc)*40)*math.exp(-(t-pc)*5)
    c.save(); c.translate(0,(1-k)*80); YS=1330
    oval(c,540,YS+4,300,20,P((0,0,0),.4,blur=14)); c.drawLine(200,YS,880,YS,P(BONE,.95,10))
    # pie (talón) : se vence hacia dentro (izquierda de la imagen)
    c.save(); c.translate(540,YS); c.skew(math.tan(math.radians(inc*1.0)),0); c.scale(1,1-.05*col_)
    c.drawPath(path([(-112,0),(-120,-40),(-104,-120),(-66,-182),(66,-182),(104,-120),(120,-40),(112,0)],True,True),P(CORAL)); rr(c,-128,-46,256,48,22,P(BONE)); rr(c,-20,-150,40,84,16,P(WHITE,.9)); rr(c,-72,-206,144,44,20,P(DARK))
    c.restore()
    ax=540-math.tan(math.radians(inc))*190                        # tobillo
    c.save(); c.translate(ax,YS-190); c.rotate(-inc*.25+ (4*col_))
    pierna=skia.Path(); pierna.moveTo(-58,10); pierna.cubicTo(-62,-130,-132,-240,-136,-390); pierna.cubicTo(-140,-520,-112,-600,-106,-650); pierna.lineTo(106,-650); pierna.cubicTo(116,-590,142,-510,136,-390); pierna.cubicTo(130,-240,62,-130,58,10); pierna.close()
    c.drawPath(pierna,P((0,0,0),.3,blur=20)); c.drawPath(pierna,P(PIEL))
    fu=eo((t-pf)/.35); de=eo((t-pd)/.35); lat=1+.05*fu*math.sin(t*9)
    def musc(sgn,w,cc,a=1,glow=0):
        m=skia.Path(); m.moveTo(sgn*6,-150); m.cubicTo(sgn*(20+w*.5),-230,sgn*(14+w*1.25),-330,sgn*(14+w),-440); m.cubicTo(sgn*(12+w*.8),-540,sgn*(20+w*.3),-580,sgn*12,-590); m.close()
        if glow: c.drawPath(m,P(cc,glow,blur=26))
        c.drawPath(m,P(cc,a))
        for j in (.35,.65): q=skia.Path(); q.moveTo(sgn*(10+w*.1),-205); q.quadTo(sgn*(14+w*1.05*j),-380,sgn*(12+w*.35*j),-560); c.drawPath(q,P(WHITE,.28,5))
    musc(1,96*lat+8*fu,CORAL,1,.55*fu)                            # fuera: más potente
    musc(-1,76-34*de,mix(CORAL,(190,150,145),.45+.5*de))          # dentro: más débil
    c.drawLine(0,-160,0,-10,P(BONE,1,26))                          # Aquiles
    c.restore()
    if col_>0: dolor(c,ax-58,YS-175,36,t,cl((t-pc-.1)/.15))
    c.restore()
    pill(c,"MÁS POTENTE",868,690,38,k=back((t-pf)/.35)); pill(c,"MÁS DÉBIL",205,690,38,fondo=BONE,tinta=DARK,k=back((t-pd)/.35))
    return sale(s,A)
