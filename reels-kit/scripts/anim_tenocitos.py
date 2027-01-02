# Tenocitos = albañiles del tendón («Qué necesita tu tendón»). Células coral con cara entre fibras de colágeno.
# scene / pulses:
#  albaniles: [aparecen, cascos, trabajan (colágeno nuevo), reparan]     vagos: [-, toque que los despierta]
#  quimica:   [llega la carga, efecto químico, repara]  (sin reparación: pon repara muy lejos)
#  pasivo:    [masaje, máquina, crema, "no trabajan"]                     casco: [cae el casco, a trabajar]
from sk import *
FONT=None
XS=(235,540,845); YC=905
def fibra(c,y,i,t,a=.95,x0=-20,x1=1100,color=BONE,w=19,amp=9,tir=0,blur=0):
    n=28; pts=[]
    for k in range(n+1):
        x=-20+1120*k/n
        if x<x0-1 or x>x1+1: continue
        pts.append((x,y+amp*(1-tir)*math.sin(x/95+i*1.9+t*.8)))
    if len(pts)>1: c.drawPath(path(pts,False,True),P(color,a,w*(1-.18*tir),blur))
def fibras(c,t,tir=0,hueco=None):
    for i,y in enumerate((668,706,744)): fibra(c,y,i,t,tir=tir,color=BONE if i%2 else BONE_D)
    for i,y in enumerate((1072,1110,1148)):
        cc=BONE_D if i%2 else BONE
        if hueco is None: fibra(c,y,i+3,t,tir=tir,color=cc)
        else:
            a,b,k=hueco                                                  # fibra rota entre a y b; k = reparación 0..1
            fibra(c,y,i+3,t,x1=a+i*14,color=cc,tir=tir); fibra(c,y,i+3,t,x0=b-i*12,color=cc,tir=tir)
            if k<1:
                for x,s in ((a+i*14,1),(b-i*12,-1)):
                    yy=y+9*(1-tir)*math.sin(x/95+(i+3)*1.9+t*.8)
                    for d in (-9,0,9): c.drawLine(x,yy,x+s*17,yy+d,P(GREY,1-k,5))
            if k>0:
                xe=a-20+(b-a+40)*k
                fibra(c,y,i+3,t,x0=a-20,x1=xe,color=MINT,a=.55,w=34,tir=tir,blur=10); fibra(c,y,i+3,t,x0=a-20,x1=xe,color=MINT,tir=tir)
def celula(c,x,y,s,t,f=0,despierta=1.0,casco=0.0,trab=0.0,k=1.0,salto=0.0,lado=1):
    """despierta 0..1, casco 0..1 (cae), trab 0..1 (martillea), k rebote de entrada"""
    if k<=.01: return
    br=math.sin(t*(2.2 if despierta<.5 else 4)+f); ph=(t*2.6+f*.37)%1
    gol=(eio(ph/.55) if ph<.55 else 1-eo((ph-.55)/.16)) if trab>0 else 0           # sube despacio, golpea rápido
    y=y-salto*46-trab*6*abs(math.sin(t*8+f)); sx=1+.02*br; sy=1-.03*br-.07*(1-despierta)
    c.save(); c.translate(x,y); c.scale(s*k,s*k)
    oval(c,0,92+salto*46/s,88,14,P((0,0,0),.28,blur=8))
    for dx in (-36,36): rr(c,dx-24,70,48,26,13,P(CORAL_D))
    # brazo libre (detrás)
    an=-.35-.5*salto if despierta>.5 else .5
    c.drawPath(path([(-74*lado,18),(-104*lado,34-60*max(0,-an)),(-112*lado,58-90*max(0,-an))],False,True),P(CORAL_D,1,24))
    # cuerpo
    c.save(); c.scale(sx,sy)
    cuerpo=path([(-98,20),(-84,-46),(-30,-84),(30,-84),(84,-46),(98,20),(78,72),(0,90),(-78,72),(-98,20)],True,True)
    c.drawPath(cuerpo,P(CORAL)); oval(c,-44,-44,20,13,P(WHITE,.30))
    c.restore()
    # cara
    if despierta>.5:
        pz=1 if (t*.6+f*.31)%1>.05 else .12
        for dx in (-30,30):
            oval(c,dx,-10,17,20*pz,P(WHITE)); oval(c,dx+3*lado,-7,8.5,10.5*pz,P(DARK))
        c.drawPath(path([(-20,26),(0,39),(20,26)],False,True),P(DARK,1,7))
        for dx in (-58,58): oval(c,dx,20,13,8,P(CORAL_L,.9))
    else:
        for dx in (-30,30): c.drawPath(path([(dx-15,-8),(dx,2),(dx+15,-8)],False,True),P(DARK,1,6))
        oval(c,0,30,9+2*br,8+2.5*br,P(DARK))
    # casco
    if casco>0:
        q=back(casco,1.3); c.save(); c.translate(0,-250*(1-q)); ca=cl(casco*4)
        dome=skia.Path(); dome.moveTo(-80,-44); dome.cubicTo(-80,-142,80,-142,80,-44); dome.close()
        c.drawPath(dome,P(MINT,ca)); rr(c,-15,-122,30,76,13,P((203,228,150),ca)); rr(c,-100,-54,200,22,11,P((203,228,150),ca)); c.restore()
    # brazo con martillo
    if trab>0:
        c.save(); c.translate(80*lado,16); c.scale(lado,1); c.rotate(28-88*gol)
        c.drawLine(0,0,48,0,P(CORAL_D,1,24)); c.save(); c.translate(52,0); c.rotate(-82)
        rr(c,-10,-8,100,15,7,P(BONE)); rr(c,72,-34,32,68,8,P(DARK)); rr(c,72,-34,32,18,8,P(GREY)); c.restore(); oval(c,52,0,17,17,P(CORAL)); c.restore()
    else:
        c.drawPath(path([(74*lado,18),(104*lado,34-60*max(0,-an)),(112*lado,58-90*max(0,-an))],False,True),P(CORAL_D,1,24))
    c.restore()
def zzz(c,x,y,t,f,a=1):
    for j in range(3):
        u=((t*.45+f*.3+j/3)%1); text(c,'Z',x+22+44*u+8*math.sin(u*7),y-70-130*u,30+30*u,BONE,a*math.sin(u*math.pi),.5)
def flecha(c,x,y,d,L,a=1,color=MINT,w=26):
    c.drawLine(x,y,x+d*(L-30),y,P(color,a,w)); c.drawPath(path([(x+d*L,y),(x+d*(L-46),y-38),(x+d*(L-46),y+38)],True),P(color,a))
def hexa(c,x,y,r,rot,a):
    pts=[(x+r*math.cos(rot+i*math.pi/3),y+r*math.sin(rot+i*math.pi/3)) for i in range(6)]
    c.drawPath(path(pts,True),P(MINT,a*.5,0,12)); c.drawPath(path(pts,True),P(MINT,a)); c.drawPath(path(pts,True),P((190,222,120),a,5))
def icono(c,kind,x,y,k,off):
    if k<=.01: return
    c.save(); c.translate(x,y); c.scale(k,k)
    oval(c,0,6,92,92,P((0,0,0),.35,blur=12)); oval(c,0,0,90,90,P(mix(BONE,(170,166,158),off)))
    m=mix(CORAL,(120,116,112),off)
    if kind=='masaje':                                           # mano abierta
        rr(c,-34,-8,68,56,24,P(m))
        for i,(dx,l) in enumerate(((-25,40),(-8,52),(9,50),(26,38))): rr(c,dx-8,-l,16,l+14,8,P(m))
        c.save(); c.translate(-30,22); c.rotate(-48); rr(c,-9,-44,18,52,9,P(m)); c.restore()
    elif kind=='maquina':                                        # aparato con onda y electrodo
        rr(c,-50,-44,100,66,14,P(m)); rr(c,-39,-34,58,45,7,P(DARK))
        line(c,[(-35,-12),(-24,-12),(-17,-26),(-8,2),(0,-12),(14,-12)],P(MINT,1-off*.7,5))
        for yy in (-24,-4): oval(c,34,yy,7,7,P(BONE))
        c.drawPath(path([(0,22),(4,44),(30,36),(36,52)],False,True),P(DARK,1,6)); rr(c,20,48,34,17,8,P(DARK))
    else:                                                        # tubo de crema
        c.rotate(20); c.drawPath(path([(-32,-54),(32,-54),(24,30),(-24,30)],True),P(m)); rr(c,-36,-60,72,13,5,P(DARK)); rr(c,-14,32,28,20,5,P(DARK)); rr(c,-17,-26,34,11,5,P(BONE)); rr(c,-17,-8,24,9,4,P(BONE))
    c.restore()
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); p=list(pulses)+[1e9]*5; ent=lambda i,tt,d=.14: back((t-tt-i*d)/.38)
    def caer(i,tt,d=.12): return cl((t-tt-i*d)/.34)
    if scene=='albaniles':
        fibras(c,t,hueco=(430,650,eio((t-p[2])/2.2)) )
        for i,x in enumerate(XS): celula(c,x,YC+18*(i%2),1.12,t,i*2.1,1,caer(i,p[1]),1 if t>p[2] else 0,ent(i,p[0]),0,-1 if i==2 else 1)
    elif scene=='vagos':
        tt=p[1]; fibras(c,t); desp=t>tt+.10
        for i,x in enumerate(XS):
            ti=tt+.08+abs(i-1)*.16; d=1 if t>ti else 0; u=(t-ti)/.45; sal=math.sin(cl(u)*math.pi) if d else 0
            celula(c,x,YC+18*(i%2),1.12,t,i*2.1,d,0,0,1,sal)
            if not d: zzz(c,x+40,YC-20,t,i)
        u=(t-tt+.42)/.42                                        # mano que baja y da el toque
        if u>0:
            yy=-330*(1-eio(u)) if u<1 else -250*eo((t-tt-.18)/.5)
            c.save(); c.translate(560,770+yy); c.rotate(6)
            rr(c,-16,-150,36,160,18,P(PIEL)); rr(c,-20,-232,128,112,40,P(PIEL))
            for j in range(3): rr(c,22+j*28,-152,27,46,13,P(mix(PIEL,CORAL,.12)))
            rr(c,-26,-330,140,118,18,P(CORAL)); c.restore()
            v=(t-tt)/.5
            if 0<v<1:
                for q in (0,.25): r=40+150*cl(v-q); oval(c,548,800,r,r*.55,P(MINT,1-v,10))
    elif scene=='quimica':
        tc,tq,tr=p[0],p[1],p[2]; tir=eo((t-tc)/.35)*(.75+.25*math.sin((t-tc)*6)) if t>tc else 0
        fibras(c,t,tir=.8*tir,hueco=(400,680,eio((t-tr)/.9)) if tr<1e8 else None)
        if t>tc:
            f=10*math.sin((t-tc)*7); al=cl((t-tc)/.15)
            for y in (706,1110): flecha(c,120-f,y,-1,110,al); flecha(c,960+f,y,1,110,al)
        q=cl((t-tq)/.3); pul=.05*math.sin((t-tq)*10)*q
        if q>0: oval(c,540,YC,190+20*pul*10,160,P(MINT,.45*q,blur=45))
        celula(c,540,YC,1.55*(1+pul+.07*tir),t,0,1,0,0,ent(0,t0,0),0)
        if q>0:
            for j in range(9):
                u=((t-tq)*.75+j/9)%1
                if (t-tq)*.75+j/9-1<0 and (t-tq)*.75<u*.999 and t-tq<.1: continue
                an=.25+math.pi*(j*2%9)/8.6; rr_=150+190*eo(u); hexa(c,540+1.35*rr_*math.cos(an),YC+.62*rr_*math.sin(an),19,t*2+j,q*math.sin(u*math.pi))
    elif scene=='pasivo':
        fibras(c,t); off=eo((t-p[3])/.25)
        for i,x in enumerate(XS):
            celula(c,x,YC+38,1.0,t,i*2.1,0,0,0,1); zzz(c,x+46,YC+30,t,i,.9)
        for i,(k,x) in enumerate(zip(('masaje','maquina','crema'),XS)):
            b=-10*abs(math.sin((t-p[i])*5))*(1-off) if t>p[i] else 0
            icono(c,k,x,668+b,back((t-p[i])/.35),off)
            if off>0: cruz(c,x,668,58,cl((t-p[3]-i*.07)/.3),20)
    elif scene=='casco':
        fibras(c,t,hueco=(430,650,eio((t-p[1])/.9)))
        for i,x in enumerate(XS):
            u=(t-p[0]-.2-i*.12)/.35; celula(c,x,YC+18*(i%2),1.12,t,i*2.1,1,caer(i,p[0]),1 if t>p[1]+i*.06 else 0,ent(i,t0,.07),.5*math.sin(cl(u)*math.pi),-1 if i==2 else 1)
    return sale(s,A)
