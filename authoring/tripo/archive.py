"""Archive the exact dense PLY inputs used for the 21 fitted characters."""
import argparse
import hashlib
import json
import re
import tempfile
import zipfile
from pathlib import Path

BASE = Path(__file__).resolve().parent
ROOT = BASE.parents[1]
LABEL = '烬誓-Tripo原始网格'
SHAPES = ROOT / "checks/tripo/shapes"
CAPTION = """烬誓 · 永夜之门 3.2.0
此包收录 TripoSG 推理、等值面提取所得的 30 个原始三维网格。
hero0 至 hero4 是可操作角色，hero5 至 hero9 是首领，hero10 至 hero20 是其他敌人。
head0 至 head4 是五位英雄单独生成的头部高密度网格。head8 和 head9 是第四、五章首领的独立头部，wing8 和 wing9 分别是羽翼和翼膜。编号从 0 起算。
PLY 保留生成坐标、原始比例和细小的离散面片，未做自动清理、蒙皮、贴图及动作绑定。
可以在 Blender 中导入 PLY。要直接使用有材质和动作的角色，请打开「烬誓-角色模型」包内的 GLB。
还原制作环境时，把 shapes 内的 PLY 放到游戏源码的 checks/tripo/shapes 目录。
各项摘要见 manifest.json。提示词和对应的原画在源码 raw/tripo 目录。
"""

def digest(fileobj):
    h = hashlib.sha256()
    while True:
        chunk = fileobj.read(2**20)
        if not chunk:
            break
        h.update(chunk)
    return h.hexdigest()

def inspect():
    meshes = []
    for idx in range(21):
        src = json.loads((BASE / "surfaces" / f"{idx}.json").read_text())
        assert src["source"] == "TripoSG"
        pieces=['body']
        if 'head' in src:pieces.append('head')
        if idx in (8,9):
            src['wing']=json.loads((ROOT/'src/plumes.json').read_text())[str(idx)]
            pieces.append('wing')
        for key in pieces:
            part = src[key] if key != "body" else src
            filename = part["name"] if key != "body" else src["raw"]
            tag = key if key != "body" else "hero"
            assert re.fullmatch(rf"{tag}{idx}-[0-9-]+-r[0-9]+[.]ply", filename)
            path = SHAPES / filename
            with path.open('rb') as fp:
                header = fp.read(8192).split(b'end_header')[0]
                assert header.startswith(b'ply')
                faces = int(re.search(rb'element face (\d+)', header)[1])
                vertices = int(re.search(rb'element vertex (\d+)', header)[1])
                if key == 'body':
                    assert faces == src["rawTriangles"]
                fp.seek(0)
                sha = digest(fp)
            if sha != part["sha256"]:
                raise ValueError(f"Mismatched PLY for {filename}")
            meshes.append(dict(id=idx, title=src['name'], part=key, file=filename, sha256=sha, faces=faces, vertices=vertices, bytes=path.stat().st_size))
    assert len(set(m['sha256'] for m in meshes)) == 30
    return meshes

def verify(path, meshes):
    with zipfile.ZipFile(path) as z:
        meta = json.loads(z.read(LABEL+'/manifest.json'))
        assert meta['meshes'] == meshes
        assert len(z.namelist()) == 30 + 4
        for record in meshes:
            with z.open(LABEL+'/shapes/'+record['file']) as fp:
                if digest(fp) != record['sha256']:
                    raise ValueError(record['file'])
    print(len(meshes), 'verified surfaces,', sum(a['faces'] for a in meshes), 'triangles,', path.stat().st_size, 'compressed bytes')

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    items = inspect()
    out = ROOT/'dist'/(LABEL+'.zip')
    out.parent.mkdir(exist_ok=True)
    if args.check:
        verify(out, items)
    else:
        meta = dict(model='TripoSG', meshes=items)
        with tempfile.TemporaryDirectory(dir=out.parent) as stage:
            draft = Path(stage)/out.name
            with zipfile.ZipFile(draft,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
                z.writestr(LABEL+'/说明.txt',CAPTION)
                z.writestr(LABEL+'/manifest.json',json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
                for item in ('weights.json','TRIPO-LICENSE.md'):
                    z.write(BASE/item,LABEL+'/'+item)
                for m in items:
                    z.write(SHAPES/m['file'],LABEL+'/shapes/'+m['file'])
            verify(draft, items)
            draft.replace(out)
