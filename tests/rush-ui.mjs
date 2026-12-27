import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("checks", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => {
  errors.push(e);
  console.error(e.message.slice(0, 220));
});
const snap = async (label) => {
  await p.waitForTimeout(280);
  await p.screenshot({ path: "checks/rush-" + label + ".jpg", quality: 93 });
};
const read = () =>
  p.evaluate(() => {
    window.flushGame();
    return JSON.parse(localStorage.getItem("ember-oath-v2"));
  });
const state = async (expected) =>
  assert.equal(await p.locator("main").getAttribute("data-screen"), expected);
const click = (act) =>
  p.evaluate(
    (a) =>
      [...document.querySelectorAll('[data-act="' + a + '"]')]
        .find((x) => x.getClientRects().length)
        .click(),
    act,
  );
const tick = (frames, active = true) =>
  p.evaluate((args) => window.fight(...args), [frames, active]);
const press = (key) => p.keyboard.press(key);
const ready = () =>
  p.waitForSelector("main[data-ready=yes]", { state: "attached" });
try {
  await p.addInitScript(() => {
    let callbacks = [],
      sim = 0;
    window.requestAnimationFrame = (f) => callbacks.push(f);
    const send = (event, code) =>
      window.dispatchEvent(new KeyboardEvent(event, { code }));
    const tap = (key) => {
      send("keydown", key);
      send("keyup", key);
    };
    window.fight = (n, play) => {
      const main = document.querySelector("main");
      for (let i = 0; i < n && main.dataset.screen === "fight"; i++) {
        if (play) {
          if (!i) send("keydown", "KeyJ");
          if (i % 2 === 0) tap(["KeyQ", "KeyR", "KeyF", "KeyE"][(i / 2) % 4]);
          if (i % 7 === 1) {
            const s = document
              .querySelector(".life .orbnum")
              .innerText.split(" / ");
            if (+s[0] < +s[1] * 0.58) tap("Digit1");
          }
          const k = Math.floor(i / 14) % 4;
          for (const [j, key] of ["KeyA", "KeyW", "KeyD", "KeyS"].entries())
            send(j === k ? "keydown" : "keyup", key);
          if (i % 14 === 0) tap("Space");
        }
        sim += 100;
        for (let f of callbacks.splice(0)) f(sim);
      }
      for (let k of ["KeyJ", "KeyA", "KeyW", "KeyS", "KeyD"]) send("keyup", k);
    };
  });
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await ready();
  await click("mute");
  await click("pick:3");
  await snap("menu");
  await click("new");
  await tick(22);
  await press("Escape");
  await click("menu");
  const before = await read();
  await click("challenges");
  await state("challenges");
  await snap("lobby");
  assert.equal(await p.locator(".duel").count(), 5);
  await click("duel:4");
  await state("fight");
  await tick(18, false);
  await press("k");
  await click("reset");
  await press("Escape");
  await press("m");
  await click("challenges");
  await state("challenges");
  assert.deepEqual((await read()).runs, before.runs);
  await click("duel:4");
  await tick(1500, false);
  await state("duelEnd");
  await snap("loss");
  assert.equal((await read()).races["3-0"][4], undefined);
  await click("challenges");
  await click("duel:1");
  await tick(900);
  await state("duelEnd");
  await snap("duel");
  assert((await read()).races["3-0"][1] > 0);
  await click("challenges");
  await click("rush");
  for (let l = 0; l < 5; l++) {
    await state("fight");
    await tick(44);
    await snap("fight-" + l);
    await tick(1250);
    await state("duelEnd");
    const current = await read();
    assert.deepEqual(current.runs, before.runs);
    assert(current.races["3-0"][l] > 0);
    if (l < 4) await click("nextOpponent");
  }
  await snap("record");
  const times = (await read()).races["3-0"];
  assert(times.all > 0);
  await click("challenges");
  await snap("chart");
  await press("Escape");
  await p.reload();
  await ready();
  let after = await read();
  assert.deepEqual(after.races["3-0"], times);
  assert.deepEqual(after.runs, before.runs);
  await click("mode");
  await click("challenges");
  assert.equal(await p.locator(".duel b").first().textContent(), "未挑战");
  await click("rush");
  await press("Escape");
  await click("challenges");
  await press("Escape");
  assert.deepEqual((await read()).runs, before.runs);
  assert.deepEqual(errors, []);
  console.log(
    "Independent single fights and five-boss race passed. Campaign unchanged. Seconds",
    times.all,
  );
} catch (e) {
  await snap("failed");
  throw e;
} finally {
  await browser.close();
}
