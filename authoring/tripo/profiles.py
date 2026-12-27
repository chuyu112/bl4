"""Register two orthographic garment profiles in the body atlas.

Columns of each curve = reference elevation, photo ordinate, centre of
camera left sleeve, centre of opposite sleeve, half the width of the patch.
Profiles are sampled only at the outside edge, with continuous weights.
"""
from pathlib import Path
import json
import numpy as np
from fit import curve,lerp,smooth_vertices

def lateral(g,cfg,i,arm,leg,profile):
    record=json.loads(Path(__file__).with_name('profiles.json').read_text())[str(i)]
    x,y,z=g.vertices.T*1516/cfg['h']
    row=1526-y
    a=np.abs(x)
    nx=smooth_vertices(g,g.vertex_normals[:,0].copy(),7)
    oriented=np.sign(x)*nx
    outer=curve(-.08,.64,oriented)
    def sample(part):
        t,Y,L,R,w=np.array(record[part],float).T
        vertical,center,dist=[np.interp(row,t,attr) for attr in [Y,L,w]]
        center=np.where(x<0,center,np.interp(row,t,R))
        return center-np.sign(x)*dist*np.clip(profile,-1,1),vertical
    ua,va=sample('arm')
    ub,vb=sample('leg')
    sleeve=curve(.035,.82,arm)*curve(cfg['tip']+18,cfg['tip']-12,row)
    # The middle of the cuirass is occluded in a side photograph, and
    # a near arm must not be projected onto a distant hip or leg.
    rim=curve(cfg['shoulder'][0]*.6,cfg['shoulder'][0]*1.05,a)*curve(462,362,row)
    sleeve=np.maximum(sleeve,rim)
    hem=curve(record.get('thigh',735),record.get('thigh',735)+82,row)
    offset=0 if i<5 else 46
    gate=np.maximum(sleeve*curve(cfg['neck']+9-offset,cfg['neck']+73-offset,row),hem)
    if i>=5:
        # Unrolled armor scales and plates have a low outer normal on
        # horizontal steps. Preserve the photographed rivets across them.
        outer=np.maximum(outer,.94*curve(.50,.31,abs(profile)))
    weight=curve(.747,.268,np.abs(profile))*gate*(.08+.92*outer)
    # Use a smaller amount on shin edges that pick up a second, raised foot.
    mask=curve(8,64,a)*curve(1526,1502,row)
    weight*=mask*lerp(1,.53,curve(1434,1517,row))
    weight*=lerp(1,.77,curve(cfg['fist'][1]-49,cfg['tip'],row)*sleeve)
    u=np.where(sleeve>.43,ua,ub)
    v=np.where(sleeve>.43,va,vb)
    if i in (5,6,7,8,9):
        # A full plate obstructs nearby sections. A fixed depth axis across
        # those sections keeps an engraving or a rim straight as it wraps.
        sy,left,right,radius= {
            5:(-35,167,853,112), 6:(-20,199,816,120),
            7:(-14,196,831,78), 8:(-11,192,834,83), 9:(-11,214,808,116)
        }[i]
        d=(z-sy)/radius
        panel=curve(.97,.41,np.abs(d))*curve(.06,.52,oriented)
        edge=curve(cfg['neck']-58,cfg['neck']+13,row)*curve(cfg['pit']+10,cfg['pit']-91,row)
        edge*=curve(cfg['shoulder'][0]*.54,cfg['shoulder'][0]*.94,a)
        weight=np.maximum(weight,edge*panel)
        u=lerp(u, np.where(x<0,left,right)-np.sign(x)*np.clip(d,-1,1)*radius,edge)
        v=lerp(v, va, edge)
    if i==7:
        # The root tresses continue below the skull at the back. Sample
        # these from the outside of the braids, clear of the arm.
        rear=curve(-65,-117,z)*curve(51,99,a)*curve(201,138,a)
        front=curve(62,105,z)*curve(57,99,a)*curve(145,113,a)
        lock=curve(130,219,row)*curve(701,529,row)*np.maximum(rear,front)
        u=lerp(u,np.where(x<0,1,-1)*np.clip((z+54)*.756,-81,79)+np.where(x<0,180,846),lock)
        v=lerp(v,row,lock)
        weight=np.maximum(weight,lock*.94)
    return np.stack([u,v,np.clip(weight,0,.982)],axis=1)

def crests(points,normals,cfg,i,base):
    # Fixed axes on the two broad pauldrons. Let the sunburst and fur
    # strands flow across overhangs, without flattening them into bands.
    if i not in (1,3):return base
    x,y,z=points.T*1516/cfg['h']
    a=np.abs(x)
    row=1526-y
    if i==3:
        mid=-64
        edge=curve(92,163,a)*curve(188,241,row)*curve(493,419,row)
        u=np.where(x<0,183,842)-np.sign(x)*np.clip(z-mid,-99,99)*.93
        v=np.interp(row,[193,240,281,342,391,434,476],[189,222,263,322,365,418,467])
        width=curve(126,66,abs(z-mid))
    else:
        mid=-10
        edge=curve(93,163,a)*curve(195,254,row)*curve(449,375,row)
        u=np.where(x<0,174,849)-np.sign(x)*np.clip(z-mid,-86,86)*.92
        v=np.interp(row,[185,241,285,359,433],[194,253,282,358,431])
        width=curve(113,67,abs(z-mid))
    orient=normals[:,0]*np.sign(x)
    # Blending across hidden ridges uses only the absolute coordinates.
    within=curve(113 if i==1 else 145,206 if i==1 else 219,a)
    valid=np.maximum(curve(.02,.69,orient),within)
    out=base.copy()
    out[:,0]=lerp(out[:,0],u,edge)
    out[:,1]=lerp(out[:,1],v,edge)
    out[:,2]=lerp(out[:,2],np.clip(width*(.56+.46*valid),0,.987),edge)
    return out
