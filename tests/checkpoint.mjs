import { newRun, acquire, randomItem, stats, points } from "../src/items.js";
import { Battle } from "../src/battle.js";
import { pt, dist } from "../src/geometry.js";
import { camera, follow } from "../src/camera.js";
import { spendMastery } from "../src/mastery.js";
import assert from "node:assert/strict";
const load = (r) => new Battle(JSON.parse(JSON.stringify(r)));
const place = (p, a) => {
  p.x = a.x;
  p.y = a.y;
};
for (let l = 0; l < 5; l++) {
  let r = newRun(l, false, 320 + l);
  r.l = l;
  r.level = 3 + 3 * l;
  const b = new Battle(r);
  b.p.hp -= 10;
  b.p.pots = 2;
  b.p.cd[3] = 4.9;
  const n = b.goals[0];
  place(b.p, n);
  if (l === 0) {
    b.interact(n);
    let a = b.en.filter((e) => e.guard === 0);
    b.hit(a[1], 10000);
    b.hit(a[0], 33);
  } else if (l === 2) {
    b.worldStep(2.75);
  } else b.hit(n.owner, 51);
  b.itemDrop(b.p, 3, 1);
  b.checkpoint();
  const again = load(r);
  assert.equal(again.p.hp, b.p.hp);
  assert.equal(again.p.pots, 2);
  assert.equal(again.p.cd[3], 4.9);
  assert.equal(again.drops[0].item.id, b.drops[0].item.id);
  if (l === 0) {
    assert(again.goals[0].active);
    const guards = again.en.filter((e) => e.guard === 0);
    assert.equal(guards.length, 5);
    assert.equal(guards[0].hp, b.en.find((e) => e.guard === 0).hp);
    for (let e of guards) again.hit(e, 30000);
    again.worldStep(0.01);
    assert(again.stage.done.includes(0));
  } else if (l === 2) {
    assert.equal(again.goals[0].count, 2.75);
    again.worldStep(3.26);
    assert(again.stage.done.includes(0));
  } else assert.equal(again.goals[0].owner.hp, n.owner.hp);
  again.collectAll();
  again.checkpoint();
  assert.equal(load(again.run).drops.length, 0);
  const camp = again.nodes.find((n) => n.kind === "camp");
  place(again.p, camp);
  again.interact(camp);
  assert(again.stage.respawn);
  place(again.p, again.gate);
  again.p.inv = 0;
  again.p.shield = 0;
  again.hurt(99999);
  for (let i = 0; i < 70; i++) again.update(1 / 60);
  assert.equal(again.result, "dead");
  assert.equal(again.run.deaths, 1);
  const revived = load(again.run);
  assert(dist(revived.p, camp) > 100 && dist(revived.p, camp) < 126);
  assert.equal(revived.closestNode()?.kind, "smith");
  assert(dist(revived.p, revived.stage.respawn) < 1);
  assert.equal(revived.p.hp, revived.p.max);
  assert.equal(revived.nodes.find((n) => n.id === "camp").kind, "smith");
}
// Health is conserved by repeated respec, and all 29 progression points can be invested.
for (let h = 0; h < 5; h++) {
  const r = newRun(h);
  r.level = 30;
  r.runes.fill(1);
  r.passives.fill(3);
  const b = new Battle(r);
  b.p.hp *= 0.57;
  const hp = b.p.hp;
  for (let n = 0; n < 120; n++) {
    r.passives[1] = 0;
    b.recalc();
    r.passives[1] = 3;
    b.recalc();
  }
  assert(Math.abs(b.p.hp - hp) < 1e-7);
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 3; k++) assert(spendMastery(r, i, points(r)));
  assert.equal(points(r), 0);
  assert(!spendMastery(r, 2, 0));
  r.arena = true;
  let room = new Battle(r);
  for (let i = 0; i < 500; i++) {
    const boss = room.boss;
    let set = (u, k) =>
      place(
        u,
        room.nav.snap(
          pt(
            155 + Math.abs(1490 * Math.sin(k * 1.3)),
            221 + Math.abs(697 * Math.cos(k * 0.91)),
          ),
        ),
      );
    set(room.p, i);
    set(room.boss, i * 2.7);
    follow(room, 1 / 60);
    for (let scale of [0.9, 1.05, 1.35]) {
      const c = camera(room, scale);
      for (let a of [boss, room.p]) {
        const x = (a.x - c.x) * c.zoom,
          y = (a.y - c.y) * c.zoom;
        assert(x > 26 && x < 1414 && y < 790 && y > 160, "lost an actor");
      }
    }
  }
}
console.log(
  "5 partial chapter snapshots, 5 camp revivals, gear, mastery and 7500 camera positions passed.",
);
