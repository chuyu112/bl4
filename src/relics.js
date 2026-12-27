import { bytesFromBase64 } from "./packing.js";
// Opaque, closed geometry. UVs on the two faces of each ornament share
// the same painted sheet. No translucent cutout planes are needed.
import arsenal from "./arsenal.json" with { type: "json" };
const data = new Map();
const alternate = { 12: 7, 13: 5, 18: 8, 20: 7 };
export const propMap = (id) =>
  arsenal[alternate[id] ?? id]?.sheet || "insignia";
export const propLength = (id) =>
  id === 10 ? 78 : id === 15 ? 99 : arsenal[alternate[id] ?? id]?.reach;
export function mount(g, id, angle = 0, scale = 1) {
  const part = arsenal[id];
  if (!part) throw Error("Missing weapon " + id);
  if (!data.has(id)) {
    const bytes = bytesFromBase64(part.blob);
    data.set(id, {
      points: new Int16Array(bytes.buffer, 0, part.count * 6),
      faces: new Uint16Array(bytes.buffer, part.count * 12),
    });
  }
  const { points: v, faces } = data.get(id),
    start = g.size;
  const base = g.which,
    grip = g.bones[base];
  if (id === 14) {
    g.bone(
      "nock",
      grip.x - 12 * Math.cos(angle),
      grip.y,
      grip.z + 12 * Math.sin(angle),
      base,
    );
    g.use(base);
  }
  g.at(0, 0, 0, angle, scale, () => {
    for (let i = 0; i < v.length; i += 6) {
      g.point(
        v[i] / 200,
        v[i + 1] / 200,
        v[i + 2] / 200,
        (v[i + 5] << 16) + 0xffff,
        17,
        v[i + 3] / 24576,
        v[i + 4] / 27648,
      );
      if (id === 14) {
        // The thin cord bends at the nock. Leave slight give in both limbs.
        const y = Math.abs(v[i + 1] / 200),
          cord = v[i] < -2290 && y < 45;
        g.blend(
          g.bones.length - 1,
          cord ? 0.17 + 0.83 * (1 - y / 45) : 0.17 * Math.min(1, y / 47) ** 2,
        );
      }
    }
    (g.edges ??= []).push({
      first: start,
      last: g.size,
      x: Math.sin(angle),
      z: Math.cos(angle),
    });
    if (id === 3 || id === 6) strikingFace(g, id);
  });
  for (let i = 0; i < faces.length; i++) g.f.push(start + faces[i]);
}

// A forged steel face, brass securing bands, and inset studs. Its planar
// surface crosses the weapon's profile projection at ninety degrees.
function strikingFace(g, id) {
  const storm = id === 3;
  const x = storm ? 17.1 : 18.4,
    y = storm ? 50.9 : 67.27;
  const w = storm ? 10.1 : 13.25,
    h = storm ? 12.4 : 16.5;
  const metal = storm ? 0x716961 : 0x655c51;
  const rim = storm ? 0xae905a : 0x9fb0b9;
  g.box(x - 0.19, y, 0, 2.36, h, w, metal, 1, 0.54);
  g.box(x + 0.795, y, 0, 0.74, h - 1.28, w - 1.26, 0x887d70, 1, 0.29);
  for (const s of [-1, 1]) {
    g.box(x - 1.41, y, s * (w * 0.5 - 0.15), 0.78, h, 0.54, rim, 1, 0.13);
    g.box(x - 1.41, y + s * (h * 0.5 - 0.21), 0, 0.8, 0.6, w, rim, 1, 0.15);
    for (const t of [-1, 1]) {
      const p = y + s * (h * 0.5 - 1.68),
        q = (w * 0.5 - 1.58) * t;
      g.rod([x + 1.11, p, q], [x + 1.37, p, q], 0.42, 0.3, rim, 1, 7);
    }
  }
}
