# Ondas de choque. scene "ondas": cabezal que manda pulsos de presión a la zona lesionada del tendón.
# scene "golpes": un martillito da golpecitos en la zona (pulses = cada golpe).
from sk import *
FONT=None; YT=1010
def tendon(c,t,hund=0,vib=0,cal=1.0):
    def y(x,i): return YT+(i-3)*25+5*math.sin(x/110+i*1.7)+hund*math.exp(-((x-540)/130)**2)+vib*math.sin(x/26-t*40+i)*math.exp(-((x-540)/260)**2)
    for i in range(7):
        pts=[(x,y(x,i)) for x in range(-20,1121,20)]; c.drawPath(path(pts,False,True),P((0,0,0),.25,24,8))
    for i in range(7):
        pts=[(x,y(x,i)) for x in range(-20,1121,20)]; c.drawPath(path(pts,False,True),P(BONE_D if i%2 else BONE,1,19))
    b=.5+.5*math.sin(t*6)
    for r,a in ((150,.28),(105,.42),(62,.75)): oval(c,540,YT+hund*.8,r*(1+.06*b),r*.62*(1+.06*b),P(CORAL,a*cal,blur=20))
def draw(t,scene,t0,t1,pulses,broken):
    A=fade(t,t0,t1)
    if A<=0: return None
    s,c=lienzo(); k=eio((t-t0)/.45)
    if scene=='ondas':
        D=.42; tp=t0+.45; u=t-tp; fase=(u%D)/D if u>0 else 1; ret=-14*math.exp(-fase*6) if u>0 else 0
        tendon(c,t,hund=10*math.exp(-abs(fase-.35)*7) if u>0 else 0,vib=5 if u>0 else 0)
        if u>0:
            for j in range(3):                                    # ondas concéntricas que entran en el tendón
                v=(u-j*D)%(3*D)/(3*D)
                if u-j*D<0: continue
                r=40+300*v; rc=skia.Rect.MakeLTRB(540-r,872-r,540+r,872+r)
                c.drawArc(rc,38,104,False,P(WHITE,.7*(1-v),30,8)); c.drawArc(rc,38,104,False,P(CORAL,1-v*v,14))
        c.save(); c.translate(540,868+ret-430*(1-k)); c.rotate(0)   # cabezal
        rr(c,-62,-300,124,262,40,P((0,0,0),.35,blur=18)); rr(c,-62,-310,124,262,40,P(BONE)); rr(c,-62,-206,124,26,0,P(CORAL)); rr(c,-44,-70,88,40,10,P(DARK)); rr(c,-30,-36,60,34,12,P(GREY))
        rr(c,38,-274,26,70,13,P(BONE_D)); oval(c,0,-124,20,20,P(CORAL if fase<.4 and u>0 else CORAL_D))
        c.restore()
    else:
        g=min((abs(t-p) for p in pulses),default=9); ult=max([p for p in pulses if p<=t],default=-9); v=t-ult
        tendon(c,t,hund=34*math.exp(-v*9) if v>=0 else 0)
        an=-58
        for p in pulses:
            if p-.13<=t<p: an=-58+58*eio((t-p+.13)/.13)
            elif p<=t<p+.24: an=-58*eo((t-p-.03)/.21)
        if 0<=v<.35:
            q=v/.35
            for a_ in (-150,-115,-65,-30):
                r1,r2=78+70*q,110+95*q; ca,sa=math.cos(math.radians(a_)),math.sin(math.radians(a_)); c.drawLine(540+r1*ca,925+r1*sa*.8,540+r2*ca,925+r2*sa*.8,P(MINT,1-q,11))
        c.save(); c.translate(860+300*(1-k),800); c.rotate(-an)       # martillo de reflejos (pivota en la mano)
        rr(c,-300,-13,330,26,13,P((0,0,0),.35,blur=10)); rr(c,-300,-13,350,26,13,P(BONE)); rr(c,-20,-20,120,40,18,P(DARK))
        c.drawPath(path([(-366,-52),(-280,-52),(-292,104),(-354,104)],True),P(CORAL)); rr(c,-368,-64,90,30,14,P(CORAL_D)); rr(c,-360,84,74,34,16,P(CORAL_D)); c.restore()
    return sale(s,A)
