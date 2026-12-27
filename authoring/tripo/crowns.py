"""Higher-density head regions for the larger enemy characters.

Project two supplemental observations onto the full-height neural surface.
The neck and large headdresses stay continuous with the original mesh.
"""
import hashlib
import json
from pathlib import Path
import numpy as np
from fit import curve,lerp,smooth_vertices

ROOT=Path(__file__).resolve().parents[2]
def register(g,maps,i,cfg):
    p=ROOT/'raw/tripo'/f'{i}-head.png'
    cal=json.loads((ROOT/'authoring/tripo/crowns.json').read_text())[str(i)]
    x,y=maps[:,0],maps[:,1]
    z=g.vertices[:,2]
    dx=x-cal['cx']
    anchors=np.array(cal['y'])
    X=cal['mid']+dx*np.interp(y,anchors[:,0],anchors[:,2])
    Y=np.interp(y,anchors[:,0],anchors[:,1])
    sideY=np.interp(y,anchors[:,0],anchors[:,3])
    rows=np.array(cal['width'])
    radius=np.interp(y,rows[:,0],rows[:,1])
    # Depth from the real mesh. The profile camera looks to the left.
    face=(y>cal['eye']-27)&(y<cal['eye']+29)&(abs(dx)<radius*1.15)
    far,near=np.percentile(z[face],[1,99])
    position=(z-far)/(near-far)
    Z=cal['side'][1]-(cal['side'][1]-cal['side'][0])*position
    cut=cal["falloff"]
    band=curve(cut[1],cut[0],y)*curve(radius+9,radius-9,abs(dx))
    nz=smooth_vertices(g,g.vertex_normals[:,2].copy(),6)
    f=curve(.43,.86,position*.68+nz*.32)
    f=np.maximum(f,curve(.55,.77,position)*curve(1.03,.63,abs(dx)/radius))
    coverage=band*curve(.025,.294,position)*curve(-.66,-.1,nz)
    if i in (5,6,7,9):
        # At the narrow rim of the helm or crown the central face-depth
        # interval can extend beyond the metal. Keep the side camera there.
        high=curve(cal['eye']-8,cal['eye']-33,y)
        coverage=np.maximum(coverage,band*high*curve(-.31,.16,position)*curve(-.9,-.18,nz))
    if i in (7,9):
        horns=curve(cal['eye']+15,cal['eye']-22,y)*curve(36,79,abs(dx))
        coverage=lerp(coverage,band*maps[:,4],horns)
        f=lerp(f,1,horns)
    if i==6:
        f=lerp(f,1,curve(135,226,y))
    if i==7:
        # Retain the green fire in the eye sockets from the front view.
        d=np.sqrt(((np.abs(dx)-21.)/8.)**2+((y-109.)/5.6)**2)
        coverage*=1-curve(1.36,.51,d)*curve(.59,.79,position)
    coverage=np.clip(coverage,0,1)
    f=np.clip(f,0,1)
    print("Crown",i,"depth",round(far,2),round(near,2),"coverage",round(float(coverage.sum())),flush=True)
    packed=np.column_stack([X,Y,Z,sideY,coverage*f,coverage*(1-f)])
    return packed,dict(kind='dual-camera',file=p.name,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),seam=cal['seam'])

