# Motor de dibujo de las animaciones nuevas (skia): suavizado, halos y giros rápidos. Mismos colores que anim_base.
# Cada módulo define draw(t,scene,t0,t1,pulses,broken) y devuelve un array 1920x1080x4 (0..1, alfa recto).
import math, os, skia, numpy as np
W,H=1080,1920
CORAL=(255,52,52); BONE=(255,251,232); MINT=(233,255,185); GREY=(150,140,135); DARK=(38,36,40); PIEL=(247,214,200); WHITE=(255,255,255)
CORAL_D=(205,32,38); CORAL_L=(255,128,122); BONE_D=(222,214,196)
FP=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'fonts','Montserrat-900.ttf')
TF=skia.Typeface.MakeFromFile(FP)
def cl(x,a=0.0,b=1.0): return min(b,max(a,x))
def eo(x): x=cl(x); return 1-(1-x)**3
def eio(x): x=cl(x); return 3*x*x-2*x*x*x
def back(x,s=1.7): x=cl(x); x-=1; return x*x*((s+1)*x+s)+1
def mix(a,b,k): return tuple(a[i]+(b[i]-a[i])*k for i in range(3))
def col(c,a=1.0): return skia.Color(int(c[0]),int(c[1]),int(c[2]),int(255*cl(a)))
def P(c,a=1.0,w=0,blur=0):
    p=skia.Paint(AntiAlias=True,Color=col(c,a))
    if w: p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w); p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle,blur))
    return p
def lienzo(): s=skia.Surface(W,H); return s,s.getCanvas()
def sale(s,A=1.0):
    a=s.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType).astype(np.float32)/255; a[...,3]*=A; return a
def fade(t,t0,t1,fi=0.25,fo=0.22):
    if t<t0 or t>t1: return 0.0
    return eo((t-t0)/fi)*(1-eo((t-(t1-fo))/fo) if t>t1-fo else 1)
def rr(c,x,y,w,h,r,p): c.drawRoundRect(skia.Rect.MakeXYWH(x,y,w,h),r,r,p)
def oval(c,x,y,rx,ry,p): c.drawOval(skia.Rect.MakeXYWH(x-rx,y-ry,2*rx,2*ry),p)
def path(pts,close=False,smooth=False):
    q=skia.Path(); q.moveTo(*pts[0])
    if smooth:
        for i in range(len(pts)-1):
            a=pts[max(0,i-1)]; b=pts[i]; d=pts[i+1]; e=pts[min(len(pts)-1,i+2)]
            q.cubicTo(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,d[0],d[1])
    else:
        for p in pts[1:]: q.lineTo(*p)
    if close: q.close()
    return q
def line(c,pts,p,smooth=False):
    q=p if p.getStyle()==skia.Paint.kStroke_Style else p; c.drawPath(path(pts,False,smooth),q)
def font(sz): return skia.Font(TF,sz)
def tw(t,sz): return font(sz).measureText(t)
def text(c,t,x,y,sz,color=WHITE,a=1.0,sombra=0.55,align='c'):   # y = centro vertical de las mayúsculas
    f=font(sz); w=f.measureText(t); x0=x-w/2 if align=='c' else x; yb=y+sz*0.35
    if sombra: c.drawString(t,x0,yb+4,f,P((0,0,0),sombra*a,blur=9))
    c.drawString(t,x0,yb,f,P(color,a))
def pill(c,t,x,y,sz=44,fondo=CORAL,tinta=WHITE,k=1.0,a=1.0):    # etiqueta en píldora; k = rebote de entrada
    if k<=0.01: return
    w=tw(t,sz)+sz*1.1; h=sz*1.75
    c.save(); c.translate(x,y); c.scale(k,k)
    rr(c,-w/2,-h/2+5,w,h,h/2,P((0,0,0),0.35*a,blur=10)); rr(c,-w/2,-h/2,w,h,h/2,P(fondo,a)); text(c,t,0,0,sz,tinta,a,0); c.restore()
def cruz(c,x,y,r,k,w=16,color=CORAL,a=1.0):                     # aspa que se dibuja en dos trazos
    k1,k2=cl(k*2),cl(k*2-1)
    if k1>0: c.drawLine(x-r,y-r,x-r+2*r*k1,y-r+2*r*k1,P(color,a,w))
    if k2>0: c.drawLine(x+r,y-r,x+r-2*r*k2,y-r+2*r*k2,P(color,a,w))
def check(c,x,y,r,k,w=10,color=WHITE):
    A,B,C=(x-r*.9,y+r*.1),(x-r*.25,y+r*.8),(x+r,y-r*.7); k1,k2=cl(k*2.5),cl((k-.4)/.6)
    if k1>0: pts=[A,(A[0]+(B[0]-A[0])*k1,A[1]+(B[1]-A[1])*k1)]
    else: return
    if k2>0: pts.append((B[0]+(C[0]-B[0])*k2,B[1]+(C[1]-B[1])*k2))
    c.drawPath(path(pts),P(color,1,w))
def dolor(c,x,y,r,t,a=1.0,rayos=8):                             # brillo coral concéntrico + rayitos (como en el manual)
    b=0.5+0.5*math.sin(t*9)
    for k,al in ((1.7,.20),(1.25,.35),(.8,.75)): oval(c,x,y,r*k*(1+.07*b),r*k*(1+.07*b),P(CORAL,al*a,blur=r*.18))
    for i in range(rayos):
        an=i*2*math.pi/rayos+.2; r1=r*(1.95+.12*b); r2=r*(2.5+.2*b)
        c.drawLine(x+r1*math.cos(an),y+r1*math.sin(an),x+r2*math.cos(an),y+r2*math.sin(an),P(CORAL,a,9))
