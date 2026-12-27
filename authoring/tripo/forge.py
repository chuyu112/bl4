"""Build solid weapon parts, including sockets, open filigree and bevels.

Each cross section is an elliptical shaft, a broad metal poll or a thin
lenticular edge. Extract the zero surface of the union and retain a camera
projection on both faces. Output is a real opaque mesh with no alpha quads.
"""
import base64,json,sys
from pathlib import Path
import cv2
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification
import trimesh
ROOT=Path(__file__).resolve().parents[2]
sheets=['relics','dread','zenith']
# id, sheet, bounds, grip x/y, reach, maximum half thickness, target faces
items=[
 (1,0,32,271,161,824,84,35,19800),
 (3,0,272,702,507,922,63,83,14800),
 (4,0,704,979,853,838,88,32,17200),
 (5,1,3,349,123,950,92,28,11600),
 (6,1,350,699,522,934,85,86,12600),
 (7,1,700,1019,856,938,100,44,15500),
 (8,2,38,322,172,912,125,36,13100),
 (9,2,325,703,512,1211,129,35,12500),
 (14,2,713,998,887,735,56,25,4100),
]
def ramp(a,b,x):
    q=np.clip((x-a)/(b-a),0,1)
    return q*q*(3-2*q)
def blend(a,b,w):return a+w*(b-a)
def weapon(i,sheet,left,right,cx,cy,reach,radius,budget):
    im=cv2.imread(str(ROOT/'raw/tripo'/f'{sheets[sheet]}.png'),cv2.IMREAD_UNCHANGED)
    assert im.shape==(1536,1024,4)
    inside=im[:,left:right,3]>112
    inside=cv2.morphologyEx(inside.astype('uint8'),cv2.MORPH_CLOSE,np.ones((4,4),'uint8'),anchor=(1,1))
    # Remove any isolated sparks. A bowstring is drawn separately.
    labels,marks,stats,_=cv2.connectedComponentsWithStats(inside,8)
    largest=1+np.argmax(stats[1:,-1])
    mask=np.pad((marks==largest).astype('uint8'),5)
    if np.count_nonzero(mask)<37000:raise RuntimeError(f'Invalid profile {i}: {np.count_nonzero(mask)}')
    length=cy-(np.where(mask)[0].min()-5)
    scale=reach/length
    d=cv2.distanceTransform(mask,cv2.DIST_L2,5)-cv2.distanceTransform(1-mask,cv2.DIST_L2,5)
    d=cv2.GaussianBlur(d,(0,0),1.08)
    y,x=np.mgrid[:len(d),:d.shape[1]].astype('f4')
    y-=5;x+=left-5
    peak=cv2.dilate(d,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(59,59)))
    peak=cv2.GaussianBlur(peak,(0,0),5)
    r=np.clip(peak,2,radius)
    thickness=np.sqrt(np.maximum(.001,r*r-np.maximum(0,r-d)**2))
    rough=np.pad(cv2.cvtColor(im[:,left:right,:3],cv2.COLOR_BGR2GRAY).astype('f4')/255,5)
    incise=cv2.GaussianBlur(rough,(0,0),1.05)-cv2.GaussianBlur(rough,(0,0),9)
    steel=np.zeros_like(d)+.68
    if i==1:
        steel=blend(steel,.12,ramp(410,437,y)*ramp(1365,1340,y))
        steel=blend(steel,.78,(ramp(696,711,y)*ramp(751,735,y)+ramp(898,916,y)*ramp(962,945,y)))
        thickness*=blend(1,.78,ramp(425,470,y)*ramp(1345,1305,y))
    if i in (3,6):
        # Hammer blocks have a wide squared poll. The extended beak tapers
        # to a sharp triangular section on the opposite side of the haft.
        width=(ramp(396,482,x) if i==3 else 1)
        thick=radius*(.73+.195*np.cos((x-cx)/130))*(.51+.49*width)
        block=(.45+.55*ramp(371,430,x) if i==3 else 1)*thick*np.power(ramp(-1,13,d),.32)
        gate=ramp(370,319,y)*ramp(112,169,y)
        thickness=blend(thickness,block,gate)
        thickness*=blend(1,.78,ramp(372,459,y)*ramp(1344,1304,y))
        steel=blend(steel,.17,ramp(454,478,y)*ramp(1360,1325,y))
    if i==4:
        thickness*=blend(1,.32,ramp(285,253,y))
        thickness*=blend(1,.84,ramp(422,450,y)*ramp(1326,1300,y))
        steel=blend(steel,.25,ramp(289,310,y)*ramp(382,347,y))
    if i==5:
        blade=ramp(139,178,x)*ramp(535,453,y)
        thickness=blend(thickness,(4+7*ramp(339,230,x))*ramp(-2,9,d),blade)
        steel=blend(steel,.1,ramp(705,737,y)*ramp(1050,1009,y))
    if i in (7,14):
        steel*=.24
        thickness*=blend(1,.76,ramp(455,548,y))
    if i in (8,9):thickness*=blend(1,.43,ramp(893,742,y))
    thickness+=3.7*incise*ramp(3,15,d)
    # March on a sparse depth lattice. Preserve very thin details in XY.
    dn=1.95 if i<=4 else 2.25
    dz=2.14 if radius<55 else 3.35
    mid=int(np.ceil((radius+7)/dz))
    size=(round(d.shape[1]/dn),round(len(d)/dn))
    field=cv2.resize(d,size,interpolation=cv2.INTER_AREA)
    h=cv2.resize(thickness,size,interpolation=cv2.INTER_AREA)
    sdf=np.minimum(field[:,:,None],h[:,:,None]-np.abs((np.arange(-mid,mid+1,dtype='f4')*dz)[None,None,:]))
    coords,faces,_,_=marching_cubes(sdf,0,allow_degenerate=False)
    coords[:,0]=(coords[:,0]+.5)*len(d)/size[1]-5.5
    coords[:,1]=(coords[:,1]+.5)*d.shape[1]/size[0]+left-5.5
    coords[:,2]=(coords[:,2]-mid)*dz
    verts,faces=fast_simplification.simplify(coords.copy(),faces.copy(),target_count=budget,agg=6)
    v,u,z=verts.T
    Y=(cy-v)*scale
    if i in (1,4):Y=np.where(Y>0,Y,Y*.936)
    if i in (3,5,6):Y=np.where(Y>0,Y,Y*.856)
    X=(u-cx)*scale
    if i in (3,5,6):X*=1+.23*ramp(470,324,v)
    if i==4:X*=1+.32*ramp(400,259,v)
    mesh=trimesh.Trimesh(np.column_stack([X,Y,z*scale]),faces,process=False)
    if mesh.volume<0:mesh.invert()
    assert mesh.volume>15 and np.isfinite(mesh.vertices).all()
    q=np.rint(v+5).astype('i');r=np.rint(u-left+5).astype('i')
    meta=np.column_stack([np.rint(mesh.vertices*200),np.rint((u+.5)*24),np.rint((v+.5)*18),np.clip(steel[q,r]*255,0,255)]).astype('<i2')
    blob=meta.tobytes()+mesh.faces.astype('<u2').tobytes()
    print(i,len(meta),len(mesh.faces),np.round(mesh.extents,1),round(mesh.volume,1),mesh.is_watertight,flush=True)
    return dict(sheet=sheets[sheet],reach=reach,count=len(meta),blob=base64.b64encode(blob).decode())

if __name__=='__main__':
    dest=ROOT/'src/arsenal.json'
    result=json.loads(dest.read_text()) if dest.exists() and len(sys.argv)>1 else {}
    for item in items:
        if len(sys.argv)>1 and str(item[0]) not in sys.argv:continue
        result[str(item[0])]=weapon(*item)
    dest.write_text(json.dumps(result,separators=(',',':'))+'\n')

