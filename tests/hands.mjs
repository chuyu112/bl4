import assert from "node:assert/strict";
import { Matrix4, Scene } from "three";
import { form, animate } from "../src/armory.js";
import { puppet, v } from "../src/mesh.js";
import { Sorcery } from "../src/sorcery.js";
const fx = new Sorcery(new Scene());
let palms = 0,
  samples = 0,
  grips = 0,
  pins = 0,
  peak = 0;
const current = v();
for (let id = 0; id < 21; id++) {
  const g = form(id);
  const { rig, bodyVertices, digits, feet } = g.userData;
  if (feet) {
    g.dispose();
    continue;
  }
  const { skinIndex, skinWeight, position } = g.attributes;
  for (let i = 0; i < bodyVertices; i++) {
    const k = 4 * i;
    const a = rig[skinIndex.array[k]];
    if (!a.name.startsWith("palm")) continue;
    for (let j = k; j < k + 4; j++) {
      if (skinWeight.array[j] === 0) continue;
      assert(
        rig[skinIndex.array[j]] === a || skinIndex.array[j] === a.parent,
        "A remote limb can pull the glove away from the wrist on actor " +
          id +
          " at " +
          i,
      );
    }
    palms++;
  }
  if (id > 4) {
    g.dispose();
    continue;
  }
  const actor = puppet(g);
  const j = actor.userData.pose;
  assert.equal(!!digits, [1, 3, 4].includes(id));
  const props = id === 2 || id === 0 ? [1, -1] : [1];
  const fingers = (digits || []).map(({ joint, point }) => {
    const n = rig.findIndex((b) => b.name === joint);
    assert(n > 0);
    const tip = v().fromArray(point).add(rig[n]);
    let index = -1,
      d = Infinity;
    for (let i = bodyVertices; i < position.count; i++) {
      if (skinIndex.getX(i) !== n && skinIndex.getY(i) !== n) continue;
      const e = current.fromBufferAttribute(position, i).distanceTo(tip);
      if (e < d) {
        d = e;
        index = i;
      }
    }
    assert(index !== -1 && d < 0.14);
    return { index, point, joint };
  });
  const gripMesh = props.map((s) => {
    const n = rig.findIndex((b) => b.name === "wrist" + s);
    let k = 0;
    for (let i = bodyVertices; i < position.count; i++) {
      if (skinIndex.getX(i) !== n || g.attributes.ink.getW(i) !== 0.25)
        continue;
      const p = current.fromBufferAttribute(position, i).sub(rig[n]);
      if (Math.abs(p.y) < 3.74 && Math.hypot(p.x, p.z) < 3.3) k++;
    }
    assert(k > 80, "Not enough grip contact on " + id + " / " + s);
    return j["wrist" + s];
  });
  let far = 0,
    near = Infinity;
  for (let spell = 0; spell < 5; spell++) {
    for (let k = 0; k <= 54; k++) {
      const time = ((k + 55 * spell) * 0.83) / 54;
      animate(
        actor,
        {
          moving: k % 17 < 4,
          attack: 0.83 * (1 - k / 54),
          cast: spell,
          swingDuration: 0.83,
          walk: 145 * time,
        },
        id,
        time,
        1 / 65,
        0.83 * time,
      );
      actor.updateMatrixWorld(true);
      for (const bone of actor.skeleton.bones)
        assert(bone.matrixWorld.elements.every(Number.isFinite));
      for (const hand of gripMesh) {
        const palm = j[hand.name.replace("wrist", "palm")];
        assert(
          hand.getWorldPosition(v()).distanceTo(palm.getWorldPosition(v())) <
            1e-4,
        );
        grips++;
      }
      if (digits) {
        const trace = k > 4 && k < 38 && (id !== 3 || spell >= 2);
        if (trace) fx.draw(null, actor, id, time, 0.83 * (1 - k / 54), spell);
        for (const { index, point, joint } of fingers) {
          const tip = j[joint].localToWorld(v().fromArray(point));
          const posed = actor
            .applyBoneTransform(
              index,
              current.fromBufferAttribute(position, index),
            )
            .applyMatrix4(actor.matrixWorld);
          const err = tip.distanceTo(posed);
          peak = Math.max(peak, err);
          assert(err < 0.15, "Detached fingertip on " + id + " " + joint);
          samples++;
          if (joint === "middleC") {
            const distance = tip.distanceTo(j["palm-1"].getWorldPosition(v()));
            far = Math.max(far, distance);
            near = Math.min(near, distance);
          }
          if (trace) {
            const stream = fx.aether.arcs.g;
            let found = false;
            for (let n = 0; n < stream.instanceCount; n++)
              if (
                current
                  .fromBufferAttribute(stream.attributes.startPoint, n)
                  .distanceTo(tip) < 0.001
              ) {
                found = true;
                break;
              }
            assert(found, "Missing spell origin " + [id, spell, k, joint]);
            pins++;
          }
        }
      }
    }
  }
  if (digits)
    assert(far - near > 3.4, "Limited finger reach " + id + " " + (far - near));
  if (id === 2) {
    fx.draw(null, actor, id, 8, 0.47, 1);
    const blades = fx.volley.mesh;
    assert.equal(blades.count, 7);
    assert(blades.geometry.index.count > 1400 && blades.visible);
    assert.equal(blades.material, actor.material);
    for (let i = 0; i < blades.count; i++) {
      const m = new Matrix4();
      blades.getMatrixAt(i, m);
      assert(m.elements.every(Number.isFinite) && m.determinant() > 0.43);
    }
    fx.draw(null, actor, id, 9, 0);
    assert(!blades.visible && blades.count === 0);
  }
  actor.skeleton.dispose();
  g.dispose();
}
console.log("Hand binding, blade grip and fingertip animation", {
  palms,
  samples,
  grips,
  pins,
  peak,
});
