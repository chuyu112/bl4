import assert from "node:assert/strict";
import { Raycaster, MeshBasicMaterial, DoubleSide } from "three";
import { District } from "../src/district.js";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { form, animate, modelScale } from "../src/armory.js";
import { puppet, v } from "../src/mesh.js";
import { Stance } from "../src/footing.js";
import { K, from } from "../src/geometry.js";
import { elevation } from "../src/space.js";
const groundMaterial = new MeshBasicMaterial({ side: DoubleSide });
const ray = new Raycaster();
ray.layers.set(1);
const rigs = [0, 1, 2, 3, 4, 14, 16, 17, 19].map((id) => {
  const actor = puppet(form(id)),
    g = actor.geometry,
    scale = modelScale(id);
  const { position, skinIndex } = g.attributes;
  const contacts = new Map();
  const seen = new Set();
  for (let i = 0; i < g.userData.bodyVertices; i++) {
    if (position.getY(i) > 2.3) continue;
    const label = g.userData.rig[skinIndex.getX(i)].name;
    if (!/^(foot|paw)/.test(label)) continue;
    const key =
      label +
      "/" +
      Math.round(position.getX(i) / 2) +
      "/" +
      Math.round(position.getZ(i) / 2);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!contacts.has(label)) contacts.set(label, []);
    contacts.get(label).push(i);
  }
  assert(contacts.size >= 2);
  actor.scale.setScalar(scale);
  return { actor, id, position, contacts };
});
let verified = 0,
  poses = 0,
  frames = [],
  corrected = [],
  steps = [];
for (let l = 0; l < 5; l++) {
  const b = new Battle({ ...newRun(l), l });
  const area = new District(b, { material: () => groundMaterial });
  const floor = area.group.children[0],
    surface = area.surface;
  const probe = v();
  const data = [
    b.cfg.spawn,
    b.cfg.camp,
    b.cfg.gate,
    ...b.cfg.goals,
    ...b.cfg.packs.slice(0, 4),
  ];
  for (const loc of data) {
    const { x, y } = b.nav.snap(from(loc));
    const z = y / K;
    ray.set(v(x, 255, z), v(0, -1, 0));
    const hit = ray.intersectObject(floor, false).find((a) => {
      const k = floor.geometry.attributes.ink.getW(a.face.a);
      return [6, 11, 13, 15, 16, 17].includes(k);
    });
    assert(hit);
    assert(Math.abs(hit.point.y - surface.height(x, z)) < 0.001);
    verified++;
    for (const { actor, id, position, contacts } of rigs) {
      const root = actor.userData.pose.root;
      const stance = new Stance(surface, actor);
      for (const fresh of [false, true]) {
        root.userData.stance = fresh ? stance : null;
        for (let i = 0; i < 5; i++) {
          const theta = i * 1.27 + 0.08,
            h = elevation(l, x, z);
          actor.position.set(x, h, z);
          if (fresh) stance.setRoot(1);
          actor.userData.heading = theta;
          animate(actor, { moving: false, walk: 0 }, id, 1.12, 1, theta, 0);
          actor.updateMatrixWorld();
          for (const list of contacts.values()) {
            let gap = Infinity;
            for (const j of list) {
              probe.fromBufferAttribute(position, j);
              actor.applyBoneTransform(j, probe);
              probe.applyMatrix4(actor.matrixWorld);
              const diff = probe.y - surface.height(probe.x, probe.z);
              gap = Math.min(gap, diff);
            }
            assert(Number.isFinite(gap));
            (fresh ? corrected : frames).push(Math.abs(gap));
          }
          poses++;
        }
      }
      if (id === l || id === 14) {
        const theta = 0.92,
          scale = actor.scale.x,
          unit = id === 14 ? 151 * scale : 136;
        root.userData.stance = stance;
        for (let i = 0; i < 60; i++) {
          const walk = (i * unit) / 60,
            s = walk * scale - 56;
          const X = x + s * Math.sin(theta),
            Z = z + s * Math.cos(theta);
          actor.position.set(X, elevation(l, X, Z), Z);
          stance.setRoot(1 / 60);
          actor.userData.gait = 1;
          actor.userData.heading = theta;
          animate(actor, { moving: true, walk }, id, i / 60, 1 / 60, theta, 0);
          actor.updateMatrixWorld();
          for (const [foot, list] of contacts) {
            const phase = (i / 60 + (foot.includes("-") ? 0.5 : 0)) % 1;
            if (phase > 0.38) continue;
            let gap = Infinity;
            for (const j of list) {
              probe.fromBufferAttribute(position, j);
              actor.applyBoneTransform(j, probe);
              probe.applyMatrix4(actor.matrixWorld);
              gap = Math.min(gap, probe.y - surface.height(probe.x, probe.z));
            }
            assert(Number.isFinite(gap));
            steps.push(Math.abs(gap));
          }
        }
        actor.userData.gait = 0;
      }
    }
  }
  area.dispose();
}
function report(values) {
  values.sort((a, b) => a - b);
  return {
    mean: values.reduce((a, b) => a + b, 0) / values.length,
    p95: values[Math.floor(values.length * 0.95)],
    peak: values.at(-1),
  };
}
const plain = report(frames),
  adjusted = report(corrected);
console.log(
  verified,
  "surface ray tests,",
  poses,
  "standing poses,",
  corrected.length,
  "foot contacts, error in centimetres",
  plain,
  adjusted,
);
console.log(steps.length, "moving contacts", report(steps));
assert(report(steps).p95 < 3.5 && report(steps).mean < 1);
assert(
  adjusted.p95 < 3 && adjusted.mean < 0.93 && adjusted.mean < plain.mean * 0.5,
);
for (const { actor } of rigs) {
  actor.geometry.dispose();
  actor.skeleton.dispose();
}
groundMaterial.dispose();
