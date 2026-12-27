// Exercise real spawns and compare to the resources selected at entry.
import assert from "node:assert/strict";
import { encounterModels, modelId } from "../src/armory.js";
import { Battle } from "../src/battle.js";
import { newChallenge } from "../src/rush.js";
import { drill } from "../src/menagerie.js";
import { drive } from "./pilot.mjs";

let count = 0,
  arrivals = 0,
  largest = 0;
const types = new Set(),
  phases = new Set();
function inspect(b) {
  const initial = encounterModels(b);
  const hero = b.h;
  assert(initial.has(hero));
  assert.equal([...initial].filter((i) => i < 5).length, 1);
  for (const i of initial) assert(Number.isInteger(i) && i >= 0 && i < 21);
  if (hero === 4) assert(initial.has(10));
  largest = Math.max(largest, initial.size);
  const check = (e) => {
    if (!e || e.ob) return;
    const id = modelId(e);
    assert(
      initial.has(id),
      "Late model " + id + " in " + b.l + " " + b.cfg.name + " / " + hero,
    );
    types.add(id);
    arrivals++;
  };
  for (const e of b.en) check(e);
  const spawn = b.spawn.bind(b);
  b.spawn = (...a) => {
    const e = spawn(...a);
    check(e);
    return e;
  };
  if (hero === 4) {
    b.summon(1);
    check(b.allies[0]);
  }
  if (b.drill) {
    const id = 10 + b.drill.foe;
    assert.equal(
      initial.size,
      2 + Number(id !== 10 && (hero === 4 || id === 20)),
    );
  }
  if (b.boss) {
    // Force a low-health transition so the delayed waves also spawn.
    b.boss.hp = b.boss.max * 0.2;
    b.boss.inv = 0;
    b.boss.stagger = 0;
    b.bossStep(1 / 60);
    assert(b.boss.phase >= 2);
    phases.add(b.l);
  }
  for (let i = 0; i < 60 * (b.room ? 14 : 3) && !b.result && !b.event; i++)
    b.update(1 / 60, drive(b, i));
  count++;
}
for (let h = 0; h < 5; h++) {
  for (let i = 0; i < 11; i++) inspect(new Battle(drill(h, false, i)));
  for (let l = 0; l < 5; l++) {
    for (const mode of ["field", "arena", "vault"]) {
      const r = newChallenge(h, false, l);
      if (mode !== "arena") {
        delete r.challenge;
        r.arena = false;
        r.vault = mode === "vault";
      }
      inspect(new Battle(r));
    }
  }
}
assert.equal(types.size, 16);
assert.equal(phases.size, 5);
assert(largest <= 8 && count === 130);
console.log(
  count,
  "fields, trials, arenas and drills,",
  arrivals,
  "actors, largest area uses",
  largest,
  "of 21 models.",
);
