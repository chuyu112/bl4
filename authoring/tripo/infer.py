"""Local original TripoSG inference with a memory-bounded, cached SDF sampler.
Uses the official pretrained VAST-AI/TripoSG transformer, VAE and DINO encoder.
Run via the Python venv described in the accompanying model notes.
"""
import argparse
import gc
import hashlib
import json
import os
from pathlib import Path
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "checks" / "tripo"
MODEL = WORK / "weights"
OUT = WORK / "shapes"
RAW = ROOT / "raw" / "tripo"
OUT.mkdir(exist_ok=True, parents=True)
sys.path.insert(0, str(WORK / "TripoSG"))
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
os.environ["HF_HUB_OFFLINE"] = "1"

import numpy as np
from references import source, read_view
import torch
from safetensors.torch import save_file, load_file
from safetensors import safe_open
from transformers import BitImageProcessor, Dinov2Model
from triposg.models.transformers import TripoSGDiTModel
from triposg.models.autoencoders import TripoSGVAEModel
from triposg.schedulers.scheduling_rectified_flow import RectifiedFlowScheduler
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
import trimesh

parser = argparse.ArgumentParser()
parser.add_argument("ids", nargs="+", type=int)
parser.add_argument("--seed", type=int, default=42)
parser.add_argument("--steps", type=int, default=50)
parser.add_argument("--guidance", type=float, default=7.)
parser.add_argument("--resolution", type=int, default=512)
parser.add_argument("--chunk", type=int, default=4096)
parser.add_argument("--tokens", type=int, default=2048)
parser.add_argument("--encode-size", type=int, default=224)
parser.add_argument("--latent-only", action="store_true")
parser.add_argument("--device", default="mps")
parser.add_argument("--suffix", default="")
parser.add_argument("--heads", action="store_true",help="Use the left orthographic portrait from the separate turnaround")
parser.add_argument("--wings", action="store_true",help="Use the detached wing study")
args = parser.parse_args()
if args.heads and args.wings:parser.error("use only one view per prediction")
view = "wing" if args.wings else "head" if args.heads else "front"
device = torch.device(args.device)
dtype = torch.float16 if device.type != "cpu" else torch.float32
torch.set_num_threads(min(os.cpu_count(), 6))
start = time.time()

def log(*values):
    print(time.strftime("%H:%M:%S"), round(time.time()-start,1), *values, flush=True)

def free():
    gc.collect()
    if device.type == 'mps':
        torch.mps.synchronize()
        torch.mps.empty_cache()

def stem(i):
    return ("hero" if view=="front" else view)+f"{i}-{args.seed}-{args.steps}-{args.guidance:g}-{args.tokens}-{args.encode_size}{args.suffix}"

def code(i):
    return OUT / (stem(i)+".safetensors")

def mesh_path(i):
    return OUT / (stem(i)+f"-r{args.resolution}.ply")

def source_path(i):
    return source(i,view)

def load_input(i):
    # Standard model normalization. The input references already have an alpha
    # channel so no background-removal service or auxiliary model is needed.
    data=read_view(i,view)
    assert data.shape[-1]==4
    ys,xs=np.nonzero(data[:,:,3]>127)
    data=data[ys.min():ys.max()+1,xs.min():xs.max()+1].astype(np.float32)
    h,w=data.shape[:2]
    side=int(max(h,w)*1.2)
    t=(side-h)//2
    l=(side-w)//2
    alpha=data[:,:,3:4]/255.
    sample=np.full((side,side,3),255,np.uint8)
    sample[t:t+h,l:l+w]=np.clip(data[:,:,:3]*alpha+255*(1-alpha),0,255).astype(np.uint8)
    return sample

def load_model(cls,name,override=None):
    log("load",name)
    return cls.from_pretrained(str(MODEL/name),local_files_only=True,torch_dtype=override or dtype,low_cpu_mem_usage=True).eval().to(device,override or dtype)

@torch.inference_mode()
def condition(todo):
    encoder=load_model(Dinov2Model,'image_encoder_dinov2',torch.float32)
    processor=BitImageProcessor.from_pretrained(str(MODEL/'feature_extractor_dinov2'),local_files_only=True)
    cond={}
    for i in todo:
        n=args.encode_size
        pixels=processor(load_input(i),size={"shortest_edge":round(n*8/7)},crop_size={"height":n,"width":n},return_tensors='pt').pixel_values.to(device)
        emb=encoder(pixels).last_hidden_state.cpu()
        assert torch.isfinite(emb).all()
        cond[i]=torch.cat((torch.zeros_like(emb),emb)).to(dtype)
        log("DINOv2",i,tuple(cond[i].shape))
    return cond

@torch.inference_mode()
def denoise(cond):
    if not cond:return
    model=load_model(TripoSGDiTModel,'transformer')
    sched=RectifiedFlowScheduler.from_pretrained(str(MODEL/'scheduler'),local_files_only=True)
    for i,embedding in cond.items():
        g=torch.Generator('cpu').manual_seed(args.seed)
        sched.set_timesteps(args.steps,device=device)
        z=torch.randn((1,args.tokens,model.config.in_channels),generator=g,dtype=torch.float32).to(device,dtype)
        emb=embedding.to(device)
        for j,t in enumerate(sched.timesteps):
            pred=model(torch.cat((z,z)), t.expand(2),encoder_hidden_states=emb,return_dict=False)[0]
            neutral,ref=pred.chunk(2)
            dz=neutral+args.guidance*(ref-neutral)
            z=sched.step(dz,t,z,return_dict=False)[0].to(dtype)
            if j==0 or (j+1)%5==0 or j==args.steps-1:
                peak=z.abs().max().item()
                log('TripoSG',i,'step',j+1,'/',args.steps,'peak',round(peak,3))
                assert np.isfinite(peak)
        tmp=code(i).with_suffix('.tmp')
        save_file({'sample':z.cpu().contiguous()},str(tmp),metadata={'source':hashlib.sha256(source_path(i).read_bytes()).hexdigest()})
        tmp.replace(code(i))

@torch.inference_mode()
def extract(vae,i):
    z=vae.post_quant(load_file(str(code(i)))['sample'].to(device,dtype))
    cache=None
    def predict(coords,n):
        nonlocal cache
        size=args.chunk
        result=np.empty(len(coords),dtype=np.float32)
        for off in range(0,len(coords),size):
            c=coords[off:off+size]
            # Keep attention shapes constant to limit Metal pipeline recompiles.
            xyz=np.zeros((size,3),dtype=np.float32)
            xyz[:len(c)]=(c*(2./n)-1.)*1.005
            q=vae.embedder(torch.from_numpy(xyz).to(device,dtype)[None])
            y,cache=vae.decoder(z,q,cache)
            result[off:off+len(c)]=y.view(-1)[:len(c)].float().cpu().numpy()
            if off%(size*60)==0:log("evaluate",i,n,off,"/",len(coords))
        assert np.isfinite(result).all()
        return result
    n=args.resolution
    while n>75:
        assert n%2==0
        n//=2
    initial=np.indices((n+1,)*3).reshape(3,-1).T
    sdf=predict(initial,n).reshape((n+1,)*3)
    while n<args.resolution:
        # Restrict exact high resolution queries to both sides of each sign
        # transition. Never evaluate an entire 512 cubed grid on the device.
        inside=sdf>0
        band=ndi.maximum_filter(inside,size=3) ^ ndi.minimum_filter(inside,size=3)
        expanded=np.zeros((2*n+1,)*3,dtype=bool)
        expanded[::2,::2,::2]=band
        expanded=ndi.maximum_filter(expanded,size=3)
        expanded[::2,::2,::2]=False
        coords=np.argwhere(expanded).astype(np.int32)
        del expanded,inside,band
        if len(coords)==0:raise RuntimeError('No zero crossing')
        new_sdf=ndi.zoom(sdf,[(2*n+1)/(n+1)]*3,order=0,prefilter=False)
        n*=2
        new_sdf[tuple(coords.T)]=predict(coords,n)
        sdf=new_sdf
        del new_sdf,coords
        log('TripoSG field',i,n,float(sdf.min()),float(sdf.max()))
    v,f,_,_=marching_cubes(sdf,level=0,allow_degenerate=False)
    mesh=trimesh.Trimesh(v*(2.01/n)-1.005,np.ascontiguousarray(f),process=True)
    if mesh.volume<0:mesh.invert()
    log("export",i,len(mesh.vertices),len(mesh.faces),mesh.bounds.tolist())
    tmp=mesh_path(i).with_suffix('.partial')
    mesh.export(tmp,file_type='ply')
    tmp.replace(mesh_path(i))

if __name__=="__main__":
    log('versions',torch.__version__,device,dtype)
    for i in args.ids:
        if code(i).is_file():
            with safe_open(str(code(i)),framework="pt") as f:
                digest=hashlib.sha256(source_path(i).read_bytes()).hexdigest()
                if f.metadata().get('source')!=digest:
                    raise RuntimeError('Reference changed: use --suffix to create a new version')
    pending=[i for i in args.ids if not code(i).exists()]
    if pending:
        inputs=condition(pending)
        free()
        denoise(inputs)
        free()
    rest=[i for i in args.ids if not mesh_path(i).exists()]
    if rest and not args.latent_only:
        vae=load_model(TripoSGVAEModel,'vae')
        for i in rest:
            extract(vae,i)
            free()
    log('completed',args.ids)

