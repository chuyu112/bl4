import assert from "node:assert/strict";
import { Battle } from "../src/battle.js";
import { points } from "../src/items.js";
import { drive } from "./pilot.mjs";
import {
  newChallenge,
  nextOpponent,
  finishChallenge,
  raceTime,
} from "../src/rush.js";
let victories = 0;
assert.equal(raceTime(124.7), "02:04.70");
assert.equal(raceTime(59.999), "01:00.00");
for (let hard of [false, true])
  for (let h = 0; h < 5; h++) {
    const r = newChallenge(h, hard, 0, true),
      records = {};
    assert.equal(points(r), 0);
    for (let l = 0; l < 5; l++) {
      assert.equal(l, r.l);
      const b = new Battle(r);
      let reached = 1;
      for (let n = 0; n < 60 * 170 && !b.result; n++) {
        b.update(1 / 60, drive(b, n, true));
        reached = Math.max(reached, b.boss.phase);
      }
      let resolution = finishChallenge(r, b.result === "won", records);
      if (b.result !== "won") {
        console.log(
          "failed",
          h,
          l,
          hard,
          r.time,
          b.boss.hp,
          b.boss.max,
          b.p.hp,
        );
        break;
      }
      victories++;
      assert.equal(r.bag.length, 0);
      assert.equal(reached, l === 4 ? 3 : 2);
      assert.equal(records[l], resolution.runTime);
      assert(resolution.improved.includes(l));
      if (l === 4) {
        assert.equal(resolution.total, records.all);
        assert(!nextOpponent(r));
      } else assert(nextOpponent(r));
    }
    console.log(
      "Race",
      h,
      hard,
      Object.values(records).map(raceTime).join(" "),
    );
  }
assert.equal(victories, 50);
console.log(
  "All five wave chains completed with each hero at both difficulties.",
);
