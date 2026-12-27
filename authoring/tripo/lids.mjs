// Upper and lower lash lines annotated in the portrait's frontal camera.
// Each curve is registered against real head triangles before UV remapping.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
const calibration = [
  null,
  [
    396,
    371,
    [85, 213, [89, 75, 66, 63, 66, 76, 99], [91, 101, 108, 110, 106, 102, 99]],
    [340, 466, [97, 76, 65, 61, 63, 72, 88], [97, 101, 105, 108, 104, 98, 88]],
  ],
  [
    404,
    375,
    [101, 214, [89, 78, 72, 68, 70, 76, 97], [89, 98, 105, 105, 101, 97, 97]],
    [346, 458, [97, 76, 69, 67, 68, 74, 86], [97, 98, 102, 104, 102, 97, 86]],
  ],
  [
    389,
    338,
    [77, 208, [87, 68, 62, 61, 62, 69, 88], [87, 88, 92, 93, 89, 86, 88]],
    [344, 475, [87, 69, 63, 61, 64, 70, 86], [87, 85, 89, 93, 92, 88, 86]],
  ],
  [
    418,
    367,
    [130, 230, [86, 71, 64, 61, 65, 72, 93], [86, 94, 100, 101, 98, 95, 93]],
    [327, 427, [93, 71, 64, 61, 64, 70, 86], [93, 94, 98, 99, 98, 93, 86]],
  ],
];
const mix = (a, b, t) => a + (b - a) * t;
function pos(values, t) {
  const x = t * (values.length - 1),
    a = Math.floor(x),
    k = x - a;
  const at = (i) => values[Math.min(values.length - 1, Math.max(0, i))];
  const v = at(a),
    w = at(a + 1);
  return (
    mix(v, w, k * k * (3 - 2 * k)) +
    0.5 * k * (1 - k) * ((1 - k) * (w - at(a - 1)) - k * (at(a + 2) - v))
  );
}
export async function lashLines(id, base, raw, mesh, idx) {
  if (!calibration[id]) return;
  const [cx, cy, ...eyes] = calibration[id];
  const portrait = new Float32Array(
    Uint8Array.from(fs.readFileSync(base + ".head")).buffer,
  );
  const image = await sharp(path.join(raw, id + "-head.png"))
    .removeAlpha()
    .raw()
    .toBuffer();
  const area = [];
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f] * 6,
      b = idx[f + 1] * 6,
      c = idx[f + 2] * 6;
    if (
      portrait[a + 4] < 0.49 ||
      Math.abs(portrait[a] - cx) > 164 ||
      Math.abs(portrait[a + 1] - cy) > 44
    )
      continue;
    const x = portrait[a],
      y = portrait[a + 1];
    const u = portrait[b] - x,
      v = portrait[b + 1] - y,
      w = portrait[c] - x,
      q = portrait[c + 1] - y;
    const det = u * q - w * v;
    if (Math.abs(det) < 0.00001) continue;
    area.push({ a: a * 4, b: b * 4, c: c * 4, x, y, u, v, w, q, det });
  }
  function sample(x, y) {
    let quality = -Infinity,
      project;
    for (const el of area) {
      const { a, b, c, u, v, w, q, det } = el;
      const X = x - el.x,
        Y = y - el.y;
      const t = (X * q - Y * w) / det,
        k = (u * Y - v * X) / det,
        s = 1 - t - k;
      const loss = Math.min(s, t, k, 0);
      // The neural field can contain a second, inward-facing shell.
      // Resolve the frontal sample by depth, never by vertex order.
      if (
        id === 4 &&
        s * mesh[a + 5] + t * mesh[b + 5] + k * mesh[c + 5] < 0.045
      )
        continue;
      const z = s * mesh[a + 2] + t * mesh[b + 2] + k * mesh[c + 2];
      const score =
        loss - 0.00001 * (X * X + Y * Y) + (id === 4 ? 0.033 * z : 0);
      if (score <= quality) continue;
      quality = score;
      project = Array.from(
        { length: 6 },
        (_, j) => s * mesh[a + j] + t * mesh[b + j] + k * mesh[c + j],
      );
    }
    if (!project || quality < -0.42)
      throw Error("Missing eyelid sample " + id + " " + [x, y, quality]);
    return project.map((v) => Math.round(v * 10000) / 10000);
  }
  return eyes.map(([x0, x1, top, bottom]) =>
    Array.from({ length: 21 }, (_, j) => {
      const s = j / 20;
      const x = cx - 180 + mix(x0, x1, s) / 1.5;
      const upper = cy - 55 + (pos(top, s) - 2.4) / 1.5,
        lower = cy - 55 + (pos(bottom, s) + 2.5) / 1.5;
      const curve = Array.from({ length: 7 }, (_, k) =>
        sample(x, mix(upper, lower, k / 6)),
      );
      const color = [0, 1, 2].map((c) => {
        let value = 0;
        for (let r = 6; r <= 11; r++)
          value +=
            image[(Math.round(upper - r) * 1536 + Math.round(x)) * 3 + c];
        return Math.round(value / 6);
      });
      return [curve, color];
    }),
  );
}
