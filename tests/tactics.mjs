import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { newRun } from "../src/items.js";
import { Battle } from "../src/battle.js";
import { pt } from "../src/geometry.js";
import {
  thresholds,
  phaseAt,
  immediateThreat,
  bossMeters,
  staggerTime,
  phaseWard,
} from "../src/tactics.js";
for (let l = 0; l < 5; l++) {
  const r = newRun(0, false, 799 + l);
  r.l = l;
  r.arena = true;
  const b = new Battle(r),
    e = b.boss;
  assert.equal(phaseAt(l, 1), 1);
  assert.deepEqual(thresholds(l), l === 4 ? [0.55, 0.24] : [0.55]);
  for (let [i, frac] of thresholds(l).entries()) {
    assert.equal(phaseAt(l, frac), i + 1);
    assert.equal(phaseAt(l, frac - 0.001), i + 2);
    e.inv = 0;
    e.hp = e.max * (frac - 0.001);
    b.bossStep(1 / 60);
    assert.equal(e.phase, i + 2);
    assert.equal(e.inv, phaseWard);
  }
  e.hp = e.max;
  e.inv = 0;
  assert.equal(bossMeters(b).trail, 1);
  b.t += 0.15;
  e.hp *= 0.65;
  assert.equal(bossMeters(b).life, 0.65);
  assert.equal(bossMeters(b).trail, 1);
  b.t += 2;
  assert.equal(bossMeters(b).trail, 0.65);
  b.t += 0.5;
  e.hp = e.max * 0.8;
  assert.equal(bossMeters(b).trail, 0.8);
  e.stagger = staggerTime * 0.5;
  assert.equal(bossMeters(b).progress, 0.5);
  const p = b.p;
  p.inv = 0;
  b.danger(p, 175, 0.18, 12, "impact", e);
  assert.equal(immediateThreat(b), null);
  e.stagger = 0;
  b.danger(p, 120, 0.11, 10, "ice", null, { inside: 77 });
  b.danger(p, 120, 0.63, 10);
  assert.equal(immediateThreat(b), b.warn[0]);
  p.shield = 0.25;
  assert.equal(immediateThreat(b), b.warn[2]);
  p.shield = 1;
  assert.equal(immediateThreat(b), null);
  p.shield = 0;
  e.hp = 0;
  assert.equal(immediateThreat(b), b.warn[2]);
  b.fanAttack(pt(p.x - 55, p.y), Math.PI, 140, 1.3, 0.12, 30);
  assert.equal(immediateThreat(b), b.warn[2]);
  b.lineAttack(pt(p.x - 81, p.y), 0, 100, 44, 0.08, 17);
  assert.equal(immediateThreat(b), b.warn.at(-1));
  b.resolveWarnings(0.1);
  assert(p.hp < p.max);
}
mkdirSync("checks", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const click = (a) =>
  p.evaluate(
    (a) =>
      Array.from(document.querySelectorAll("button[data-act]"))
        .find((el) => el.dataset.act === a && el.offsetWidth)
        .click(),
    a,
  );
const advance = (count) => p.evaluate((n) => window.step(n), count);
const snap = async (name) => {
  await p.waitForTimeout(185);
  await p.screenshot({ path: "checks/tactics-" + name + ".jpg", quality: 93 });
};
try {
  const r = newRun(3, false, 131);
  r.stage.vitals = {
    hp: 18,
    max: 100,
    pots: 3,
    charge: 100,
    shield: 0,
    cd: [0, 0, 0, 0, 5, 0, 0],
  };
  await p.addInitScript((r) => {
    localStorage.setItem(
      "ember-oath-v2",
      JSON.stringify({
        schema: 2,
        h: 3,
        options: { muted: true },
        runs: { "3-0": r },
      }),
    );
    let sim = 0,
      q = [];
    window.requestAnimationFrame = (f) => q.push(f);
    window.step = (count) => {
      for (let j = 0; j < count; j++) {
        sim += 50;
        for (const f of q.splice(0)) f(sim);
      }
    };
  }, r);
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  await click("new");
  await advance(4);
  assert.equal(await p.locator(".s6.useNow").count(), 1);
  assert.equal(await p.locator(".life.critical").count(), 1);
  assert.equal(await p.locator(".power em").textContent(), "冷却中");
  await snap("low");
  await p.keyboard.press("1");
  await advance(3);
  assert.equal(await p.locator(".s6 u").textContent(), "2");
  assert.equal(await p.locator(".s6.useNow").count(), 0);
  assert.equal(await p.locator(".life.critical").count(), 0);
  await p.keyboard.press("e");
  await advance(4);
  assert.equal(await p.locator(".life.shielded").count(), 1);
  await snap("shield");
  await p.keyboard.press("Escape");
  await click("menu");
  await click("challenges");
  await click("duel:4");
  assert.equal(await p.locator(".bossmeter em").count(), 2);
  await advance(2);
  assert.equal(await p.locator(".power em").textContent(), "大招就绪");
  let entered = false;
  for (let n = 0; n < 135; n++) {
    await advance(1);
    if (await p.locator("#bossbar.urgent").count()) {
      entered = true;
      break;
    }
  }
  assert(entered, "The player should be warned before the charge arrives");
  assert.match(await p.locator("#bossbar span").textContent(), /秒/);
  await snap("urgent");
  await click("settings");
  await click("toggle:warnings");
  await click("back");
  await advance(1);
  assert.equal(await p.locator("#bossbar.imminent").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Threat timing, damage, phase markers, resource gates, potion, shield, and warning preference passed.",
  );
} finally {
  await browser.close();
}
