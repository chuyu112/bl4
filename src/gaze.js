// Real moving eyelid strips, draped over measured 3D samples of each eye.
// Attached to the head joint so the lashes stay registered at oblique angles.
import * as T from "three";
import { clamp } from "./geometry.js";
const blend = (x, y, t) => x + (y - x) * t;
const ease = (x) => {
  const p = clamp(x, 0, 1);
  return p * p * (3 - 2 * p);
};
const rows = 8;
function makeLids(actor) {
  const data = actor.geometry.userData;
  const geo = new T.BufferGeometry(),
    n = 21 * 2 * (rows + 1),
    indices = [];
  const attr = (name, stride) => {
    const a = new T.Float32BufferAttribute(
      new Float32Array(stride * n),
      stride,
    );
    geo.setAttribute(name, a);
    return a;
  };
  const position = attr("position", 3),
    normal = attr("normal", 3),
    ink = attr("ink", 4);
  attr("uv", 2);
  for (let side = 0; side < 2; side++)
    for (let j = 0; j < 21; j++)
      for (let k = 0; k <= rows; k++) {
        const i = (side * 21 + j) * (rows + 1) + k,
          next = i + rows + 1;
        if (j < 20 && k < rows)
          indices.push(i, i + 1, next, next, i + 1, next + 1);
        const [, color] = data.lids[side][j];
        const warmth =
          k === rows
            ? 0.245
            : k === rows - 1
              ? 0.39
              : 0.83 + 0.31 * Math.sin(k * 0.42);
        ink.setXYZW(i, ...color.map((a) => (a * warmth) / 255), 16);
      }
  geo.setIndex(indices);
  const m = new T.Mesh(geo, actor.material);
  m.frustumCulled = false;
  const head = data.rig.find((s) => s.name === "head");
  m.position.set(-head.x, -head.y, -head.z);
  actor.userData.pose.head.add(m);
  m.userData.draw = (amount) => {
    let i = 0;
    for (const lines of data.lids) {
      for (let j = 0; j < lines.length; j++) {
        const [curve] = lines[j];
        for (let k = 0; k <= rows; k++, i++) {
          const percent = k === rows ? 1 : k * 0.129;
          const t = percent * amount * 6;
          const a = Math.min(5, Math.floor(t)),
            f = t - a;
          const p = curve[a],
            q = curve[a + 1];
          const depth =
            (data.assetName === "Grave Oracle" ? 0.092 : 0.031) +
            0.063 * Math.sin((Math.PI * j) / 20) * Math.sin(Math.PI * percent);
          for (let c = 0; c < 3; c++) {
            const value = blend(p[c + 3], q[c + 3], f);
            normal.array[i * 3 + c] = value;
            position.array[i * 3 + c] = blend(p[c], q[c], f) + value * depth;
          }
        }
      }
    }
    normal.needsUpdate = position.needsUpdate = true;
  };
  return m;
}
export function gaze(actor, t) {
  if (!actor.geometry.userData.lids) return;
  const node = (actor.userData.lids ??= makeLids(actor));
  // Scripted pauses differ across intervals. Closing is faster than opening.
  const cycle = t % 15.31;
  const time = Math.min(
    ...[2.96, 7.79, 11.47, 11.91].map((x) =>
      cycle >= x ? cycle - x : Infinity,
    ),
  );
  const amount = ease(time / 0.075) * (1 - ease((time - 0.104) / 0.139));
  node.visible = amount > 0.03;
  if (node.visible) node.userData.draw(amount);
}
