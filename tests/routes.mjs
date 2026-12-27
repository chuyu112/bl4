import { lands } from "../src/lands.js";
import { Terrain, from, pt, dist, random, W, H } from "../src/geometry.js";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import assert from "node:assert/strict";
const randomPoint = random(42236);
let routes = 0,
  frames = 0;
for (let l = 0; l < 5; l++) {
  const cfg = lands[l],
    m = new Terrain(cfg);
  const pins = [
    cfg.spawn,
    cfg.gate,
    cfg.camp,
    cfg.lore,
    cfg.trial,
    cfg.shrine,
    ...cfg.chests,
    ...cfg.goals,
  ].map((v) => m.snap(from(v)));
  let starts = pins.concat(cfg.packs.map((v) => m.snap(from(v))));
  if (l === 2)
    starts.push(pt(3359, 1179.4), pt(3362.6, 1174.4), pt(3375.3, 1173.1));
  for (let j = 0; j < 12; j++)
    starts.push(m.snap(pt(randomPoint() * W, randomPoint() * H)));
  for (const target of pins) {
    for (const start of starts) {
      if (dist(start, target) < 0.05) continue;
      const route = m.path(start, target);
      assert(route.length);
      let prior = start,
        expected = 0;
      for (const node of route) {
        assert(m.walkable(prior, node));
        expected += dist(prior, node);
        prior = node;
      }
      for (const step of [3.51, 5.8, 8.3, 10.65]) {
        let path = route.slice(),
          u = pt(start.x, start.y),
          n = 0;
        const targetFrames = Math.ceil(expected / step);
        while (path.length && n < targetFrames + 2) {
          const x = u.x,
            y = u.y;
          m.followRoute(u, path, step);
          assert(m.ok(u.x, u.y));
          assert(dist({ x, y }, u) <= step + 0.001);
          n++;
          frames++;
        }
        assert(!path.length && dist(u, target) < 0.001);
        assert(Math.abs(n - targetFrames) <= 1);
        routes++;
      }
    }
  }
}
const r = newRun(4, true, 81);
r.l = 2;
r.cycle = 1;
const b = new Battle(r);
b.en = [];
b.p.speed = 515;
Object.assign(b.p, from([989, 345]));
const goal = from(lands[2].goals[1]);
b.travel(goal);
// Displace the player beside the inside corner, leaving the old route intact.
b.trail = [from([985, 292]), from([972, 287]), goal];
assert(!b.nav.walkable(b.p, b.trail[0]));
for (let i = 0; i < 330 && dist(b.p, goal) > 1; i++) {
  b.update(1 / 60, { dir: null, active: [] });
  assert(b.nav.ok(b.p.x, b.p.y));
}
assert(dist(b.p, goal) < 1);
b.travel(from(lands[2].spawn));
assert(b.trail.length);
b.update(1 / 60, { dir: 0, active: [] });
assert.equal(b.trail.length, 0);
console.log(
  routes,
  "routes at four speeds,",
  frames,
  "steps. Corner recovery, max-speed arrival, manual cancellation passed.",
);
