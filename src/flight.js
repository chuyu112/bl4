import samples from "./plumes.json" with { type: "json" };
import { bytesFromBase64 } from "./packing.js";
import { sin, cos, TAU, tone } from "./mesh.js";
import { random } from "./geometry.js";
const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
export function wings(g, id) {
  const atlas = samples[id === 18 ? 8 : id];
  if (!atlas) throw Error("Missing wing mesh for " + id);
  const src = id === 18 ? atlas.light : atlas.full;
  const data = bytesFromBase64(src.blob);
  const shape = new DataView(data.buffer);
  const scale = id === 18 ? 0.614 : 1,
    root = id === 18 ? 112 : 122;
  const tris = new Uint16Array(data.buffer, src.count * 10);
  const xz = (a, b) => [12 + (a - 12) * scale, -10 + (b + 10) * scale];
  for (const s of [-1, 1]) {
    const k = g.bone("wing" + s, s * 12, root, -10, 1);
    const [ex, ez] = xz(id === 9 ? 86 : 74, -26);
    const elbow = g.bone("pinion" + s, s * ex, root + 39 * scale, ez, k);
    const start = g.size;
    for (let j = 0; j < src.count; j++) {
      const n = j * 10;
      const X = shape.getInt16(n, true) / 140,
        Y = shape.getInt16(n + 2, true) / 140,
        Z = shape.getInt16(n + 4, true) / 140;
      const u = shape.getUint16(n + 6, true) / 65535,
        v = shape.getUint16(n + 8, true) / 65535;
      const [x, z] = xz(X, Z);
      const soft = smooth((X + 0.23 * (143 - Y) - 32) / 80);
      const attach =
        smooth((31 - X) / 21) * smooth((52 - Math.abs(126 - Y)) / 26);
      g.p.push(x * s, root + (Y - 122) * scale, z);
      g.uv.push(u, v);
      const ao = 0.68 + 0.31 * smooth((x - 8) / 51);
      // The mineral leading edge catches the light. Keep the vanes dark.
      g.ink.push(ao, 0, id === 9 ? 0.96 : 0.06, 19);
      g.j.push(k, elbow, 1, 0);
      g.w.push((1 - attach) * (1 - soft), (1 - attach) * soft, attach, 0);
    }
    for (let j = 0; j < tris.length; j += 3)
      g.f.push(
        start + tris[j],
        start + tris[s === 1 ? j + 1 : j + 2],
        start + tris[s === 1 ? j + 2 : j + 1],
      );
  }
  g.flight = {
    name: atlas.name,
    sha256: atlas.sha256,
    count: src.count,
    tris: src.tris,
  };
}

export function nimbus(g) {
  const rng = random(804);
  const at = (a, r, d = 0) => [cos(a) * r, 156 + sin(a) * r, -22 + d];
  const gild = 0x967546,
    or = 0xd6bc8b;
  g.use(14);
  g.ring(0, 156, -22, 30.16, 0.78, 0x553324, 1, 92, true);
  g.ring(0, 156, -21.5, 29.68, 0.26, or, 1, 92, true);
  g.ring(0, 156, -22.3, 27.7, 0.23, 0xd1964a, 5, 88, true);
  g.ring(0, 156, -22, 31.14, 0.31, gild, 1, 88, true);
  for (let i = 0; i < 36; i++) {
    const q = (TAU * i) / 36,
      star = i % 3 === 0;
    const color = tone(gild, 0.7 + rng() * 0.51);
    const tip = star ? 41 + rng() * 5 : 32.3 + rng() * 3.63;
    g.path(
      [
        [...at(q, 27.46, 0.38), 0.09],
        [...at(q, 29.99, 0.67), star ? 1.22 : 0.53],
        [...at(q, 32.06, 0.36), star ? 0.66 : 0.31],
        [...at(q, tip), 0.042],
      ],
      color,
      1,
      5,
    );
    if (star) {
      for (const sign of [-1, 1]) {
        g.path(
          [
            [...at(q, 29.19, 0.65), 0.26],
            [...at(q + sign * 0.042, 31.76, 0.96), 0.358],
            [...at(q + sign * 0.042, 33.91, 0.6), 0.31],
            [...at(q, 36.81), 0],
          ],
          or,
          1,
          4,
        );
      }
      g.oval(...at(q, 30.51, 1.26), 0.65, 0.72, 0.45, 0xeeb562, 5, 6, 4);
    }
  }
}
