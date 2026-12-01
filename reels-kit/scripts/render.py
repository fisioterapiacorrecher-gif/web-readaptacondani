import sys, json, subprocess, numpy as np, cv2
# Uso: python3 -I render.py edit.json subs.ass audio.wav salida.mp4 [segundos_max_para_prueba]
import os
KIT=os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
E=json.load(open(sys.argv[1])); ASS=sys.argv[2]; AUD=sys.argv[3]; out=sys.argv[4]
if len(sys.argv)>5: E["END"]=min(E["END"],float(sys.argv[5]))
FONTS=KIT+"/fonts"
MODS={}
def modulo(name):   # cada animación puede usar su propio módulo ("module" en el gráfico; por defecto "graphic_module")
    if name not in MODS:
        sys.path.insert(0,KIT+"/scripts"); import importlib; m=importlib.import_module(name)
        m.FONT=FONTS+'/Montserrat-900.ttf'
        if 'graphic_cy' in E and hasattr(m,'OY'): m.CY=E['graphic_cy']; m.OY=m.CY-450
        MODS[name]=m
    return MODS[name]
for G_ in E.get("graphics",[]): G_["_mod"]=modulo(G_.get("module",E.get("graphic_module","animacion_tendon")))
W,H,FPS=1080,1920,30; END=E["END"]; NF=int(round(END*FPS))
# ---- sRGB (SDR graphics) -> HLG code values in BT.2020 (SDR white = 75% HLG, BT.2408)
M=np.array([[0.6274,0.3293,0.0433],[0.0691,0.9195,0.0114],[0.0164,0.0880,0.8956]],np.float32)
a_,b_,c_=0.17883277,0.28466892,0.55991073
def to_hlg(rgb,ref=0.203):
    lin=np.where(rgb<=0.04045,rgb/12.92,((rgb+0.055)/1.055)**2.4)
    l2=np.clip(lin@M.T,0,None)*ref
    Y=np.maximum(l2@np.array([0.2627,0.6780,0.0593],np.float32),1e-6)[...,None]
    E_=np.clip(l2*Y**(-0.2/1.2),0,1)
    return np.where(E_<=1/12,np.sqrt(3*E_),a_*np.log(np.maximum(12*E_-b_,1e-6))+c_).astype(np.float32)
dec=subprocess.Popen(["ffmpeg","-nostdin","-v","error","-i",E["video"],"-vf",
  f"trim=duration={E.get('video_end',E['END'])},tpad=stop_mode=clone:stop_duration=3,fps=30,scale=in_color_matrix=bt2020:in_range=tv:out_range=pc,format=rgb48le",
  "-frames:v",str(NF),"-f","rawvideo","-pix_fmt","rgb48le","-"],stdout=subprocess.PIPE)
ovr=subprocess.Popen(["ffmpeg","-nostdin","-v","error","-f","lavfi","-i",f"color=c=black:s=1080x1920:r=30:d={END+1}","-f","lavfi","-i",f"color=c=white:s=1080x1920:r=30:d={END+1}",
  "-filter_complex",f"[0]format=rgb24,ass={ASS}:fontsdir={FONTS}[b];[1]format=rgb24,ass={ASS}:fontsdir={FONTS}[w];[b][w]vstack",
  "-frames:v",str(NF),"-f","rawvideo","-pix_fmt","rgb24","-"],stdout=subprocess.PIPE)
enc=subprocess.Popen(["ffmpeg","-nostdin","-v","error","-f","rawvideo","-pix_fmt","rgb48le","-s","1080x1920","-r","30","-i","-","-i",AUD,
  "-vf","scale=out_color_matrix=bt2020:out_range=tv:in_range=pc,format=yuv420p10le","-map","0:v","-map","1:a","-t",str(END),
  "-c:v","libx265","-preset","medium","-crf","17","-x265-params","log-level=error:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc:range=limited",
  "-tag:v","hvc1","-color_primaries","bt2020","-color_trc","arib-std-b67","-colorspace","bt2020nc","-color_range","tv",
  "-c:a","aac","-b:a","192k","-movflags","+faststart",out,"-y"],stdin=subprocess.PIPE)
BRS=E.get("broll") or []                 # uno o varios vídeos de apoyo: {"st","en","offset","path","hdr",...} o una lista
if isinstance(BRS,dict): BRS=[BRS]
def load_frames(path,offset,nb,hdr,speed=None):
    sp=f"setpts=PTS/{speed}," if speed else ""   # "speed": 1.6 -> el clip va más rápido (grabación de pantalla)
    if hdr:   # vídeo de apoyo grabado en HLG (iPhone): se usa tal cual, sin to_hlg()
        brp=subprocess.Popen(["ffmpeg","-nostdin","-v","error","-ss",str(offset),"-i",path,"-vf",sp+"fps=30,scale=1080:1920:flags=lanczos:in_color_matrix=bt2020:in_range=tv:out_range=pc,format=rgb48le","-frames:v",str(nb),"-f","rawvideo","-pix_fmt","rgb48le","-"],stdout=subprocess.PIPE)
        fr=[np.frombuffer(brp.stdout.read(W*H*6),np.uint16).reshape(H,W,3) for _ in range(nb)]
    else:
        brp=subprocess.Popen(["ffmpeg","-nostdin","-v","error","-ss",str(offset),"-i",path,"-vf",sp+"fps=30,scale=1080:1920:flags=lanczos","-frames:v",str(nb),"-f","rawvideo","-pix_fmt","rgb24","-"],stdout=subprocess.PIPE)
        fr=[np.frombuffer(brp.stdout.read(W*H*3),np.uint8).reshape(H,W,3) for _ in range(nb)]
    brp.wait(); return fr
for BR in BRS:
    if BR.get("segs"):   # tarjeta que va cambiando de clip: [{"path","offset","dur","label"}...]; todos HLG o todos SDR
        BR["_f"]=[]; BR["_cuts"]=[]; t_=0.0
        for k_,S_ in enumerate(BR["segs"]):
            d_=S_["dur"] if k_<len(BR["segs"])-1 else BR["en"]-BR["st"]-t_
            BR["_cuts"].append((t_,S_.get("label")))
            BR["_f"]+=load_frames(S_["path"],S_["offset"],int(round(d_*FPS)),BR.get("hdr"),S_.get("speed")); t_+=d_
        continue
    BR["_f"]=load_frames(BR["path"],BR["offset"],int(round((BR["en"]-BR["st"])*FPS)),BR.get("hdr"),BR.get("speed"))
Z=E["zoom"]
def eo(x): x=min(1,max(0,x)); return 1-(1-x)**3
def zoom(t):
    k=max(i for i in range(len(Z)) if Z[i][0]<=t+1e-6); t0,za,zb,m=Z[k]; t1=Z[k+1][0] if k+1<len(Z) else END
    if m=="S":   # empuje suave (0,6 s, ease in-out): énfasis sin brusquedad
        return za+(zb-za)*(3*min(1,(t-t0)/0.6)**2-2*min(1,(t-t0)/0.6)**3)
    if m=="P":
        if t-t0<0.22: return za+(zb-za)*eo((t-t0)/0.22)
        return zb+0.015*(t-t0-0.22)/max(0.01,t1-t0-0.22)
    return za+(zb-za)*(t-t0)/max(0.01,t1-t0)
CX,CY=520,E.get("zoom_cy",860)   # centro del zoom (la cara)
cards=[]
for C in E["cards"]:
    im=cv2.imread(C["png"],cv2.IMREAD_UNCHANGED).astype(np.float32)/255
    rgb=to_hlg(im[...,2::-1].copy()); cards.append((C["st"],C["en"],np.dstack([rgb,im[...,3]]),C.get("cy",880),C.get("sc",1.0)))
GR=E.get("graphics",[])
KEYS=[(K["st"],K["en"],K.get("y",1180)) for K in E["keys"]]
yy=np.arange(H,dtype=np.float32)
def keydark(t):
    m=np.zeros(H,np.float32)
    for a,b,cy in KEYS:
        if a-0.15<=t<=b+0.2:
            v=max(0,min(1,(t-a+0.15)/0.25,(b+0.2-t)/0.25)); m=np.maximum(m,v*E.get("keydark",0.24)*np.exp(-((yy-cy)/240)**2))
    return m
def over(dst,src,cx,cy,alpha):
    h,w=src.shape[:2]; x0=int(round(cx-w/2)); y0=int(round(cy-h/2))
    x1,y1=max(0,x0),max(0,y0); x2,y2=min(W,x0+w),min(H,y0+h)
    if x2<=x1 or y2<=y1: return
    s=src[y1-y0:y2-y0,x1-x0:x2-x0]; a=s[:,:,3:4]*alpha
    dst[y1:y2,x1:x2]=dst[y1:y2,x1:x2]*(1-a)+s[:,:,:3]*a
LOOKS=E.get("looks",[])   # tramos en blanco y negro: [{"st","en","fade_in","fade_out","contrast","vignette"}]
_vy,_vx=np.mgrid[0:H,0:W].astype(np.float32)
VIG=np.clip(((_vx-540)/640)**2+((_vy-900)/1050)**2,0,1.5)[...,None]
def look(f,t):
    for L in LOOKS:
        fi,fo=L.get("fade_in",0.0),L.get("fade_out",0.25)
        if L["st"]-fi<=t<L["en"]+fo:
            m=1.0
            if fi>0 and t<L["st"]: m=(t-L["st"]+fi)/fi
            if t>=L["en"]: m=1-(t-L["en"])/fo
            m=max(0.0,min(1.0,m))
            Y=(f@np.array([0.2627,0.6780,0.0593],np.float32))[...,None]
            g=np.clip((Y-0.45)*L.get("contrast",1.15)+0.45,0,1)*(1-L.get("vignette",0.22)*VIG)
            return f*(1-m)+np.repeat(g,3,2)*m
    return f
def blurbg(f,amt):
    small=cv2.resize(f,(W//8,H//8),interpolation=cv2.INTER_AREA); small=cv2.GaussianBlur(small,(0,0),5)
    bl=cv2.resize(small,(W,H),interpolation=cv2.INTER_LINEAR)*0.62
    return f*(1-amt)+bl*amt
# ---- vídeo como tarjeta flotante (grabación de pantalla): entra con rebote y giro, zoom suave y sale hacia arriba
_cm={}
def card_mask(r):
    if r not in _cm:
        m=np.zeros((H,W),np.uint8); cv2.rectangle(m,(r,0),(W-r,H),255,-1); cv2.rectangle(m,(0,r),(W,H-r),255,-1)
        for cx_,cy_ in ((r,r),(W-r,r),(r,H-r),(W-r,H-r)): cv2.circle(m,(cx_,cy_),r,255,-1,cv2.LINE_AA)
        _cm[r]=m.astype(np.float32)/255
    return _cm[r]
def card(f,CB,t):
    C=CB["card"]; u=t-CB["st"]; d_=CB["en"]-CB["st"]; ti,to=C.get("in",0.45),C.get("out",0.32)
    S0=C.get("scale",0.64); cy=C.get("cy",820)
    def back_(x,s_=1.6): x=min(1,max(0,x))-1; return x*x*((s_+1)*x+s_)+1
    sc=0.22+(S0-0.22)*back_(u/ti); rot=C.get("rot",-9)*(1-eo(u/ti)); dy=0.0; al=min(1,u/0.08)
    sc+=C.get("push",0.05)*max(0,u-ti)/max(0.1,d_-ti-to)                    # zoom suave mientras se ve
    lab=C.get("label"); cut0=0.0
    for tc_,lb_ in CB.get("_cuts",[]):
        if u>=tc_: lab=lb_ or lab; cut0=tc_
    if cut0>0: q_=u-cut0; sc*=1+0.06*np.exp(-q_*10)*np.cos(q_*18)          # pequeño rebote al cambiar de ejercicio
    if u>d_-to:                                                            # sale: se encoge un poco y sube rápido
        q=(u-(d_-to))/to; q2=q*q; sc*=1-0.18*q; dy=-1500*q2; rot+=6*q2; al*=1-q2*0.5
    brf=CB["_f"]; k=min(len(brf)-1,int(u*FPS)); b=brf[k].astype(np.float32)/(65535 if CB.get("hdr") else 255)
    if not CB.get("hdr"): b=to_hlg(b)
    M_=cv2.getRotationMatrix2D((540,960),rot,sc); M_[1,2]+=cy-960+dy; M_[0,2]+=C.get("cx",540)-540   # "cx": tarjeta a un lado
    m=card_mask(C.get("radius",70)); mw=cv2.warpAffine(m,M_,(W,H),flags=cv2.INTER_LINEAR)
    bw=cv2.warpAffine(b,M_,(W,H),flags=cv2.INTER_LINEAR)
    sm=cv2.resize(mw,(W//8,H//8),interpolation=cv2.INTER_AREA); sm=cv2.GaussianBlur(sm,(0,0),6)
    shd=cv2.resize(sm,(W,H)); shd=np.roll(shd,30,0)*0.75*al
    f=f*(1-shd[...,None])
    if "ring" not in _cm: _cm["ring"]=np.clip(cv2.GaussianBlur(cv2.dilate(m,np.ones((25,25),np.uint8)),(0,0),2)-m,0,1)
    rw=cv2.warpAffine(_cm["ring"],M_,(W,H),flags=cv2.INTER_LINEAR)*al        # borde fino blanco hueso
    f=f*(1-rw[...,None])+to_hlg(np.array([[[1.0,0.984,0.91]]],np.float32),0.30)*rw[...,None]
    a=(mw*al)[...,None]
    f=f*(1-a)+bw*a
    if lab:   # rótulo bajo la tarjeta (nombre del ejercicio): píldora coral con texto blanco hueso
        CB.setdefault("_lab",{})
        if lab not in CB["_lab"]: CB["_lab"][lab]=label_img(lab,C.get("label_size",58))
        L=CB["_lab"][lab]; bx,by=M_@np.array([540,1920+C.get("label_gap",40)/max(sc,0.3),1.0])
        k=min(1,max(0,(u-max(cut0,ti*0.6))/0.22)); k=eo(k)*al
        if k>0.01:
            ls=cv2.resize(L,None,fx=(0.8+0.2*k),fy=(0.8+0.2*k),interpolation=cv2.INTER_AREA)
            over(f,np.dstack([to_hlg(ls[...,:3],0.30),ls[...,3]]),bx,by+ls.shape[0]/2,k)
    return f
def label_img(txt,size):
    from PIL import Image, ImageDraw, ImageFont
    fnt=ImageFont.truetype(FONTS+'/Montserrat-900.ttf',size); w=int(fnt.getlength(txt)); h=int(size*1.0)
    px,py=34,22; im=Image.new('RGBA',(w+2*px+40,h+2*py+40),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.rounded_rectangle([20,20,20+w+2*px,20+h+2*py],radius=(h+2*py)//2,fill=(255,52,52,255))
    d.text((20+px,20+py+h*0.54),txt,font=fnt,fill=(255,251,232,255),anchor="lm")
    a=np.array(im).astype(np.float32)/255
    sh=cv2.GaussianBlur(a[...,3],(0,0),8)*0.45; out=np.zeros_like(a); out[...,3]=np.maximum(a[...,3],sh)
    out[...,:3]=a[...,:3]*(a[...,3:4]/np.maximum(out[...,3:4],1e-3))
    return out
def graficos(f,t,top_):
    for G in GR:
        if G["st"]<=t<=G["en"] and bool(G.get("top"))==top_:
            if G.get("blur",True): f=blurbg(f,max(0,min(1,(t-G["st"])/0.2,(G["en"]-t)/0.2)))
            g=G["_mod"].draw(t,G.get("scene",""),G["st"],G["en"],G.get("pulses",[]),G.get("broken",[]))
            IR=G.get("iris")   # transición: la animación se abre en círculo desde un punto (p. ej. el agujero de la camilla)
            if g is not None and IR and t<G["st"]+IR["d"]:
                q=(t-G["st"])/IR["d"]; q=q*q*(3-2*q); r=IR.get("r0",0)+(1300-IR.get("r0",0))*q
                dist=np.sqrt((_vx-IR["cx"])**2+(_vy-IR["cy"])**2)
                m=np.clip((r-dist)/6+0.5,0,1); g=g.copy(); g[...,3]*=m
                ring=np.exp(-((dist-r)/9)**2)+0.45*np.exp(-((dist-r)/40)**2)   # aro coral con halo en el borde
                f=f*(1-np.clip(ring,0,1)[...,None])+to_hlg(np.array([[[1.0,0.204,0.204]]],np.float32),0.30)*np.clip(ring,0,1)[...,None]
            if g is not None:
                ys=np.where(g[...,3].max(1)>0)[0]
                if len(ys):
                    y0,y1=ys[0],ys[-1]+1; gg=g[y0:y1]; a=gg[...,3:4]
                    f[y0:y1]=f[y0:y1]*(1-a)+to_hlg(gg[...,:3],0.30)*a
    return f
fb=W*H*6; ob=W*H*2*3; last=None
for i in range(NF):
    raw=dec.stdout.read(fb)
    if len(raw)<fb: raw=last
    last=raw; t=i/FPS
    f=np.frombuffer(raw,np.uint16).reshape(H,W,3).astype(np.float32)/65535.0
    z=zoom(t)
    if abs(z-1)>1e-4:
        Mz=np.array([[z,0,CX*(1-z)],[0,z,CY*(1-z)]],np.float32)
        f=cv2.warpAffine(f,Mz,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    BR=next((B for B in BRS if B["st"]<=t<B["en"] and not B.get("card")),None)
    if BR:
        brf=BR["_f"]; k=min(len(brf)-1,int((t-BR["st"])*FPS)); b=brf[k].astype(np.float32)/(65535 if BR.get("hdr") else 255)
        zb=1.0+BR.get("zoom",0.08)*(t-BR["st"])/(BR["en"]-BR["st"])
        if BR.get("punch"): zb+=BR["punch"]*(1-eo((t-BR["st"])/0.35))   # golpe de zoom al entrar el clip (montaje con música)
        Mb=np.array([[zb,0,540*(1-zb)],[0,zb,960*(1-zb)]],np.float32)
        b=cv2.warpAffine(b,Mb,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)*BR.get("dark",0.82)
        f=b if BR.get("hdr") else to_hlg(b)
        if BR.get("blur"): f=blurbg(f,1.0)
    for CB in BRS:
        if CB.get("card") and CB["st"]<=t<CB["en"]: f=card(f,CB,t)
    f=look(f,t)
    kd=keydark(t)
    if kd.max()>0: f=f*(1-kd[:,None,None])
    for st,en,im,ccy,csc in cards:
        if st<=t<=en:
            a=eo((t-st)/0.22); s=0.86+0.14*eo((t-st)/0.32)+0.03*(t-st)/(en-st)
            if t>en-0.18: q=(en-t)/0.18; a*=q; s*=0.97+0.03*q
            f=blurbg(f,max(0,min(1,(t-st)/0.18,(en-t)/0.18)))
            over(f,cv2.resize(im,None,fx=s*csc,fy=s*csc,interpolation=cv2.INTER_AREA),540,ccy,a)
    f=graficos(f,t,False)
    o=np.frombuffer(ovr.stdout.read(ob),np.uint8).reshape(2*H,W,3)
    bk=o[:H]; wh=o[H:]
    diff=(wh.astype(np.int16)-bk.astype(np.int16)).mean(2)
    ys,xs=np.where(diff<254)
    if len(ys):
        y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        b=bk[y0:y1,x0:x1].astype(np.float32)/255; a=np.clip(1-diff[y0:y1,x0:x1]/255.0,0,1)[...,None]
        col=np.clip(b/np.maximum(a,1e-3),0,1)
        f[y0:y1,x0:x1]=f[y0:y1,x0:x1]*(1-a)+to_hlg(col,0.40)*a
    f=graficos(f,t,True)   # "top": el gráfico va por encima de los textos (p. ej. la cruz que tacha el título)
    enc.stdin.write((np.clip(f,0,1)*65535+0.5).astype(np.uint16).tobytes())
    if i%300==0: print("frame",i,flush=True)
enc.stdin.close(); enc.wait(); dec.terminate(); ovr.terminate(); print("done")
