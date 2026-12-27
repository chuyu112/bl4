import { strict as assert } from "node:assert";
import * as T from "three";
import { Battle } from "../src/battle.js";
import { newChallenge } from "../src/rush.js";
import { K, TAU, at } from "../src/geometry.js";
import { inWarning } from "../src/tactics.js";
import { Sorcery } from "../src/sorcery.js";

const fx = new Sorcery(new T.Scene()),
  group = fx.fields;
const surface = {
  height(x, z) {
    return 4.24 * Math.sin(x * 0.023) + 2.47 * Math.sin(z * 0.049);
  },
};
function draw(b) {
  fx.aether.begin(b.t);
  fx.ice.begin();
  fx.cinders.begin(b.t);
  group.draw(b, surface, fx);
  fx.aether.end();
  fx.ice.end();
  fx.cinders.end();
  return group.pool.filter(
    (layer) => layer.mesh.visible && layer.mesh.geometry.drawRange.count > 0,
  );
}
let points = 0,
  vertices = 0;
const b = new Battle(newChallenge(0, false, 0));
const e = b.boss;
const warnings = [
  ["line", { width: 87 }],
  ["line", { width: 16 }],
  ["fan", { arc: 4.1 }],
  ["fan", { arc: 1.14 }],
  ["circle", {}],
  ["circle", { inside: 206 }],
];
for (const [shape, extras] of warnings)
  for (let turn = 0; turn < 5; turn++) {
    b.warn = [];
    b.danger(e, 341, 1.1, 23, "impact", e, {
      shape,
      ...extras,
      a: (turn * TAU) / 5,
    });
    const w = b.warn[0];
    w.t = 0.63;
    const [layer] = draw(b),
      { u, mesh } = layer;
    assert.equal(u.phase.value.x, 1 - w.t / w.delay);
    assert(mesh.material.depthTest && !mesh.material.depthWrite);
    const { position, uv } = mesh.geometry.attributes;
    const count = mesh.geometry.drawRange.count;
    const indices = new Set(mesh.geometry.index.array.subarray(0, count));
    const version = position.version;
    w.t = 0.16;
    draw(b);
    assert.equal(position.version, version);
    assert.equal(u.phase.value.x, 1 - w.t / w.delay);
    for (const index of indices) {
      const x = position.getX(index),
        z = position.getZ(index);
      const a = w.a,
        X = uv.getX(index),
        Y = uv.getY(index);
      assert(Math.abs(x - (w.x + X * Math.cos(a) - Y * Math.sin(a))) < 0.001);
      assert(
        Math.abs(z - (w.y / K + X * Math.sin(a) + Y * Math.cos(a))) < 0.001,
      );
      assert(
        Math.abs(position.getY(index) - surface.height(x, z) - 3.35) < 0.001,
      );
      vertices++;
    }
    const d = u.dimensions.value,
      cut = u.cut.value;
    for (let i = 0; i < 59; i++)
      for (let j = 0; j < 73; j++) {
        const t = (TAU * (i + 0.371)) / 59,
          r = j * 5.13 + 0.19;
        const X = r * Math.cos(t - w.a),
          Y = r * Math.sin(t - w.a);
        const visible =
          d.w > 0
            ? r < d.x &&
              r >= d.z &&
              (cut.w > 0 || cut.x * X >= cut.y * Math.abs(Y))
            : X >= cut.z && X <= d.x && Math.abs(Y) <= d.y;
        assert.equal(inWarning(w, at(w, r, t)), visible);
        points++;
      }
    e.stagger = 0.16;
    assert(!draw(b).length);
    assert(!group.flare);
    e.stagger = 0;
    assert(draw(b).length === 1);
    b.warn.length = 0;
    assert(!draw(b).length);
  }
const ice = new Battle(newChallenge(0, false, 1));
ice.bossAction(ice.boss);
assert.equal(draw(ice).length, 8);
assert(ice.warn.every((w) => w.source === ice.boss && w.spell === "冰墙裂谷"));
assert(fx.ice.mesh.count > 0);
const pool = group.pool.length;
ice.boss.stagger = 1;
assert.equal(draw(ice).length, 0);
ice.resolveWarnings(1 / 60);
assert(!ice.warn.length);
assert(!fx.ice.mesh.visible);
b.bossAction(b.boss);
assert.equal(draw(b).length, 1);
assert(fx.cinders.g.instanceCount > 0);
b.resolveWarnings(1);
assert(!b.warn.length);
assert(draw(b).length === 1);
assert(group.pool[0].u.phase.value.z > 0);
b.fx.length = 0;
assert(!draw(b).length);
assert.equal(group.pool.length, pool);
assert(!fx.cinders.mesh.visible && !fx.ice.mesh.visible);
console.log(
  points,
  "collision/field matches,",
  vertices,
  "terrain vertices. Cached meshes, aftershocks, interruption and recycling passed.",
);
