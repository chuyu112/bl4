"""Fit the detailed TripoSG bust to a second full-height TripoSG prediction.

Both inputs are solids. A Boolean join hidden beneath the gorget keeps the
surface connected. Extra view calibration is applied before UV baking only.
"""
import itertools
import json
from pathlib import Path
import hashlib
import numpy as np
from PIL import Image
import trimesh
import scipy.ndimage as ndi
from scipy.spatial import cKDTree
import fast_simplification
import manifold3d as man

ROOT=Path(__file__).resolve().parents[2]
RAW=ROOT/'raw'/'tripo'
CAL=json.loads((ROOT/'authoring/tripo/visages.json').read_text())

def curve(a,b,t):
    x=np.clip((t-a)/(b-a),0.,1.)
    return x*x*(3-2*x)

def mix(a,b,t):
    return a+(b-a)*t

def extent(x,y,rows=1024,sigma=3):
    k=np.clip(y.round().astype(int),0,rows-1)
    l=np.full(rows,np.inf);r=-l.copy()
    np.minimum.at(l,k,x);np.maximum.at(r,k,x)
    a=np.where(np.isfinite(l))[0]
    return [ndi.gaussian_filter1d(np.interp(np.arange(rows),a,w[a]),sigma,mode='nearest') for w in (l,r)]

def rows_at(pair,y):
    return [np.interp(y,np.arange(len(a)),a) for a in pair]

def nearest(source,dest,attrs):
    d,k=cKDTree(source).query(dest,k=4)
    w=1/(d+.0001)
    w=w/w.sum(axis=1)[:,None]
    return (attrs[k]*w[:,:,None]).sum(axis=1)

def simplify(g,count):
    if len(g.faces)<=count:return g
    v,f=fast_simplification.simplify(np.asarray(g.vertices).copy(),np.array(g.faces,dtype=np.int32),target_count=count,agg=5)
    return trimesh.Trimesh(v,f,process=False)

def solid(g):
    obj=man.Manifold(man.Mesh(np.asarray(g.vertices,dtype='f4',order='C'),np.asarray(g.faces,dtype='u4',order='C')))
    if obj.status()!=man.Error.NoError:
        print('Repairing pinched input triangles:',obj.status())
        g.merge_vertices(digits_vertex=5)
        g.update_faces(g.nondegenerate_faces())
        g.update_faces(g.unique_faces())
        g.fill_holes()
        g.fix_normals()
        obj=man.Manifold(man.Mesh(np.asarray(g.vertices,dtype='f4',order='C'),np.asarray(g.faces,dtype='u4',order='C')))
    if obj.status()!=man.Error.NoError:raise ValueError(str(obj.status()))
    return obj

def profiles(i):
    cal=CAL[i]
    front=np.asarray(Image.open(RAW/f'{i}-head.png'))[:,:,3]>135
    left=front[:,:cal['cut']]
    right=front[:,cal['cut']:]
    y,x=np.nonzero(left)
    sy,sx=np.nonzero(right)
    border=extent(x,y)
    side=extent(sx+cal['cut'],sy)
    return (x.min(),x.max(),y.min(),y.max()),border,side

def orient(head,i,ref,silhouette):
    # Pick up, forward and handedness by registering horizontal silhouettes.
    xl,xr,yt,yb=ref
    cal=CAL[i]
    pts=head.vertices
    middle=(pts.max(0)+pts.min(0))*.5
    points=(pts-middle)/np.ptp(pts,axis=0)
    small=points[::max(1,len(pts)//81000)]
    best=1000;order=None
    for axes in itertools.permutations([0,1,2]):
        for sign in [1,-1]:
            x=small[:,axes[0]]*(xr-xl)+.5*(xl+xr)
            y=.5*(yb+yt)-sign*small[:,axes[1]]*(yb-yt)
            a,b=extent(x,y,sigma=7)
            region=slice(yt+21,min(cal['join']+70,yb-8))
            err=np.mean(np.abs((b-a-silhouette[1]+silhouette[0])[region]))
            ratio=np.ptp(pts[:,axes[0]])/np.ptp(pts[:,axes[1]])
            err+=224*abs((xr-xl)/(yb-yt)-ratio)
            if axes!=(0,1,2):err+=68
            if sign<0:err+=30
            if err<best:best=err;order=(*axes,sign)
    iX,iY,iZ,s=cal.get('axes',order)
    print('Bust orientation',order,'error',round(best,2),flush=True)
    v=(pts-middle)[:,[iX,iY,iZ]].copy()
    v[:,1]*=s
    # The clipped chest of a bust protrudes farther towards the camera than
    # its crown. Narrow protrusions such as nose or visor also identify +Z.
    ratios=v/np.ptp(v,axis=0)
    x,y,z=ratios.T
    face=(y>-.142)&(y<.186)
    center=np.median(z[face])
    bridge=face&(np.abs(x)<.046)
    front=np.quantile(z[bridge],.988)-center
    rear=center-np.quantile(z[bridge],.012)
    # Keep the original coordinate convention unless a flipped source is specified.
    print("Front and rear extents on centre line",round(front,3),round(rear,3))
    v[:,2]*=cal.get('forward',1)
    v/=np.ptp(v[:,1])
    v[:,1]-=v[:,1].max()
    return v

def join(body,front,back,source,i,cfg,head_tris=29000):
    from fit import unify
    cal=CAL[i]
    ref,fmask,smask=profiles(i)
    xl,xr,yt,yb=ref
    head=unify(trimesh.load(source,force='mesh'),.0012 if i==4 else .00015)
    v=orient(head,i,ref,fmask)
    # Coordinates of the neural portrait in its front reference.
    Y=yt-v[:,1]*(yb-yt)
    X=(v[:,0]/np.ptp(v[:,0]))*(xr-xl)+.5*(xl+xr)
    Z=v[:,2]*(yb-yt)
    # Bring the fringe, helmet and outer hairline into agreement. Preserve
    # horizontal spacing through facial features, especially in profile.
    a,b=rows_at(extent(X,Y,sigma=9),Y)
    L,R=rows_at(fmask,Y)
    radius=np.clip((X-a)/np.maximum(8,b-a),0,1)
    reg=L+(R-L)*radius
    if i in (1,3,4):
        # A visible ear lobe ends abruptly at the side of the jaw. Preserve
        # the original neural cheek surface across that silhouette change.
        ax,bx=rows_at(extent(X,Y,sigma=27),Y)
        l,r=rows_at([ndi.gaussian_filter1d(edge,28) for edge in fmask],Y)
        soft_reg=l+(r-l)*(X-ax)/np.maximum(bx-ax,1)
        reg=mix(reg,soft_reg,curve(211,294,Y)*curve(720 if i!=3 else 701,666 if i!=3 else 610,Y))
    X+=np.clip(reg-X,-31,31)*(.45+.39*np.abs(2*radius-1))
    # Align the orthographic side view to the measured profile depth.
    zlo,zhi=rows_at(extent(Z,Y,sigma=22 if i==1 else 7),Y)
    fraction=(zhi-Z)/np.maximum(3,zhi-zlo)
    sideY=mix(cal['sideTop'],cal['sideChin'],(Y-yt)/(cal['chin']-yt))
    lo,hi=rows_at(smask,sideY)
    sideX=mix(lo,hi,np.clip(fraction,0,1))
    px,py,pz=v.T
    top,chin,join_y=cal['body']
    body_px=(chin-top)/(cal['chin']-yt)
    s=cfg['h']/1516
    t=top+(Y-yt)*body_px
    # Pick the centre of the old skull between the ear line and the chin.
    B=body.vertices
    by=1526-B[:,1]/s
    band=(by>chin*.44)&(by<chin*.85)&(np.abs(B[:,0])<7)
    oldcenter=(np.percentile(B[band],3,axis=0)+np.percentile(B[band],97,axis=0))*.5
    depth=cal.get('depth',1.)
    midFace=(Y>cal['eye']-103)&(Y<cal['eye']+111)
    zcenter=np.mean(np.percentile(Z[midFace],[2,98]))
    side_center=cal.get("sideCenter",np.mean(cal["profile"]))
    linear=side_center-(Z-zcenter)*cal.get("sideScale",1.)
    # Use a metric profile across the ear. A separate row-by-row
    # normalization would cause ear and hair fibres to zigzag with the nose.
    sideX=np.clip(mix(sideX,linear,.32+.6*curve(65,194,Y)),lo+2,hi-2)
    Xworld=(X-cal['mid'])*s*body_px*cal['width']+oldcenter[0]*.6
    Yworld=(1526-t)*s
    Zworld=(Z-zcenter)*s*body_px*depth+oldcenter[2]+cal['offset']
    # Tuck the edge of the second scan under the original collar.
    soft=curve(join_y-37,join_y+3,t)
    Xworld=mix(Xworld,Xworld*.76,soft)
    Zworld=mix(Zworld,Zworld*.73+oldcenter[2]*.27,soft)
    pv=np.stack([Xworld,Yworld,Zworld],axis=1)
    hf=np.asarray(head.faces)
    fresh=trimesh.Trimesh(pv,hf,process=False)
    if fresh.volume<0:fresh.invert()
    shoulder=(1526-join_y)*s
    collar=(1526-cal.get('seam',chin+7))*s
    print('Neck seam',round(shoulder,2),round(collar,2),'bust dimensions',fresh.extents,flush=True)
    # The raw TripoSG solids have shared edges. Boolean operations are done
    # before reducing the vertex budget, so a thin visor is not collapsed.
    cap=solid(fresh).trim_by_plane([0,1,0],float(shoulder))
    torso_source=body
    if 'tuck' in cal:
        # Remove the lower contour of the old jaw under a high collar. Keep
        # the shoulder silhouette, nape and the rear plait at full depth.
        a0,a1,throat=cal['tuck']
        tuck=curve(a1,a0,by)*curve(116,65,np.abs(B[:,0]/s))
        clipped=B.copy()
        clipped[:,2]-=.975*tuck*np.maximum(0,clipped[:,2]-throat*s)
        clipped[:,0]*=1-.24*tuck*curve(-64,-2,clipped[:,2]/s)
        if i==8:
            # Long hair merges with the high back of the cuirass.
            overlap=curve(265.,218.,by)
            clipped[:,2]+=.94*overlap*np.maximum(0,-86*s-clipped[:,2])
            clipped[:,0]*=1-.33*overlap*curve(-33.,-92.,clipped[:,2]/s)
        torso_source=trimesh.Trimesh(clipped,np.asarray(body.faces),process=False)
    torso=solid(torso_source).trim_by_plane([0,-1,0],-float(collar))
    fusion=torso+cap
    assert fusion.status()==man.Error.NoError
    if i==4:
        # Small pieces broken away from the braids should not float by
        # the ears. Retain suspended metal earrings inside the earlobes.
        groups=fusion.decompose()
        def keep(part):
            a,b,c,d,e,f=part.bounding_box()
            if e<shoulder or part.num_tri()>5000:return True
            return abs((a+d)*.5)<6.8 and c>-.75 and e-b>2.1
        fusion=man.Manifold.batch_boolean([part for part in groups if keep(part)],man.OpType.Add)
    shape=fusion.to_mesh()
    v=np.asarray(shape.vert_properties)[:,:3]
    f=np.asarray(shape.tri_verts)
    combined=trimesh.Trimesh(v,f,process=False)
    print('Joined body + bust:',len(f),'triangles',flush=True)
    # Spend more triangles near eyes, beard, and mask than on a comparably
    # sized flat area of a plate. The coordinate transform is undone after LOD.
    def priority(y):
        return 1+1.7*curve(shoulder-2,collar+5,y)
    pr=priority(v[:,1])
    proxy=v.copy()
    proxy[:,0]*=pr;proxy[:,2]*=pr
    proxy[:,1]=v[:,1]+1.7*np.maximum(0,v[:,1]-shoulder)
    g=trimesh.Trimesh(proxy,f,process=False)
    g=simplify(g,len(body.faces)+head_tris)
    p=g.vertices.copy()
    p[:,1]=p[:,1]-np.maximum(0,p[:,1]-shoulder)*1.7/2.7
    pr=priority(p[:,1])
    p[:,0]/=pr;p[:,2]/=pr
    g.vertices=p
    # Put the original full-body back projection on the rear of the neck.
    uv=nearest(body.vertices,p,np.column_stack([front,back]))
    portrait=np.column_stack([X,Y,sideX,sideY,1-2*fraction])
    detail=np.zeros((len(p),6))
    zone=p[:,1]>=shoulder-.06
    detail[zone,:5]=nearest(pv,p[zone],portrait)
    detail[zone,5]=curve(shoulder,collar+.86,p[zone,1])
    desc={'name':source.name,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'bustTris':int(len(head.faces)),'seam':float(collar)}
    return g,uv[:,:2],uv[:,2:],detail,desc

def blend(detail,g,i):
    from fit import smooth_vertices
    # The ear transitions to the side observation before the face. Blend
    # weights are stored per vertex, so a change of view never changes UVs.
    x,y,X,Y,profile,enabled=detail.T
    cfg=CAL[i]
    z=smooth_vertices(g,profile.copy(),3)
    a=smooth_vertices(g,g.vertex_normals[:,2].copy(),12)
    side=z*.79+a*.21
    lateral=abs(x-cfg['mid'])
    mix_front=curve(.23,.58,side)
    if i in [1,3,4,8]:
        # Eyelids and the nose should not inherit a second eye at the temple.
        eye=curve(155,95,lateral)*curve(cfg['chin']+21,cfg['chin']-27,y)
        mix_front=mix(mix_front,1,eye*curve(.25,.42,z))
    if i==1:
        # The plait is wider than the nape. Keep the front jawline even
        # through the depth change where it meets the embroidered collar.
        mix_front=mix(mix_front,1,curve(.22,.63,z)*curve(479,623,y))
    if i==2:
        # The raised front edge of the hood is almost parallel to the
        # frontal camera. Give those steep red folds the profile's cloth
        # observation while protecting the eye sockets and iron mask.
        nx=smooth_vertices(g,g.vertex_normals[:,0].copy(),5)
        hem=np.interp(y,[46,164,248,321,405,505,606,701],[128,79,112,131,154,191,219,204])
        fabric=curve(hem-18,hem+22,lateral)*curve(.31,.78,np.abs(nx))
        X=mix(X,X+np.interp(y,[89,262,421,600,700],[27,53,74,122,91])*curve(1226,878,X),fabric)
        mix_front=mix(mix_front,curve(.83,.99,z),fabric)
    if i==4:
        horns=curve(407,310,y)*curve(143,255,lateral)
        mix_front=mix(mix_front,curve(-.17,.33,a),horns)
    if i==9:
        horn=curve(510,424,y)*curve(108,222,lateral)
        mix_front=mix(mix_front,curve(-.16,.31,a),horn)
    amount=enabled*curve(-.97,-.55,side)
    return np.column_stack([x,y,X,Y,amount*mix_front,amount*(1-mix_front)])

def refine_profile(g,detail,i,faces,normals):
    """Keep the frost mage's collar below the jaw and follow the foreground curl."""
    if i!=1:return detail
    left,y,px,py,A,B=detail.T
    side=np.abs(g[:,0])
    u=abs(left-CAL[1]["mid"])
    rim=curve(3.35,4.82,side)
    jaw=curve(492,586,y)*curve(722,685,y)*curve(868,950,px)*curve(110,141,u)
    tip=curve(558,613,y)*curve(713,678,y)*curve(106,136,u)*curve(839,935,px)
    jaw=np.maximum(jaw*rim,tip)
    # The tip of the neck overlaps the silver edge of the frontal gorget.
    # At the side use the unobstructed jawline from the second camera.
    px=mix(px,np.maximum(px,942+.36*(y-594)),jaw*.88)
    # The locks that fall free of the temples are two disconnected components
    # below the hairline. Register their two sides against strands and never
    # borrow the colour of the skin underneath.
    import scipy.sparse as sp
    pos,rev=np.unique(g,axis=0,return_inverse=True)
    cut=(pos[:,1]<156.875)&(pos[:,1]>141.)
    pairs=rev[faces[:,[0,1,1,2,2,0]]].reshape(-1,2)
    pairs=pairs[cut[pairs].all(axis=1)]
    graph=sp.coo_matrix((np.ones(len(pairs)),pairs.T),shape=(len(pos),len(pos)))
    _,ids=sp.csgraph.connected_components(graph,directed=False)
    count=np.bincount(ids)
    tags=[k for k in np.argsort(-count)[:7] if count[k]>125 and 4.5<abs(pos[ids==k,0].mean())<8.5]
    if len(tags)!=2:raise ValueError('No separate locks on portrait')
    A=A*(1-jaw)
    B=detail[:,5]+detail[:,4]*jaw
    left=left.copy()
    y=y.copy()
    h=g[:,1]
    shoulder=curve(158.99,157.53,h)*curve(154.86,156.31,h)
    shoulder*=curve(3.87,4.81,side)*curve(6.11,7.02,g[:,2])
    offset=np.clip(g[:,2]-7.67,-1.19,1.21)
    fringe=208.+offset*13.5+(h-156.9)*8.5
    left=mix(left,np.where(g[:,0]<0,fringe,792.-fringe),shoulder)
    y=mix(y,209.+(156.9-h)*14.4,shoulder)
    A=mix(A,1.,shoulder)
    B*=1-shoulder
    for k in tags:
        t=(ids==k)[rev]
        # Follow the centre line in both transverse directions. The blend
        # across the crest tapers smoothly at the hairline.
        h=g[t,1]
        along=np.clip((156.9-h)/14.2,0,1)
        dep=g[t,2]*.84+abs(g[t,0])*.54
        lo,hi=rows_at(extent(dep,along*512,rows=513,sigma=16),along*512)
        side=np.clip((dep-lo)/np.maximum(.098,hi-lo),0,1)
        alpha=curve(156.89,156.14,h)
        y1=209+along*118
        center=np.interp(y1,[203,238,257,271,305,340],[204,191,190,182,166,162])
        x1=center+(side-.5)*17
        # The fine temple strands thicken during reconstruction. Preserve
        # their measured curvature and narrow each cross section about it.
        width=1.-.46*curve(156.87,154.56,h)*curve(142.9,145.,h)
        for col in [0,2]:
            u=g[t,col]
            lo,hi=rows_at(extent(u,along*512,rows=513,sigma=15),along*512)
            middle=(lo+hi)*.5
            g[t,col]=mix(middle,u,width)
        left[t]=mix(left[t],np.where(g[t,0]<0,x1,792.-x1),alpha)
        y[t]=mix(y[t],y1,alpha)
        A[t]=mix(A[t],1.,alpha)
        B[t]*=1-alpha
    # Smooth the crease at a UV split using welded positions only.
    remap=rev[faces]
    weld=np.zeros((len(pos),3),float)
    weld[rev]=g
    geom=trimesh.Trimesh(weld,remap,process=False)
    from fit import smooth_vertices
    nn=smooth_vertices(geom,geom.vertex_normals.copy(),4)
    nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),.0001)
    use=np.isin(ids[rev],tags)
    normals[use]=nn[rev[use]]
    return np.column_stack([left,y,px,py,A,B])
