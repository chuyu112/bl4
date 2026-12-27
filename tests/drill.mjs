import assert from "node:assert/strict";
import { Battle } from "../src/battle.js";
import { drill, creatures } from "../src/menagerie.js";
import { drive } from "./pilot.mjs";
import { lands } from "../src/lands.js";
assert.throws(() => drill(0, false, -1), RangeError);
assert.throws(() => drill(1, false, 11), RangeError);
let wins = 0,
  runs = 0,
  elapsed = 0;
for (const hard of [false, true])
  for (let hero = 0; hero < 5; hero++)
    for (let kind = 0; kind < 11; kind++) {
      const run = drill(hero, hard, kind),
        b = new Battle(run);
      assert.equal(b.en[0].name, creatures[kind][0]);
      assert.equal(b.p.charge, 100);
      assert(!b.boss && b.room && b.arena && b.drill);
      assert(lands[run.l].roster.includes(kind));
      const waves = new Set();
      for (let f = 0; f < 60 * 125 && !b.result; f++) {
        if (b.drill.gap === 0) waves.add(b.drill.wave);
        b.update(1 / 60, drive(b, f));
        assert(Number.isFinite(b.p.hp) && b.command.length > 0);
      }
      assert(b.result, "stalled " + hero + "/" + kind);
      elapsed += run.time;
      runs++;
      if (b.result === "won") {
        wins++;
        assert.equal(waves.size, 3);
        assert(run.kills >= 9);
        assert(run.challenge.finish > 0);
        assert(b.en.every((v) => v.hp <= 0));
      } else console.log("defeat", hero, kind, hard, b.drill.wave, run.time);
      assert(!run.challenge.chain && !run.challenge.results.length);
    }
console.log(
  wins,
  "of",
  runs,
  "three-wave creature drills won, average",
  Math.round(elapsed / runs),
  "seconds",
);
assert(wins > runs * 0.8);
