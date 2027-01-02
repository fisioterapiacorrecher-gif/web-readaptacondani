# Grupo de la familia: tres mensajes que nadie contesta -> un audio a gritos -> contesta todo el mundo.
# pulses = [msg1, msg2, msg3, audio, respuestas]. Móvil arriba (y 210-1090): los subtítulos siguen debajo.
from sk import *
FONT=None; X0,X1,Y0,Y1=235,845,215,1085
MIOS=("Hola familia","¿Comemos el domingo?","¿Hola...?")
RES=(("MAMÁ","¡Voy!"),("PAPÁ","¿Qué ha pasado?"),("TÍA","¡Yo llevo postre!"),("PRIMO","¡Allí estamos!"))
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); k=eo((t-t0)/.4); ta,tr=pulses[3],pulses[4]
    sh=math.sin(t*58)*9*math.exp(-max(0,t-ta-.35)*3.2) if t>ta else 0
    c.save(); c.translate(540+sh,(1-k)*260); c.rotate(-2+sh*.12); c.translate(-540,0)
    rr(c,X0-14,Y0-8,X1-X0+28,Y1-Y0+36,74,P((0,0,0),.45,blur=28)); rr(c,X0-14,Y0-14,X1-X0+28,Y1-Y0+28,74,P(BONE)); 
    c.save(); c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(X0,Y0,X1,Y1),62,62),True)
    c.drawRect(skia.Rect.MakeLTRB(X0,Y0,X1,Y1),P((30,28,32)))
    M=[]                                                          # (hora, alto, lado, contenido)
    for i,m in enumerate(MIOS): M.append((pulses[i],78,1,m))
    M.append((ta,112,1,None))
    for i,r in enumerate(RES): M.append((tr+i*.26,112,-1,r))
    vis=[m for m in M if t>=m[0]]; alto=sum((m[1]+20)*eo((t-m[0])/.22) for m in vis); lim=Y1-Y0-150-22
    y=Y0+150-max(0,alto-lim)
    for tm,h,l,m in vis:
        q=back((t-tm)/.3); e=eo((t-tm)/.22)
        if m is None: w=440
        elif l==1: w=tw(m,34)+56
        else: w=max(tw(m[1],34),tw(m[0],24))+56
        x=X1-26-w if l==1 else X0+26; ax=x+w if l==1 else x
        c.save(); c.translate(ax,y+h); c.scale(q,q); c.translate(-ax,-(y+h))
        rr(c,x,y,w,h,28,P(MINT if l==1 and m else (CORAL if m is None else (70,66,72))))
        if m is None:                                             # nota de voz con la onda a tope
            oval(c,x+54,y+56,34,34,P(WHITE)); c.drawPath(path([(x+44,y+37),(x+44,y+75),(x+74,y+56)],True),P(CORAL))
            for j in range(22):
                g=abs(math.sin(j*1.7)*math.cos(j*.6+1))*.75+.25; viv=.65+.35*math.sin(t*26+j*1.3) if t<tr+.1 else .8
                hh=40*g*viv; c.drawLine(x+108+j*14,y+56-hh,x+108+j*14,y+56+hh,P(WHITE,1,7))
        elif l==1: text(c,m,x+28,y+h/2,34,DARK,1,0,'l')
        else: text(c,m[0],x+28,y+34,24,CORAL_L,1,0,'l'); text(c,m[1],x+28,y+74,34,WHITE,1,0,'l')
        c.restore(); y+=(h+20)*e
    c.drawRect(skia.Rect.MakeLTRB(X0,Y0,X1,Y0+126),P(CORAL))
    for j,cc in enumerate((BONE,MINT,PIEL)): oval(c,X0+62+j*34,Y0+68,30,30,P(CORAL)); oval(c,X0+62+j*34,Y0+68,26,26,P(cc))
    text(c,"FAMILIA",X0+190,Y0+68,50,WHITE,1,0,'l'); c.restore(); c.restore()
    return sale(s,A)
