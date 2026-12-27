// Complete the first chapter from a clean profile using the hunt shortcut.
// No teleport, test statistics or saved user file.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { installClock } from "./clock.mjs";
import { lands } from "../src/lands.js";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const hero = 3,
    dir = "checks/hunt/";
  mkdirSync(dir, { recursive: true });
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 280)));
  await installClock(p, hero);
  const act = (a) => p.evaluate((a) => window.clickAct(a), a);
  const tap = (k) => p.evaluate((k) => window.tap(k), k);
  const drive = (n) => p.evaluate((n) => window.fightFor(n), n);
  const expect = async (mode) =>
    assert.equal(await p.locator("main").getAttribute("data-screen"), mode);
  const save = () =>
    p.evaluate((slot) => {
      window.flushGame();
      return JSON.parse(localStorage.getItem("ember-oath-v2")).runs[slot];
    }, hero + "-0");
  const snap = (name) =>
    p.screenshot({ path: dir + name + ".jpg", quality: 94 });
  const ready = () =>
    p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await ready();
  await act("mute");
  await act("pick:" + hero);
  await act("new");
  await expect("fight");
  await drive(4);
  await tap("Enter");
  let run = await save();
  for (let i = 0; i < 118 && run.kills < 40; i++) {
    const { state } = await drive(1);
    assert.equal(state, "fight");
    run = await save();
    if (run.kills >= 40) break;
    if (i % 13 === 12) {
      await tap("KeyB");
      await act("best");
      await tap("Escape");
      await tap("Enter");
    }
  }
  assert(run.kills >= 40, "hunt did not finish, kills " + run.kills);
  assert(run.stage.done.length < 2);
  await drive(0.35);
  assert.match(await p.locator(".chapter-action").innerText(), /戈尔/);
  const [quest, chain] = await Promise.all(
    [".quest", ".streak"].map((sel) => p.locator(sel).boundingBox()),
  );
  assert(
    chain && chain.y >= quest.y + quest.height,
    "Kill streak covers the active objective",
  );
  await snap("summon");
  await tap("Enter");
  await expect("gate");
  await act("resume");
  await expect("fight");
  await tap("KeyM");
  await act("pursue");
  await expect("gate");
  await p.reload();
  await ready();
  assert.match(await p.locator("[data-act=new]").innerText(), /迎战戈尔/);
  await act("new");
  await expect("gate");
  await snap("gate");
  await tap("Enter");
  await expect("fight");
  assert.match(await p.locator("#bossbar b").innerText(), /戈尔/);
  assert.deepEqual((await save()).stage.done, run.stage.done);
  console.log(
    "Hunt",
    run.kills,
    "kills,",
    run.stage.done.length,
    "altars. Enter, map, reload and boss passed.",
  );
  for (let t = 0; t < 160; t++) {
    const { state } = await drive(1);
    if (state !== "fight") break;
  }
  await expect("reward");
  assert.equal((await save()).choices.length, 3);
  await tap("Digit1");
  await expect("chapter");
  await tap("Enter");
  await expect("fight");
  await drive(0.3);
  assert.equal((await save()).l, 1);
  assert.equal(await p.locator(".qtitle strong").innerText(), lands[1].name);
  await snap("chapter-two");
  assert.deepEqual(errors, []);
  console.log("Clean profile reached Chapter II by the hunt route.");
} finally {
  await browser.close();
}
