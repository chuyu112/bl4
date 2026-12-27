import { GroundMarks } from "../src/ground-marks.js";
import assert from "node:assert/strict";
import * as T from "three";
import { District } from "../src/district.js";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { from, K } from "../src/geometry.js";
import { lens } from "../src/space.js";

// Use a separate camera and all source positions to flag any triangle
// intersecting a viewport that has been left out of the submitted stream.
const camera = new T.OrthographicCamera(-800, 800, 450, -450, 1, 5800);
const material = new T.MeshBasicMaterial();
let views = 0,
  full = 0,
  drawn = 0;
for (let level = 0; level < 5; level++) {
  const b = new Battle({ ...newRun(level), l: level });
  const area = new District(b, { material: () => material });
  const geo = area.paving.geo,
    index = geo.index,
    p = geo.attributes.position.array;
  const scene = new T.Scene(),
    marks = new GroundMarks(scene),
    actor = new T.Object3D();
  actor.scale.setScalar(0.84);
  const entities = new Map([[b.p, actor]]);
  assert(marks.mesh.material.depthTest && !marks.mesh.material.depthWrite);
  assert.equal(marks.mesh.layers.mask, 2);
  const original = area.surface.order;
  assert.notEqual(original, index.array);
  const positions = new Float32Array((2 * p.length) / 3);
  const centre = new T.Vector3();
  const seen = new Uint8Array(positions.length / 2);
  for (const location of [
    b.cfg.spawn,
    b.cfg.camp,
    b.cfg.gate,
    b.cfg.goals[0],
  ]) {
    b.view = from(location);
    actor.position.set(b.view.x, 0, b.view.y / K);
    marks.update(b, entities, area.surface);
    assert(marks.mesh.visible && marks.geometry.drawRange.count > 0);
    const foot = marks.geometry.attributes.position;
    for (let i = 0; i <= marks.geometry.drawRange.count / 3 + 1; i++) {
      const gap =
        foot.getY(i) - area.surface.height(foot.getX(i), foot.getZ(i));
      assert(gap > 0.5 && gap < 18, "Invalid ground projection: " + gap);
    }
    marks.update(b, new Map(), area.surface);
    assert(!marks.mesh.visible);
    for (let k = 0; k < 8; k++) {
      const view = lens(
        b,
        {},
        k * 0.991,
        [-0.43, 0.06, 0.49][k % 3],
        [0.68, 1, 1.86, 3.15][(k + 1) % 4],
      );
      const { cenX, cenZ, h, rise, co, sn, flat, zoom } = view;
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      centre.set(cenX, h, cenZ);
      camera.position
        .set(sn * flat, rise, co * flat)
        .multiplyScalar(2570)
        .add(centre);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      const mat = new T.Matrix4().multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ).elements;
      area.paving.update(view, 80);
      const count = geo.drawRange.count,
        version = index.version;
      area.paving.update(view, 80);
      assert.equal(version, index.version);
      seen.fill(0);
      for (let j = 0; j < count; j++) seen[index.array[j]] = 1;
      for (let j = 0; j < p.length / 3; j++) {
        const x = p[j * 3],
          y = p[j * 3 + 1],
          z = p[j * 3 + 2];
        positions[2 * j] = x * mat[0] + y * mat[4] + z * mat[8] + mat[12];
        positions[2 * j + 1] = x * mat[1] + y * mat[5] + z * mat[9] + mat[13];
      }
      for (let i = 0; i < original.length; i += 3) {
        const a = original[i] * 2,
          b = original[i + 1] * 2,
          c = original[i + 2] * 2;
        if (seen[a / 2] && seen[b / 2] && seen[c / 2]) continue;
        if (
          Math.min(positions[a], positions[b], positions[c]) > 1 ||
          Math.max(positions[a], positions[b], positions[c]) < -1 ||
          Math.min(positions[a + 1], positions[b + 1], positions[c + 1]) > 1 ||
          Math.max(positions[a + 1], positions[b + 1], positions[c + 1]) < -1
        )
          continue;
        assert.fail("Visible paving triangle missing " + i);
      }
      views++;
      drawn += count;
      full += original.length;
    }
  }
  marks.mesh.material.dispose();
  marks.geometry.dispose();
  area.dispose();
}
material.dispose();
assert(drawn < full * 0.3);
console.log(
  views,
  "camera positions, including low angle and zoom. Retained",
  ((100 * drawn) / full).toFixed(2) +
    "% of the original geometry on average. No visible ground omitted.",
);
