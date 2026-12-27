import { validateBytes } from "gltf-validator";
import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import { join } from "node:path";
for (const dir of process.argv.includes("--all")
  ? ["dist/烬誓-Tripo角色", "dist/烬誓-Tripo敌人"]
  : ["dist/烬誓-Tripo角色"]) {
  const enemies = dir.endsWith("敌人");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".glb"))
    .sort();
  if (!process.argv.includes("--partial"))
    assert.equal(files.length, enemies ? 16 : 5);
  for (const filename of files) {
    const id = Number(filename.slice(0, 2)) - 1;
    const bytes = readFileSync(join(dir, filename));
    const result = await validateBytes(bytes, { uri: filename, maxIssues: 18 });
    console.log(
      filename,
      result.issues.numErrors,
      "errors,",
      result.issues.numWarnings,
      "warnings",
      result.info.animationCount,
      "actions",
    );
    if (result.issues.numErrors + result.issues.numWarnings)
      console.log(result.issues.messages.slice(0, 6));
    assert.equal(result.issues.numErrors, 0);
    assert.equal(result.issues.numWarnings, 0);
    const json = JSON.parse(
      bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
    );
    assert.equal(
      json.skins[0].joints.length,
      [8, 9, 18].includes(id)
        ? 23
        : id === 3
          ? 35
          : id === 1 || id === 4
            ? 33
            : id === 14
              ? 20
              : [16, 19].includes(id)
                ? 18
                : 19,
    );
    assert.equal(
      json.animations.length,
      enemies ? 6 : [17, 15, 16, 15, 15][id],
    );
    assert(json.images.length >= 2);
    assert(json.images.every((i) => i.bufferView != null && !i.uri));
    assert.equal(json.buffers.length, 1);
    assert.equal(json.buffers[0].uri, undefined);
    const names = json.animations.map((a) => a.name);
    for (const key of enemies
      ? ["Idle", "Run", "Hit", "Fall", "Attack", "Stagger"]
      : [
          "Idle",
          "Formation",
          "Approach",
          "StrafeLeft",
          "StrafeRight",
          "Backpedal",
          ...(id === 0
            ? ["Backhand", "Finisher"]
            : id === 2
              ? ["LeftCut"]
              : []),
          "Run",
          "Evade",
          "Hit",
          "Fall",
          "J_",
          "Q_",
          "E_",
          "R_",
          "F_",
        ])
      assert(
        names.some((x) => x.includes("_" + key)),
        key,
      );
    for (const a of json.animations) {
      const timing = json.accessors[a.samplers[0].input];
      assert(
        timing.count - 1 >= timing.max[0] * 60 - 1e-4,
        a.name + " sampling",
      );
    }
    // A looping clip must meet its first frame on all bones.
    const binOffset = 28 + bytes.readUInt32LE(12);
    if (!enemies) {
      const walk = json.animations.find((a) => a.name.endsWith("_Approach"));
      const path = walk.channels.find(
        (c) => c.target.path === "translation" && c.target.node === 1,
      );
      const accessor = json.accessors[walk.samplers[path.sampler].output];
      const view = json.bufferViews[accessor.bufferView];
      const base =
        binOffset + (view.byteOffset || 0) + (accessor.byteOffset || 0);
      const dz =
        bytes.readFloatLE(base + 12 * (accessor.count - 1) + 8) -
        bytes.readFloatLE(base + 8);
      assert(dz > 0.41 && dz < 0.52, filename + " root shift " + dz);
    }
    for (const clip of json.animations.filter((a) =>
      /_(Idle|Formation|Run|StrafeLeft|StrafeRight|Backpedal)$/.test(a.name),
    )) {
      for (const { output } of clip.samplers) {
        const a = json.accessors[output],
          view = json.bufferViews[a.bufferView];
        assert.equal(a.componentType, 5126);
        const offset = binOffset + (view.byteOffset || 0) + (a.byteOffset || 0);
        const stride = a.type === "VEC4" ? 4 : 3;
        const first = Array.from({ length: stride }, (_, i) =>
          bytes.readFloatLE(offset + i * 4),
        );
        const last = first.map((_, i) =>
          bytes.readFloatLE(offset + ((a.count - 1) * stride + i) * 4),
        );
        const signed =
          stride === 4 && first.reduce((v, x, i) => v + x * last[i], 0) < 0
            ? -1
            : 1;
        assert(
          first.every((v, i) => Math.abs(v - signed * last[i]) < 0.00001),
          filename + " " + clip.name + " loop",
        );
      }
    }
    assert(json.meshes[0].extras.surface.startsWith("hero"));
    if ([8, 9, 18].includes(id)) {
      assert.equal(json.materials.length, 4);
      assert(json.meshes[0].extras.wing.name.startsWith("wing"));
    }
    if (!enemies || id === 8 || id === 9)
      assert(json.meshes[0].extras.head?.name.startsWith("head"));
    for (const a of json.animations)
      assert.equal(
        a.channels.length,
        json.skins[0].joints.length + (id === 14 ? 2 : 1),
      );
  }
}
