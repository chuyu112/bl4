import { separateSleeves } from "./sleeves.mjs";
import { lashLines } from "./lids.mjs";
// Bake front and rear albedo observations into a UV atlas fixed to the
// neural mesh. The renderer never samples a character reference directly.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import sharp from "sharp";
const root = fileURLToPath(new URL("../../", import.meta.url));
const raw = path.join(root, "raw/tripo"),
  work = path.join(
    root,
    process.argv.includes("--stored")
      ? "authoring/tripo/surfaces"
      : "checks/tripo/surfaces",
  );
const study = process.argv.includes("--study");
const production = !process.argv.includes("--fixture") && !study;
const target = production
  ? root
  : path.join(root, study ? "checks/tripo/study" : "checks/tripo/mock");
fs.mkdirSync(path.join(target, "src"), { recursive: true });
fs.mkdirSync(path.join(target, "art"), { recursive: true });
if (production)
  await sharp(path.join(raw, "choir.png"))
    .webp({ quality: 94, effort: 5 })
    .toFile(path.join(target, "art", "choir.webp"));
const bytes = (v) => Math.max(0, Math.min(255, Math.round(v)));
const unit = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, w) => a + (b - a) * w;
// Bleed seams before filtering so alpha fringes do not leave a dark boundary.
function dilate(data, w, h, threshold, steps) {
  const seen = new Uint8Array(w * h),
    queue = new Uint32Array(w * h);
  let first = 0,
    last = 0;
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] >= threshold) seen[i] = 1;
  for (let i = 0; i < w * h; i++)
    if (
      seen[i] &&
      (!seen[i - 1] || !seen[i + 1] || !seen[i + w] || !seen[i - w])
    )
      queue[last++] = i;
  for (let n = 0; n < steps; n++) {
    const end = last;
    for (; first < end; first++) {
      const idx = queue[first],
        src = idx * 4;
      for (let j = 0; j < 4; j++) {
        const k = idx + (j === 0 ? -1 : j === 1 ? 1 : j === 2 ? -w : w);
        if (k < 0 || k >= w * h || seen[k]) continue;
        seen[k] = 1;
        const dest = k * 4;
        data[dest] = data[src];
        data[dest + 1] = data[src + 1];
        data[dest + 2] = data[src + 2];
        data[dest + 3] = data[src + 3];
        queue[last++] = k;
      }
    }
    if (end === last) break;
  }
}
if (production) {
  for (const sheet of ["relics", "dread", "zenith", "8-wing", "9-wing"]) {
    const b = await sharp(path.join(raw, sheet + ".png"))
      .ensureAlpha()
      .raw()
      .toBuffer();
    assert.equal(b.length, 1024 * 1536 * 4);
    dilate(b, 1024, 1536, 146, sheet.endsWith("-wing") ? 120 : 32);
    const out = path.join(target, "art", sheet + ".webp");
    await sharp(b, { raw: { width: 1024, height: 1536, channels: 4 } })
      .removeAlpha()
      .webp({ quality: 96, effort: 5 })
      .toFile(out);
  }
  const input = await Promise.all(
    ["heater", "steel"].map(async (k) => {
      const b = await sharp(path.join(raw, k + ".png"))
        .ensureAlpha()
        .raw()
        .toBuffer();
      assert.equal(b.length, 1024 * 1536 * 4);
      dilate(b, 1024, 1536, 152, 24);
      for (let j = 3; j < b.length; j += 4) b[j] = 255;
      return b;
    }),
  );
  await sharp({
    create: { width: 2048, height: 1536, channels: 3, background: "#231912" },
  })
    .composite(
      input.map((b, j) => ({
        input: b,
        left: 1024 * j,
        top: 0,
        raw: { width: 1024, height: 1536, channels: 4 },
      })),
    )
    .webp({ quality: 94, effort: 5 })
    .toFile(path.join(target, "art", "insignia.webp"));
}
const foes = JSON.parse(
  fs.readFileSync(path.join(root, "authoring", "tripo", "foes.json"), "utf8"),
);
async function texture(id, suffix, viewFile = null) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(
    path.join(
      raw,
      viewFile || (id >= 10 ? foes[id].sheet : id + "-" + suffix) + ".png",
    ),
  )
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  dilate(data, w, h, 190, 160);
  return (x, y, rgb) => {
    x = Math.min(w - 1.01, Math.max(0, x));
    y = Math.min(h - 1.01, Math.max(0, y));
    const ix = x | 0,
      iy = y | 0,
      a = (iy * w + ix) * 4,
      b = a + w * 4,
      u = x - ix,
      v = y - iy;
    for (let j = 0; j < 3; j++)
      rgb[j] = mix(
        mix(data[a + j], data[a + j + 4], u),
        mix(data[b + j], data[b + j + 4], u),
        v,
      );
  };
}
async function bake(id, geometry, indices, info) {
  const n =
    id >= 10
      ? 1536
      : info.crown
        ? 2048
        : id >= 5
          ? info.head
            ? 2560
            : 1536
          : info.head
            ? 3072
            : 2048;
  const color = Buffer.alloc(n * n * 4, 0);
  const sampleA = await texture(id, id >= 5 ? "pair" : "front"),
    sampleB = id >= 5 ? sampleA : await texture(id, "back");
  const A = new Float32Array(3),
    B = new Float32Array(3);
  const attr = new Float32Array(8);
  const flank = info.side
    ? new Float32Array(
        Uint8Array.from(fs.readFileSync(path.join(work, id + ".side"))).buffer,
      )
    : null;
  const profile = info.side ? await texture(id, "side", info.side) : null;
  if (flank) assert.equal(flank.length, info.count * 3);
  const lateral = new Float32Array(3),
    C = new Float32Array(3);
  const detail =
    info.head || info.crown
      ? new Float32Array(
          Uint8Array.from(fs.readFileSync(path.join(work, id + ".head")))
            .buffer,
        )
      : null;
  const portrait = info.head || info.crown ? await texture(id, "head") : null;
  if (detail) assert.equal(detail.length, info.count * 6);
  const detailSample = new Float32Array(6);
  const face = new Float32Array(3),
    ear = new Float32Array(3);
  let pixels = 0;
  for (let f = 0; f < indices.length; f += 3) {
    const i = 24 * indices[f],
      j = 24 * indices[f + 1],
      k = 24 * indices[f + 2];
    const ax = geometry[i + 6] * n - 0.5,
      ay = geometry[i + 7] * n - 0.5;
    const bx = geometry[j + 6] * n - 0.5,
      by = geometry[j + 7] * n - 0.5;
    const cx = geometry[k + 6] * n - 0.5,
      cy = geometry[k + 7] * n - 0.5;
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(det) < 0.0000001) continue;
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      right = Math.min(n - 1, Math.floor(Math.max(ax, bx, cx)));
    const top = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      bottom = Math.min(n - 1, Math.floor(Math.max(ay, by, cy)));
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det,
          w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det,
          u = 1 - v - w;
        if (u < -0.0001 || v < -0.0001 || w < -0.0001) continue;
        for (let t = 0; t < 8; t++)
          attr[t] =
            geometry[i + 16 + t] * u +
            geometry[j + 16 + t] * v +
            geometry[k + 16 + t] * w;
        const m = unit(attr[4]);
        sampleA(attr[0], attr[1], A);
        sampleB(attr[2], attr[3], B);
        let r = mix(B[0], A[0], m),
          g = mix(B[1], A[1], m),
          b = mix(B[2], A[2], m);
        if (
          flank &&
          flank[i / 8 + 2] + flank[j / 8 + 2] + flank[k / 8 + 2] > 0.000001
        ) {
          for (let t = 0; t < 3; t++)
            lateral[t] =
              flank[i / 8 + t] * u +
              flank[j / 8 + t] * v +
              flank[k / 8 + t] * w;
          profile(lateral[0], lateral[1], C);
          const influence = unit(lateral[2]);
          r = mix(r, C[0], influence);
          g = mix(g, C[1], influence);
          b = mix(b, C[2], influence);
        }
        if (
          detail &&
          detail[i / 4 + 4] +
            detail[i / 4 + 5] +
            detail[j / 4 + 4] +
            detail[j / 4 + 5] +
            detail[k / 4 + 4] +
            detail[k / 4 + 5] >
            0.000001
        ) {
          for (let t = 0; t < 6; t++)
            detailSample[t] =
              detail[i / 4 + t] * u +
              detail[j / 4 + t] * v +
              detail[k / 4 + t] * w;
          portrait(detailSample[0], detailSample[1], face);
          portrait(detailSample[2], detailSample[3], ear);
          const base = unit(1 - detailSample[4] - detailSample[5]);
          r = r * base + face[0] * detailSample[4] + ear[0] * detailSample[5];
          g = g * base + face[1] * detailSample[4] + ear[1] * detailSample[5];
          b = b * base + face[2] * detailSample[4] + ear[2] * detailSample[5];
        }
        // Red dyed cloth, shadowed skin, braided hair and raw metal should
        // respond differently to light, even at similar base brightness.
        const brightness = (r * 0.24 + g * 0.66 + b * 0.1) / 255;
        const dyed = unit((r - g - 12) / 47) + unit((b - g - 14) / 42);
        const steel = unit(
          attr[5] * (0.69 + 0.5 * brightness) - 0.68 * dyed - attr[6] * 0.8,
        );
        const px = (y * n + x) * 4;
        color[px] = bytes(r);
        color[px + 1] = bytes(g);
        color[px + 2] = bytes(b);
        color[px + 3] = bytes(64 + 191 * steel);
        pixels++;
      }
  }
  const occupancy = pixels / (n * n);
  assert(
    occupancy > 0.28 && occupancy < 1.005,
    "Invalid UV occupancy " + occupancy,
  );
  dilate(color, n, n, 60, 12);
  const out = path.join(target, "art", "costume" + id + ".webp");
  await sharp(color, { raw: { width: n, height: n, channels: 4 } })
    .webp({
      quality: id >= 10 ? 87 : id >= 5 ? 92 : 95,
      alphaQuality: id >= 5 ? 58 : 76,
      effort: 5,
      smartSubsample: true,
    })
    .toFile(out);
  console.log(
    id,
    "texture",
    n,
    Math.round(occupancy * 100) + "%",
    fs.statSync(out).size,
    "bytes",
  );
}
function pack(g, f, info) {
  const mesh = Buffer.alloc(info.count * 24);
  const normal = (i) => Math.max(-127, Math.min(127, Math.round(127 * i)));
  assert.equal(g.length, info.count * 24);
  assert.equal(f.length, info.tris * 3);
  for (let j = 0; j < info.count; j++) {
    const i = j * 24;
    for (let k = 0; k < 3; k++)
      mesh.writeInt16LE(Math.round(g[i + k] * 160), i + k * 2);
    for (let k = 0; k < 3; k++) mesh.writeInt8(normal(g[i + k + 3]), i + 6 + k);
    mesh[i + 9] = bytes(255 * g[i + 23]);
    mesh.writeUInt16LE(Math.round(65535 * unit(g[i + 6])), i + 10);
    mesh.writeUInt16LE(Math.round(65535 * unit(g[i + 7])), i + 12);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      mesh[i + 14 + k] = g[i + 8 + k];
      mesh[i + 18 + k] = bytes(255 * g[i + 12 + k]);
      total += mesh[i + 18 + k];
    }
    mesh[i + 18] += 255 - total;
    mesh[i + 22] = bytes(255 * g[i + 22]);
    mesh[i + 23] = bytes(255 * g[i + 20]);
  }
  const typed = info.count < 65536 ? Uint16Array : Uint32Array;
  return {
    ...info,
    indexBytes: typed.BYTES_PER_ELEMENT,
    blob: Buffer.concat([mesh, Buffer.from(typed.from(f).buffer)]).toString(
      "base64",
    ),
  };
}
const manifest = path.join(target, "src", "figures.json");
const all = process.argv.includes("--all");
const inventory =
  !all && fs.existsSync(manifest)
    ? JSON.parse(fs.readFileSync(manifest))
    : Object.create(null);
const actors = all
  ? Array.from({ length: 21 }, (_, i) => i)
  : process.argv
      .slice(2)
      .filter((s) => !s.startsWith("--"))
      .map(Number);
for (const id of actors) {
  const base = path.join(work, "" + id);
  const info = JSON.parse(fs.readFileSync(base + ".json", "utf8"));
  assert.equal(info.source, "TripoSG");
  if (production && id < 5)
    assert(info.head && info.side, "Missing portrait or profile");
  if (production && id >= 5 && id < 10)
    assert(
      (info.crown || info.head) && info.side,
      "Missing enemy portrait or profile",
    );
  if (production && id >= 10 && ![16, 17, 19].includes(id))
    assert.equal(info.side, info.sheet + "-side.png");
  if (production)
    assert(/^hero\d+-.*\.ply$/.test(info.raw), "Fixture cannot be shipped");
  const geometry = new Float32Array(
    Uint8Array.from(fs.readFileSync(base + ".vtx")).buffer,
  );
  const indices = new Uint32Array(
    Uint8Array.from(fs.readFileSync(base + ".idx")).buffer,
  );
  if (info.head && id < 5)
    info.lids = await lashLines(id, base, raw, geometry, indices);
  await bake(id, geometry, indices, info);
  separateSleeves(geometry, indices, info);
  inventory[id] = pack(geometry, indices, info);
}
fs.writeFileSync(manifest + ".new", JSON.stringify(inventory));
fs.renameSync(manifest + ".new", manifest);
