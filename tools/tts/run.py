"""把 say.json 里的句子配成 mp3。已经有且文字没变的跳过，可以随时停、随时接着跑。"""
import json,os,sys,hashlib,subprocess,time,numpy as np
from kokoro_onnx import Kokoro
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'; OUT=R+'content/audio/'; MAN=OUT+'manifest.json'; say=json.load(open(R+'content/build/say.json')); os.makedirs(OUT,exist_ok=True)
man=json.load(open(MAN)) if os.path.exists(MAN) else {}; todo=[s for s in say if man.get(s[0],{}).get('h')!=hashlib.md5(json.dumps(s[1:]).encode()).hexdigest() or not os.path.exists(OUT+s[0]+'.mp3')]
PH={'us/exploit':'ɛksplˈɔɪt.','uk/exploit':'ɛksplˈɔɪt.','us/coordinate':'koʊˈɔːɹdᵻnˌeɪt.','uk/coordinate':'kəʊˈɔːdɪnˌeɪt.'}
limit=float(sys.argv[1]) if len(sys.argv)>1 else 1e9; print('待配',len(todo),flush=True)
if not todo: sys.exit(0)
k=Kokoro(R+'content/raw/kokoro/kokoro.onnx',R+'content/raw/kokoro/voices.bin'); t0=time.time(); n=0; dur=0
for f,t,v,sp in todo:
    if time.time()-t0>limit: break
    # 机器拿不准的多音词，直接给音标
    ph=PH.get(f) or k.tokenizer.phonemize(t,'en-gb' if v[0]=='b' else 'en-us').replace('ækwˌɪn','ækɪn').replace('ɪkwˌɪn','ɪkɪn')
    a,sr=k.create(ph,voice=v,speed=sp,is_phonemes=True); pk=float(np.abs(a).max()) or 1; rms=float(np.sqrt(np.mean(a**2))) or 1e-3; g=min(0.095/rms,0.92/pk); a=np.concatenate([np.zeros(int(sr*.05)),a*g,np.zeros(int(sr*.12))]).astype(np.float32)
    os.makedirs(os.path.dirname(OUT+f),exist_ok=True); p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','48k',OUT+f+'.mp3'],input=a.tobytes()); assert p.returncode==0
    man[f]={'h':hashlib.md5(json.dumps([t,v,sp]).encode()).hexdigest(),'s':round(len(a)/sr,2),'v':v}; n+=1; dur+=len(a)/sr
    if n%25==0: json.dump(man,open(MAN,'w')); print(n,round(dur),'秒音频',round(time.time()-t0),'秒',flush=True)
json.dump(man,open(MAN,'w')); print('完成',n,'条',round(dur),'秒音频，用时',round(time.time()-t0),'秒',flush=True)
