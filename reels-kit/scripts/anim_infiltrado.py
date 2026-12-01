# Animaciones de «Infiltrado, ¿y ahora qué?» (dic 2026). Mismo estilo plano del kit (paleta del manual, sin contorno).
#   varias   : el tendón con el dolor coral y jeringas que pinchan una detrás de otra, con contador ×N.
#              pulses = [pinchazo1, pinchazo2, ...]
#   fibras   : tendón deshilachado (fibras onduladas, rotas y abiertas, dolor) -> se ordenan y cierran (sano) ->
#              se estira y devuelve energía (destello menta que recorre las fibras).  pulses = [cura, energía1, energía2...]
#   esconder : el dolor (brillo coral + rayitos) y una alfombra que entra y lo tapa; el bulto sigue latiendo y
#              asoman rayitos rojos por los bordes.  pulses = [alfombra, empieza a asomar]
#   mensaje  : CTA "contáctame": chat con Dani; se escribe el mensaje, se pulsa enviar (avión de papel), el bocadillo
#              sube con ✓✓ menta y Dani responde ("escribiendo…" -> bocadillo).  pulses = [escribir, enviar, respuesta]
import math, numpy as np, cv2
from PIL import Image, ImageDraw
from anim_base import *
import anim_infiltracion as INF
FONT=None; CY=920; OY=CY-450
GREYD=(120,112,108); SKIN=(247,214,200)

def comp(layers,opaque_bg=None):
    """[(PIL canvas, halo)] -> HxWx4 float. halo: desenfoque premultiplicado a 1/4 (brillo)."""
    out=np.zeros((H,W,4),np.float32)
    for layer,halo in layers:
        L=cv2.resize(np.array(layer).astype(np.float32)/255.0,(W,H),interpolation=cv2.INTER_AREA)
        if halo:
            pm=np.dstack([L[...,:3]*L[...,3:4],L[...,3:4]]); sm=cv2.resize(pm,(W//4,H//4),interpolation=cv2.INTER_AREA)
            sm=cv2.GaussianBlur(sm,(0,0),7); hb=cv2.resize(sm,(W,H),interpolation=cv2.INTER_LINEAR)
            ha=np.clip(hb[...,3:4]*2.0,0,1); hc=np.clip(hb[...,:3]/np.maximum(hb[...,3:4],1e-4),0,1)
            out[...,:3]=out[...,:3]*(1-ha)+hc*ha; out[...,3:4]=np.maximum(out[...,3:4],ha)
        a=L[...,3:4]; out[...,:3]=out[...,:3]*(1-a)+L[...,:3]*a; out[...,3:4]=out[...,3:4]+a*(1-out[...,3:4])
    return out

def dolor(g,px,py,k,u,rays=True,r0=62):
    """Dolor de los iconos del manual: brillo coral concéntrico + rayitos rojos."""
    pul=1+0.12*math.sin(u*2*math.pi*2.2)
    for rr,al in ((50,80),(34,150),(20,235)):
        R=rr*k*pul*r0/62; g.ellipse([(px-R)*SS,(py-R)*SS,(px+R)*SS,(py+R)*SS],fill=CORAL+(al,))
    if rays and k>0.1:
        for j in range(8):
            an=j*math.pi/4+0.39; r1=r0+30*k
            m=(px+math.cos(an)*r0,py+math.sin(an)*r0); m2=(px+math.cos(an)*(r0+r1)/2+7*math.sin(an),py+math.sin(an)*(r0+r1)/2-7*math.cos(an)); e=(px+math.cos(an)*r1,py+math.sin(an)*r1)
            g.line([(m[0]*SS,m[1]*SS),(m2[0]*SS,m2[1]*SS),(e[0]*SS,e[1]*SS)],fill=CORAL+(int(255*k),),width=7*SS)

# ------------------------------------------------------------------ varias
def varias(t,t0,t1,pulses):
    A=fade_io(t,t0,t1)
    INF.T.FONT=FONT; INF.T.CY=CY; INF.T.OY=CY-450
    base=INF.T.draw(t,'A',t0,t1,[],[])
    if base is None: return None
    LX=INF.LX
    glow=canvas(); g=ImageDraw.Draw(glow); big=canvas(); bd=ImageDraw.Draw(big)
    k=0.8+0.2*math.sin(t*9)
    g.ellipse([(LX-62)*SS,(CY-46)*SS,(LX+62)*SS,(CY+46)*SS],fill=(255,60,60,int(255*k)))
    angs=[58,96,128,74,112]
    n=0
    for j,tp in enumerate(pulses):
        u=t-tp
        if u<-0.5: continue
        if u>=0: n=j+1
        ang=angs[j%len(angs)]; dx,dy=math.cos(math.radians(ang)),-math.sin(math.radians(ang))
        off=np.interp(u,[-0.5,-0.05,0.12,0.75,1.15],[360,80,-18,-18,320])
        al=1.0 if u<0.75 else max(0,1-(u-0.75)/0.4)
        inj=eio((u-0.12)/0.5)
        if u>-0.05 and u<1.4:     # gotita menta que se queda alrededor un momento
            q=eio((u-0.12)/0.4)*(1-eio((u-0.9)/0.5)); rx=30+50*q
            if q>0: g.ellipse([(LX-rx)*SS,(CY-rx*0.55)*SS,(LX+rx)*SS,(CY+rx*0.55)*SS],fill=MINT+(int(170*q),))
        if al<=0: continue
        tip=(LX+off*dx,CY-34+off*dy)
        syr,R=INF.syringe(1-inj); syr=syr.rotate(ang,resample=Image.BICUBIC,center=(R,R))
        if al<1: syr.putalpha(Image.fromarray((np.array(syr)[...,3]*al).astype(np.uint8)))
        big.alpha_composite(syr,(int(tip[0]*SS-R),int(tip[1]*SS-R))) if tip[0]*SS-R>=0 and tip[1]*SS-R>=0 else big.paste(syr,(int(tip[0]*SS-R),int(tip[1]*SS-R)),syr)
    if off_mask_needed(pulses,t):
        m=Image.new('L',big.size,255); ImageDraw.Draw(m).ellipse([(LX-30)*SS,(CY-40)*SS,(LX+30)*SS,(CY+34)*SS],fill=0)
        big.putalpha(Image.fromarray(np.minimum(np.array(big)[...,3],np.array(m))))
    # contador ×N (insignia coral que salta con cada pinchazo)
    if n>0:
        tn=pulses[n-1]; kk=back((t-tn)/0.3) if n==1 else 0.8+0.2*back((t-tn)/0.25)
        bx,by=LX+250,CY-330; r=62*kk
        bd.ellipse([(bx-r)*SS,(by-r)*SS,(bx+r)*SS,(by+r)*SS],fill=CORAL+(255,))
        f=font(FONT,max(1,int(60*kk))*SS); s_=f"×{n}"; w=bd.textlength(s_,font=f)
        bd.text((bx*SS-w/2,(by-38*kk)*SS),s_,font=f,fill=(255,255,255,255))
    top=comp([(glow,True),(glow,False),(big,False)]); top[...,3]*=A
    out=base
    a=top[...,3:4]; out[...,:3]=out[...,:3]*(1-a)+top[...,:3]*a; out[...,3:4]=np.maximum(out[...,3:4],a)
    return out
def off_mask_needed(pulses,t): return any(0.0<=t-tp<0.95 for tp in pulses)

# ------------------------------------------------------------------ fibras
NFB=9; FXA,FXB=300,790; BROK={1,3,4,6,7}
_ph=[(i*1.91)%6.28 for i in range(NFB)]
def fibras(t,t0,t1,pulses):
    A=fade_io(t,t0,t1)
    th=pulses[0]; en=pulses[1:]
    h=eio((t-th)/1.3)                                  # 0 deshilachado -> 1 sano
    sweep=FXA+(FXB-FXA+160)*eio((t-th)/1.3)-80         # frente de curación (menta) de músculo a hueso
    st=0.0                                             # estiramiento (absorbe) y vuelta (libera)
    lit=0.0
    for e in en:
        u=t-e
        if 0<=u<0.9: st=max(st,math.sin(min(1,u/0.35)*math.pi/2)*(1-eio((u-0.35)/0.45))); lit=max(lit,math.sin(min(1,u/0.9)*math.pi))
    img=canvas(); d=ImageDraw.Draw(img); glow=canvas(); g=ImageDraw.Draw(glow)
    P=lambda x,y:(x*SS,y*SS)
    S=1+0.07*st; X=lambda x: FXA+(x-FXA)*S
    # músculo y hueso
    mx=FXA-120; rx=160*(1-0.08*st); ry=125
    d.ellipse([*P(mx-rx,CY-ry),*P(mx+rx,CY+ry)],fill=CORAL+(245,))
    for k in range(-4,5):
        yy=CY+k*24; xs=math.sqrt(max(0,1-((yy-CY)/ry)**2))*rx*0.8
        d.line([*P(mx-xs,yy),*P(mx+xs,yy)],fill=(255,150,150,170),width=3*SS)
    bx=X(FXB)+20
    d.rounded_rectangle([*P(bx,CY-34),*P(bx+170,CY+34)],radius=34*SS,fill=BONE+(255,))
    for ey in (CY-30,CY+30): d.ellipse([*P(bx+130,ey-34),*P(bx+200,ey+34)],fill=BONE+(255,))
    # fibras
    xs=np.linspace(FXA,FXB,120)
    for i in range(NFB):
        base=(i-(NFB-1)/2)/((NFB-1)/2)
        def fy(x):
            spread=np.interp(x,[FXA,560,FXB],[105,66,36])
            dis=(1-h)*(20*math.sin(x/21+_ph[i])+9*math.sin(x/7.3+2*_ph[i]))*min(1,(x-FXA)/50)*min(1,(FXB-x)/50)
            return CY+base*spread*(1+0.35*(1-h)*math.sin(_ph[i]))+dis
        healed=lambda x: x<sweep
        col_s=lambda x: tuple(int(GREY[c]*(1-h)+BONE[c]*h) for c in range(3))
        gap=(i in BROK)*(1-h)*(26+10*(i%3))
        gc=545+18*math.sin(i*2.3)
        segs=[[x for x in xs if x<gc-gap],[x for x in xs if x>gc+gap]] if gap>0.5 else [list(xs)]
        col=col_s(0)+(240,)
        for sg in segs:
            if len(sg)>1: d.line([P(X(x),fy(x)) for x in sg],fill=col,width=9*SS,joint='curve')
        if gap>0.5:   # extremos deshilachados: hebras finas que se abren
            for sg,end,dx in ((segs[0],segs[0][-1],1),(segs[1],segs[1][0],-1)):
                if not sg: continue
                for q in (-1,0,1):
                    L=22*(1-h)+4; ang=q*0.5*(1-h)
                    d.line([P(X(end),fy(end)),P(X(end+dx*L*math.cos(ang)),fy(end)+L*math.sin(ang)*1.4)],fill=col,width=4*SS)
        # frente de curación: las fibras se encienden en menta al ordenarse
        if 0<h<1 or lit>0:
            if lit>0: hs=list(xs); al=int(255*lit)
            else: hs=[x for x in xs if sweep-110<x<sweep]; al=int(230*math.sin(h*math.pi))
            if len(hs)>1 and al>0: g.line([P(X(x),fy(x)) for x in hs],fill=MINT+(al,),width=8*SS,joint='curve')
    # dolor en la zona deshilachada (se apaga al curar)
    k=(1-h)*(0.8+0.2*math.sin(t*9))
    if k>0.03: dolor(g,550,CY,k*1.25,t-t0,rays=True,r0=110)
    # ✓ menta al quedar sano
    if t>th+1.3:
        u=t-th-1.3; kk=back(u/0.3); cx,cy=X(FXB)-40,CY-200; r=52*kk
        d.ellipse([*P(cx-r,cy-r),*P(cx+r,cy+r)],fill=MINT+(255,))
        d.line([P(cx-24*kk,cy+2*kk),P(cx-6*kk,cy+20*kk),P(cx+26*kk,cy-18*kk)],fill=(30,30,30,255),width=int(11*SS*max(kk,0.1)),joint='curve')
    # rótulos
    f=font(FONT,46*SS)
    for txt,x in (("MÚSCULO",mx),("HUESO",bx+95)):
        w=d.textlength(txt,font=f); d.text((x*SS-w/2,(CY-200)*SS),txt,font=f,fill=(255,255,255,255),stroke_width=4*SS,stroke_fill=(0,0,0,140))
    return comp([(img,False),(glow,True),(glow,False)]) * np.array([1,1,1,A],np.float32)

# ------------------------------------------------------------------ esconder
def esconder(t,t0,t1,pulses):
    A=fade_io(t,t0,t1)
    tr,tl=pulses
    FL=CY+200; PX,PY=540,FL-95
    img=canvas(); d=ImageDraw.Draw(img); glow=canvas(); g=ImageDraw.Draw(glow)
    rug=canvas(); r=ImageDraw.Draw(rug); top=canvas(); tg=ImageDraw.Draw(top)
    P=lambda x,y:(x*SS,y*SS)
    d.line([P(120,FL),P(960,FL)],fill=BONE+(110,),width=5*SS)
    # el problema: brillo de dolor (más fuerte antes de taparse)
    ent=back((t-t0)/0.4)
    cov=eio((t-tr)/0.55)
    k=ent*(0.85+0.15*math.sin(t*9))
    dolor(g,PX,PY,k*(1-0.25*cov),t-t0,rays=cov<0.6,r0=70)
    d.ellipse([*P(PX-58*ent,PY-58*ent),*P(PX+58*ent,PY+58*ent)],fill=CORAL+(255,))
    fe=font(FONT,int(84*max(ent,0.05))*SS); w=d.textlength("!",font=fe); d.text((PX*SS-w/2,(PY-52*ent)*SS),"!",font=fe,fill=(255,255,255,255))
    # alfombra en perspectiva (blanco hueso con rayas coral) que entra deslizando desde la izquierda y lo tapa
    if t>tr-0.05:
        off=-1000*(1-back((t-tr)/0.6,1.2))
        x0,x1=170+off,910+off; DEP=120; TH=20
        wob=(1+0.05*math.sin((t-tr)*7))*(t>tr+0.6)+(t<=tr+0.6)
        bump=lambda x: 150*wob*math.exp(-((x-PX)/125)**2)*min(1,max(0,(x1-PX+40)/180))
        xs=np.linspace(x0,x1,90)
        fr=[(x,FL-bump(x)*0.2) for x in xs]; bk=[(x+38,FL-DEP-bump(x)) for x in xs]
        r.polygon([P(*q) for q in fr]+[P(x,y+TH) for x,y in fr[::-1]],fill=(205,198,180,255))      # canto
        r.polygon([P(*q) for q in fr]+[P(*q) for q in bk[::-1]],fill=BONE+(255,))                  # cara de arriba
        for fv in (0.16,0.30,0.70,0.84):                                                           # rayas coral
            r.line([P(f_[0]*(1-fv)+b_[0]*fv,f_[1]*(1-fv)+b_[1]*fv) for f_,b_ in zip(fr,bk)],fill=CORAL+(255,),width=(9 if fv in (0.16,0.84) else 5)*SS)
        for (xa,ya),(xb,yb),dx in ((fr[0],bk[0],-1),(fr[-1],bk[-1],1)):                           # flecos
            for j in range(7):
                q=j/6; x_=xa*(1-q)+xb*q; y_=ya*(1-q)+yb*q
                r.line([P(x_,y_),P(x_+dx*22,y_+3)],fill=BONE+(255,),width=4*SS)
        # sombra suave bajo el bulto
        # rayitos rojos que asoman por los lados del bulto (el problema sigue ahí)
        if t>tl:
            u=t-tl
            for j,(sx,sg) in enumerate(((PX-150,-1),(PX+150,1))):
                ph=(u*1.6+j*0.5)%1; kk=math.sin(ph*math.pi)
                for q in (-0.5,0,0.5):
                    an=math.pi/2+sg*(1.15+q*0.4)
                    a0=(sx+sg*6,FL-30); L=30+34*kk
                    tg.line([P(*a0),P(a0[0]+sg*L*abs(math.cos(an))+0,a0[1]-L*abs(math.sin(an))*0.9)],fill=CORAL+(int(255*kk),),width=7*SS)
            # el bulto late
            pk=(0.5+0.5*math.sin(u*2*math.pi*1.6))
            tg.ellipse([*P(PX-60,FL-120-150),*P(PX+60,FL-120-40)],fill=CORAL+(int(120*pk),))
    return comp([(glow,True),(glow,False),(img,False),(rug,False),(top,True),(top,False)])*np.array([1,1,1,A],np.float32)

# ------------------------------------------------------------------ mensaje
Y_PANEL=1320
MSG="Quiero volver a correr"; REPLY="¡Hola! Cuéntame"
def plane(d,cx,cy,s,ang,col):
    pts=[(-0.95,-0.35),(1.0,0.0),(-0.95,0.42),(-0.55,0.03)]
    ca,sa=math.cos(ang),math.sin(ang)
    Pp=[((cx+s*(x*ca-y*sa))*SS,(cy+s*(x*sa+y*ca))*SS) for x,y in pts]
    d.polygon(Pp,fill=col); d.line([Pp[3],Pp[1]],fill=CORAL+(255,),width=max(1,int(s*0.07*SS)))
def star(d,cx,cy,r,col):
    pts=[]
    for j in range(8):
        an=j*math.pi/4-math.pi/2; rr=r if j%2==0 else r*0.28
        pts.append(((cx+rr*math.cos(an))*SS,(cy+rr*math.sin(an))*SS))
    d.polygon(pts,fill=col)
def mensaje(t,t0,t1,pulses):
    if t<t0: return None
    A=eo((t-t0)/0.3)
    tw,tsd,trp=pulses
    img=canvas(); d=ImageDraw.Draw(img); glow=canvas(); g=ImageDraw.Draw(glow)
    P=lambda x,y:(x*SS,y*SS)
    k=back((t-t0)/0.45); sc=0.6+0.4*k
    X0,X1,Y0,Y1=110,970,Y_PANEL,Y_PANEL+360; cx,cy=(X0+X1)/2,(Y0+Y1)/2
    S=lambda x,y:(cx+(x-cx)*sc,cy+(y-cy)*sc+60*(1-k))
    def rr(x0,y0,x1,y1,rad,**kw):
        a,b=S(x0,y0); c,e=S(x1,y1); d.rounded_rectangle([a*SS,b*SS,c*SS,e*SS],radius=rad*sc*SS,**kw)
    al=int(255*min(1,(t-t0)/0.15))
    rr(X0,Y0,X1,Y1,40,fill=(18,18,18,int(al*0.92)))
    # cabecera: avatar coral con la estrella de la marca + nombre + en línea (menta)
    ax,ay=S(X0+62,Y0+52); star_r=24*sc
    d.ellipse([(ax-34*sc)*SS,(ay-34*sc)*SS,(ax+34*sc)*SS,(ay+34*sc)*SS],fill=CORAL+(al,)); star(d,ax,ay,star_r,BONE+(al,))
    f=font(FONT,int(34*sc)*SS); nx,ny=S(X0+112,Y0+28); d.text((nx*SS,ny*SS),"DANI · RCD CLINIC",font=f,fill=BONE+(al,))
    f2=font(FONT,int(24*sc)*SS); nx,ny=S(X0+134,Y0+70)
    d.ellipse([(nx-20*sc)*SS,(ny+7*sc)*SS,(nx-8*sc)*SS,(ny+19*sc)*SS],fill=MINT+(al,)); d.text((nx*SS,ny*SS),"en línea",font=f2,fill=MINT+(al,))
    lx0,ly=S(X0,Y0+104); lx1,_=S(X1,Y0+104); d.line([(lx0*SS,ly*SS),(lx1*SS,ly*SS)],fill=(255,255,255,int(al*0.12)),width=2*SS)
    # barra de escribir + botón de enviar
    fm=font(FONT,int(36*sc)*SS)
    n=int(max(0,min(len(MSG),(t-tw)/(tsd-0.15-tw)*len(MSG)))) if t>tw else 0
    sent=t>=tsd
    rr(X0+28,Y1-98,X1-128,Y1-26,36,fill=BONE+(al,))
    typed=MSG[:n] if not sent else ""
    tx,ty=S(X0+60,Y1-84)
    if typed: d.text((tx*SS,ty*SS),typed,font=fm,fill=(30,28,28,al))
    if not sent and t>tw and int(t*2.4)%2==0:
        wv=d.textlength(typed,font=fm)/SS if typed else 0; cxr=tx+wv+4
        d.line([(cxr*SS,(ty+4*sc)*SS),(cxr*SS,(ty+44*sc)*SS)],fill=CORAL+(al,),width=4*SS)
    if not typed and (t<tw or sent): d.text((tx*SS,ty*SS),"Mensaje…",font=fm,fill=(150,140,135,al))
    bx,by=S(X1-70,Y1-62); pr=1-0.15*math.sin(min(1,max(0,(t-tsd+0.1)/0.25))*math.pi)
    R=40*sc*pr; d.ellipse([(bx-R)*SS,(by-R)*SS,(bx+R)*SS,(by+R)*SS],fill=CORAL+(al,))
    u=(t-tsd)/0.45
    if 0<u<1: R2=R+u*50; g.ellipse([(bx-R2)*SS,(by-R2)*SS,(bx+R2)*SS,(by+R2)*SS],outline=CORAL+(int(255*(1-u)),),width=7*SS)
    if 0<(t-tsd)<0.5:    # el avión sale volando del botón
        q=eio((t-tsd)/0.5); plane(d,bx+q*120,by-q*160,24*sc,-0.9,(255,255,255,int(al*(1-q))))
    plane(d,bx-3,by,24*sc*(eo((t-tsd-0.35)/0.3) if 0<t-tsd<0.65 else 1)+0.01,-0.35,(255,255,255,al))
    # bocadillo enviado (coral, derecha) con ✓✓ que pasan a menta
    if sent:
        u=t-tsd; q=eo(u/0.4); wmsg=d.textlength(MSG,font=fm)/SS
        bw=wmsg+52*sc+70*sc; byc=(Y0+142)+(1-q)*(Y1-62-Y0-150)
        x1b=X1-30; x0b=x1b-bw/sc
        rr(x0b,byc-34,x1b,byc+34,30,fill=CORAL+(int(al*min(1,u/0.15)),))
        tx2,ty2=S(x0b+26,byc-24); d.text((tx2*SS,ty2*SS),MSG,font=fm,fill=(255,255,255,al))
        ck=MINT if u>0.7 else BONE; cxk,cyk=S(x1b-56,byc+4)
        for o in (0,13):
            d.line([((cxk+o*sc-10*sc)*SS,(cyk)*SS),((cxk+o*sc-3*sc)*SS,(cyk+8*sc)*SS),((cxk+o*sc+10*sc)*SS,(cyk-9*sc)*SS)],fill=ck+(al,),width=int(4*SS),joint='curve')
    # Dani escribe… y responde (bocadillo blanco hueso, izquierda)
    if t>tsd+0.7:
        u=t-tsd-0.7; q=back(u/0.3); yb=Y0+218
        if t<trp:
            rr(X0+30,yb-34,X0+30+128*q,yb+34,30,fill=BONE+(al,))
            for j in range(3):
                jy=6*math.sin(u*9-j*0.9); dx_,dy_=S(X0+66+j*28,yb+jy)
                d.ellipse([(dx_-8*sc)*SS,(dy_-8*sc)*SS,(dx_+8*sc)*SS,(dy_+8*sc)*SS],fill=(120,112,108,al))
        else:
            q=back((t-trp)/0.3); wr=d.textlength(REPLY,font=fm)/SS/sc
            rr(X0+30,yb-34,X0+30+(wr+56)*min(1,q),yb+34,30,fill=BONE+(al,))
            if q>0.6: tx3,ty3=S(X0+58,yb-24); d.text((tx3*SS,ty3*SS),REPLY,font=fm,fill=(30,28,28,al))
    return comp([(glow,True),(img,False)])*np.array([1,1,1,A],np.float32)

def draw(t,scene,t0,t1,pulses,broken):
    if t<t0 or t>t1: return None
    if scene=="varias":   # las jeringas suben mucho: la escena va 170 px más abajo para no tocar el texto de arriba
        global CY
        c0=CY; CY=c0+170
        try: return varias(t,t0,t1,pulses)
        finally: CY=c0
    if scene=="fibras": return fibras(t,t0,t1,pulses)
    if scene=="esconder": return esconder(t,t0,t1,pulses)
    if scene=="mensaje": return mensaje(t,t0,t1,pulses)
