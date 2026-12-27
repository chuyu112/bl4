import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import sharp from "sharp";
import { puppet } from "../src/mesh.js";
import { form, animate } from "../src/armory.js";
import { reach } from "../src/regalia.js";
const folder = "raw/tripo/";
const prompt = JSON.parse(fs.readFileSync(folder + "prompts.json"));
const keys = fs
  .readdirSync(folder)
  .filter((p) => p.endsWith(".png"))
  .map((p) => p.slice(0, -4));
assert.deepEqual(Object.keys(prompt).sort(), keys.sort());
const pilot = process.argv.includes("--partial");
for (let id = 0; id < 5; id++)
  for (const view of ["front", "back", "side", "head"]) {
    assert(keys.includes(id + "-" + view));
  }
for (const key of [
  "choir",
  "heater",
  "steel",
  "relics",
  "dread",
  "zenith",
  ...Array.from({ length: 5 }, (_, i) => i + 5 + "-pair"),
])
  assert(keys.includes(key));

if (!pilot) {
  for (let i = 0; i < 4; i++)
    for (const view of ["", "-side"])
      assert(keys.includes("legion" + i + view));
  for (let i = 5; i < 10; i++)
    for (const view of ["pair", "head", "side"])
      assert(keys.includes(i + "-" + view));
}
for (const [key, text] of Object.entries(prompt)) {
  assert(text.length > 170, key);
  const { width, height, hasAlpha } = await sharp(
    folder + key + ".png",
  ).metadata();
  if (key === "choir") assert(width > 1500 && height > 820);
  else {
    assert(hasAlpha);
    assert.deepEqual(
      [width, height],
      /-head$|-pair$|^beast/.test(key) ? [1536, 1024] : [1024, 1536],
    );
  }
}
const unique = new Set();
let actors = 0;
for (let id = 0; id < 21; id++) {
  if (pilot && !fs.existsSync("authoring/tripo/surfaces/" + id + ".json"))
    continue;
  const g = form(id),
    meta = g.userData;
  const beast = [16, 17, 19].includes(id);
  actors++;
  const file = "authoring/tripo/surfaces/" + id;
  const origin = JSON.parse(fs.readFileSync(file + ".json"));
  assert(origin.rawTriangles >= meta.bodyTris);
  assert.equal(origin.sha256, meta.sourceDigest);
  assert.equal(fs.statSync(file + ".vtx").size, meta.bodyVertices * 96);
  assert.equal(fs.statSync(file + ".idx").size, meta.bodyTris * 12);
  if (id < 5) {
    assert.equal(fs.statSync(file + ".head").size, meta.bodyVertices * 24);
    assert.equal(fs.statSync(file + ".side").size, meta.bodyVertices * 12);
    if (id > 0) {
      assert.equal(meta.lids.length, 2);
      assert(meta.lids.flat(Infinity).every(Number.isFinite));
    }
  }
  if (id === 8 || id === 9) {
    assert(origin.head?.bustTris > 100000);
    assert.equal(fs.statSync(file + ".head").size, meta.bodyVertices * 24);
    assert.equal(fs.statSync(file + ".side").size, meta.bodyVertices * 12);
    assert.equal(origin.side, id + "-side.png");
  }
  if (id >= 5 && id < 8 && (!pilot || origin.side)) {
    assert.equal(origin.side, id + "-side.png");
    assert.equal(origin.crown.kind, "dual-camera");
    assert.equal(origin.crown.file, id + "-head.png");
    const portraitHash = createHash("sha256")
      .update(fs.readFileSync(folder + origin.crown.file))
      .digest("hex");
    assert.equal(portraitHash, origin.crown.sha256);
    assert.equal(fs.statSync(file + ".head").size, meta.bodyVertices * 24);
    assert.equal(fs.statSync(file + ".side").size, meta.bodyVertices * 12);
  }
  if (id >= 10 && !beast && (!pilot || origin.side)) {
    assert.equal(
      origin.sheet,
      "legion" + (id >= 18 ? 3 : Math.floor((id - 10) / 2)),
    );
    assert.equal(origin.side, origin.sheet + "-side.png");
    assert.equal(fs.statSync(file + ".side").size, meta.bodyVertices * 12);
  }
  for (const [extra, stride, label] of [
    [origin.head || origin.crown, 6, ".head"],
    [origin.side, 3, ".side"],
  ]) {
    if (!extra) continue;
    const columns = new Float32Array(
      Uint8Array.from(fs.readFileSync(file + label)).buffer,
    );
    assert(columns.every(Number.isFinite));
    let samples = 0;
    for (let j = 0; j < columns.length; j += stride) {
      const coverage =
        columns[j + stride - 1] + (stride === 6 ? columns[j + 4] : 0);
      assert(coverage >= -1e-5 && coverage < 1.0001);
      if (coverage > 0.24) samples++;
    }
    assert(samples > 100, id + label + " has few usable points");
  }
  assert.equal(meta.source, "TripoSG");
  assert.match(meta.raw, new RegExp("^hero" + id + "-.*\\.ply$"));
  if (id < 5 || id === 8 || id === 9)
    assert.match(meta.head.name, new RegExp("^head" + id + "-.*\\.ply$"));
  for (const digest of id < 5 || id === 8 || id === 9
    ? [meta.sourceDigest, meta.head.sha256]
    : [meta.sourceDigest]) {
    assert.match(digest, /^[0-9a-f]{64}$/);
    assert(!unique.has(digest));
    unique.add(digest);
  }
  const image = sharp("art/costume" + id + ".webp");
  const { width, height, hasAlpha } = await image.metadata();
  assert(
    hasAlpha &&
      width === height &&
      width >=
        (id < 5 ? 3072 : id < 10 ? (pilot ? 1536 : 2048) : pilot ? 896 : 1536),
  );
  const { position, skinIndex, skinWeight, uv, normal } = g.attributes;
  const n = meta.bodyVertices;
  assert.equal(
    meta.rig.length,
    [8, 9, 18].includes(id)
      ? 23
      : id === 3
        ? 35
        : id === 1 || id === 4
          ? 33
          : id === 14
            ? 20
            : [16, 19].includes(id)
              ? 18
              : 19,
  );
  if ([8, 9, 18].includes(id)) {
    assert(meta.flight?.tris >= (id === 18 ? 4000 : 22000));
    assert.equal(
      meta.flight.name,
      "wing" + (id === 18 ? 8 : id) + "-42-38-7-2048-224-r448.ply",
    );
    assert.match(meta.flight.sha256, /^[a-f0-9]{64}$/);
    if (id !== 18) unique.add(meta.flight.sha256);
    assert(meta.rig.find((k) => k.name === "pinion1"));
    assert(meta.rig.find((k) => k.name === "pinion-1"));
  }
  assert(
    g.index.array.every((x, i) =>
      i < meta.bodyTris * 3 ? x < n : x >= n && x < position.count,
    ),
  );
  assert(skinIndex.array.every((x) => x >= 0 && x < meta.rig.length));
  assert(skinWeight.array.every((x) => x >= 0 && x <= 1));
  const counts = new Int32Array(meta.rig.length);
  for (let i = 0; i < n; i++) {
    assert(
      uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1,
    );
    let sum = 0;
    for (let j = 0; j < 4; j++) sum += skinWeight.array[i * 4 + j];
    assert(Math.abs(sum - 1) < 0.00001);
    counts[skinIndex.getX(i)]++;
  }
  for (const joint of beast
    ? ["root", "limb", "paw"]
    : [
        "head",
        "spine",
        "root",
        "arm",
        "thigh",
        "leg",
        "foot",
        "palm",
        "elbow",
      ]) {
    let total = 0;
    for (let i = 0; i < meta.rig.length; i++)
      if (meta.rig[i].name.startsWith(joint)) total += counts[i];
    assert(
      total > (id < 5 ? 55 : 16),
      joint + " has no influence on hero " + id,
    );
  }
  assert(
    meta.bodyTris >=
      (id < 5 ? 98000 : id < 10 ? (pilot ? 41000 : 61000) : 12000) && n > 6000,
  );
  const actor = puppet(g);
  // Gallery calls intentionally omit a fall argument. A missing default
  // poisons downstream ankle, wing tip and animal transforms.
  animate(actor, { walk: 0, attack: 0 }, id, 1.242, 0.05, -0.24);
  actor.updateMatrixWorld(true);
  assert(
    actor.skeleton.bones.every((b) =>
      b.matrixWorld.elements.every(Number.isFinite),
    ),
    "non-finite display rig " + id,
  );
  actor.userData.gait = undefined;
  actor.userData.heading = undefined;
  let minY = 100,
    maxY = -100;
  const p = new Vector3(),
    nearFeet = [];
  for (let i = 0; i < n; i += 3) if (position.getY(i) < 3) nearFeet.push(i);
  assert(nearFeet.length > 5);
  for (let frame = 0; frame <= 64; frame++) {
    const t = frame / 64,
      run = t <= 0.5;
    animate(
      actor,
      { walk: 272 * t, moving: run, dash: t > 0.5 ? 2 - 2 * t : 0, length: 1 },
      id,
      t,
      1 / 60,
      0.3 * t,
    );
    actor.updateMatrixWorld();
    for (const b of actor.skeleton.bones) {
      assert(b.matrixWorld.elements.every(Number.isFinite));
      assert(Math.abs(1 - b.quaternion.length()) < 0.0001);
    }
    if (frame <= 32) {
      let low = Infinity;
      for (const idx of nearFeet) {
        p.fromBufferAttribute(position, idx);
        actor.applyBoneTransform(idx, p);
        low = Math.min(low, p.y);
      }
      minY = Math.min(minY, low);
      maxY = Math.max(maxY, low);
    }
  }
  assert(
    minY > (beast ? -15 : -9) && maxY < 17,
    "grounding " + id + " " + minY + " " + maxY,
  );
  if (id === 0) {
    let spacing = Infinity;
    const j = actor.userData.pose;
    for (let frame = 0; frame <= 120; frame++) {
      const t = frame / 120;
      animate(
        actor,
        { attack: 1 - t, cast: 1, swingDuration: 1 },
        id,
        t,
        1 / 120,
        0,
      );
      actor.updateMatrixWorld();
      const feet = [-1, 1].map((s) =>
        j.root.worldToLocal(j["foot" + s].getWorldPosition(new Vector3())),
      );
      spacing = Math.min(spacing, feet[1].x - feet[0].x);
    }
    assert(spacing > 23, "Boots crossed during a turning attack");
  }
  for (let frame = 0; frame <= 62; frame++) {
    const t = frame / 62;
    animate(
      actor,
      {
        attack: 1 - t,
        swingDuration: 1,
        casting: "光翼斩",
        rush: t > 0.6,
        stagger: t * 0.2,
        flash: 0.04,
      },
      id,
      t,
      1 / 60,
      -0.761,
      Math.max(0, 4 * t - 3),
    );
    actor.updateMatrixWorld();
    for (const b of actor.skeleton.bones)
      assert(b.matrixWorld.elements.every(Number.isFinite));
  }
  if (beast) {
    assert.equal(meta.feet.length, id === 17 ? 8 : 4);
    for (const p of meta.feet) assert(p.every(Number.isFinite));
  } else {
    const wrist = actor.userData.pose.wrist1,
      gripped = actor.userData.pose.palm1;
    assert(
      wrist
        .getWorldPosition(new Vector3())
        .distanceTo(gripped.getWorldPosition(new Vector3())) < 1e-4,
    );
    const hand = meta.rig.findIndex((a) => a.name === "wrist1");
    const origin = meta.rig[hand];
    let tip = 0;
    for (let i = n; i < position.count; i++)
      if (skinIndex.getX(i) === hand)
        tip = Math.max(tip, position.getY(i) - origin.y);
    if (id < 5)
      assert(Math.abs(tip - reach[id]) < 3.1, tip + " / " + reach[id]);
  }
  console.log(
    "TripoSG",
    id,
    meta.bodyTris,
    "surface triangles,",
    width + "×" + height,
    "UV atlas, stride envelope",
    minY.toFixed(2),
    maxY.toFixed(2),
  );
  g.dispose();
  actor.skeleton.dispose();
}
if (!pilot) {
  assert.equal(unique.size, 30);
  const portrait = await sharp("art/cameos.webp").metadata();
  assert.deepEqual([portrait.width, portrait.height], [1568, 840]);
}
console.log(
  actors,
  "distinct TripoSG characters passed geometry and motion checks,",
  unique.size,
  "different generated surfaces.",
);
