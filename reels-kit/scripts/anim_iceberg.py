# La punta del iceberg = las zapatillas. scene "punta": se ve la punta y la cámara baja y descubre lo que hay debajo.
#   pulses = [se abre el plano, rótulo 1, rótulo 2]    scene "error": pulses = [aspa en la zapatilla, se enciende lo de debajo]
# Rótulos: "punta;PISADA|TÉCNICA"  /  "error;MUSCULATURA"
import cv2
from sk import *
FONT=None; WL=880
def zapa(c,x,y,s,a=1):                                          # zapatilla de correr de perfil
    c.save(); c.translate(x,y); c.scale(s,s)
    suela=path([(-118,20),(-112,48),(60,50),(118,40),(128,16),(60,26),(-40,22)],True,True); up=skia.Path(); up.moveTo(-112,24); up.cubicTo(-122,-20,-112,-62,-98,-66); up.cubicTo(-70,-52,-52,-50,-34,-70); up.cubicTo(-12,-48,24,-22,70,-12); up.cubicTo(112,-4,130,8,124,26); up.close()
    c.drawPath(up,P(CORAL,a)); c.drawPath(path([(-118,18),(-122,40),(-96,52),(70,54),(118,44),(130,20),(60,28),(-40,24)],True),P(BONE,a)); c.drawPath(path([(-112,52),(70,54),(112,45)],False,True),P(DARK,a,9))
    for i in range(4): c.drawLine(-26+i*21,-54+i*11,-40+i*21,-34+i*11,P(WHITE,a,8))
    c.drawPath(path([(-92,2),(-54,8),(-4,-8)],False,True),P(WHITE,a,10)); c.restore()
PUNTA=[(540,690),(610,740),(672,800),(742,WL),(330,WL),(392,815),(450,752)]
BAJO=[(300,WL),(770,WL),(868,985),(908,1120),(850,1290),(742,1430),(600,1560),(520,1590),(400,1500),(262,1360),(186,1190),(204,1010)]
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    sc,rot=scene.split(';'); rot=rot.split('|'); s,c=lienzo()
    z=eio((t-pulses[0])/.9) if sc=='punta' else 1
    k=1.5-.5*z; cy=800; c.save(); c.translate(540,cy+(1-z)*120); c.scale(k,k); c.translate(-540,-cy)
    flo=7*math.sin(t*1.8)
    # agua: la capa de debajo aparece al abrirse el plano
    def ola(d,ph): return [(x,WL+flo*.3+d+9*math.sin(x/70+t*2.2+ph)) for x in range(-300,1400,24)]
    agua=path(ola(0,0)+[(1400,2100),(-300,2100)],True); c.drawPath(agua,P((12,14,20),.50))
    c.save(); c.translate(0,flo); c.rotate(.8*math.sin(t*1.2),540,WL)
    ba=cl(z*1.3)
    if ba>0:
        c.drawPath(path(BAJO,True),P(BONE,.16*ba,blur=40)); c.drawPath(path(BAJO,True),P((176,172,166),ba))
        c.drawPath(path([(300,WL),(470,WL),(420,1120),(470,1380),(520,1590),(400,1500),(262,1360),(186,1190),(204,1010)],True),P((146,142,140),ba))
        c.drawPath(path([(770,WL),(868,985),(908,1120),(850,1290),(760,1180),(690,1000)],True),P((204,199,190),ba))
    c.drawPath(path(PUNTA,True),P(BONE)); c.drawPath(path([(540,690),(450,752),(392,815),(330,WL),(470,WL),(500,800)],True),P(BONE_D)); c.drawPath(path([(610,740),(672,800),(742,WL),(650,WL),(600,810)],True),P((240,234,216)))
    zapa(c,548,652,1.0); c.restore()
    c.drawPath(path(ola(0,0),False,True),P(BONE,.95,8)); c.drawPath(path(ola(26,1.5),False,True),P(BONE,.35,6)); c.restore()
    ins=back((t-pulses[0]-.65 if sc=='punta' else t-t0-.25)/.35)
    if sc=='punta':
        pill(c,"ZAPATILLAS",800,790-(1-z)*60,40,k=ins)
        for i,r in enumerate(rot): pill(c,r,540,1080+i*170,60,k=back((t-pulses[1+i])/.38))
    else:
        [cruz(c,548,652+flo,112,cl((t-pulses[0])/.35),w_,k_) for w_,k_ in ((48,BONE),(28,CORAL))]
        u=t-pulses[1]
        if u>0: oval(c,540,1170,330*eo(u/.5),270*eo(u/.5),P(CORAL,.55*(.85+.15*math.sin(t*8)),blur=60))
        for i,r in enumerate(rot): pill(c,r,540,1120+i*135,58,k=back((u-i*.35)/.38))
    return sale(s,A)
