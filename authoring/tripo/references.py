"""Describe a view on the source turnaround. Keep original RGBA files intact."""
from pathlib import Path
import json
from functools import lru_cache
import numpy as np
from PIL import Image
import cv2

ROOT=Path(__file__).resolve().parents[2]
RAW=ROOT/'raw'/'tripo'
@lru_cache(maxsize=1)
def enemies():
    return json.loads((ROOT/'authoring/tripo/foes.json').read_text())

def source(i,name):
    if name in ("wing","head","side") and i<10:return RAW/f"{i}-{name}.png"
    if i>=10:return RAW/(enemies()[str(i)]["sheet"]+".png")
    return RAW/f"{i}-{name if i<5 else 'pair'}.png"

def read_view(i,name):
    a=np.asarray(Image.open(source(i,name)))
    if name=="head":
        cfg=json.loads((ROOT/'authoring/tripo/visages.json').read_text())[i]
        return a[:,:cfg['cut']]
    if name in ('side','wing'):return a
    if i>=5:
        rec=enemies()[str(i)]
        if rec.get("feral"):return a
        if i>=10:a=a[rec["region"][0]:rec["region"][1]]
        split=rec['cut']
        if name=='front':
            a=a[:,:split]
        else:
            a=a[:,split:]
    return a

@lru_cache(maxsize=6)
def camera(i,name):
    # Standard coordinates 10..1526 from crown to sole, midline x=512.
    if i<5:return np.array([0,0,1,1])
    a=read_view(i,name)
    y,x=np.where(a[:,:,3]>127)
    s=(y.max()-y.min())/1516
    above=(y<y.min()+s*490)&(y>y.min()+s*61)
    mid=.5*(x.max()+x.min())
    if np.sum(above)>40:
        mid=.54*mid+.46*np.median(x[above])
    origin=enemies()[str(i)]['cut'] if name=='back' else 0
    sx=max(s,(x.max()-x.min())/1004)
    return np.array([origin+mid-512*sx,y.min()-10*s,sx,s])

def silhouette(i,name):
    a=read_view(i,name)
    if i<5:return a[:,:,3]>115
    x0,y0,sx,sy=camera(i,name)
    if name=='back':x0-=enemies()[str(i)]['cut']
    mask=cv2.warpAffine(a[:,:,3],np.array([[1/sx,0,-x0/sx],[0,1/sy,-y0/sy]]),(1024,1536),flags=cv2.INTER_NEAREST)
    return mask>115

def original(i,name,uv):
    if i<5:return uv
    data=camera(i,name)
    out=data[:2]+uv*data[2:]
    if i>=10:out[:,1]+=enemies()[str(i)]['region'][0]
    return out

