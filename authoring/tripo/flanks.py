"""Register the eight profile photographs to the visible side of each head,
sleeve, leg and torso. Reuse the fitted surface to paint without changing
topology, skinning, or coordinates of the frontal and posterior projections.
"""
import argparse
import json
import numpy as np
from pathlib import Path
import scipy.sparse as sp
import scipy.ndimage as ndi
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
RAW=ROOT/"raw/tripo"
WORK=ROOT/"checks/tripo/surfaces"

# source ordinate, middle of the visible feature, horizontal radius
DETAILS={
 18:dict(head=[[40,276,56],[132,281,92],[219,267,93],[259,246,86]],
         arm=[[241,241,73],[322,253,77],[432,252,50],[556,266,41],[695,282,36],[783,298,42],[832,301,39]],
         leg=[[745,250,94],[997,262,111],[1117,244,73],[1297,231,41],[1412,239,58],[1466,298,114]]),
 20:dict(head=[[35,770,75],[120,773,118],[239,744,97],[276,731,74]],
         arm=[[202,704,77],[335,711,102],[454,710,67],[594,741,44],[697,759,40],[787,784,41],[851,794,33]],
         leg=[[747,757,110],[998,731,125],[1133,733,58],[1282,737,48],[1396,741,52],[1456,798,91]]),
 12:dict(head=[[39,255,68],[132,253,91],[217,235,100],[257,224,85]],
         arm=[[235,187,79],[320,189,84],[433,201,58],[542,200,48],[634,219,40],[758,251,42],[855,254,34]],
         leg=[[721,269,105],[1012,242,115],[1127,209,79],[1216,198,51],[1379,193,42],[1448,246,107]]),
 13:dict(head=[[38,762,80],[103,761,83],[152,765,99],[203,757,118],[237,747,124],[276,721,93]],
         arm=[[166,618,64],[272,650,119],[361,660,122],[456,651,82],[588,673,78],[717,714,56],[812,743,48],[911,735,48]],
         leg=[[745,701,99],[1019,704,95],[1113,688,87],[1204,676,77],[1324,674,64],[1407,690,75],[1464,736,128]]),
 10:dict(head=[[30,282,68],[120,270,102],[168,268,104],[212,271,92],[263,255,69]],
         arm=[[255,249,87],[352,234,80],[501,228,49],[562,229,43],[704,235,43],[835,267,37],[926,278,30]],
         leg=[[754,243,103],[937,240,88],[1087,244,79],[1184,232,69],[1342,233,54],[1402,243,63],[1453,283,108]]),
 11:dict(head=[[39,758,50],[119,770,95],[170,773,76],[217,783,72],[263,741,57]],
         arm=[[224,711,46],[336,699,66],[433,709,44],[566,712,33],[706,724,30],[810,746,27],[922,751,44]],
         leg=[[750,729,88],[934,725,78],[1048,731,67],[1123,718,47],[1244,697,43],[1360,700,30],[1457,758,100]]),
 14:dict(head=[[43,299,73],[100,285,98],[172,279,91],[237,266,81],[272,267,80]],
         arm=[[219,226,56],[321,222,75],[373,222,48],[468,226,24],[524,230,33],[621,231,37],[747,242,37],[814,247,38]],
         leg=[[784,269,94],[954,253,92],[1057,257,43],[1117,250,36],[1342,253,37],[1390,257,41],[1454,303,93]]),
 15:dict(head=[[41,741,75],[112,731,101],[172,722,98],[233,710,78]],
         arm=[[225,694,55],[293,699,88],[400,712,55],[544,715,50],[624,714,58],[751,727,40],[835,751,35]],
         leg=[[720,738,87],[937,736,87],[1040,723,60],[1117,706,61],[1252,713,53],[1390,719,45],[1442,770,104]]),
}


def curve(a,b,x):
    u=np.clip((x-a)/(b-a),0.,1.)
    return u*u*(3-2*u)

def register(i,cfg,points,faces):
    # Weld chart duplicates for smoothing so the split never affects a blend.
    p,at,rev=np.unique(points[:,:3],axis=0,return_index=True,return_inverse=True)
    tri=rev[faces]
    edges=tri[:,[0,1,1,2,2,0]].reshape(-1,2)
    g=sp.csr_matrix((np.ones(len(edges)),edges.T),shape=(len(p),len(p)))
    g=g+g.T
    g=sp.diags(1/np.maximum(1,g.sum(axis=1).A1))@g
    def soften(values,n=6):
        for _ in range(n):values=values*.58+.42*(g@values)
        return values
    sheet=cfg['sheet']+'-side.png'
    mask=np.asarray(Image.open(RAW/sheet))[:,:,3]>145
    left=0 if i%2==0 and i!=20 else 512
    yy,xx=np.where(mask[:,left:left+512])
    v0,v1=yy.min(),yy.max()
    ratio=(v1-v0)/1516.
    x,y,z=p.T*1516/cfg['h']
    a=np.abs(x)
    h=1526.-y
    t=v0+(h-10)*ratio
    raw=points[at]
    nx,ny,nz=soften(raw[:,3:6],4).T
    lateral=np.clip(np.abs(nx)/(np.hypot(nx,nz)+.0001),0.,1.)
    facing=curve(-.21,.34,nx*np.sign(x))
    # Horizontal depth per anatomical section. A fairly broad window keeps
    # the cheek and the brow independent of small details like the nose tip.
    def depth(sel,sigma=38):
        row=np.clip(np.rint(h).astype(int),0,1535)
        low=np.full(1536,500.)
        high=-low.copy()
        np.minimum.at(low,row[sel],z[sel]);np.maximum.at(high,row[sel],z[sel])
        # A decimated row often contains a single interior sample. Use
        # local extrema on a narrow vertical slab before fitting the profile.
        span=2*int(.76*sigma)+1
        low=ndi.minimum_filter1d(low,span)
        high=ndi.maximum_filter1d(high,span)
        valid=np.where(low<450)[0]
        assert len(valid)>4
        def sample(curve):
            dense=np.interp(np.arange(1536),valid,curve[valid])
            return ndi.gaussian_filter1d(dense,sigma,mode='nearest')[row]
        lo=sample(low);hi=sample(high)
        return (z-(lo+hi)*.5)/np.maximum((hi-lo)*.5,18.)
    arm_mid=np.interp(h,[180,cfg['pit'],cfg['tip']],[cfg["shoulder"][0]*.57,cfg['elbow'][0]*.59,cfg['fist'][0]*.66])
    outside=a-arm_mid
    arms=(outside>1)&(h>cfg['neck']-128)&(h<cfg['tip']+8)
    head=(h<cfg['neck']+19)&(a<(118 if i==13 else 123))
    legs=(h>580)&(~arms)
    D=DETAILS[i]
    def part(key,sel,sigma):
        v,u,rad=np.array(D[key],dtype=float).T
        d=depth(sel,sigma)
        center=np.interp(t,v,u)
        width=np.interp(t,v,rad)
        sample=center+width*np.clip(d,-.96,.96)*.98
        # Frontal material is protected through the nose, mask and eyes.
        band=curve(.89 if key=='head' else .96,.285,np.abs(d))
        edge=curve(.24,.89,lateral)
        alpha=np.maximum(band*(.85+.15*edge),edge*curve(.92,.61,np.abs(d)))
        alpha*=.12+.88*facing
        return sample,alpha
    uh,wh=part('head',head,29)
    ua,wa=part('arm',arms,39)
    ul,wl=part('leg',legs,51)
    d=depth(~arms,38)
    center=.5*(np.min(xx)+np.max(xx))+left
    u=center+np.clip(d,-.87,.87)*92
    weight=curve(.77,.29,np.abs(d))*facing*.42
    for xref,influence,gate in (
        (ul,wl,curve(609,795,h)),
        (uh,wh,curve(cfg['neck']+20,cfg['neck']-43,h)),
        (ua,wa,curve(-34,26,outside)*curve(cfg['neck']-119,cfg['neck']-27,h)*curve(cfg['tip']+25,cfg['tip']-14,h)),
    ):
        u+=gate*(xref-u)
        weight+=gate*(influence-weight)
    weight*=curve(0,31,a)*curve(1496,1444,h)
    weight=np.clip(weight*.76+.24*soften(weight,3),0,.991)
    coords=np.column_stack((u,t,weight))[rev].astype('<f4')
    assert np.isfinite(coords).all()
    return sheet,coords

def update(i):
    path=WORK/f'{i}.json'
    info=json.loads(path.read_text())
    cfg=json.loads(Path(__file__).with_name("foes.json").read_text())[str(i)]
    points=np.fromfile(WORK/f'{i}.vtx',dtype='<f4').reshape(-1,24)
    faces=np.fromfile(WORK/f'{i}.idx',dtype='<u4').reshape(-1,3)
    sheet,coords=register(i,cfg,points,faces)
    coords.tofile(WORK/f'{i}.side')
    info["side"]=sheet
    path.write_text(json.dumps(info,indent=2))
    print(i,sheet,np.round(coords[:,2].mean(),3),flush=True)
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("ids",nargs="+",type=int)
    for i in parser.parse_args().ids:update(i)

