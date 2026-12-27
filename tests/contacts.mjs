import assert from "node:assert/strict";
import { Vector3 } from "three";
import { form, animate } from "../src/armory.js";
import { puppet } from "../src/mesh.js";
for (const id of [16, 17, 19]) {
  const shape = form(id),
    animal = puppet(shape);
  const { position, skinIndex } = shape.attributes;
  const { bodyVertices, feet, rig } = shape.userData;
  const q = new Vector3(),
    foot = [];
  let min = Infinity,
    max = -Infinity;
  for (let i = 0; i < bodyVertices; i++)
    if (position.getY(i) < 10) {
      const b = rig[skinIndex.getX(i)].name;
      assert(
        /^paw[0-7]$/.test(b) || (/^shin[0-3]$/.test(b) && position.getY(i) > 3),
        "Unexpected limb " + b + " at y=" + position.getY(i),
      );
      foot.push([i, +b.at(-1)]);
    }
  const travel = feet.map(() => [Infinity, -Infinity]);
  for (let i = 0; i < 120; i++) {
    const t = i / 60;
    animate(animal, { walk: t * 132, moving: true }, id, t, 1 / 60, 0);
    animal.updateMatrixWorld(true);
    const height = feet.map(() => Infinity);
    for (const [index, k] of foot) {
      q.fromBufferAttribute(position, index);
      animal.applyBoneTransform(index, q);
      height[k] = Math.min(height[k], q.y);
    }
    for (let k = 0; k < height.length; k++) {
      travel[k][0] = Math.min(travel[k][0], height[k]);
      travel[k][1] = Math.max(travel[k][1], height[k]);
    }
    const low = Math.min(...height);
    min = Math.min(min, low);
    max = Math.max(max, low);
  }
  console.log(
    "contacts",
    id,
    feet.length,
    "paws, 120 running frames, lowest contact range",
    min.toFixed(2),
    max.toFixed(2),
    "cm",
    travel.map((a) => a.map((x) => +x.toFixed(1))),
  );
  for (const [plant, lift] of travel) {
    assert(plant > -1 && plant < 2.5);
    assert(lift - plant > 4);
  }
  assert(max < 4);
  shape.dispose();
  animal.skeleton.dispose();
}
