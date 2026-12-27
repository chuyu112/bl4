import { Battle } from "../src/battle.js";
import { newRun, freshStage, improve, points, stats } from "../src/items.js";
import { drive } from "../tests/pilot.mjs";
import { packCharacter, unpackCharacter } from "../src/records.js";
import assert from "node:assert/strict";
let records = 0,
  size = 0,
  completions = 0,
  failures = [];
for (const h of [3, 2, 0, 1, 4])
  for (const hard of [false, true]) {
    let run = newRun(h, hard, 77 + h),
      expired = false;
    for (let cycle = 0; cycle < 2; cycle++) {
      Object.assign(run, {
        perks: [],
        crests: [],
        cleared: false,
        vault: false,
        cycle,
        time: 0,
        deaths: 0,
        kills: 0,
        elites: 0,
        streak: 0,
      });
      delete run.prize;
      for (let l = 0; l < 5 && !expired; l++) {
        run.l = l;
        run.stage = freshStage();
        run.arena = false;
        for (const arena of [false, true]) {
          run.arena = arena;
          if (cycle > 0) {
            for (let i = 0; i < 3; i++)
              while (points(run) > 0 && run.mastery[i] < 3) run.mastery[i]++;
            for (const it of run.equipped)
              if (it && it.rank < 3) improve(run, it);
          }
          const b = new Battle(run);
          for (let j = 0; j < 60 * 240 && !b.result && !b.event; j++)
            b.update(1 / 60, drive(b, j, true));
          if (!arena) b.checkpoint();
          const file = packCharacter(run);
          run = unpackCharacter(file).run;
          records++;
          if (arena ? b.result !== "won" : b.event !== "gate") {
            failures.push({
              h,
              hard,
              cycle,
              l,
              arena,
              state: b.result || b.event,
              percent: b.boss?.hp / b.boss?.max,
            });
            expired = true;
            break;
          }
          assert(Number.isFinite(stats(run).max + stats(run).power + run.time));
        }
        if (l < 4) run.perks.push([0, 2, 3, 5][l]);
      }
      if (expired) break;
      completions++;
      if (cycle === 1) size += Buffer.byteLength(packCharacter(run));
      console.log(
        h,
        hard,
        "cycle",
        cycle + 1,
        "level",
        run.level,
        "kills",
        run.kills,
        "bag",
        run.bag.length,
      );
    }
  }
assert.deepEqual(failures, []);
assert.equal(completions, 20);
assert.equal(records, 200);
assert(size < 4000000);
console.log({ completions, records, size, failures });
