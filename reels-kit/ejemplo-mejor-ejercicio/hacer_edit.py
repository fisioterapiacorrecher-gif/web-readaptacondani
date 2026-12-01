import json,sys
sys.path.insert(0,'/home/user/web-readaptacondani/reels-kit/scripts'); from medir import fit
S='/tmp/claude-0/-home-user-web-readaptacondani/1712cb4f-350d-594e-b783-966d5791e7a3/scratchpad/v1/'
EN=S+'ENTRADA/'
END=42.4; HK=3.62
def key(st,en,lines,y=1180,glow=None,sfx_in=None,sfx=None):
    K={"st":st,"en":en,"lines":[[t,tt,r,fit(t)] for t,tt,r in lines],"y":y,"sfx_in":sfx_in,"sfx_out":None}
    if glow: K["glow"]=glow
    if sfx: K["sfx"]=sfx
    return K
# montaje inicial (solo voz): cortes en las palabras
mont=[(0.00,0.84,'c6CE0.MP4',0.35),(0.84,1.20,'IMG_4722.MOV',0.35),(1.20,1.69,'bulgara.mov',4.6),
      (1.69,2.29,'cajon.mov',3.7),(2.29,2.95,'c026F.MP4',14.6),(2.95,HK,'sentadilla.mov',1.15)]
broll=[{"st":a,"en":b,"offset":o,"path":EN+p,"hdr":True,"dark":0.86,"zoom":0.06,"punch":0.05} for a,b,p,o in mont]
broll.append({"st":18.66,"en":23.67,"hdr":True,"hide_subs":True,
  "card":{"cx":785,"cy":640,"scale":0.40,"rot":-8,"radius":60,"push":0.03,"label_size":44,"label_gap":36},
  "segs":[{"path":EN+"sentadilla.mov","offset":1.0,"dur":19.74-18.66,"label":"SENTADILLA"},
          {"path":EN+"cajon.mov","offset":3.55,"dur":20.55-19.74,"label":"SALTO AL CAJÓN"},
          {"path":EN+"bulgara.mov","offset":4.3,"dur":3.12,"label":"SENTADILLA BÚLGARA"}]})
E={"END":END,"video":EN+"video.mov","video_end":END,"graphic_cy":920,"salida_gain":0.5,"sombra_suave":True,"keydark":0.1,
 "hook":{"y0":668,"lh":128,"size":140,"end":HK,"sfx_in":None,"sfx_out":None,
   "lines":[["EL MEJOR",0.84,False],["EJERCICIO",1.2,True],["PARA TU",1.93,False],["TENDINITIS",2.29,False]]},
 "cards":[],"broll":broll,
 "looks":[{"st":3.08,"en":HK,"fade_in":0.0,"fade_out":0.0,"contrast":1.2,"vignette":0.3}],
 "graphics":[
  {"module":"anim_cruz","top":True,"st":3.0,"en":HK,"scene":"540,860,700","pulses":[3.08],"blur":False,"sfx_in":None,"sfx_out":None,
   "sfx":[["golpe",3.08,1.0],["golpe",3.24,0.8]]},
  {"module":"anim_dosis","st":15.23,"en":18.2,"scene":"170,25,92","pulses":[15.45,15.85,16.23],"hide_subs":True,"sfx_in":"entrada","sfx_out":None,
   "sfx":[["eureka",16.23,2.6]]},
  {"module":"anim_dosis","st":23.67,"en":29.75,"scene":"165,90,30,150,60,168","pulses":[23.8,24.46,27.11,27.35,27.55,28.0],"hide_subs":True,"sfx_in":"entrada","sfx_out":None},
  {"module":"anim_cruz","top":True,"st":33.0,"en":33.86,"scene":"540,1180,330","pulses":[33.16],"blur":False,"sfx_in":None,"sfx_out":None,
   "sfx":[["golpe",33.16,0.9]]},
 ],
 "keys":[
  key(9.35,10.69,[["NO ES LA",9.35,False],["PREGUNTA",9.67,True]],sfx_in="error"),
  key(16.23,18.2,[["DOSIS",16.23,False],["DE CARGA",16.58,False]],y=420,glow="red"),
  key(22.45,23.67,[["EL MEJOR",22.45,False],["O EL PEOR",23.14,True]],y=1400,sfx=[["golpe",23.14-22.45,0.8]]),
  key(24.46,26.65,[["BIEN",24.46,False],["DOSIFICADA",24.59,False]],y=420,glow="red",sfx=[["acierto",0.2,2.2]]),
  key(27.11,27.9,[["A CIEGAS",27.11,False]],y=420,glow="red"),
  key(27.9,29.75,[["POCO PESO",27.9,False]],y=420,glow="red"),
  key(32.62,33.86,[["EJERCICIO",32.62,False],["PERFECTO",33.16,False]]),
  key(35.36,36.9,[["DOSIS",35.36,False],["JUSTA",35.72,True]],sfx=[["arpegio",0.0,1.4]]),
  key(40.97,END+0.5,[["SÍGUEME",40.97,False]],y=1330,glow="red",sfx_in="golpe"),
 ],
 "sfx":[["entrada",18.70,1.0],["entrada",19.74,0.8],["entrada",20.55,0.8],["trombon",29.9,1.0]],
 "zoom":[[0.0,1.0,1.0,"L"],[HK,1.0,1.02,"L"],[6.19,1.05,1.07,"L"],[8.69,1.0,1.02,"L"],[10.83,1.05,1.07,"L"],
   [13.89,1.0,1.06,"S"],[15.2,1.0,1.0,"L"],[18.32,1.0,1.02,"L"],[23.6,1.0,1.0,"L"],[29.75,1.04,1.06,"L"],[31.2,1.0,1.02,"L"],
   [33.86,1.04,1.05,"L"],[35.36,1.04,1.10,"S"],[36.97,1.0,1.02,"L"],[40.97,1.05,1.07,"L"]]}
json.dump(E,open(S+'TRABAJO/edit.json','w'),ensure_ascii=False,indent=1)
print("ok")
