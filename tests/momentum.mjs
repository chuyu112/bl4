import assert from "node:assert/strict";
import { form, animate, modelScale } from "../src/armory.js";
import { puppet, v } from "../src/mesh.js";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { K } from "../src/geometry.js";

const dt = 1 / 60;
const rad = Math.PI / 180;
const metrics = {};
let peakYaw = 0,
  peakJoint = 0,
  peakRelease = 0,
  contacts = 0;
const limbs = ["spine", "head", "arm1", "arm-1", "elbow1", "elbow-1"];
const average = (a) => a.reduce((s, x) => s + x, 0) / a.length;
for (let h = 0; h < 5; h++) {
  const data = form(h);
  const create = () => {
    const m = puppet(data);
    m.scale.setScalar(modelScale(h));
    m.userData.runtime = "combat";
    return m;
  };
  const b = new Battle(newRun(h, false, 34));
  // Measure actual world-space ankle displacement while two consecutive
  // samples of the same boot are within 1.75 cm of the planted height.
  for (const [name, facing, travel, speed = 1] of [
    ["east", 90, 90],
    ["north", 180, 180],
    ["right", 0, 90],
    ["left", 0, -90],
    ["back", 0, 180],
    ["sprint", 0, 0, 1.52],
  ]) {
    const m = create(),
      step = b.p.speed * speed * dt;
    const pins = [],
      travelled = [];
    for (let i = 0; i < 160; i++) {
      m.position.x += step * Math.sin(travel * rad);
      m.position.z += step * Math.cos(travel * rad);
      animate(
        m,
        { hero: true, moving: true, walk: i * step },
        h,
        i * dt,
        dt,
        facing * rad,
      );
      m.updateMatrixWorld(true);
      for (const side of [-1, 1]) {
        const foot = m.userData.pose["foot" + side];
        const rest =
          data.userData.rig.find((j) => j.name === foot.name).y * m.scale.y;
        const p = foot.getWorldPosition(v());
        assert(Number.isFinite(p.x + p.y + p.z));
        const index = +(side > 0);
        const down = p.y <= rest + 1.75;
        const prior = pins[index];
        if (i >= 26 && down && prior)
          travelled.push(Math.hypot(p.x - prior.x, p.z - prior.z) / step);
        pins[index] = down ? p : null;
      }
    }
    assert(travelled.length > 38, name + " contacts");
    assert(average(travelled) < 0.1, [h, name, average(travelled)]);
    (metrics[name] ??= []).push(...travelled);
    contacts += travelled.length;
    m.skeleton.dispose();
  }
  // Reverse direction while a swing is active, interrupt it with a cast,
  // and sample again with dt = 0 to check that hit-stop holds the pose.
  const m = create(),
    j = m.userData.pose;
  const prev = {};
  let yaw = 0,
    duration = 0,
    attack = 0,
    slot = 0;
  const attacks = new Map([
    [45, 0],
    [61, 2],
    [77, 3],
    [96, 4],
    [127, 0],
    [143, 1],
    [169, 0],
    [188, 2],
    [204, 3],
    [217, 4],
  ]);
  const facing = new Map([
    [46, Math.PI],
    [81, -1.15],
    [125, 0.71],
    [164, 2.86],
  ]);
  for (let frame = 0; frame < 272; frame++) {
    const moving =
      (frame > 11 && frame <= 115) || (frame >= 174 && frame <= 212);
    if (moving) m.position.z += dt * b.p.speed;
    yaw = facing.get(frame) ?? yaw;
    if (attacks.has(frame)) {
      slot = attacks.get(frame);
      attack = duration = slot ? 0.42 : Math.min(0.33, b.p.times[0]);
    } else attack = Math.max(0, attack - dt);
    const state = {
      hero: true,
      walk: m.position.z * K,
      moving,
      attack,
      swingDuration: duration,
      cast: slot,
      combo: 2,
    };
    animate(m, state, h, (frame + 1) * dt, dt, yaw);
    if (frame)
      peakYaw = Math.max(peakYaw, Math.abs(m.rotation.y - prev.yaw) / rad);
    prev.yaw = m.rotation.y;
    for (const name of limbs) {
      const q = j[name].quaternion;
      if (frame) peakJoint = Math.max(peakJoint, q.angleTo(prev[name]) / rad);
      prev[name] = q.clone();
    }
    const held = m.skeleton.bones.map((b) => [
      ...b.quaternion.toArray(),
      ...b.position.toArray(),
    ]);
    animate(m, state, h, (frame + 1) * dt, 0, yaw + 1.3);
    assert.deepEqual(
      m.skeleton.bones.map((b) => [
        ...b.quaternion.toArray(),
        ...b.position.toArray(),
      ]),
      held,
    );
  }
  m.skeleton.dispose();
  if (h === 0) {
    for (let cut = 7; cut < 67; cut++) {
      const m = create(),
        q = m.userData.pose.root.quaternion;
      let last;
      for (let i = 0; i < cut + 19; i++) {
        const u =
          i < cut
            ? { cast: 1, turns: 6, whirlTotal: 1.25, whirl: 1.25 - i * dt }
            : { cast: 0, attack: 0.42 - (i - cut) * dt, swingDuration: 0.42 };
        animate(m, u, h, i * dt, dt, 0);
        if (i >= cut)
          peakRelease = Math.max(peakRelease, q.angleTo(last) / rad);
        last = q.clone();
      }
      assert.equal(m.userData.motor.rotation, 0);
      m.skeleton.dispose();
    }
  }
  data.dispose();
}
assert(peakYaw < 19 && peakJoint < 23 && peakRelease < 35, [
  peakYaw,
  peakJoint,
  peakRelease,
]);
console.log(
  "Ankle contacts",
  contacts,
  "mean travel / stride step",
  Object.fromEntries(
    Object.entries(metrics).map(([name, s]) => [name, +average(s).toFixed(3)]),
  ),
);
console.log(
  "Peak heading, upper joint, whirl exit (degrees/frame)",
  ...[peakYaw, peakJoint, peakRelease].map((n) => +n.toFixed(3)),
);
