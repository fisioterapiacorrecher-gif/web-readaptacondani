# Render en paralelo por tramos: python3 -I render_tramos.py edit.json subs.ass mix.wav HQ.mp4 carpeta_tramos [procesos=4] [n_tramos=12] [solo=3,4]
# Lanza render.py por trozos (sin audio), los une sin recomprimir y añade el audio. Con "solo" repite únicamente esos tramos.
import sys,os,json,subprocess
from concurrent.futures import ThreadPoolExecutor
ED,ASS,AUD,OUT,D=sys.argv[1:6]; NP=int(sys.argv[6]) if len(sys.argv)>6 else 4; N=int(sys.argv[7]) if len(sys.argv)>7 else 12
solo=[int(x) for x in sys.argv[8].split(',')] if len(sys.argv)>8 else None
R=os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])),'render.py'); NF=round(json.load(open(ED))["END"]*30); os.makedirs(D,exist_ok=True)
C=[round(NF*i/N) for i in range(N+1)]
def go(i):
    if solo and i not in solo: return
    r=subprocess.run([sys.executable,'-I',R,ED,ASS,AUD,f'{D}/t{i:02d}.mp4'],env=dict(os.environ,TRAMO=f'{C[i]/30:.5f},{C[i+1]/30:.5f}',OMP_NUM_THREADS='1'),capture_output=True,text=True)
    print('tramo',i,'ok' if r.returncode==0 else 'ERROR '+r.stderr[-800:],flush=True); r.check_returncode()
with ThreadPoolExecutor(NP) as ex: list(ex.map(go,range(N)))
open(f'{D}/l.txt','w').write(''.join(f"file 't{i:02d}.mp4'\n" for i in range(N)))
subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-f','concat','-safe','0','-i',f'{D}/l.txt','-i',AUD,'-map','0:v','-map','1:a','-c:v','copy','-tag:v','hvc1','-c:a','aac','-b:a','192k','-movflags','+faststart',OUT],check=True); print('LISTO',OUT)
