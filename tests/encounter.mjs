import { strict as assert } from "node:assert";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { lands } from "../src/lands.js";
import { canChallenge, firstHunt, foeName } from "../src/encounter.js";
import { drive } from "./pilot.mjs";
assert.equal(firstHunt, 40);
assert.equal(foeName(0), "戈尔");
for (let h = 0; h < 5; h++)
  for (const hard of [false, true]) {
    const run = newRun(h, hard, 338 + h);
    run.kills = firstHunt - 1;
    const battle = new Battle(run);
    assert(!battle.bossReady);
    battle.followObjective();
    assert(!battle.event && battle.trail.length > 0);
    const enemy = battle.en.find((e) => !e.ob && !e.temporary && e.hp > 0);
    enemy.hp = 0;
    battle.die(enemy);
    assert.equal(run.kills, firstHunt);
    assert.equal(battle.bossReady, true);
    battle.worldStep(1 / 60);
    assert.equal(battle.bossAnnounced, true);
    assert.equal(battle.objective, battle.gate);
    assert.deepEqual(run.stage.done, []);
    battle.followObjective();
    assert.equal(battle.event, "gate");
    assert(!battle.trail.length);
    battle.checkpoint();
    const restored = new Battle(structuredClone(run));
    assert(restored.bossReady);
    restored.followObjective();
    assert.equal(restored.event, "gate");
    assert.deepEqual(restored.stage.done, []);
    const altarRun = newRun(h, hard, 350 + h);
    const altar = new Battle(altarRun);
    altar.objectiveDone(0);
    assert(!altar.bossReady);
    altar.objectiveDone(1);
    assert(altar.bossReady);
    for (const key of ["arena", "vault", "challenge", "choices", "cleared"])
      assert(!canChallenge({ ...run, [key]: true }));
    for (let l = 1; l < 5; l++) {
      const next = newRun(h, hard, 536 + h);
      next.l = l;
      next.kills = 864;
      assert(!canChallenge(next));
      next.stage.done = lands[l].goals.map((_, i) => i);
      assert(canChallenge(next));
    }
  }
// Use ordinary progression without boosted levels or gear. All five class
// choices must be able to leave the field and fight from the hunt route.
for (let h = 0; h < 5; h++) {
  const run = newRun(h, false, 615 + h);
  const field = new Battle(run);
  for (let n = 0; n < 60 * 180 && !field.result && !field.event; n++) {
    if (field.bossReady) field.followObjective();
    else field.update(1 / 60, drive(field, n));
  }
  assert.equal(field.event, "gate");
  assert(run.kills >= firstHunt || field.stage.done.length === 2);
  field.collectAll();
  field.checkpoint();
  const before = structuredClone(run.stage.done);
  run.arena = true;
  const arena = new Battle(run);
  assert(arena.boss.hp > 0);
  for (let n = 0; n < 60 * 180 && !arena.result; n++)
    arena.update(1 / 60, drive(arena, n));
  assert.equal(arena.result, "won", "hero " + h);
  assert(run.prize && arena.boss.hp <= 0);
  assert.deepEqual(run.stage.done, before);
  console.log(
    "Hero",
    h,
    "beat the campaign boss, field altars:",
    before.length,
    "kills:",
    run.kills,
  );
}
console.log(
  "39 to 40, both altars, old saves, later chapter locks and first campaign boss passed.",
);
