// These are indices into the original skinned meshes. They are only used by
// the light's depth pass on the battlefield; the colour pass and gallery use
// the fully detailed geometry.
import { MeshoptSimplifier as simplify } from "meshoptimizer";
import { form, modelScale } from "../../src/armory.js";
import fs from "node:fs";
import assert from "node:assert/strict";
await simplify.ready;
const atlas = [];
for (let id = 0; id < 21; id++) {
  const g = form(id),
    p = g.attributes.position.array,
    src = g.index.array;
  const { skinWeight: sw, skinIndex: si } = g.attributes;
  const lookup = new Map(),
    replace = new Uint32Array(p.length / 3);
  // A UV seam or a bevel split must not cut a hole in the depth mesh.
  for (let i = 0; i < replace.length; i++) {
    const k = i * 3;
    let key = p[k] + "," + p[k + 1] + "," + p[k + 2];
    for (let j = i * 4; j < i * 4 + 4; j++)
      if (sw.array[j] > 0) key += "/" + si.array[j] + "*" + sw.array[j];
    if (!lookup.has(key)) lookup.set(key, i);
    replace[i] = lookup.get(key);
  }
  const original = Uint32Array.from(src, (j) => replace[j]);
  const envelope = simplify.getScale(p, 3);
  const budget =
    (id < 5 ? 0.44 : id < 10 ? 0.59 : id === 18 ? 0.27 : 0.67) / modelScale(id);
  const target = id < 5 ? 11600 : id < 10 ? 13200 : 3300;
  const [ids, err] = simplify.simplify(
    original,
    p,
    3,
    3 * target,
    budget / envelope,
  );
  assert(err * envelope <= budget * 1.01);
  const out = new src.constructor(ids);
  console.log(
    id,
    src.length / 3,
    "to",
    out.length / 3,
    "deviation",
    (err * envelope * modelScale(id)).toFixed(3),
    "cm",
  );
  assert(out.length && out.length <= src.length);
  atlas.push({
    vertices: p.length / 3,
    indices: src.length,
    bytes: out.BYTES_PER_ELEMENT,
    blob: Buffer.from(out.buffer).toString("base64"),
  });
}
fs.writeFileSync("src/silhouettes.json", JSON.stringify(atlas) + "\n");
