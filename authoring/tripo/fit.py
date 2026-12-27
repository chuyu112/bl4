"""Fit, UV unwrap and skin a real TripoSG mesh to the game's animation rig.

Mesh coordinates are Y-up, +Z faces the camera. Fitting uses silhouette extrema
only as landmarks. The depth profile, topology and occluded surfaces come from
the neural surface. No view-dependent sprites are generated here.
"""
import argparse, hashlib, json
from pathlib import Path
import numpy as np
import scipy.ndimage as ndi
import scipy.sparse as sp
import trimesh
import fast_simplification
import xatlas
from references import silhouette, original, enemies

ROOT=Path(__file__).resolve().parents[2]
WORK=ROOT/'checks'/'tripo'
RAW=ROOT/'raw'/'tripo'
TABLE=json.loads((ROOT/'authoring/tripo/measurements.json').read_text())
def curve(a,b,x):
    r=np.clip((x-a)/(b-a),0,1)
    return r*r*(3-2*r)
def smooth(x,n):
    return ndi.gaussian_filter1d(x.astype(float),n,axis=0,mode='nearest')
def lerp(a,b,w):
    return a*(1-w)+b*w
def interp(vals,rows):
    return np.interp(rows,np.arange(len(vals)),vals)
def unify(g,area_ratio=.00015):
    # Remove stray scan flecks, retain detached costume details.
    graph=sp.coo_matrix((np.ones(len(g.edges)),g.edges.T),shape=(len(g.vertices),)*2)
    _,cc=sp.csgraph.connected_components(graph,directed=False)
    areas=np.bincount(cc[g.faces[:,0]],g.area_faces)
    g.update_faces(areas[cc[g.faces[:,0]]]>max(areas)*area_ratio)
    g.remove_unreferenced_vertices()
    return g

def orient(g):
    # Select axes from stature and stance. Toe boxes protrude on the front.
    p=g.vertices.copy()
    dims=np.argsort(g.extents)
    p=p[:,[dims[1],dims[2],dims[0]]]
    p-=.5*(p.min(axis=0)+p.max(axis=0))
    p/=np.ptp(p[:,1])
    def spread(s):
        return np.ptp(p[p[:,1]*s>.46,0])
    if spread(1)>spread(-1):p[:,1]*=-1
    p[:,1]+=.5
    p[:,0]-=np.median(p[(p[:,1]>.86)&(p[:,1]<.97),0])
    shin=np.median(p[(p[:,1]>.11)&(p[:,1]<.16),2])
    toes=np.quantile(p[p[:,1]<.046,2],[.035,.965])
    if toes.mean()<shin:p[:,2]*=-1
    p[:,2]-=np.median(p[(p[:,1]>.54)&(p[:,1]<.6),2])
    # Maximize outward triangles after the coordinate permutation.
    g.vertices=p
    if g.volume<0:g.invert()
    return g

def cuts(part,sigma,minimum):
    # Continuous outer and inner endpoints of each horizontal section.
    ys,xs=np.where(part)
    if len(xs)<2:raise ValueError('empty section')
    lo=np.full(1536,1e4);hi=np.full(1536,-1e4)
    np.minimum.at(lo,ys,xs);np.maximum.at(hi,ys,xs)
    valid=np.where(hi-lo>=minimum)[0]
    if len(valid)<1:raise ValueError('no valid section')
    a=np.interp(np.arange(1536),valid,lo[valid])
    b=np.interp(np.arange(1536),valid,hi[valid])
    return np.stack([smooth(a,sigma),smooth(b,sigma)],axis=1)

def model_mask(g):
    # Use the actual triangles to find limb gaps even on low-count meshes.
    import cv2
    mask=np.zeros((1536,1024),np.uint8)
    xy=np.stack([512+g.vertices[:,0]*1516,1526-g.vertices[:,1]*1516],1)
    triangles=np.rint(xy[g.faces]).astype(np.int32)
    cv2.fillPoly(mask,list(triangles),1)
    return ndi.binary_closing(mask,iterations=3)

def gaps(mask,cfg):
    # Y coordinates of the bottom of the armhole, fists and head join.
    rows=[]
    y=np.arange(1536)
    for s in (-1,1):
        m=mask[:,512:] if s==1 else mask[:,:512][:,::-1]
        out=512-np.argmax(m[:,::-1]>0,1)
        out[np.max(m,1)==0]=0
        out=ndi.median_filter(out,size=19)
        tips=np.where((out>278)&(y>605)&(y<994))[0]
        if len(tips)<1:tips=[cfg['tip']]
        arms=[]
        for j in range(330,min(669,int(tips[-1]))):
            v=np.where(np.diff(np.r_[0,m[j]*1,0])!=0)[0].reshape(-1,2)
            v=v[(v[:,1]-v[:,0])>20]
            if len(v)>1 and v[-1,0]-v[-2,1]>5 and v[-1,1]>193:arms.append(j)
        rows.append([min(arms) if arms else cfg['pit'],tips[-1]])
    pit,tip=np.mean(rows,axis=0)
    chin=int(np.argmin(smooth(mask[:,330:694].sum(axis=1),12)[142:238])+142)
    return chin,pit,tip

def guide(mask,cfg,model=False):
    # Midline split and five anatomical strips. A small section near the
    # armpit transitions to one continuous contour instead of two islands.
    neck,pit,tip=gaps(mask,cfg)
    row=np.arange(1536)
    outer=cuts(mask,8,5)
    core=mask.copy()
    out={}
    for s in [-1,1]:
        r=mask[:,512:] if s==1 else mask[:,:512][:,::-1]
        mid=np.interp(row,[pit-100,pit,tip-70,tip+12],[140,133,219,240])
        for j in range(int(pit),int(tip)):
            v=np.where(np.diff(np.r_[0,r[j]*1,0])!=0)[0].reshape(-1,2)
            v=v[(v[:,1]-v[:,0])>15]
            if len(v)>1 and v[-1,0]>67 and v[-1,1]>164:
                mid[j]=v[-1,0]*.43+v[-2,1]*.57
        mid=smooth(mid,12)
        arm=((np.arange(1024)[None,:]-511.5)*s>mid[:,None])&(row[:,None]>pit-36)&(row[:,None]<=tip+3)
        core[arm]=False
        out[s]=cuts(mask&arm,10,10)
        out[s*2]=mid
    out[0]=cuts(core,9,4)
    out[3]=outer
    out['pivots']=(neck,pit,tip)
    if model:print('Tripo landmarks',out['pivots'],flush=True)
    return out

def align(g,cfg,i):
    p=g.vertices.copy()
    source=guide(model_mask(g),cfg,True)
    u=512+p[:,0]*1516
    v=1526-p[:,1]*1516
    a,b,c=source['pivots']
    maps=[]
    for name in ['front','back']:
        mask=silhouette(i,name)
        assert mask.shape==(1536,1024)
        if name=='back':mask=mask[:,::-1]
        target=guide(mask,cfg)
        ta,tb,tc=target['pivots']
        print(name,'landmarks',target['pivots'])
        # Neck landmark is noisy on high collars. Registered mitts and boots
        # provide much stronger constraints on the vertical fit.
        y=np.interp(v,[9,181,b,c,1526],[9,181+np.clip((ta-a)*.47,-21,21),b+np.clip((tb-b)*.74,-45,45),tc,1526])
        def remap(k):
            l,r=(interp(row,v) for row in source[k].T)
            L,R=(interp(row,y) for row in target[k].T)
            t=np.clip((u-l)/np.maximum(8,r-l),-.05,1.05)
            return L+(R-L)*t
        x=remap(0)
        arm_gate=curve(b-48,b+5,v)*curve(c+5,c-2,v)
        for side in (-1,1):
            arm=curve(-11,11,(u-512)*side-interp(source[2*side],v))
            x=lerp(x,remap(side),arm*arm_gate)
        x=lerp(remap(3),x,curve(b-42,b+24,v))
        # Fists at their tips are locally narrower than the filtered section.
        # Clamp within the arm until they end, independent of the leg map.
        for s in (-1,1):
            arm=curve(max(205,cfg['fist'][0]*.68),max(238,cfg['fist'][0]*.77),s*(u-512))*curve(c-76,c-58,v)
            x=lerp(x,remap(s),arm)
        if i==13:
            # A shoulder barb extends above the mouth in the predicted mesh.
            # Register the skull separately, otherwise the changing outline
            # of the pauldron collapses the middle of the face into a fold.
            edge=curve(114,187,np.abs(u-512))
            fixed=512+(u-512)*(1.037-.054*edge)-6.5*(1-edge)
            h=v+curve(50,198,v)*(5+9*edge)
            alpha=curve(363.,235.,v)
            x=lerp(x,fixed,alpha)
            y=lerp(y,h,alpha)
        maps.append(np.stack([x,y],1))
    front,back=maps
    # Moderate silhouette corrections to register scanned cloth and fitted
    # gauntlets, preserving the forward/rear volume of the neural prediction.
    dx=np.clip(front[:,0]-u,-68,68)
    dy=np.clip(front[:,1]-v,-57,57)
    p[:,0]+=smooth_vertices(g,dx,5)*.62/1516
    p[:,1]-=smooth_vertices(g,dy,3)*.61/1516
    p[:,1]-=p[:,1].min()
    p*=cfg['h']/p[:,1].max()
    g.vertices=p
    return front,back

def smooth_vertices(g,values,n=3):
    m=g.edges_unique
    adj=sp.csr_matrix((np.ones(len(m)),m.T),shape=(len(values),len(values)))
    adj=adj+adj.T
    adj=sp.diags(1/np.maximum(1,np.asarray(adj.sum(axis=1)).ravel()))@adj
    for _ in range(n):values=values*.48+(adj@values)*.52
    return values

def fit_rig(g,cfg,i):
    v=g.vertices
    x,y,z=v.T
    s=cfg['h']/1516
    u=x/s
    t=1526-y/s
    a=np.abs(u)
    rig=[]
    def bone(name,X,Y,Z,parent=None):
        b=dict(name=name,x=round(float(X),4),y=round(float(Y),4),z=round(float(Z),4))
        if parent is not None:b['parent']=parent
        rig.append(b)
        return len(rig)-1
    def center(mask,fallback):
        if np.count_nonzero(mask)<8:return fallback
        return np.mean(np.percentile(v[mask],[3,97],axis=0),axis=0)
    def height(px):
        return (1526-px)*s
    waistY=height(cfg['belt'])
    hipY=height(cfg['hip'][1])
    baseDepth=center((t>cfg['belt']-52)&(t<cfg['belt']+64)&(a<96),[0,0,0])[2]
    root=bone('root',0,hipY,baseDepth)
    spine=bone('spine',0,waistY-2,baseDepth,root)
    # Full smooth skin weights: temple, breastplate, humerus, radius, hip,
    # patella and heel. Avoid binding the wrist swing of the held weapon
    # directly to the fingers.
    w=np.zeros((len(v),21 if i==3 else 19))
    head=curve(cfg['neck']+45,cfg['neck']-18,t)*curve(158,102,a)
    if i==4:head=np.maximum(head,curve(230,133,t))
    if i>=5:head=np.maximum(head,curve(cfg['neck']+12,cfg['neck']-75,t))
    shoulders=cfg['shoulder']
    start=cfg['pit']
    armGate=curve(shoulders[1]-91,shoulders[1]+16,t)*curve(cfg['tip']+(96 if i==5 else 43),cfg['tip']-5,t)
    armpit=np.interp(t,[shoulders[1]-26,start,570,cfg['fist'][1]],[shoulders[0]*.81,139,167,230])
    if i>=5:
        armpit=np.interp(t,[shoulders[1]-25,start,573,cfg['fist'][1]],[shoulders[0]*.8,shoulders[0]*.84+4,cfg['elbow'][0]*.67,cfg['fist'][0]*.68])
    blend=lerp(55,10,curve(shoulders[1],start+62,t))
    arm=armGate*curve(-blend,blend,a-armpit)*(1-head)
    leg=curve(cfg['hip'][1]-132,cfg['hip'][1]+62,t)*curve(4,62,a)*(1-arm)
    if i==3 or cfg.get('tabard'):
        hem=curve(35,66,a)
        leg*=lerp(hem,1,curve(1040,1150,t))
    else:
        leg=lerp(leg,1-arm,curve(cfg['split']-5,cfg['split']+81,t))
    leg=np.minimum(leg,1-arm-head)
    torso=np.clip(1-arm-head-leg,0,1)
    w[:,spine]=torso*curve(cfg['belt']+56,cfg['belt']-66,t)
    w[:,root]=torso-w[:,spine]
    hands={}
    for side in [-1,1]:
        half=(side*u>0) if side==1 else (side*u>=0)
        def get(key,mask):
            x0,y0=cfg[key]
            near=half&mask&(np.abs(t-y0)<21)
            raw=center(near,[s*side*x0,height(y0),baseDepth])
            return (lerp(side*x0*s,raw[0],.72),height(y0),raw[2])
        hip=bone('thigh'+str(side),cfg['hip'][0]*s*side,hipY,baseDepth,root)
        knee=list(get('knee',a<cfg['knee'][0]+62))
        knee[2]+=1.6
        lower=bone('leg'+str(side),*knee,hip)
        ankle=bone('foot'+str(side),*get('ankle',a<248),lower)
        k=curve(cfg['knee'][1]-73,cfg['knee'][1]+36,t)
        heel=curve(cfg['ankle'][1]-45,cfg['ankle'][1]+38,t)
        w[:,hip]=half*leg*(1-k)
        w[:,lower]=half*leg*(k-heel)
        w[:,ankle]=half*leg*heel
        shoulder=bone('arm'+str(side),*get('shoulder',a>max(104,cfg['shoulder'][0]*.64)),spine)
        elbow=bone('elbow'+str(side),*get('elbow',arm>.5),shoulder)
        grip=get('fist',arm>.5)
        hands[side]=grip
        bone('wrist'+str(side),*grip,elbow)
        e=curve(cfg['elbow'][1]-67,cfg['elbow'][1]+65,t)
        w[:,shoulder]=half*arm*(1-e)
        w[:,elbow]=half*arm*e
    skull=bone('head',0,height(cfg['neck']),center((t<158)&(t>90)&(a<65),[0,0,0])[2],spine)
    w[:,skull]=head
    if i in (1,4):
        # The open skirts have two loose, asymmetrical panels. Keep the
        # cloth outside the kneecap on its own hinge even when a step folds
        # the leg by 90 degrees. The hem trails the thigh, never the shin.
        for side,name in [(-1,'cape'),(1,'hem')]:
            pivot=bone(name,side*cfg['hip'][0]*s*1.29,hipY,baseDepth,root)
            endline=(1230 if side<0 else 1192) if i==1 else (1351 if side<0 else 1285)
            edge=np.interp(t,[670,839,987,1132,1270],[124,134,155,179,195] if i==1 else [105,123,161,164,186])
            edge+=(13 if side<0 else -7) if i==1 else 1
            drape=curve(683,913,t)*curve(endline+64,endline-62,t)
            drape*=curve(-43,43,side*u-edge)*(1-arm)
            w*=1-drape[:,None]
            w[:,pivot]+=drape
    else:
        cloth=bone('cape',0,waistY-4,baseDepth+6,root)
        end=bone('hem',0,hipY-12,baseDepth+10,cloth)
    if i==3 or cfg.get('tabard'):
        tabard=curve(685,888,t)*curve(1146,1086,t)*curve(71,42,a)
        w[:,:]*=(1-tabard[:,None])
        w[:,cloth]+=tabard*(1-curve(792,920,t))
        w[:,end]+=tabard*curve(792,920,t)
    if i==3:
        # Side panels hang independently behind the greaves. The centre
        # tabard remains on its pair of overlapping front hinges.
        for side in (-1,1):
            flap=bone('mantle'+str(side),side*cfg['hip'][0]*s*1.49,hipY,baseDepth-1,root)
            cut=np.interp(t,[700,890,975,1040,1210,1320],[139,164,195,216,227,213])
            cloth=curve(729,890,t)*curve(1340,1287,t)*curve(-29,30,side*u-cut)*(1-arm)
            w*=1-cloth[:,None]
            w[:,flap]+=cloth
    for side in [-1,1]:
        elbow=next(k for k,b in enumerate(rig) if b['name']=='elbow'+str(side))
        palm=bone('palm'+str(side),*hands[side],elbow)
        w[:,palm]=w[:,elbow]*curve(cfg['fist'][1]-89,cfg['fist'][1]-35,t)
        w[:,elbow]-=w[:,palm]
    w=np.clip(smooth_vertices(g,w,5),0,1)
    idx=np.argsort(-w,axis=1)[:,:4]
    skin=np.take_along_axis(w,idx,axis=1)
    assert np.min(skin.sum(axis=1))>.5
    skin/=skin.sum(axis=1,keepdims=True)
    return rig,idx,skin,arm,leg


def surface_ao(g):
    # Cosine weighted ambient visibility from many orthographic depth tests.
    # Done on the bind mesh, independent of the moving in-game light.
    v=np.asarray(g.vertices)/np.ptp(g.vertices[:,1])
    v-=v.mean(axis=0)
    # A crouched spider is wider than its height. Fit the longest ray.
    v/=max(1.,np.max(np.linalg.norm(v,axis=1))*1.012)
    n=np.asarray(g.vertex_normals)
    total=np.zeros(len(n));occlusion=total.copy()
    for j in range(42):
        phi=2.39996322973*j
        y=(j+.5)/21-1
        r=np.sqrt(1-y*y)
        direction=np.array([np.cos(phi)*r,y,np.sin(phi)*r])
        right=np.array([-np.sin(phi),0,np.cos(phi)])
        up=np.cross(direction,right)
        u,w,d=(v@np.stack([right,up,direction]).T).T
        coord=np.rint((np.stack([u,w])+1)*132).astype(int)
        depth=np.full((268,268),-10.)
        np.maximum.at(depth,tuple(coord),d)
        depth=ndi.maximum_filter(depth,size=3)
        block=curve(.011,.034,depth[tuple(coord)]-d)
        dot=np.maximum(0,n@direction)
        total+=dot
        occlusion+=dot*block
    return np.clip(1-.68*smooth_vertices(g,occlusion/np.maximum(total,1e-4),3),.35,1)

def projection(g,cfg,arm,leg):
    # Smooth front/back assignment over the 3D form. Normal sign alone
    # causes flipped patches on a bent knee, a deep fold or the underside
    # of a gauntlet. Compare depth within each anatomical section instead.
    v=g.vertices
    t=np.clip(np.rint((1-v[:,1]/cfg['h'])*640).astype(int),0,640)
    s=(v[:,0]>0).astype(int)
    section=np.where(arm>.5,s+1,np.where(leg>.5,s+3,0))
    area=section*641+t
    z=v[:,2]
    low=np.full(5*641,500.)
    high=np.full(5*641,-500.)
    np.minimum.at(low,area,z)
    np.maximum.at(high,area,z)
    for q in [low,high]:
        for idx in range(5):
            row=q[idx*641:idx*641+641]
            k=np.where(np.abs(row)<499)[0]
            if len(k)>0:row[:]=smooth(np.interp(np.arange(641),k,row[k]),8)
    profile=(2*z-high[area]-low[area])/np.maximum(7,high[area]-low[area])
    outward=smooth_vertices(g,g.vertex_normals[:,2].copy(),12)
    side=profile*.72+.28*outward
    return curve(-.27,.28,smooth_vertices(g,side,3)),outward,smooth_vertices(g,profile,4)

def surface_maps(g,i,front,back,arm,leg,cfg):
    blend,nz,profile=projection(g,cfg,arm,leg)
    sample_front=front.copy()
    sample_back=back.copy()
    sample_back[:,0]=1023-sample_back[:,0]
    # Leave the muzzle, brows and eye sockets rounded. Depth refinement is
    # applied to plates, garment folds and straps, in bind space only.
    x,y=front.T
    head=curve(cfg['neck']+15,cfg['neck']-40,y)
    face=(head*blend*curve(82,43,np.abs(x-511))*curve(40,80,y) if i in (1,3,4) else np.zeros(len(g.vertices)))
    material=np.zeros(len(x))+.1
    if i==0:
        material=lerp(material,.93,curve(271,334,y)*curve(574,545,y))
        material=lerp(material,.9,arm+head*.96)
        material=lerp(material,.91,leg*curve(791,1000,y))
        material=lerp(material,.78,curve(619,684,y)*curve(761,722,y))
    if i in [1,2,4]:
        material+=arm*.72*curve(534,589,y)*curve(765,683,y)
        if i==1:material+=leg*.68*curve(962,1015,y)*curve(1270,1240,y)
        if i==2:
            material+=leg*.52*curve(925,973,y)*curve(1131,1097,y)
            material+=head*curve(118,156,y)*curve(88,65,np.abs(x-511))*blend*.8
        if i==4:material+=.77*curve(312,349,y)*curve(561,504,y)*(1-arm)
    if i==3:
        material=lerp(material,.91,curve(170,248,y))
        material=lerp(material,.16,curve(131,83,np.abs(x-511))*curve(200,278,y))
        material=lerp(material,.85,curve(175,210,y)*curve(63,110,np.abs(x-511))*(1-head))
    material=np.clip(material,0,1)
    if i>=5:
        z=cfg.get("metal",.21)
        material[:]=z
        for top,bottom,value in cfg.get("zones",[]):
            material=lerp(material,value,curve(top-15,top+15,y)*curve(bottom+15,bottom-15,y))
        sample_front=original(i,"front",sample_front)
        sample_back=original(i,"back",sample_back)
    return np.stack([sample_front[:,0],sample_front[:,1],sample_back[:,0],sample_back[:,1],blend,material,face],axis=1),profile

def chart(g,neck=None):
    atlas=xatlas.Atlas()
    maps=[]
    if neck is None:
        parts=[(np.asarray(g.faces),1.)]
    else:
        selected=np.mean(g.vertices[g.faces,1],axis=1)>neck-1.4
        parts=[(g.faces[~selected],1.),(g.faces[selected],2.66)]
    for faces,scale in parts:
        vertices,sub=np.unique(faces.reshape(-1),return_inverse=True)
        maps.append(vertices)
        atlas.add_mesh((g.vertices[vertices]*scale).astype(np.float32),sub.reshape(-1,3).astype(np.uint32),
                       g.vertex_normals[vertices].astype(np.float32))
    opts=xatlas.PackOptions()
    opts.resolution=2304
    opts.padding=6
    opts.bilinear=True
    opts.rotate_charts=True
    charts=xatlas.ChartOptions()
    charts.max_iterations=2
    charts.fix_winding=True
    atlas.generate(chart_options=charts,pack_options=opts)
    print("UV",atlas.width,atlas.height,atlas.chart_count,atlas.atlas_count,flush=True)
    assert atlas.atlas_count==1
    cells=[];faces=[];charts=[];start=0
    for part,vertices in enumerate(maps):
        v,f,uv=atlas[part]
        cells.append(vertices[v]);faces.append(f+start);charts.append(uv)
        start+=len(v)
    return np.concatenate(cells),np.vstack(faces),np.vstack(charts)

def bind(path,i,faces,rot,portrait=None,crown=False):
    if crown:assert 5<=i<=9 and not portrait
    cfg=TABLE[i] if i<5 else enemies()[str(i)]
    print('Input',path,flush=True)
    raw_mesh=trimesh.load(path,force='mesh')
    input_count=len(raw_mesh.faces)
    g=unify(raw_mesh,.0018)
    g=orient(g)
    if rot:g.apply_transform(trimesh.transformations.rotation_matrix(np.radians(rot),[0,1,0]))
    print('Source mesh',len(g.faces),g.extents,flush=True)
    source_triangles=int(len(g.faces))
    front,back=align(g,cfg,i)
    if len(g.faces)>faces:
        v=np.array(g.vertices)
        if crown:
            # Reduce the head with a finer local error tolerance. Apply the
            # inverse transformation before transferring the two cameras.
            neck=cfg["h"]*(1526.-cfg["neck"])/1516.
            def emphasis(y):return 1+curve(neck-9,neck+12,y)*1.52
            v[:,[0,2]]*=emphasis(v[:,1])[:,None]
            v[:,1]+=np.maximum(0,v[:,1]-neck)*1.52
        v,f=fast_simplification.simplify(v,np.array(g.faces,dtype=np.int32),target_count=faces,agg=6)
        if crown:
            v[:,1]-=np.maximum(0,v[:,1]-neck)*1.52/2.52
            v[:,[0,2]]/=emphasis(v[:,1])[:,None]
        from scipy.spatial import cKDTree
        d,k=cKDTree(g.vertices).query(v,k=4)
        fraction=1/(d+.001)
        fraction/=fraction.sum(axis=1)[:,None]
        # Preserve the registration of the dense neural surface.
        front,back=[(uv[k]*fraction[:,:,None]).sum(axis=1) for uv in (front,back)]
        g=trimesh.Trimesh(v,f,process=False)
    else:
        print('Retaining all neural triangles',flush=True)
    if i==3:
        # Narrow the extra folds introduced at the silhouette by inference.
        x,y,z=g.vertices.T
        unit=1516/cfg['h']
        depth=1526-y*unit
        edge=curve(186.,302.,np.abs(x)*unit)*curve(773,983,depth)*curve(1365,1279,depth)
        g.vertices[:,0]-=np.sign(x)*edge*3.1
        g.vertices[:,2]-=edge*3.8
    extra=head=None
    if portrait:
        import heads
        g,front,back,params,head=heads.join(g,front,back,portrait,i,cfg)
        extra=heads.blend(params,g,i)
    rig,joints,weights,arm,leg=fit_rig(g,cfg,i)
    maps,profile=surface_maps(g,i,front,back,arm,leg,cfg)
    if portrait:
        cal=heads.CAL[i]
        weight=extra[:,4]+extra[:,5]
        headsteel=.34 if i==9 else .072 if i==8 else [.85,.02,.08,.017,.08][i]
        metal=np.zeros(len(extra))+headsteel
        if i==0:metal*=curve(690,565,extra[:,1])
        if i==2:metal+=.79*curve(398,485,extra[:,1])*curve(178,122,abs(extra[:,0]-cal['mid']))
        if i==4:metal+=.5*curve(326,220,extra[:,1])*curve(146,39,abs(extra[:,0]-cal['mid']))
        if i==8:metal+=.78*curve(219,268,extra[:,1])*curve(430,362,extra[:,1])*curve(230,154,abs(extra[:,0]-cal["mid"]))
        maps[:,5]=lerp(maps[:,5],metal,weight)
        if i in (1,3,4,8):
            face=curve(cal['eye']-181,cal['eye']-82,extra[:,1])*curve(cal['chin']+24,cal['chin']-54,extra[:,1])*curve(238,145,abs(extra[:,0]-cal['mid']))
            maps[:,6]=lerp(maps[:,6],face,weight)
    if crown:
        from crowns import register
        extra,crown_info=register(g,maps,i,cfg)
    ao=surface_ao(g)
    print('Decimated',len(g.faces),g.extents,'AO',ao.min(),ao.mean(),flush=True)
    idx,f,uv=chart(g,crown_info['seam'] if crown else head['seam'] if head else None)
    packed=np.column_stack([g.vertices[idx],g.vertex_normals[idx],uv,joints[idx],weights[idx],maps[idx],ao[idx]])
    if head or crown:
        extra=extra[idx].copy()
    if head:
        extra=heads.refine_profile(packed[:,:3],extra,i,f,packed[:,3:6])
    assert packed.shape[1]==24 and np.isfinite(packed).all()
    out=WORK/'surfaces'
    out.mkdir(exist_ok=True)
    packed.astype('<f4').tofile(out/f'{i}.vtx')
    f.astype('<u4').tofile(out/f'{i}.idx')
    info={'source':'TripoSG','name':cfg['title'],'raw':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'rig':rig,'height':cfg['h'],'count':len(idx),'tris':len(f)}
    if i>=10:info['sheet']=cfg['sheet'];info['region']=cfg['region']
    info['rawTriangles']=input_count
    info['keptTriangles']=source_triangles
    if (i<5 or crown or portrait) and (RAW/f'{i}-side.png').exists():
        from profiles import lateral,crests
        profile_map=lateral(g,cfg,i,arm,leg,profile)
        profile_map=crests(g.vertices,g.vertex_normals,cfg,i,profile_map)
        assert np.isfinite(profile_map).all() and profile_map.shape[1]==3
        profile_map[idx].astype('<f4').tofile(out/f'{i}.side')
        info['side']=f'{i}-side.png'
    if crown:info['crown']=crown_info
    if head:info['head']=head
    if head or crown:
        assert np.isfinite(extra).all() and extra.shape[1]==6
        extra.astype('<f4').tofile(out/f'{i}.head')
    (out/f'{i}.json').write_text(json.dumps(info,indent=2))
    print(i,'fitted',len(idx),len(f),flush=True)

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument('ids',type=int,nargs='+')
    cli.add_argument('--mesh')
    cli.add_argument('--portrait')
    cli.add_argument('--heads',action='store_true')
    cli.add_argument('--crown',action='store_true')
    cli.add_argument('--rotate',default=0,type=float)
    cli.add_argument('--faces',default=74000,type=int)
    args=cli.parse_args()
    for hero in args.ids:
        filename=args.mesh or (f'hero{hero}-42-50-7-2048-224-r512.ply' if hero<5 else f'hero{hero}-42-38-7-2048-224-r448.ply' if hero<10 else f'hero{hero}-42-27-7-1536-224-r320.ply')
        portrait=args.portrait or (f'head{hero}-42-50-7-2048-224-r384.ply' if args.heads else '')
        if hero in (16,17,19):
            import beasts
            beasts.bind(WORK/'shapes'/filename,hero,min(args.faces,17900 if hero==17 else 15100))
            continue
        bind(WORK/'shapes'/filename,hero,(args.faces if hero<5 else min(args.faces,(62000 if args.crown else 55000 if portrait else 45500) if hero<10 else 13200)),args.rotate,(WORK/'shapes'/portrait) if portrait else None,args.crown)

