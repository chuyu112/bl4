import { Battle } from "../src/battle.js";
import { newRun, randomItem, acquire } from "../src/items.js";
import { vaults } from "../src/vaults.js";
import { dist, ang, at, TAU, from } from "../src/geometry.js";
import { inWarning } from "../src/enemies.js";
import assert from "node:assert/strict";
let results = [],
  miss = [];
function pilot(b, f) {
  const t = b.trial,
    p = b.p,
    active = new Set([0]);
  const first = b.near(p)[0],
    near = b.near(p, 400)[0],
    obj = b.objective;
  const aim =
    b.l === 4 && obj
      ? obj
      : b.l === 1 && obj
        ? obj
        : b.l === 2 && obj?.hp
          ? obj
          : near || first;
  const melee = b.h === 0 || b.h === 2;
  let target = b.l === 0 ? first || obj : obj;
  if (b.l === 2 && t.carry === 0 && t.motes.length === 0 && !obj?.hp)
    target = first || obj;
  let limit = b.l === 3 ? 73 : !target?.hp ? 38 : melee ? 80 : 240;
  let dir = target && dist(p, target) > limit ? ang(p, target) : null;
  if (aim && f % 12 === 0) {
    let k = [4, 1, 3, 2][(f / 12) % 4];
    if (!(k === 2 && melee)) active.add(k);
  }
  const w = b.warn.find((w) => w.t < 0.18 && inWarning(w, p));
  if (w && !p.cd[5] && !p.shield) {
    let score = Infinity;
    for (let j = 0; j < 12; j++) {
      const d = (j * TAU) / 12,
        a = at(p, 171, d);
      if (!b.nav.ok(a.x, a.y)) continue;
      const cost = b.warn.reduce(
        (n, u) => n + (inWarning(u, a) ? 504 : 0),
        dist(a, target || t.mid),
      );
      if (cost < score) {
        score = cost;
        dir = d;
      }
    }
    active.add(5);
  }
  if (p.hp < p.max * 0.65) active.add(6);
  return { active, dir, pointer: aim };
}
for (let hard of [false, true])
  for (let h = 0; h < 5; h++)
    for (let l = 0; l < 5; l++) {
      const r = newRun(h, hard, 709 + h),
        count = r.found;
      r.l = l;
      r.level = 4 + l * 4;
      r.perks = [0, 1, 2, 5].slice(0, l);
      r.runes = [1, 1, 1, l > 0 ? 1 : 0, l > 0 ? 1 : 0];
      r.passives = [
        Math.min(3, l * 2),
        l > 1 ? 3 : 0,
        l > 2 ? 2 : 0,
        l === 4 ? 2 : 0,
        0,
      ];
      for (let k = 0; k < 6; k++) acquire(r, randomItem(r, l > 0 ? 2 : 1, k));
      const world = new Battle(r),
        stone = world.nodes.find((n) => n.kind === "trial");
      Object.assign(world.p, { x: stone.x, y: stone.y, hp: 62 });
      assert(world.interact(stone));
      assert.equal(world.event, "trial");
      world.checkpoint();
      let loc = { ...r.stage.position };
      r.vault = true;
      const b = new Battle(r);
      for (let f = 0; f < (vaults[l].time + 2) * 60 && !b.result; f++) {
        b.update(1 / 60, pilot(b, f));
        if (f % 300 === 0) b.checkpoint();
      }
      const info = [
        h,
        l,
        hard,
        b.result,
        Math.floor(b.t),
        Math.round(b.p.hp),
        b.trial.total,
      ];
      results.push(info);
      assert.deepEqual(
        r.stage.position,
        loc,
        "trial must not replace world position",
      );
      assert.equal(r.stage.vitals.hp, 62);
      if (b.result === "victory") {
        assert(!r.vault);
        assert(r.stage.taken.includes("trial"));
        assert(r.crests.includes(l));
        assert.equal(b.trial.loot.q, 3);
        const returned = new Battle(r);
        assert(!returned.vault);
        assert.equal(returned.p.x, loc.x);
        assert.equal(returned.nodes.find((n) => n.kind === "trial").used, true);
      } else miss.push(info);
    }
console.log(
  "Vault victories",
  results.length - miss.length,
  "of",
  results.length,
);
if (miss.length) console.log("Uncleared", JSON.stringify(miss));
for (let l = 0; l < 5; l++) {
  const t = results.filter((v) => v[1] === l);
  console.log(
    vaults[l].name,
    t.map((v) => (v[3] === "victory" ? v[4] : "×")).join(" "),
  );
}

assert.deepEqual(
  miss,
  [],
  "Every class must be able to finish each trial on both difficulties",
);
