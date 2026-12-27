import { Battle } from "../src/battle.js";
import { lands } from "../src/lands.js";
import { newRun, randomItem, equip, stats, acquire } from "../src/items.js";
import { dist, from, pt, TAU, at } from "../src/geometry.js";
import assert from "node:assert/strict";
for (let h = 0; h < 5; h++)
  for (let v = 0; v <= 2; v++) {
    let run = newRun(h, false, h + v * 400),
      casts = new Set(),
      b = new Battle(run);
    for (let i = 0; i < 5; i++) {
      run.runes[i] = v;
      b.p.cd.fill(0);
      b.p.charge = 100;
      b.p.lock = 0;
      b.p.dash = 0;
      assert.ok(
        b.cast(i, b.near(b.p)[0], null),
        h + " skill " + i + " rune " + v,
      );
      for (let f = 0; f < 66; f++)
        b.update(1 / 60, { dir: null, active: new Set() });
    }
    for (let f = 0; f < 500; f++)
      b.update(1 / 60, { dir: null, active: new Set([0]) });
    assert(Number.isFinite(b.p.hp + b.t + b.p.x + b.p.y));
  }
console.log("75 skill and rune configurations passed");
{
  const b = new Battle(newRun(3, false, 315));
  b.notes = [];
  b.note("誓能不足");
  b.notes[0].t = 0.1;
  b.note("誓能不足");
  assert.equal(b.notes.length, 1);
  assert(b.notes[0].t > 3);
  const loot = randomItem(b.run, 2, 0);
  b.note(loot.name, "#aaccff", loot);
  b.note(loot.name, "#aaccff", { ...loot });
  assert.equal(b.notes.length, 3);
}
// An under-equipped pilot without evasion exercises both outcomes.
const resolved = { won: 0, dead: 0 };
for (let h = 0; h < 5; h++) {
  for (let l = 0; l < 5; l++) {
    let run = newRun(h, false, 7159);
    run.l = l;
    run.arena = true;
    run.level = 4 + l * 3;
    for (let slot = 0; slot < 6; slot++) acquire(run, randomItem(run, 2, slot));
    let b = new Battle(run);
    for (let f = 0; f < 60 * 140 && !b.result; f++) {
      const q = b.boss;
      let dir =
        dist(b.p, q) > (h === 0 || h === 2 ? 100 : 295)
          ? Math.atan2(q.y - b.p.y, q.x - b.p.x)
          : null;
      const active = new Set([0]);
      if (f % 18 === 0) active.add([1, 2, 3, 4][(f / 18) % 4]);
      if (b.p.hp < b.p.max * 0.52) active.add(6);
      b.update(1 / 60, { dir, active, pointer: q });
    }
    assert(
      ["won", "dead"].includes(b.result),
      "Unresolved encounter " + h + " " + l,
    );
    assert.equal(b.result === "won", b.boss.hp <= 0);
    assert.equal(b.result === "dead", b.p.hp === 0);
    resolved[b.result]++;
  }
}
assert(resolved.dead > 0 && resolved.won > 0);
console.log("Win and loss handling passed in all 25 no-evasion simulations");
