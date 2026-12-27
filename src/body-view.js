import { Box3, Vector3 } from "three";
// A weighted skin vertex is inside the convex hull of its bone transforms.
// Bound those fragments of the rest mesh once. Projecting a small box per
// bone then gives a conservative screen envelope even during a full swing.
const cache = new WeakMap();
function jointBoxes(g) {
  if (cache.has(g)) return cache.get(g);
  const raw = g.userData.rig.map(() => new Box3());
  const { position, skinWeight, skinIndex } = g.attributes,
    point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    for (let j = 4 * i; j < 4 * i + 4; j++) {
      if (skinWeight.array[j] > 0) raw[skinIndex.array[j]].expandByPoint(point);
    }
  }
  const data = [];
  for (let i = 0; i < raw.length; i++) {
    const b = raw[i];
    if (b.isEmpty()) continue;
    const c = b.getCenter(new Vector3()).sub(g.userData.rig[i]),
      e = b.getSize(new Vector3()).multiplyScalar(0.5);
    data.push([i, c.x, c.y, c.z, e.x, e.y, e.z]);
  }
  cache.set(g, data);
  return data;
}
export function bodyView(
  actor,
  { cenX, cenZ, co, sn, h, rise, flat, zoom },
  pad = 0,
) {
  const bones = actor.skeleton.bones,
    bounds = jointBoxes(actor.geometry);
  const w = (722 + pad) / zoom + 2,
    d = 452 / zoom + 2;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (let j = 0; j < bounds.length; j++) {
    const [i, x, y, z, a, b, c] = bounds[j];
    const m = bones[i].matrixWorld.elements;
    const u = m[0] * x + m[4] * y + m[8] * z + m[12] - cenX,
      v = m[1] * x + m[5] * y + m[9] * z + m[13] - h,
      r = m[2] * x + m[6] * y + m[10] * z + m[14] - cenZ;
    const sx = u * co - r * sn,
      sy = (u * sn + r * co) * rise - v * flat;
    // A single point within the frustum is sufficient to keep the whole body.
    if (Math.abs(sx) <= w && Math.abs(sy) <= d) return true;
    const ex =
      Math.abs(m[0] * co - m[2] * sn) * a +
      Math.abs(m[4] * co - m[6] * sn) * b +
      Math.abs(m[8] * co - m[10] * sn) * c;
    const ey =
      Math.abs((m[0] * sn + m[2] * co) * rise - m[1] * flat) * a +
      Math.abs((m[4] * sn + m[6] * co) * rise - m[5] * flat) * b +
      Math.abs((m[8] * sn + m[10] * co) * rise - m[9] * flat) * c;
    left = Math.min(left, sx - ex);
    right = Math.max(right, sx + ex);
    top = Math.min(top, sy - ey);
    bottom = Math.max(bottom, sy + ey);
  }
  return left <= w && right >= -w && top <= d && bottom >= -d;
}
