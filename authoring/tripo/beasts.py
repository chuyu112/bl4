"""Fit non-human TripoSG solids to species-specific skeletal rigs.

Use geodesic distance to the observed paws rather than XY distance. Joints
on the far side of the body stay attached even where limbs almost touch.
"""
from pathlib import Path
import numpy as np
import scipy.sparse as sp
import trimesh
from PIL import Image
import json, hashlib, fast_simplification
from references import read_view,enemies
from fit import curve,unify,chart,surface_ao,smooth_vertices

LANDMARKS = {
    16:[[175,947],[446,914],[870,951],[1147,924]],
    19:[[175,933],[498,913],[967,938],[1197,910]],
    17:[[65,491],[29,805],[177,986],[527,979],[1001,979],[1359,986],[1503,806],[1469,492]],
}
def groups(g,img,marks,spider):
    seeds=[]
    for k,mark in enumerate(marks):
        error=((img-np.array(mark))**2).sum(axis=1)
        if not spider:
            # A broad stance can overlap two legs in the silhouette.
            # Depth sign separates near and far limbs even in that case.
            s=-1 if k%2==0 else 1
            error+=1e7*(g.vertices[:,2]*s>=0)
        seeds.append(np.argmin(error))
    edges=g.edges_unique
    d=np.linalg.norm(g.vertices[edges[:,0]]-g.vertices[edges[:,1]],axis=1)
    graph=sp.csr_matrix((d,edges.T),shape=(len(img),len(img)))
    cost=sp.csgraph.dijkstra(graph,directed=False,indices=seeds)
    # Give secondary components of the carapace a nearest attached seed.
    other=np.isinf(cost.min(axis=0))
    if np.any(other):
        from scipy.spatial import cKDTree
        k=cKDTree(g.vertices[~other]).query(g.vertices[other])[1]
        cost[:,other]=cost[:,~other][:,k]
    assert len(set(seeds))==len(marks)
    return np.array(seeds),cost.argmin(axis=0),cost.min(axis=0)

def sprawl(p,feet,width):
    # Find a common floor through the eight contacts in the raw camera view.
    # The orthographic photo is oblique, the game coordinates are Y up.
    best=np.inf;angle=0.
    for a in np.linspace(-.12,1.58,192):
        h=p[:,1]*np.cos(a)+p[:,2]*np.sin(a)
        loss=np.std(h[feet])+1.08*(h[feet].mean()-h.min())+.34*abs(np.ptp(h)-.39*width)
        if loss<best:best=loss;angle=a
    c,s=np.cos(angle),np.sin(angle)
    print('Spider elevation',round(angle,2))
    return np.stack([p[:,0],p[:,1]*c+p[:,2]*s,p[:,2]*c-p[:,1]*s],1)

def bind(path,i,budget=16100):
    cfg=enemies()[str(i)]
    g=trimesh.load(path,force='mesh')
    raw=len(g.faces)
    g=unify(g,.0007)
    kept=len(g.faces)
    v,f=fast_simplification.simplify(np.array(g.vertices),np.array(g.faces,dtype=np.int32),target_count=budget,agg=6)
    g=trimesh.Trimesh(v,f,process=False)
    if g.volume<0:g.invert()
    p=g.vertices.copy()
    p-=.5*(p.min(0)+p.max(0))
    img=read_view(i,"front")
    ys,xs=np.where(img[:,:,3]>127)
    x,y,z=p.T
    u=xs.min()+(x-x.min())*(xs.max()-xs.min())/np.ptp(x)
    v=ys.min()+(y.max()-y)*(ys.max()-ys.min())/np.ptp(y)
    uv=np.stack([u,v],axis=1)
    spider=i==17
    marks=cfg.get("toes",LANDMARKS[i])
    seeds,part,length=groups(g,uv,marks,spider)
    if spider:
        posed=sprawl(p,seeds,np.ptp(x))
        factor=cfg.get('span',155)/np.ptp(posed[:,0])
    else:
        posed=np.column_stack([-z,y,x])
        factor=cfg.get('length',152)/np.ptp(x)
    posed*=factor;length*=factor
    if i==19:posed[:,0]*=1-.32*curve(66,38,posed[:,1]-posed[:,1].min())
    # Level each planted foot locally, leaving the animal's back untouched.
    posed[:,1]-=np.min(posed[:,1])
    low=np.zeros(len(p))
    for k in range(len(marks)):
        cluster=part==k
        near=cluster&(length<(29 if spider else 21))
        low[cluster]=np.min(posed[near,1])
        print('Foot',k,'tip',uv[seeds[k]].round(0),'pos',np.round(posed[seeds[k]],1),'area',int(near.sum()))
    low=low*curve(47.,8.,length)
    posed[:,1]-=smooth_vertices(g,low,4)
    posed[:,1]=np.maximum(posed[:,1],0)
    # Silhouette landmarks can be several world units above the underside
    # of a paw. Locate the actual floor contact in that same geodesic patch.
    for k in range(len(marks)):
        active=np.flatnonzero((part==k)&(length<36))
        base=posed[active,1]
        bottom=active[base<base.min()+.39]
        seeds[k]=bottom[np.argmin(length[bottom])]
    if spider:
        # Recompute the geodesic once against the corrected true contact.
        edges=g.edges_unique
        delta=np.linalg.norm(posed[edges[:,0]]-posed[edges[:,1]],axis=1)
        graph=sp.csr_matrix((delta,edges.T),shape=(len(posed),len(posed)))
        metric=sp.csgraph.dijkstra(graph,directed=False,indices=seeds)
        reached=np.isfinite(metric.min(axis=0))
        length[reached]=metric.min(axis=0)[reached]
        part[reached]=metric.argmin(axis=0)[reached]
    x,y,z=posed.T
    # Place the centre of rotation between the shoulder and the pelvis.
    if not spider:posed[:,2]+=.024*np.ptp(z)
    g.vertices=posed
    origin=[]
    w=np.zeros((len(posed),24))
    def bone(name,q,parent=None):
        o=dict(name=name,x=round(float(q[0]),4),y=round(float(q[1]),4),z=round(float(q[2]),4))
        if parent!=None:o["parent"]=parent
        origin.append(o)
        return len(origin)-1
    def center(test,fallback=None):
        if not test.any():return fallback
        return np.mean(np.percentile(posed[test],[5,95],axis=0),axis=0)
    root=bone("root",[0,(31 if spider else 53),0])
    if spider:
        shell=bone("abdomen",[0,32,-8],root)
        head=bone('jaw',[0,30,14],root)
        face=curve(564,760,v)*curve(164,83,abs(u-768))
        rump=curve(498,312,v)*curve(298,215,abs(u-768))
        body=1-np.maximum(face,rump)
        w[:,shell]=rump;w[:,head]=face;w[:,root]=body
        for k,mark in enumerate(marks):
            s=-1 if k<4 else 1
            edge=abs(u-768)
            # Ankle identity is measured along the surface of the leg.
            use=part==k
            near=use&(edge>153)&(edge<316)&(v>308)&(length>60)
            rank=k if s<0 else 7-k
            pivot=np.array([s*[17,17,15,12][rank],[33,34,36,38][rank],[-12,2,15,25][rank]])
            ridge=use&(length>32)&(length<75)
            knee=center(ridge&(y>np.percentile(y[ridge],86)),[s*49,56,-42+rank*26])
            if rank==3:
                # The front knee is the forward ridge on the narrow foreleg.
                # Do not pick the higher brow just behind the actual joint.
                pivot=np.array([s*12.,34.,19.])
                ridge=use&(z>30)&(z<42)&(abs(x)>17)&(y>41)
                knee=center(ridge,[s*22.,49.,37.])
            j=bone('limb'+str(k),pivot,root)
            b=bone('paw'+str(k),knee,j)
            mask=curve(94 if rank==3 else 126,181 if rank==3 else 235,edge)
            mask*=curve(88,62,length)*use
            w[:,:]*=(1-mask[:,None])
            limit=np.linalg.norm(knee-posed[seeds[k]])
            w[:,b]=mask*curve(limit+12,limit-7,length)
            w[:,j]=mask-w[:,b]
    else:
        spine=bone("spine",[0,53,6],root)
        neck=bone("head",[0,61,38],spine)
        mouth=bone("jaw",[0,56,62],neck)
        tail=bone("tail",[0,67,-46],root)
        end=bone("tailtip",[0,49,-63],tail)
        caudal=curve(np.interp(v,[260,411,626,786],[335,241,151,82]),np.interp(v,[260,411,626,786],[188,136,76,16]),u)*curve(865,739,v)
        head=curve(1027,1242,u)*curve(605,449,v)
        jaw=head*curve(1333,1421,u)*curve(327,387,v)
        torso=curve(573,947,u)*(1-head)
        w[:,neck]=head-jaw;w[:,mouth]=jaw
        w[:,spine]=torso;w[:,root]=1-head-torso-caudal
        w[:,end]=caudal*curve(305,562,v)
        w[:,tail]=caudal-w[:,end]
        for k,mark in enumerate(marks):
            front=k>1
            s=-1 if k%2==0 else 1
            use=part==k
            hip=center(use&(v>372)&(v<476),np.array([s*11.,55.,21. if front else -31.]))
            joint=center(use&(v>571)&(v<714),[s*11,33,21 if front else -41])
            paw=center(use&(v>838)&(v<902),[s*11,9,25 if front else -37])
            hip[0]=s*min(16,max(6,abs(hip[0])))
            hip[1]=np.clip(hip[1],46,62)
            j=bone("limb"+str(k),hip,spine if front else root)
            b=bone("shin"+str(k),joint,j)
            a=bone("paw"+str(k),paw,b)
            m=use*curve(339,547,v)*(1-caudal)*(1-head)*curve(84,56,length)
            w[:,:]*=1-m[:,None]
            hinge=curve(553,733,v)
            w[:,j]=m*(1-hinge)
            w[:,a]=m*curve(827,914,v)
            w[:,b]=m*hinge-w[:,a]
        # A side view is not sufficient to cover the top of the trunk. Use
        # the neutral part of each animal's dorsal coat at grazing angles.
        top=curve(.42,.94,np.abs(smooth_vertices(g,g.vertex_normals[:,1],4)))
        v+=top*x*(2.8 if i==16 else 1.9)*curve(510,195,v)
        uv=np.column_stack([u,v])
    w=np.clip(smooth_vertices(g,w[:,:len(origin)],4),0,1)
    import fieldguides
    if spider:
        uv,sides=fieldguides.spinner(g,part,posed[seeds],length,uv)
    else:
        uv,sides=fieldguides.dog(g,i,part,posed[seeds],uv)
    ids=np.argsort(-w,axis=1)[:,:4]
    weights=np.take_along_axis(w,ids,axis=1)
    weights/=weights.sum(axis=1,keepdims=True)
    idx,f,coords=chart(g)
    ao=surface_ao(g)
    material=np.full(len(posed),.19 if spider else .085)
    if i==16:material+=curve(190.,78.,v)*.47
    values=np.column_stack([g.vertices,g.vertex_normals])
    packed=np.column_stack([values[idx],coords,ids[idx],weights[idx],uv[idx],uv[idx],np.ones(len(idx)),material[idx],np.zeros(len(idx)),ao[idx]])
    assert packed.shape[1]==24 and np.isfinite(packed).all()
    out=path.parent.parent/'surfaces'
    out.mkdir(exist_ok=True)
    packed.astype('<f4').tofile(out/f'{i}.vtx')
    f.astype('<u4').tofile(out/f'{i}.idx')
    info={'source':'TripoSG','name':cfg['title'],'raw':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'rig':origin,'height':round(float(y.max()),4),'count':len(idx),'tris':len(f),'rawTriangles':raw,'keptTriangles':kept,'sheet':cfg['sheet']}
    # Contacts in bind space for IK and the soft shadows under every claw.
    info['feet']=np.round(posed[seeds],4).tolist()
    info['side']='beast17-top.png' if spider else f'beast{i}-ends.png'
    assert np.isfinite(sides).all()
    sides[idx].astype('<f4').tofile(out/f'{i}.side')
    (out/f'{i}.json').write_text(json.dumps(info,indent=2))
    print(i,'fitted',len(idx),len(f),np.round(g.extents,2),flush=True)
