import assert from "node:assert/strict";
import { Vector3, Matrix4, Scene } from "three";
import { puppet, v } from "../src/mesh.js";
import { form, animate, modelScale } from "../src/armory.js";
import { Quiver } from "../src/quiver.js";
import { Battle } from "../src/battle.js";
import { drill } from "../src/menagerie.js";
import { K, ang } from "../src/geometry.js";
import { projectileDelay, archeryDuration } from "../src/tactics.js";
const quiver = new Quiver(new Scene()),
  m = quiver.mesh,
  mat = new Matrix4();
const archer = puppet(form(14)),
  pose = archer.userData.pose;
const actors = new Map([[0, archer]]);
const socket = (k) => pose[k].getWorldPosition(v());
const edge = (y = 0) => {
  m.getMatrixAt(0, mat);
  return new Vector3(0, y, 0).applyMatrix4(mat);
};
let frames = 0;
function step(actor, t, b, theta, rate = 120) {
  animate(archer, actor, 14, t, 1 / rate, theta, 0);
  archer.updateMatrixWorld(true);
  quiver.update(b, actors);
  assert.equal(m.visible, m.count > 0);
  assert(m.count <= 1, "Duplicate arrow on release at " + t);
  if (m.count) assert(edge().toArray().every(Number.isFinite));
  frames++;
}
for (const angle of [0, -1.13, Math.PI * 0.5]) {
  archer.userData.heading = angle;
  const full = projectileDelay / archeryDuration;
  let largest = 0,
    post = 0,
    last = null;
  for (let i = 0; i <= 180; i++) {
    const t = i / 180;
    step({ attack: 1 - t, swingDuration: 1 }, t, null, angle, 180);
    if (t > 0.236 && t < full) {
      assert.equal(m.count, 1);
      assert(socket("palm-1").distanceTo(socket("nock")) < 0.001);
      assert(edge().distanceTo(socket("nock")) < 0.001);
      largest = Math.max(largest, socket("nock").distanceTo(socket("wrist1")));
    }
    if (t > 0.704 && t < 0.998) {
      if (last)
        assert(last.distanceTo(edge()) < 3.01, "discontinuous arrow at " + t);
      last = edge();
      if (t >= full) post++;
    }
  }
  assert(largest > 61 && largest < 63 && post > 39);
  assert.equal(m.count, 0);
}
for (const fps of [30, 60, 90, 120, 144]) {
  for (const elite of [true, false]) {
    const b = new Battle(drill(0, false, 4)),
      e = b.en[0];
    e.cd = 0;
    e.elite = elite;
    const start = b.p.hp;
    const scale = modelScale(14) * (elite ? 1.2 : 1);
    archer.scale.setScalar(scale);
    archer.userData.heading = 0;
    let seen = false,
      track = false,
      damage = false,
      prev = null;
    for (let i = 0; i < fps * 3; i++) {
      b.update(1 / fps, { dir: null, active: new Set() });
      archer.position.set(e.x, 0, e.y / K);
      const theta = e.attack ? e.volleyAngle : ang(e, b.p);
      step(e, b.t, b, Math.PI / 2 - theta, fps);
      const shot = b.shots.find((s) => s.kind === "arrow");
      if (shot) {
        assert.equal(m.count, 1);
        assert.equal(shot.elite, elite);
        if (!seen) {
          assert(prev && edge().distanceTo(prev) < 470 / fps + 2);
          seen = true;
        }
        if (4 - shot.life > 0.24) {
          const tip = edge(85);
          assert(Math.hypot(tip.x - shot.x, tip.z - shot.y / K) < 0.001);
          track = true;
        }
      }
      if (b.p.hp < start) {
        assert(!m.visible && !shot);
        damage = true;
        break;
      }
      if (m.count) prev = edge();
    }
    assert(seen && track && damage);
  }
}
// The opposing caster, an arrow from the player or an inactive skeleton
// cannot leave a projectile hanging at the origin of the next scene.
quiver.update(
  {
    shots: [
      { kind: "orb", enemy: true },
      { kind: "arrow", enemy: false },
    ],
  },
  new Map(),
);
assert(!m.visible && !m.count);
console.log(
  "Archer string contact, release, flight, impact and cleanup passed",
  frames,
  "poses at 30–180 Hz.",
);
