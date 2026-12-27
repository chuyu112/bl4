import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { newChallenge } from "../src/rush.js";
import { from, dist, ang } from "../src/geometry.js";
import { lands } from "../src/lands.js";
import assert from "node:assert/strict";
const update = (b, dir = null, buttons = []) =>
  b.update(1 / 60, { dir, active: new Set(buttons) });
for (let h = 0; h < 5; h++)
  for (let chapter = 0; chapter < 5; chapter++) {
    const run = newRun(h, false, 189 + h);
    run.l = chapter;
    let b = new Battle(run);
    assert(b.arriving);
    const pos = b.en.map((e) => [e.x, e.y]);
    for (let t = 0; t < 60 * 14; t++) update(b);
    assert.equal(b.p.hp, b.p.max);
    assert(!b.shots.length && !b.warn.length && !b.inCombat);
    assert.deepEqual(
      b.en.map((e) => [e.x, e.y]),
      pos,
    );
    assert(!b.cast(4, null, null));
    assert(b.arriving);
    b.checkpoint();
    b = new Battle(JSON.parse(JSON.stringify(run)));
    assert(b.arriving);
    const e = b.near(b.p, 490, true)[0];
    if (h === 0) update(b, ang(b.p, e));
    else update(b, null, [h === 2 ? 5 : h === 1 ? 0 : 1]);
    assert(!b.arriving);
    assert(b.en.some((e) => e.active));
    // Restoring after combat must not switch hostile AI off.
    for (let i = 0; i < 51; i++) update(b);
    b.checkpoint();
    const reloaded = new Battle(JSON.parse(JSON.stringify(b.run)));
    if (reloaded.en.some((e) => e.active)) assert(!reloaded.arriving);
    const camp = from(lands[chapter].camp);
    run.stage.position = run.stage.respawn = camp;
    delete run.stage.vitals;
    const revived = new Battle(run);
    assert(dist(revived.p, camp) > 100 && dist(revived.p, camp) < 126);
    assert.equal(revived.closestNode()?.id, "camp");
    assert(dist(revived.p, run.stage.respawn) < 1);
    assert(revived.nav.walkable(revived.p, camp));
    assert(revived.arriving);
    update(revived, null, [5]);
    assert(!revived.arriving);
    assert(!new Battle(newChallenge(h, false, chapter)).arriving);
  }
console.log(
  "25 starting areas, first movement, spells, camp respawns and mid-fight reloads passed.",
);
