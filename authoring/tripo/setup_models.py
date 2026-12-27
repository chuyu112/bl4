"""Optional authoring setup. It is never executed by the game."""
from pathlib import Path
import subprocess
import json
import hashlib
import sys

HERE=Path(__file__).resolve().parent
WORK=HERE.parents[1]/"checks"/"tripo"
PIN=json.loads((HERE/"weights.json").read_text())
WORK.mkdir(parents=True,exist_ok=True)
backend=WORK/"TripoSG"
if not backend.is_dir():
    if "--check" in sys.argv:raise FileNotFoundError(backend)
    subprocess.run(["git","clone",PIN["source"],str(backend)],check=True)
    subprocess.run(["git","-C",str(backend),"checkout",PIN["commit"]],check=True)
current=subprocess.check_output(["git","-C",str(backend),"rev-parse","HEAD"],text=True).strip()
if current!=PIN["commit"]:
    raise RuntimeError("Unexpected TripoSG source revision: "+current)
folder=WORK/"weights"
if "--check" not in sys.argv:
    from huggingface_hub import snapshot_download
    snapshot_download(repo_id=PIN["repo"],revision=PIN["rev"],local_dir=folder,allow_patterns=["*.json","*.safetensors"])
for name,info in PIN['weights'].items():
    file=folder/name
    if file.stat().st_size!=info['size']:raise ValueError(name+" incomplete")
    with file.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=info['sha256']:
            raise ValueError(name+" checksum mismatch")
    print("Verified",name,flush=True)
for name in ['scheduler/scheduler_config','transformer/config','vae/config','feature_extractor_dinov2/preprocessor_config','image_encoder_dinov2/config']:
    json.loads((folder/(name+'.json')).read_text())
print("Ready",current)
