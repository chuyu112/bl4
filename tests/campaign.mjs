// Drives only UI controls in the actual standalone build. No test branch or stat changes in the game.
// A controlled animation clock lets the same simulation run on machines with different rendering speed.
import { explore } from "./exploration.mjs";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { lands } from "../src/lands.js";
import { dist, from } from "../src/geometry.js";
import { points } from "../src/items.js";
import { packCharacter, unpackCharacter } from "../src/records.js";
import fs from "node:fs";
fs.mkdirSync("checks", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const path = pathToFileURL(process.cwd() + "/dist/烬誓.html").href;
const hero = Number(process.argv[2] ?? 3),
  hard = process.argv.includes("--hard"),
  key = "ember-oath-v2",
  slot = hero + "-" + Number(hard);
const treasures = process.argv.includes("--explore");
const prefix = treasures
  ? "treasures-" + slot
  : hero === 3 && !hard
    ? "story"
    : "route-" + slot;
console.log("UI campaign", slot);
const errors = [];
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 200));
});
const snap = (label) =>
  p.screenshot({
    path: "checks/" + prefix + "-" + label + ".jpg",
    quality: 91,
  });
const read = () =>
  p.evaluate(
    ([key, slot]) => {
      window.flushGame();
      return JSON.parse(localStorage.getItem(key)).runs[slot];
    },
    [key, slot],
  );
const screen = () =>
  p.evaluate(() => document.querySelector("main").dataset.screen);
const click = (act) => p.evaluate((a) => window.clickAct(a), act);
const press = (code) => p.evaluate((k) => window.tap(k), code);
const state = async (expected) => assert.equal(await screen(), expected);
const load = async () => {
  await p.goto(path);
  await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  await state("menu");
};
const travel = async (dest) =>
  p.evaluate(([x, y]) => {
    tap("KeyM");
    const chart = document.querySelector("#chart"),
      r = chart.getBoundingClientRect();
    chart.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        clientX: r.x + (x / 1200) * r.width,
        clientY: r.y + (y / 800) * r.height,
      }),
    );
  }, dest);
const gear = async () => {
  let run = await read();
  if (run.bag.length) {
    await press("KeyB");
    await click("best");
    await press("Escape");
  }
  let n = points(run);
  if (n) {
    await press("KeyK");
    while (n > 0) {
      const i = run.runes.indexOf(0);
      if (i >= 0) {
        await click("rune:" + i + ":1");
        run.runes[i] = 1;
      } else {
        const j = [0, 4, 1, 3, 2].find((x) => run.passives[x] < 3);
        if (j === undefined) break;
        await click("passive:" + j);
        run.passives[j]++;
      }
      n--;
    }
    await press("Escape");
  }
};
const advance = async (seconds) =>
  p.evaluate((n) => window.fightFor(n), seconds);
async function visit(dest, goal) {
  await travel(dest);
  let retries = 0;
  for (let j = 0; j < 80; j++) {
    let info = await advance(1);
    if (info.state !== "fight") return info.state;
    const r = await read();
    if (typeof goal === "number" && r.stage.done.includes(goal)) return "done";
    if (typeof goal === "string" && r.stage.taken.includes(goal))
      return "taken";
    const pos = r.stage.position,
      d = dist(pos, from(dest));
    if (d < 107 && j % 2 === 0 && r.l !== 2) await press("KeyG");
    if ((await screen()) !== "fight") return screen();
    if (j % 5 === 4 && d > 116 && ++retries < 16) await travel(dest);
  }
  throw Error(
    "Cannot finish objective " +
      goal +
      " " +
      JSON.stringify((await read()).stage.position),
  );
}
try {
  await p.addInitScript((h) => {
    const melee = h === 0 || h === 2;
    // Repeat a complete campaign with the same world, drops and spell visuals.
    let state = 70500412 + h * 631;
    Math.random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    let ticks = [],
      sim = 0,
      count = 0;
    window.requestAnimationFrame = (cb) => {
      ticks.push(cb);
      return ticks.length;
    };
    function step() {
      let queue = ticks;
      ticks = [];
      sim += 100;
      for (let f of queue) f(sim);
    }
    window.clickAct = (a) => {
      let el = Array.from(
        document.querySelectorAll('button[data-act="' + a + '"]'),
      ).find((x) => x.getClientRects().length);
      if (!el)
        throw Error(
          "Button unavailable " +
            a +
            " in " +
            document.querySelector("main").dataset.screen,
        );
      el.click();
    };
    const send = (event, code) =>
      window.dispatchEvent(new KeyboardEvent(event, { code }));
    window.tap = (k) => {
      send("keydown", k);
      send("keyup", k);
    };
    window.fightFor = (n) => {
      const main = document.querySelector("main");
      for (
        let i = 0;
        i < 10 * n && main.dataset.screen === "fight";
        i++, count++
      ) {
        if (i === 0) send("keydown", "KeyJ");
        const arena = !document.querySelector("#bossbar").hidden;
        if (count % 2 === 0) {
          const cmd = ["KeyQ", "KeyR", "KeyF", "KeyE"][(count / 2) % 4];
          if (!melee || cmd !== "KeyE" || arena) tap(cmd);
        }
        if (count % 7 === 1) {
          const s = document
            .querySelector(".life .orbnum")
            .innerText.split(" / ");
          if (+s[0] < +s[1] * 0.58) tap("Digit1");
        }
        if (arena && melee && document.querySelector("#bossbar.urgent")) {
          // Dodge on the same sub-0.3 second telegraph that the player sees.
          tap("Space");
        }
        if (arena && !melee) {
          // Circle the arena, staying in casting range. Dodge when turning.
          const k = Math.floor(count / 14) % 4;
          const keys = ["KeyA", "KeyW", "KeyD", "KeyS"];
          for (let j = 0; j < 4; j++)
            send(j === k ? "keydown" : "keyup", keys[j]);
          if (count % 14 === 0) tap("Space");
        }
        step();
      }
      for (let k of ["KeyJ", "KeyA", "KeyW", "KeyS", "KeyD"]) send("keyup", k);
      return {
        state: main.dataset.screen,
        health: document.querySelector(".life .orbnum")?.innerText,
        time: sim,
      };
    };
  }, hero);
  await load();
  await click("mute");
  await click("pick:" + hero);
  if (hard) await click("mode");
  await click("new");
  await state("fight");
  await advance(5);
  let run = await read();
  assert(run.kills > 0 && run.h === hero);
  console.log("Started, first group:", run.kills);
  for (let l = 0; l < 5; l++) {
    const c = lands[l];
    await state("fight");
    if (l === 0) {
      const loot = await visit(c.chests[0], "box0");
      assert.equal(loot, "taken");
      await advance(1);
      await gear();
      const prev = await read();
      await p.reload();
      await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
      await click("new");
      await state("fight");
      const again = await read();
      assert.deepEqual(again.stage.position, prev.stage.position);
      assert.equal(again.found, prev.found);
      console.log("Reloaded overworld at", prev.stage.position);
    }
    const order = [...c.goals.keys()];
    if (l === 4) order.splice(0, 4, 0, 2, 1, 3);
    for (let i of order) {
      run = await read();
      if (run.stage.done.includes(i)) continue;
      let res = await visit(c.goals[i], i);
      if (res === "dead") {
        await click("retry");
        res = await visit(c.goals[i], i);
      }
      assert.equal(res, "done", "chapter " + l + " goal " + i);
      await gear();
      await snap("objective-" + l);
    }
    assert.equal((await read()).stage.done.length, c.goals.length);
    if (treasures)
      await explore({
        p,
        l,
        c,
        advance,
        read,
        screen,
        click,
        gear,
        snap,
        visit,
      });
    assert.equal(await visit(c.gate, "gate"), "gate");
    await snap("gate-" + l);
    const outside = await read();
    await click("boss");
    await state("fight");
    if (l === 0) {
      await advance(2.3);
      await press("KeyM");
      await state("map");
      assert.match(await p.locator(".arena-chart .log").innerText(), /失衡/);
      await snap("tactics");
      await click("retreat");
      await state("fight");
      const back = await read();
      assert.equal(back.arena, false);
      assert.deepEqual(back.stage.position, outside.stage.position);
      assert.deepEqual(back.stage.done, outside.stage.done);
      assert.deepEqual(back.stage.vitals, outside.stage.vitals);
      await press("KeyG");
      await state("gate");
      await click("boss");
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) {
        const lost = await read();
        assert(lost.arena && lost.deaths > 0);
        assert.deepEqual(lost.stage.done, outside.stage.done);
        await snap("retry-" + l + "-" + attempt);
        await click("retry");
        await state("fight");
        assert.equal(await p.locator("#bossbar").isVisible(), true);
      }
      for (let j = 0; j < 160; j++) {
        const { state: mode } = await advance(1);
        if (j === 2 || j === 11) await snap("boss-" + l + "-" + j);
        if (mode !== "fight") break;
      }
      if ((await screen()) !== "dead") break;
    }
    let mode = await screen();
    run = await read();
    console.log(
      c.name,
      mode,
      "level",
      run.level,
      "kills",
      run.kills,
      "loot",
      run.found,
      "time",
      Math.floor(run.time),
      "deaths",
      run.deaths,
    );
    const carried = unpackCharacter(packCharacter(run)).run;
    assert.deepEqual(carried.bag, run.bag);
    assert.deepEqual(carried.equipped, run.equipped);
    assert.equal(carried.l, l);
    await snap("cleared-" + l);
    assert.equal(mode, l < 4 ? "reward" : "end");
    if (l < 4) {
      if (l === 1) {
        let before = run.choices;
        await click("menu");
        await p.reload();
        await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
        await click("new");
        await state("reward");
        assert.deepEqual((await read()).choices, before);
      }
      let pick = [0, 5, 2, 3, 1, 4].find((i) => run.choices.includes(i));
      await click("perk:" + pick);
      await state("chapter");
      await snap("chapter-" + (l + 1));
      await click("play");
      await gear();
    }
  }
  const final = await read();
  assert(final.cleared && final.perks.length === 4);
  if (treasures) {
    assert.deepEqual(final.crests, [0, 1, 2, 3, 4]);
    assert.match(await p.locator(".sunrise").innerText(), /五道秘印齐鸣/);
    assert.equal(final.lore.length, 5);
  }
  await click("new");
  await state("cycle");
  await click("nextCycle");
  await state("fight");
  const cycle = await read();
  assert.equal(cycle.cycle, 1);
  assert.equal(cycle.l, 0);
  assert.deepEqual(cycle.crests, []);
  assert.equal(cycle.cleared, false);
  assert.deepEqual(cycle.equipped, final.equipped);
  assert.deepEqual(errors, []);
  console.log(
    "Campaign, intermission, gear, checkpoint and next cycle passed.",
  );
} catch (e) {
  await snap("failed");
  const r = await read().catch(() => null);
  if (r)
    console.log(
      "At",
      r.l,
      "level",
      r.level,
      "kills",
      r.kills,
      "pos",
      r.stage.position,
      "done",
      r.stage.done,
    );
  throw e;
} finally {
  await browser.close();
}
