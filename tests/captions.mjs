import { newRun } from "../src/items.js";
import { Battle } from "../src/battle.js";
import { place, overlaps, dropPose } from "../src/captions.js";
import assert from "node:assert/strict";
for (let chapter = 0; chapter < 5; chapter++) {
  const r = newRun(chapter, false, 2314 + chapter);
  r.l = chapter;
  r.arena = true;
  const b = new Battle(r);
  b.danger(b.p, 76, 0.6, 19, "firepool", b.boss);
  b.hit(b.boss, 100000000);
  assert.equal(b.drops.length, 2);
  assert.equal(b.warn.length, 0);
  for (let j = 0; j < 46; j++) b.update(1 / 60, { active: [] });
  const [u, v] = b.drops.map((d) => dropPose(b, d));
  assert(v.x - u.x >= 196);
  assert(b.drops[0].t >= 0.62);
  for (let j = 0; j < 88; j++) b.update(1 / 60, { active: [] });
  assert.equal(b.result, "won");
  assert.equal(r.found, 2);
  assert.equal(b.drops.length, 0);
  assert.equal([...r.equipped, ...r.bag].filter((it) => it?.q === 3).length, 1);
}
let tested = 0;
const entries = Array.from({ length: 16 }, (_, j) => ({
  item: j < 4,
  owner: {},
  w: j < 4 ? 148 : 66,
  h: j < 4 ? 26 : 23,
}));
for (const [x, y] of [
  [670, 410],
  [320, 320],
  [1100, 520],
  [712, 126],
  [455, 171],
]) {
  const reserved = [{ x, y: y + 46, w: 82, h: 142 }];
  const hist = new WeakMap();
  for (let frame = 0; frame < 160; frame++) {
    const u = frame / 160;
    const pack = entries.map((e, i) => ({
      ...e,
      x: x + Math.sin(i + 0.5 * u) * 55,
      y: y + Math.cos(i + 0.6 * u) * 20 - (e.item ? 0 : u * 40),
    }));
    const layout = place(pack, reserved, hist);
    assert.equal(layout.filter((e) => e.item).length, 4);
    assert(layout.length >= 12);
    const all = [...reserved, ...layout];
    for (let [i, row] of all.entries()) {
      assert(row.x - row.w / 2 >= 0 && row.x + row.w / 2 <= 1440);
      assert(row.y - row.h / 2 >= 0 && row.y + row.h / 2 <= 900);
      for (const near of all.slice(i + 1)) {
        assert(!overlaps(row, near));
        tested++;
      }
    }
  }
}
console.log(
  "Separated boss loot through collection, 800 crowded label layouts and",
  tested,
  "pairwise bounds passed.",
);
