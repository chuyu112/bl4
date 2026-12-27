import assert from "node:assert/strict";
import { Scene } from "three";
import { form, animate, modelScale } from "../src/armory.js";
import { puppet } from "../src/mesh.js";
import { Sorcery } from "../src/sorcery.js";
import { Battle } from "../src/battle.js";
import { newChallenge } from "../src/rush.js";
import { K } from "../src/geometry.js";
const fx = new Sorcery(new Scene());
const types = new Set();
const peaks = { ice: 0, cinders: 0, arcs: 0, mist: 0 };
let casts = 0,
  most = 0;
for (let h = 0; h < 5; h++) {
  const geometry = form(h);
  for (let slot = 0; slot < 5; slot++) {
    const actor = puppet(geometry),
      b = new Battle(newChallenge(h, false, 0));
    const p = b.p,
      dt = 1 / 60;
    actor.scale.setScalar(modelScale(h));
    p.x = b.boss.x;
    p.y = b.boss.y + 82;
    assert(b.cast(slot, b.boss));
    let ribbon = false,
      moved = false;
    let previous;
    let angularDistance = 0,
      previousAngle = 0,
      whirlSeen = 0;
    function validateStreams() {
      for (const [name, stream] of Object.entries({
        arcs: fx.aether.arcs,
        mist: fx.aether.mist,
        cinders: fx.cinders,
      })) {
        const g = stream.g,
          n = g.instanceCount;
        peaks[name] = Math.max(peaks[name], n);
        assert.equal(stream.mesh.visible, n > 0);
        for (const a of Object.values(g.attributes).filter(
          (a) => a.isInstancedBufferAttribute,
        )) {
          assert(n < a.count);
          for (let j = 0; j < n * a.itemSize; j++)
            if (!Number.isFinite(a.array[j])) throw Error([name, h, slot, j]);
        }
      }
      const ice = fx.ice.mesh;
      peaks.ice = Math.max(peaks.ice, ice.count);
      assert(ice.count < ice.instanceMatrix.count);
      assert(
        ice.instanceMatrix.array
          .subarray(0, 16 * ice.count)
          .every(Number.isFinite),
      );
      assert(
        ice.instanceColor.array
          .subarray(0, 3 * ice.count)
          .every(Number.isFinite),
      );
    }
    for (let frame = 0; frame < 108; frame++) {
      b.update(dt, { active: [] });
      for (const a of [...b.fx, ...b.zones, ...b.shots])
        types.add(a.kind || a.type);
      actor.position.set(p.x, 0, p.y / K);
      animate(actor, p, h, b.t, dt, Math.PI / 2 - p.a);
      fx.draw(b, actor, h, b.t, p.whirl || p.attack);
      validateStreams();
      if (h === 0 && slot === 1 && p.whirl > 0) {
        const y = actor.userData.pose.root.rotation.y;
        angularDistance += Math.abs(
          Math.atan2(Math.sin(y - previousAngle), Math.cos(y - previousAngle)),
        );
        previousAngle = y;
        whirlSeen++;
      }
      const wrist = actor.userData.pose.wrist1;
      if (previous && previous.angleTo(wrist.quaternion) > 0.001) moved = true;
      previous = wrist.quaternion.clone();
      ribbon ||= fx.history.length >= 2;
      assert.equal(fx.n % 3, 0);
      most = Math.max(most, fx.n);
      for (const a of [fx.pos, fx.col])
        for (let i = 0; i < 3 * fx.n; i++)
          if (!Number.isFinite(a[i])) throw Error([h, slot, frame, i]);
    }
    if (h === 0 && slot === 1) {
      assert(
        whirlSeen > 60 &&
          Math.abs(angularDistance - 2 * Math.PI * p.turns) < 0.37,
        [whirlSeen, angularDistance, p.turns],
      );
    }
    for (let step = 0; step < 13; step++) {
      fx.draw(
        null,
        actor,
        h,
        b.t + 0.1 + step * 0.055,
        0.83 * (1 - step / 13),
        slot,
      );
      validateStreams();
    }
    assert(ribbon && moved, "No movement for " + h + " / " + slot);
    fx.draw(null, actor, h, b.t + 1, 0);
    assert.equal(fx.n, 0);
    validateStreams();
    assert(
      !fx.ice.mesh.visible &&
        !fx.aether.arcs.mesh.visible &&
        !fx.aether.mist.mesh.visible,
    );
    actor.skeleton.dispose();
    casts++;
  }
  geometry.dispose();
}
for (const kind of [
  "meteor",
  "bolt",
  "spikes",
  "spark",
  "frost",
  "soul",
  "stars",
  "void",
  "storm",
  "blade",
])
  assert(types.has(kind), kind);
assert(most < fx.pos.length / 3);
for (const n of Object.values(peaks)) assert(n > 0);
console.log("Highest simultaneous instance counts", peaks);
console.log(
  casts,
  "actions, 2700 frames of rig, trail, and magic geometry. Peak",
  most,
  "vertices.",
  Array.from(types),
);
