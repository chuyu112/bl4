"""Verify the skinned surfaces of all animations in the finished character ZIP."""
import hashlib
import json
import tempfile
import zipfile
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "dist/烬誓-角色模型.zip"
OUTPUT = ROOT / "checks/animation-playback.json"


def surface(scene, parts, time):
    scene.frame_set(int(time), subframe=float(time) - int(time))
    graph = bpy.context.evaluated_depsgraph_get()
    arrays = []
    for part in parts:
        vertices = part.evaluated_get(graph).data.vertices
        xyz = np.empty(len(vertices) * 3, dtype=np.float32)
        vertices.foreach_get("co", xyz)
        assert np.all(np.isfinite(xyz)) and np.abs(xyz).max() < 10
        arrays.append(xyz.reshape((-1, 3)))
    return np.concatenate(arrays)


def measure(path, index):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 60
    imported = bpy.ops.import_scene.gltf(
        filepath=str(path), import_pack_images=True, merge_vertices=False,
        import_shading="NORMALS", bone_heuristic="BLENDER", disable_bone_shape=True,
    )
    assert "FINISHED" in imported, path.name
    arm, = [obj for obj in scene.objects if obj.type == "ARMATURE"]
    parts = [obj for obj in scene.objects if obj.type == "MESH"]
    assert parts and all(obj.find_armature() == arm for obj in parts)
    rig = arm.animation_data
    for track in rig.nla_tracks:
        track.mute = True
    actions = list(bpy.data.actions)
    assert len(actions) == ([17,15,16,15,15][index] if index < 5 else 6), (path.name, len(actions))
    clips = []
    for action in actions:
        rig.action = action
        rig.action_slot = action.slots[0]
        first, last = action.frame_range
        assert last > first
        start = surface(scene, parts, first)
        shifts = []
        for t in np.linspace(first, last, 9)[1:]:
            delta = surface(scene, parts, t) - start
            shifts.append(float(np.linalg.norm(delta, axis=1).max()) * 1000)
        # Test deformed vertices, not just the presence of bone curves.
        label = action.name.split("_")[1]
        assert max(shifts) > 2, (path.name, action.name, "static surface")
        if label in ("Idle", "Formation", "Run", "StrafeLeft", "StrafeRight", "Backpedal"):
            assert shifts[-1] < 0.5, (path.name, action.name, "discontinuous loop")
        clips.append(dict(name=action.name, type=label,
                          max_mm=round(max(shifts), 4), end_mm=round(shifts[-1], 4)))
    print(path.name, len(clips), "actions", len(start), "skinned vertices", flush=True)
    return dict(name=path.name, glb=hashlib.sha256(path.read_bytes()).hexdigest(), acts=clips)


def verify():
    with tempfile.TemporaryDirectory(prefix="ember-play-") as temp:
        with zipfile.ZipFile(ARCHIVE) as archive:
            paths = [Path(archive.extract(entry, temp)) for entry in archive.namelist()
                     if entry.endswith(".glb")]
        assert len(paths) == 21
        paths.sort(key=lambda file: file.name)
        results = [measure(file, i) for i, file in enumerate(paths)]
    actions = [a for data in results for a in data["acts"]]
    loops = [a for a in actions if a["type"] in ("Idle", "Formation", "Run", "StrafeLeft", "StrafeRight", "Backpedal")]
    assert len(actions) == 174 and len(loops) == 62
    print(len(actions), "animations", len(loops), "loops.",
          "Weakest movement (mm)", min(a["max_mm"] for a in actions),
          "worst loop seam (mm)", max(a["end_mm"] for a in loops), flush=True)
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    verify()
