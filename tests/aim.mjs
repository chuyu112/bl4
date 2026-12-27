import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { newRun } from "../src/items.js";
import { Battle } from "../src/battle.js";
import { aimFor, markers } from "../src/targeting.js";
import { dist, at } from "../src/geometry.js";
for (let h = 0; h < 5; h++)
  for (let v = 0; v < 3; v++) {
    const run = newRun(h, false, 210);
    run.l = h;
    run.runes.fill(v);
    const b = new Battle(run);
    for (let i = 0; i < 7; i++)
      for (let n = 0; n < 8; n++) {
        const p = at(b.p, n % 2 ? 240 : 1241, n * 2.2);
        const before = JSON.stringify(b.run);
        let m = markers(b, i, p);
        assert(m.length);
        assert(m.every((x) => Number.isFinite(x.x + x.y + x.r)));
        const solution = aimFor(b, p);
        assert(b.nav.ok(solution.spot.x, solution.spot.y));
        assert.equal(before, JSON.stringify(b.run));
      }
  }
console.log("840 targeting checks passed");
mkdirSync("checks", { recursive: true });
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({ viewport: { width: 1440, height: 900 } }),
    err = [];
  p.setDefaultTimeout(7500);
  p.on("pageerror", (e) => {
    err.push(e);
    console.error(e.message.slice(0, 250));
  });
  const click = (s) =>
    p.evaluate(
      (s) =>
        [...document.querySelectorAll('button[data-act="' + s + '"]')]
          .find((e) => e.offsetWidth)
          .click(),
      s,
    );
  const tick = (n) => p.evaluate((n) => window.go(n), n);
  const snap = async (n) => {
    await p.waitForTimeout(100);
    await p.screenshot({ path: "checks/" + n + ".jpg", quality: 93 });
  };
  const press = (k) => p.keyboard.press(k);
  const ready = () =>
    p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  const cd = (i) => p.locator("#hud .s" + i + " b").textContent();
  const drag = async (i, x, y) => {
    const starting = await p.locator("#hud .s" + i).boundingBox();
    await p.mouse.move(starting.x + 12, starting.y + 12);
    await p.mouse.down();
    await p.mouse.move(x, y, { steps: 7 });
    await tick(2);
  };
  const runs = {};
  for (let h = 0; h < 5; h++) {
    const r = (runs[h + "-0"] = newRun(h, false, h + 700));
    r.l = h;
    r.level = h * 4 + 1;
    r.arena = true;
  }
  await p.addInitScript((runs) => {
    localStorage.setItem(
      "ember-oath-v2",
      JSON.stringify({ schema: 2, options: { muted: true }, runs }),
    );
    let callbacks = [],
      sim = 0;
    window.requestAnimationFrame = (f) => callbacks.push(f);
    window.go = (n) => {
      for (let i = 0; i < n; i++) {
        sim += 1000 / 60;
        for (const f of callbacks.splice(0)) f(sim);
      }
    };
  }, runs);
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await ready();
  await tick(2);
  for (let h = 0; h < 5; h++) {
    await click("pick:" + h);
    await click("new");
    await tick(5);
    await p.mouse.move(794, 268);
    await p.keyboard.down("Shift");
    await p.keyboard.down("q");
    await tick(3);
    assert.match(await p.locator("#hud .hint").innerText(), /松开技能键/);
    await p.mouse.click(795, 265, { button: "right" });
    await p.keyboard.up("q");
    await p.keyboard.up("Shift");
    await tick(3);
    assert.equal(await cd(1), "");
    await drag(4, 734, 268);
    assert.match(await p.locator("#hud .hint").innerText(), /松开左键/);
    await snap("range-" + h);
    await p.mouse.up();
    await tick(39);
    assert(Number(await cd(4)) > 0);
    await snap("avatar-" + h);
    await tick(62);
    await snap("after-" + h);
    if (h === 1) {
      await p.keyboard.down("Shift");
      await p.keyboard.down("q");
      await tick(4);
      await snap("aim-fan");
      await p.keyboard.up("q");
      await p.keyboard.up("Shift");
      await tick(6);
      assert(Number(await cd(1)) > 0);
      await tick(18);
      await drag(2, 690, 390);
      await p.mouse.up();
      await tick(4);
      assert(Number(await cd(2)) > 0);
    }
    await press("Escape");
    assert.equal(await p.locator("main").getAttribute("data-screen"), "pause");
    if (h === 3) await snap("arena-pause");
    await click("menu");
  }
  assert.deepEqual(err, []);
  console.log(
    "Five ultimate animations, mouse drag, Shift release and right-click cancellation passed.",
  );
} finally {
  await br.close();
}
