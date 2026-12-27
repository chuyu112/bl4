// Devices that cannot make a WebGL2 context should retain combat timing
// and targeting through Canvas, including a cancel with no cooldown.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  mkdirSync("checks/compat", { recursive: true });
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 216)));
  await p.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.startsWith("webgl")
        ? null
        : context.call(this, name, ...args);
    };
    localStorage.setItem(
      "ember-oath-v2",
      JSON.stringify({ schema: 2, options: { muted: true } }),
    );
    let q = [],
      t = 0;
    window.requestAnimationFrame = (f) => q.push(f);
    window.run = (n) => {
      for (let i = 0; i < n; i++) {
        t += 1000 / 15;
        for (const f of q.splice(0)) f(t);
      }
    };
  });
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]", {
    state: "attached",
    timeout: 15000,
  });
  assert.equal(await p.locator("main").getAttribute("data-engine"), "compat");
  const click = (key) =>
    p.evaluate(
      (k) => document.querySelector('button[data-act="' + k + '"]').click(),
      key,
    );
  const snap = async (n, name) => {
    await p.evaluate((n) => run(n), n);
    await p.screenshot({ path: "checks/compat/" + name + ".jpg", quality: 93 });
    assert.deepEqual(errors, []);
  };
  await click("pick:1");
  await click("challenges");
  await click("duel:0");
  await snap(3, "arena");
  await p.mouse.move(706, 245);
  await p.keyboard.down("Shift");
  await p.keyboard.down("q");
  await snap(11, "frost");
  await p.mouse.click(706, 245, { button: "right" });
  await p.keyboard.up("q");
  await p.keyboard.up("Shift");
  await snap(24, "charge");
  assert.match(await p.locator("#bossbar span").textContent(), /断头冲锋/);
  assert.equal(await p.locator("#hud .s1 b").textContent(), "");
  await snap(32, "sweep");
  assert.match(await p.locator("#bossbar span").textContent(), /横扫/);
  console.log(
    "Offline Canvas compatibility: frost preview, charge, sweep and cancellation passed.",
  );
} finally {
  await browser.close();
}
