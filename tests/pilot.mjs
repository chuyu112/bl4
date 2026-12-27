import { dist, ang, at, TAU, from } from "../src/geometry.js";
import { inWarning } from "../src/enemies.js";
import { equip, score, points } from "../src/items.js";
export function drive(b, frame, smart = true, opts = {}) {
  const p = b.p,
    r = b.run;
  if (frame % 60 === 0 && smart) {
    let changed = false;
    for (let it of [...r.bag]) {
      if (score(it) > score(r.equipped[it.slot])) {
        equip(r, it.id);
        changed = true;
      }
    }
    if (points(r) > 0) {
      let i = r.runes.indexOf(0);
      if (i !== -1) r.runes[i] = opts.rune || 1;
      else
        for (let j of [0, 2, 1, 4, 3])
          if (r.passives[j] < 3) {
            r.passives[j]++;
            break;
          }
      changed = true;
    }
    if (changed) b.recalc();
  }
  // Full exploration deliberately keeps going after a hunt unlocks the
  // gate. A second test takes the newly unlocked boss route immediately.
  const obj =
    opts.altars && b.l === 0 && !b.room
      ? b.goals
          .filter((g) => !g.done)
          .sort((g, h) => dist(p, g) - dist(p, h))[0] || b.objective
      : b.objective;
  const nearest = b.near(p, 580, true)[0];
  const aim = b.drill ? nearest || obj : b.arena ? b.boss : nearest;
  if (b.drill && !aim) return { dir: null, active: new Set() };
  let dest = aim || obj;
  let dir = null;
  const active = new Set();
  const nearNode = b.closestNode(120);
  if (
    nearNode &&
    (nearNode.kind === "camp" ||
      nearNode.kind === "shrine" ||
      nearNode.kind === "box" ||
      (nearNode === obj &&
        nearNode.kind === "goal" &&
        b.l === 0 &&
        !nearNode.active) ||
      (nearNode === b.gate && obj === b.gate))
  )
    b.interact(nearNode);
  if (aim) {
    active.add(0);
    let range = b.h === 0 || b.h === 2 ? 89 : 295;
    if (dist(p, aim) > range) dir = ang(p, aim);
    if (frame % 12 === 0) {
      let i = [1, 4, 2, 3][(frame / 12) % 4];
      if (!(i === 2 && [0, 2].includes(b.h) && dist(p, aim) < 175 && !b.arena))
        active.add(i);
    }
  } else if (dist(p, obj) > 61) {
    if (!b.trail.length || b.testObj !== obj) {
      b.travel(obj);
      b.testObj = obj;
    }
  }
  if ((b.l === 2 || b.l === 0) && !b.arena && dist(p, obj) < 134) dir = null;
  if (smart) {
    const warn = b.warn.find((w) => w.t <= 0.24 && inWarning(w, p));
    if (warn && !p.cd[5] && !p.shield) {
      let best = -Infinity,
        theta = 0;
      for (let j = 0; j < 16; j++) {
        const a = (j * TAU) / 16,
          point = at(p, 170, a);
        if (!b.nav.ok(point.x, point.y) || !b.nav.clear(p, point)) continue;
        let value = -dist(point, obj) / 300;
        for (let w of b.warn) if (inWarning(w, point)) value -= 2;
        if (value > best) {
          theta = a;
          best = value;
        }
      }
      dir = theta;
      active.add(5);
    }
    if (p.hp < p.max * 0.54) active.add(6);
  }
  return { dir, active, pointer: aim };
}
