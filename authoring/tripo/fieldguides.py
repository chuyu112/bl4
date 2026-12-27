"""Register coat and carapace observations in the animal reference frames."""
import numpy as np
from fit import curve,lerp,smooth_vertices

def dog(g,i,part,foot,main):
    x,y,z=g.vertices.T
    nx,ny,nz=np.stack([smooth_vertices(g,col.copy(),6) for col in g.vertex_normals.T])
    wolf=i==16
    # Keep a single muzzle, including the forehead, and a separate nose
    # bridge. The longitudinal view has the greater detail on the cheeks.
    middle=440 if wolf else 438
    if wolf:
        rows=[0,12,43,54,60,62,65,68,73,78,88,94]
        ys=[993,871,617,482,431,400,365,330,272,220,77,12]
        head_scale=[10.,10.,11.,11.2,10.3,10.4,10.21,9.8,9.8,10.3,10.35,9.5]
        axis=x+.81
    else:
        rows=[0,12,40,51,58,64,67,70,76,82,90,95]
        ys=[991,865,566,458,421,382,338,302,255,183,86,16]
        head_scale=[10.,10.,10.,10.7,10.6,10.3,10.2,9.8,10.,10.3,10.,10.]
        axis=x+.24
    u=middle+axis*np.interp(y,rows,head_scale)
    v=np.interp(y,rows,ys)
    # The rear photograph is centred about its own axis.
    backside=z<-6
    u=np.where(backside,1118-x*9.7,u)
    v=np.where(backside,986-y*(10.89 if wolf else 10.5),v)
    around=curve(.14,.74,np.abs(nz))
    gaze=curve(52,69,z)*curve(49,60,y)*curve(18,7,abs(axis))
    bridge=curve(55,67,z)*curve(69,74,y)*curve(10,5,abs(axis))
    cheeks=curve(54,62,z)*curve(48,63,y)
    face=np.maximum(gaze,bridge)*curve(.94,.51,np.abs(nx))
    face=np.maximum(face,curve(68,75,z)*curve(8,4,abs(axis)))
    weight=np.maximum(face,cheeks*around)
    weight=np.maximum(weight,curve(39,49,z)*curve(.4,.9,nz)*curve(32,46,y))
    weight=np.maximum(weight,curve(-31,-58,z)*curve(.38,.76,-nz))
    # Avoid registering a spare set of eyes and fangs on the side of the
    # animal. Sample the fur behind the photographed eye in the blend zone.
    protect=curve(50,63,z)*curve(52,63,y)*curve(82,75,y)*curve(.98,.51,np.abs(nx))
    coat=main.copy()
    coat[:,0]-=protect*(21 if wolf else 13)*curve(70,67,z)
    # Looking down onto the long spine, use a strip of the dorsal coat.
    dorsal=curve(.37,.85,ny)*curve(57,47,z)*curve(63,76,y)
    u=lerp(u,1118+x*10,dorsal)
    v=lerp(v,155-z*2.48,dorsal)
    weight=np.maximum(weight,.73*dorsal)
    # Each photographed leg has its own foreshortening. Register the
    # lateral coat to the shin centre instead of projecting a stump of
    # the opposite leg. Rows contain cross-section centres in the photo.
    photo_rows=[494,583,670,756,822,883,921,971]
    centers=([[301,288,225,173,154,151,178,193],
        [465,438,413,381,386,413,457,461],
        [875,858,840,837,825,839,867,896],
        [1001,1017,1023,1053,1063,1097,1149,1179]] if wolf else
        [[305,295,200,163,146,144,181,187],
        [516,490,456,432,444,492,515,520],
        [917,895,893,900,890,910,957,972],
        [1024,1050,1071,1095,1115,1175,1205,1217]])
    rows=np.arange(0,58,2.)
    tail=curve(-40,-60,z)*curve(17,10,abs(x))*curve(54,37,y)
    for j,paw in enumerate(foot):
        center_z=[]
        for elev in rows:
            zone=(part==j)&(abs(y-elev)<3)
            mid=np.mean(np.percentile(z[zone],[7,93])) if np.any(zone) else paw[2]
            center_z.append(mid)
        offset=(z-np.interp(y,rows,center_z))*7.6
        py=np.interp(y,[0,6,14,28,36,48,55],[973 if j%2==0 else 942,924 if j%2==0 else 898,833,699,620,495,441])
        radius=np.interp(py,[495,585,670,828,878,926,969],[76,59,42,34,36,71,57])
        px=np.interp(py,photo_rows,centers[j])+np.clip(offset,-radius,radius)
        k=(part==j)*curve(54,36,y)*(1-tail)
        coat[:,0]=lerp(coat[:,0],px,k)
        coat[:,1]=lerp(coat[:,1],py,k)
        use=(part==j)*curve(54,32,y)*(1-tail)
        center=(266 if paw[0]<0 else 596) if j>1 else (974 if paw[0]>0 else 1264)
        toe_x=center+(x-paw[0])*(8 if j>1 else -8)
        toe_y=983-y*9.55
        u=lerp(u,toe_x,use)
        v=lerp(v,toe_y,use)
        weight=np.maximum(weight,use*around)
    u=lerp(u,1119-x*8.9,tail)
    v=lerp(v,982-(y-9.2)*10.4,tail)
    weight=np.maximum(weight,tail*.79)
    return coat,np.column_stack([u,v,np.clip(weight,0,1)])

def spinner(g,part,feet,length,main):
    x,y,z=g.vertices.T
    nx,ny,nz=g.vertex_normals.T
    # XZ gives a stable footprint when viewed from high above the battlefield.
    u=764+x*9.92
    v=np.interp(z,[-56,-47,-37,-23,-8,6,22,33,42,52], [21,75,139,252,359,417,517,585,657,737])
    # The carapace turns down towards the eyes and the chelicerae.
    jaw=curve(21,43,z)
    face_y=693+(43-y)*8+(z-44)*2
    v=lerp(v,np.clip(face_y,487,792),jaw)
    base=curve(-.09,.69,ny)*curve(24,15,z)
    base=np.maximum(base,curve(.06,.65,nz)*jaw)
    # A second band of dark, fine hairs on the underside replaces a
    # stretched duplicate of the skull marking below the abdomen.
    coat=main.copy()
    top=curve(.04,.76,ny)*curve(44,52,y)
    bottom=curve(34,17,y)*curve(16,-12,z)
    coat[:,0]=lerp(coat[:,0],608+x*2.4,bottom)
    coat[:,1]=lerp(coat[:,1],307+z*1.21,bottom)
    base=np.maximum(base,.967*top)
    base=np.maximum(base,curve(-16,-44,z)*curve(34,45,y))
    base=np.maximum(base,curve(41,46,z)*curve(15,8,abs(x)))
    base=curve(.06,.85,base)
    # Root, knee and claw in the two dorsal photos. Map along the limb
    # instead of stamping a straight projection through bent joints.
    marks=np.array([
        [[199,164],[143,72],[89,71],[62,78],[38,108],[22,142],[14,171]],
        [[196,189],[127,132],[84,152],[50,170],[28,213],[12,254],[7,291]],
        [[198,224],[129,205],[102,231],[87,255],[72,288],[61,322],[61,354]],
        [[211,217],[194,239],[185,262],[181,290],[184,313],[190,335],[199,355]]
    ],float)*1536/545
    points=g.vertices
    from scipy.ndimage import distance_transform_edt
    from PIL import Image
    from fit import RAW
    distance=distance_transform_edt(np.asarray(Image.open(RAW/'beast17-top.png'))[:,:,3]>156)
    for k in range(8):
        idx=part==k
        s=-1 if k<4 else 1
        rank=k if k<4 else 7-k
        upper=idx&(length>=38)&(length<73)
        if not upper.any():continue
        knee=points[upper][np.argmax(y[upper])]
        if rank==3:knee=np.array([s*22.,49.,37.])
        extent=np.linalg.norm(knee-feet[k])
        src=marks[rank].copy()
        if s>0:src[:,0]=1534-src[:,0]
        xsrc=np.arange(7)
        # Follow a ridge of the opaque silhouette. Exclude neighboring
        # legs and torn hairs at the contour.
        pts=[]
        for t in np.linspace(0,6,75):
            a,b=[int(np.interp(t,xsrc,j)) for j in src.T]
            x0,x1=max(0,a-35),min(1536,a+36)
            y0,y1=max(0,b-35),min(1024,b+36)
            row,col=np.mgrid[y0:y1,x0:x1]
            block=distance[y0:y1,x0:x1]-.007*((col-a)**2+(row-b)**2)
            iy,ix=np.unravel_index(block.argmax(),block.shape)
            pts.append([ix+x0,iy+y0,distance[iy+y0,ix+x0]])
        pts=np.asarray(pts)
        t=np.interp(length,[0,extent,extent+40],[74,12,0])
        a,b,d=[np.interp(t,np.arange(75),c) for c in pts.T]
        dx,dy=[np.interp(t,np.arange(75),np.gradient(c)) for c in pts.T[:2]]
        direction=nx*.68+nz*.57*s+ny*.31
        offset=direction*np.minimum(d*.8,26.)/np.maximum(1,np.hypot(dx,dy))
        p=np.stack([a+dy*offset,b-dx*offset],axis=1)
        gate=curve(16 if rank<3 else 13,23 if rank<3 else 18,abs(x))
        gate*=idx*curve(87,71,length)
        u=lerp(u,p[:,0],gate)
        v=lerp(v,p[:,1],gate)
        base=np.maximum(base,.986*gate)
    return coat,np.column_stack([u,v,np.clip(base,0,1)])

