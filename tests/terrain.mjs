import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { lands } from "../src/lands.js";
import { Terrain, from, dist } from "../src/geometry.js";
import assert from "node:assert/strict";
import sharp from "sharp";
import fs from "node:fs";
fs.mkdirSync("checks", { recursive: true });
for (let i = 0; i < 5; i++) {
  let cfg = lands[i],
    m = new Terrain(cfg),
    spawn = from(cfg.spawn);
  const pts = [
    cfg.gate,
    ...cfg.goals,
    cfg.camp,
    ...cfg.chests,
    cfg.shrine,
    cfg.trial,
    cfg.lore,
    ...cfg.packs,
  ];
  const b = new Battle({ ...newRun(0, false, 109), l: i });
  for (let j = 0; j < b.nodes.length; j++) {
    const n = b.nodes[j];
    for (const m of b.nodes.slice(j + 1))
      assert(
        dist(n, m) >= 252,
        "Close interaction points " + i + " " + m.id + " " + n.id,
      );
  }
  let s = "";
  for (let p of pts) {
    const dest = from(p),
      d = m.snap(dest),
      path = m.path(spawn, d);
    if (!path.length || dist(dest, d) > 20)
      console.log(i, p, "distance", dist(dest, d), "path", path.length);
    let color = cfg.goals.includes(p)
      ? "yellow"
      : cfg.packs.includes(p)
        ? "red"
        : "white";
    s +=
      '<circle cx="' +
      p[0] +
      '" cy="' +
      p[1] +
      '" r="6" fill="' +
      color +
      '"/>';
  }
  m.flow(spawn);
  let missed = m.mask.filter((k, i) => k && m.field[i] < 0).length;
  console.log(i, "unreachable", missed);
  assert.equal(missed, 0);
  let mask = await sharp(Buffer.from(m.mask.map((k) => k * 95)), {
    raw: { width: 240, height: 160, channels: 1 },
  })
    .resize(1200, 800, { kernel: "nearest" })
    .png()
    .toBuffer();
  const overlay = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: "#00ffe1" },
  })
    .joinChannel(mask)
    .png()
    .toBuffer();
  await sharp("raw/v2/world" + i + ".png")
    .resize(1200, 800, { fit: "fill" })
    .composite([
      { input: overlay },
      { input: Buffer.from('<svg width="1200" height="800">' + s + "</svg>") },
    ])
    .jpeg()
    .toFile("checks/terrain" + i + ".jpg");
  for (let p of pts) assert.ok(m.path(spawn, from(p)).length);
}
