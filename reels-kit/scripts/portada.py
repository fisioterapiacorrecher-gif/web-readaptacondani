# Uso: portada3.py frame.png salida.jpg tam_3 "LINEA1:w|LINEA2:r|..."  (w=blanco, r=rojo)
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src,out,n3,spec=sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4]
F='/home/user/web-readaptacondani/reels-kit/fonts/Montserrat-900.ttf'; W,H=1080,1920; RED=(255,52,52); WH=(255,255,255)
lines=[(t,RED if c=='r' else WH) for t,c in (x.rsplit(':',1) for x in spec.split('|'))]
im=Image.open(src).convert('RGB'); z=1.04; im=im.resize((int(W*z),int(H*z)),Image.LANCZOS); x0=(im.width-W)//2; y0=min(im.height-H,80); im=im.crop((x0,y0,x0+W,y0+H))
a=np.array(im).astype(np.float32); g=np.clip((np.arange(H)-900)/650,0,1)[:,None,None]**1.2
im=Image.fromarray((a*(1-0.6*g)).clip(0,255).astype(np.uint8)).convert('RGBA')
L=lambda:Image.new('RGBA',(W,H),(0,0,0,0)); txt=L(); d=ImageDraw.Draw(txt); sh=L(); s=ImageDraw.Draw(sh); gl=L(); gd=ImageDraw.Draw(gl)
M=48; GAP=30; CY=1340; LG=20
fN=ImageFont.truetype(F,n3); bN=d.textbbox((0,0),"3",font=fN); wN=bN[2]-bN[0]; hN=bN[3]-bN[1]
avail=W-2*M-wN-GAP
fs=[]
for t,_ in lines:
    z_=260
    while ImageFont.truetype(F,z_).getlength(t)>avail: z_-=1
    f=ImageFont.truetype(F,z_); fs.append((f,d.textbbox((0,0),t,font=f)))
h=sum(b[3]-b[1] for _,b in fs)+LG*(len(lines)-1)
def put(t,x,y,f,b,col,glow=False):
    X,Y=x-b[0],y-b[1]; s.text((X,Y+10),t,font=f,fill=(0,0,0,210))
    if glow: gd.text((X,Y),t,font=f,fill=col+(255,))
    d.text((X,Y),t,font=f,fill=col+(255,))
put("3",M,CY-hN/2,fN,bN,RED,True)
y=CY-h/2; xt=M+wN+GAP
for (t,c),(f,b) in zip(lines,fs): put(t,xt,y,f,b,c); y+=b[3]-b[1]+LG
sh=sh.filter(ImageFilter.GaussianBlur(18)); glo=gl.filter(ImageFilter.GaussianBlur(40)); glo.putalpha(glo.getchannel('A').point(lambda v:int(v*0.55)))
for lay in (sh,glo,txt): im=Image.alpha_composite(im,lay)
im.convert('RGB').save(out,quality=95); print(n3,[f.size for f,_ in fs],hN,h)
