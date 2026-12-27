import { bodyView } from "../src/body-view.js";
import { form, modelScale, animate } from "../src/armory.js";
import { puppet, v } from "../src/mesh.js";
import { depthMesh, shadowActor } from "../src/silhouette.js";
import assert from "node:assert/strict";

// Rasterize the real skinned surface and the depth index set from the sun's
// point of view. Count the changed texels after quantizing to ~1 cm per pixel.
const normal = v(-0.72, 1.07, -0.39).normalize(),
  across = v()
    .crossVectors(normal, v(0, 1, 0))
    .normalize();
const up = v().crossVectors(normal, across),
  W = 1024,
  centre = W / 2;
const raster = new Uint8Array(W * W);
function paint(idx, P, bit) {
  for (let j = 0; j < idx.length; j += 3) {
    const a = idx[j] * 2,
      b = idx[j + 1] * 2,
      c = idx[j + 2] * 2;
    const x = P[a],
      y = P[a + 1],
      u = P[b],
      v = P[b + 1],
      p = P[c],
      q = P[c + 1];
    const dx = u - x,
      dy = v - y,
      du = p - x,
      dv = q - y;
    const scale = dx * dv - dy * du;
    if (Math.abs(scale) < 1e-6) continue;
    const x1 = Math.ceil(Math.min(x, u, p)),
      x2 = Math.floor(Math.max(x, u, p));
    const y1 = Math.ceil(Math.min(y, v, q)),
      y2 = Math.floor(Math.max(y, v, q));
    if (x1 < 0 || y1 < 0 || x2 >= W || y2 >= W)
      throw Error("Out of bounds or invalid pose");
    for (let k = y1; k <= y2; k++) {
      for (let l = x1; l <= x2; l++) {
        const s = ((l - x) * dv - du * (k - y)) / scale;
        if (s < 0 || s > 1) continue;
        const t = (dx * (k - y) - dy * (l - x)) / scale;
        if (t >= 0 && t + s <= 1) raster[k * W + l] |= bit;
      }
    }
  }
}
let full = 0,
  small = 0,
  worst = 0,
  samples = 0;
for (let id = 0; id < 21; id++) {
  const original = form(id),
    actor = puppet(original),
    geom = depthMesh(original, id);
  const caster = shadowActor(actor, geom);
  assert.equal(caster.skeleton, actor.skeleton);
  assert.equal(
    caster.geometry.attributes.position,
    actor.geometry.attributes.position,
  );
  const count = original.attributes.position.count;
  const screen = new Float32Array(count * 2),
    point = v();
  for (const j of geom.index.array)
    if (j >= count) throw Error("Invalid index");
  full += original.index.count / 3;
  small += geom.index.count / 3;
  actor.scale.setScalar(modelScale(id));
  actor.position.y = -73;
  let max = 0;
  for (let k = 0; k < 6; k++) {
    const t = 0.21 * k,
      strike = [0, 0, 0.84, 0.61, 0.39, 0.18][k];
    animate(
      actor,
      {
        walk: k * 0.91,
        moving: k === 1,
        attack: strike,
        swingDuration: 1,
        cast: k % 5,
      },
      id,
      t,
      1 / 60,
      t * 5.73,
    );
    actor.updateMatrixWorld(true);
    assert(caster.bindMatrixInverse.equals(actor.bindMatrixInverse));
    const angle = k * 0.97,
      co = Math.cos(angle),
      sn = Math.sin(angle);
    const rise = Math.sin(0.42 + k * 0.161),
      flat = Math.sqrt(1 - rise * rise);
    let loX = Infinity,
      hiX = -Infinity,
      loY = Infinity,
      hiY = -Infinity;
    for (let j = 0; j < count; j++) {
      actor.getVertexPosition(j, point).applyMatrix4(actor.matrixWorld);
      const x = point.x * co - point.z * sn,
        y = (point.x * sn + point.z * co) * rise - point.y * flat;
      loX = Math.min(loX, x);
      hiX = Math.max(hiX, x);
      loY = Math.min(loY, y);
      hiY = Math.max(hiY, y);
      screen[2 * j] = point.dot(across) + centre;
      screen[2 * j + 1] = point.dot(up) + centre;
    }
    const zoom = 1.09;
    for (const [a, b, expected] of [
      [loX - 800 / zoom, 0, true],
      [hiX + 800 / zoom, 0, true],
      [0, loY - 450 / zoom, true],
      [0, hiY + 450 / zoom, true],
      [hiX + 4000, 0, false],
    ]) {
      const view = {
        cenX: a * co + (b * sn) / rise,
        cenZ: -a * sn + (b * co) / rise,
        h: 0,
        sn,
        co,
        flat,
        rise,
        zoom,
      };
      assert.equal(
        bodyView(actor, view, 80),
        expected,
        "Incorrect culling at the viewport edge",
      );
    }
    raster.fill(0);
    paint(original.index.array, screen, 1);
    paint(geom.index.array, screen, 2);
    let union = 0,
      error = 0;
    for (let j = 0; j < raster.length; j++)
      if (raster[j]) {
        union++;
        if (raster[j] !== 3) error++;
      }
    assert(union > 400);
    max = Math.max(max, error / union);
    samples++;
  }
  console.log(
    id,
    "minimum silhouette overlap",
    (100 * (1 - max)).toFixed(2) + "%",
  );
  assert(max < 0.05, "Shadow silhouette changed for " + id);
  worst = Math.max(worst, max);
  original.dispose();
  geom.dispose();
  actor.skeleton.dispose();
}
assert(small / full < 0.53);
console.log(
  samples,
  "animated shadows,",
  full,
  "to",
  small,
  "triangles. Minimum intersection over union",
  (100 * (1 - worst)).toFixed(2) + "%",
);
