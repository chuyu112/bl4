import { strict as assert } from "node:assert";
import { form, animate } from "../src/armory.js";
import { puppet, v } from "../src/mesh.js";
import { formationMarks, formationTurn } from "../src/formation.js";
const list = formationMarks.map(([x, z, yaw], id) => {
  const model = puppet(form(id)),
    { bodyVertices, rig } = model.geometry.userData;
  const { position, skinIndex, ink } = model.geometry.attributes;
  model.position.set(x, 0, z);
  const wrists = [];
  for (const s of [-1, 1]) {
    const k = rig.findIndex((b) => b.name === "wrist" + s);
    const vertices = [];
    for (let i = bodyVertices; i < position.count; i++) {
      if (skinIndex.getX(i) !== k || ink.getW(i) !== 17) continue;
      const p = v().fromBufferAttribute(position, i).sub(rig[k]);
      vertices.push(p.x, p.y, p.z);
    }
    if (vertices.length)
      wrists.push({ hand: model.skeleton.bones[k], vertices });
  }
  return { model, id, yaw, wrists, mask: v(), closest: Infinity };
});
const angle = 0.11,
  up = Math.cos(angle),
  rise = Math.sin(angle);
const track = v();
let frames = 0;
for (let f = 0; f < 1440; f++) {
  const t = f / 15,
    spin =
      f < 720
        ? formationTurn(Math.max(0, t - 4))
        : f < 1080
          ? formationTurn((Math.PI * 0.5) / 0.184)
          : formationTurn((Math.PI * 1.5) / 0.184);
  for (const { model, id, yaw, mask } of list) {
    const h = yaw + spin;
    model.userData.heading = h;
    animate(
      model,
      { walk: 0, attack: 0, moving: false, formation: true },
      id,
      t,
      1 / 15,
      h,
    );
    model.updateMatrixWorld(true);
    for (const b of model.skeleton.bones)
      assert(b.matrixWorld.elements.every(Number.isFinite));
    model.userData.pose.head.localToWorld(mask.set(0, 11, 6.4));
    mask.y = up * mask.y - rise * mask.z;
  }
  for (const { wrists, id } of list) {
    for (const { hand, vertices } of wrists) {
      for (let i = 0; i < vertices.length; i += 6) {
        track.fromArray(vertices, i).applyMatrix4(hand.matrixWorld);
        const y = track.y * up - track.z * rise;
        if (y < 100) continue;
        for (const face of list) {
          const dx = track.x - face.mask.x,
            dy = y - face.mask.y;
          const d = dx * dx + dy * dy;
          if (d < face.closest) {
            face.closest = d;
            face.worst = [id, hand.name, t];
          }
        }
      }
    }
  }
  frames++;
}
console.log(
  frames,
  "formation views. Minimum screen distance from each face centre to a weapon, in cm",
  list.map((e) => [e.id, Math.sqrt(e.closest).toFixed(2), e.worst]),
);
for (const e of list) {
  assert(e.closest > 9 * 9, "Face occlusion " + e.id);
  e.model.geometry.dispose();
  e.model.skeleton.dispose();
}
