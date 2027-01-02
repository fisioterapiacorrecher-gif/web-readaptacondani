# Palabras con tiempos REALES (modelo parakeet, ~10 s por minuto de vídeo): sustituye a alinear_palabras.py.
# 1) python3 -I palabras.py voz16k.wav                      -> imprime lo que oye con su tiempo (sirve para elegir tomas del bruto)
# 2) python3 -I palabras.py voz16k.wav texto.txt words.json -> reparte el texto correcto (texto.txt) sobre esos tiempos
# A ratos mezcla palabras en inglés o se come alguna: contrasta el texto con transcribir.py (Whisper) y con el guion.
import sys,os,re,json,difflib,unicodedata,numpy as np,sherpa_onnx
from scipy.io import wavfile
M=os.path.expanduser('~/models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8')
rec=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=M+'/encoder.int8.onnx',decoder=M+'/decoder.int8.onnx',joiner=M+'/joiner.int8.onnx',tokens=M+'/tokens.txt',num_threads=4,model_type='nemo_transducer')
sr,a=wavfile.read(sys.argv[1]); a=a.astype(np.float32)/32768; n=len(a)//160
db=20*np.log10(np.array([np.sqrt(np.mean(a[i*160:(i+1)*160]**2))+1e-9 for i in range(n)]))
cuts=[0]
while n-cuts[-1]>900:                                   # trozos de 4-8 s cortados en lo más silencioso (cortos = no cambia de idioma)
    lo,hi=cuts[-1]+400,min(n-60,cuts[-1]+800); s=np.convolve(db[lo:hi],np.ones(20)/20,'same'); cuts.append(lo+10+int(np.argmin(s[10:-10])))
cuts.append(n); A=[]
for c0,c1 in zip(cuts,cuts[1:]):
    s=rec.create_stream(); s.accept_waveform(sr,np.concatenate([np.zeros(4800,np.float32),a[c0*160:c1*160],np.zeros(8000,np.float32)])); rec.decode_stream(s); first=True
    for k,t in zip(s.result.tokens,s.result.timestamps):
        t=round(max(0,t-.3+c0/100),2)
        if k.startswith((' ','▁')) or first: A.append([t,t,k.strip(' ▁')]); first=False
        else: A[-1][2]+=k; A[-1][1]=t
if len(sys.argv)<4: print(' '.join(f"{w[2]}@{w[0]:.2f}" for w in A)); sys.exit()
nz=lambda w: re.sub(r'[^a-z0-9%]','',unicodedata.normalize('NFD',w.lower()).encode('ascii','ignore').decode())
syl=lambda w: max(1,len(re.findall(r'[aeiouáéíóúü]+',w.lower())))
ws=open(sys.argv[2]).read().split(); st=[None]*len(ws); END=n/100
for tag,a0,a1,b0,b1 in difflib.SequenceMatcher(None,[nz(w) for w in ws],[nz(x[2]) for x in A],autojunk=False).get_opcodes():
    if tag=='equal' or (tag=='replace' and a1-a0==b1-b0):
        for k in range(a1-a0): st[a0+k]=A[b0+k][0]
    elif tag=='replace': st[a0]=A[b0][0]
st[0]=st[0] or 0.0; kn=[i for i,x in enumerate(st) if x is not None]+[len(ws)]
for i,j in zip(kn,kn[1:]):
    t1=st[j] if j<len(ws) else END; tot=sum(map(syl,ws[i:j])); c=0
    for k in range(i,j):
        if k>i: st[k]=st[i]+(t1-st[i])*c/tot; print('sin tiempo propio:',ws[k],round(st[k],2))
        c+=syl(ws[k])
out=[[round(st[i],2),round((st[i+1] if i+1<len(ws) else END) if (st[i+1] if i+1<len(ws) else END)-st[i]<1.1 else st[i]+.75,2),w,False] for i,w in enumerate(ws)]
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False)
