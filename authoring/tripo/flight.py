"""An articulated pair of wings fitted from a TripoSG single-wing study.
No transparent quads are generated. Front and reverse sides share a material
reference, but preserve the depth, hollows and scallops of the input solid.
"""
import argparse
import base64
import hashlib
import json
import struct
from pathlib import Path

import fast_simplification
import numpy as np
from PIL import Image
import scipy.ndimage as ndi
import trimesh

from fit import ROOT, WORK, RAW, curve, unify

def limits(x,y,n,sigma):
    index=np.clip(np.rint(y).astype(int),0,n-1)
    low=np.full(n,1e6)
    high=-low.copy()
    np.minimum.at(low,index,x)
    np.maximum.at(high,index,x)
    valid=np.where(low<1e6)[0]
    return [ndi.gaussian_filter1d(np.interp(np.arange(n),valid,k[valid]),sigma,mode='nearest') for k in [low,high]]

def register(p,mask):
    h,w=mask.shape
    y,x=np.nonzero(mask)
    X,Y,Z=p.T
    a=(X-X.min())/np.ptp(X)*(x.max()-x.min())+x.min()
    b=(Y.max()-Y)/np.ptp(Y)*(y.max()-y.min())+y.min()
    def correct(x,y,u,v,n,range_px):
        # Match broad contours without tearing the ends of long feathers.
        l,r=[np.interp(y,np.arange(n),row) for row in limits(x,y,n,22)]
        L,R=[np.interp(y,np.arange(n),row) for row in limits(u,v,n,16)]
        mapped=L+(R-L)*np.clip((x-l)/np.maximum(r-l,18),0,1)
        weight=.34+.38*curve(.25,.5,np.abs((x-l)/np.maximum(r-l,15)-.5))
        return x+weight*np.clip(mapped-x,-range_px,range_px)
    x1=correct(a,b,x,y,h,57)
    y1=correct(b,a,y,x,w,53)
    X=(x1+.5)/w
    Y=(y1+.5)/h
    return np.column_stack([X,Y])

def wrap_ridge(uv,relief,mask,i):
    # The top of the wing is almost edge-on to the input photograph. Unroll
    # the filigree over both slopes by integrating depth around the crest.
    # Preserve the long vanes and the entire interior of the membrane.
    H,W=mask.shape
    u,v=uv.T
    col=np.clip(np.rint(u*W).astype(int),0,W-1)
    y,x=np.nonzero(mask)
    rim=limits(y,x,W,4)[0]
    sky=limits(v*H,u*W,W,8)[0]
    pixelH=196/H
    d=(v*H-sky[col])*pixelH
    weight=np.exp(-np.clip(d,-.1,99)/2.24)
    def mass(t):
        return ndi.gaussian_filter1d(np.bincount(col,t,minlength=W),27)
    mean=mass(relief*weight)/np.maximum(.000001,mass(weight))
    z=relief-mean[col]
    slope=(np.maximum(.0,1.-curve(.6,.78,u))*curve(18.,6.,d))
    if i==9:slope*=curve(.095,.17,u)
    around=np.sqrt(np.maximum(.0,d)**2+.97*z**2+.03)
    # Keep the outermost texels just inside the foreground.
    wrap=(rim[col]+(around+.48)/pixelH)/H
    out=uv.copy()
    out[:,1]+=np.clip(wrap-v,-.041,.083)*slope
    return out

def mesh(i,model,mask,zsign,amount,swapx,turnover):
    v,f=fast_simplification.simplify(np.array(model.vertices),np.array(model.faces,dtype=np.int32),target_count=amount,agg=5)
    assert len(v)<65535
    axes=np.argsort(np.ptp(v,axis=0))
    xyz=v[:,[axes[1],axes[2],axes[0]]].copy()
    xyz*=np.array([swapx,turnover,zsign])
    xyz-=.5*(xyz.max(0)+xyz.min(0))
    xyz/=np.ptp(xyz,axis=0)[1]
    uv=register(xyz,mask)
    u,t=uv.T
    depth=xyz[:,2]
    axis=(t>.33)&(t<.48)&(u<.14)
    root_z=np.median(depth[axis]) if np.any(axis) else 0
    relief=(depth-root_z)*min(180,30/max(np.ptp(depth),.001))
    x=6+(u-.016)*(146 if i==8 else 154)
    y=124+((.424 if i==8 else .402)-t)*(196 if i==8 else 191)
    z=-13-22*u-17*u*u-11*t+relief+7*np.sin(u*np.pi)
    if i==8:
        # Raise the long primary feathers above the stone when folding.
        y+=14*curve(.61,.97,t)
        z-=13*curve(.52,.9,t)
    else:
        y+=13*curve(.66,.97,t)
    p=np.column_stack([x,y,z])
    g=trimesh.Trimesh(p,f,process=False)
    if g.volume<0:g.invert()
    uv=wrap_ridge(uv,relief,mask,i)*.12+uv*.88
    buf=bytearray()
    for a,b,c,U,V in np.column_stack([p,uv]):
        buf.extend(struct.pack('<hhhHH',round(a*140),round(b*140),round(c*140),round(np.clip(U,0,1)*65535),round(np.clip(V,0,1)*65535)))
    buf.extend(np.asarray(g.faces,dtype='<u2').tobytes())
    print(i, 'wing',len(p),len(f),'native dimensions',np.ptp(xyz,axis=0),'fitted',np.ptp(p,axis=0),flush=True)
    return dict(count=len(p),tris=len(f),blob=base64.b64encode(buf).decode())

def build(i,zsign,swapx,turnover):
    file=WORK/'shapes'/f'wing{i}-42-38-7-2048-224-r448.ply'
    img=np.asarray(Image.open(RAW/f'{i}-wing.png'))
    mask=img[:,:,3]>130
    model=trimesh.load(file,force='mesh')
    meta=dict(source="TripoSG",name=file.name,rawTriangles=len(model.faces),sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    model=unify(model,.00014)
    print(i,'wing source',len(model.faces),'dimensions',model.extents,flush=True)
    meta['full']=mesh(i,model,mask,zsign,22400,swapx,turnover)
    if i==8:meta['light']=mesh(i,model,mask,zsign,4352,swapx,turnover)
    return meta

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('ids',nargs='+',type=int)
    parser.add_argument('--reverse',action='store_true')
    parser.add_argument('--flip',action='store_true')
    parser.add_argument('--invert',action='store_true')
    parser.add_argument('--live',action='store_true')
    args=parser.parse_args()
    target=ROOT/'src' if args.live else WORK/'study/src'
    target.mkdir(exist_ok=True,parents=True)
    path=target/'plumes.json'
    book=json.loads(path.read_text()) if path.exists() else {}
    for i in args.ids:
        book[str(i)]=build(i,-1 if args.reverse else 1,-1 if args.flip else 1,-1 if args.invert else 1)
    path.write_text(json.dumps(book,separators=(',',':'))+'\n')
