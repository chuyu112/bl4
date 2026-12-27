import { Battle } from "../src/battle.js";
import { newRun, freshStage } from "../src/items.js";
import { drive } from "./pilot.mjs";
import { dist } from "../src/geometry.js";
import assert from "node:assert/strict";
for (let hard of [false, true])
  for (let h = 0; h < 5; h++) {
    const r = newRun(h, hard, 77 + h),
      line = [];
    for (let l = 0; l < 5; l++) {
      r.l = l;
      r.arena = false;
      r.stage = freshStage();
      for (let ar = 0; ar < 2; ar++) {
        r.arena = !!ar;
        let b = new Battle(r);
        for (let f = 0; f < 60 * 240 && !b.result && !b.event; f++)
          b.update(1 / 60, drive(b, f, true, { altars: true }));
        line.push(
          [
            b.result || b.event || "stuck",
            r.level,
            Math.round(b.t),
            Math.round((b.p.hp / b.p.max) * 100),
          ].join("/"),
        );
        assert.equal(
          ar ? b.result : b.event,
          ar ? "won" : "gate",
          "Progress failed with hero " +
            h +
            " chapter " +
            l +
            " difficulty " +
            hard,
        );
        if (!ar) assert.equal(r.stage.done.length, b.goals.length);
        else assert(r.prize && b.boss.hp <= 0);
        assert(Number.isFinite(b.p.hp + b.p.x + b.p.y + r.time));
      }
      r.perks.push([0, 2, 3, 5, 1][l]);
    }
    console.log(h, hard, line.join(" "), r.kills, Math.floor(r.time));
  }
