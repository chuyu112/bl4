import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { approach, advance, order } from "../src/approach.js";
import { formationMarks } from "../src/formation.js";
import { puppet, v } from "../src/mesh.js";
import { form, animate } from "../src/armory.js";
const dir = "checks/entry/";
fs.mkdirSync(dir, { recursive: true });
let drift = 0,
  lowest = 0;
for (let id = 0; id < 5; id++) {
  const actor = puppet(form(id)),
    j = actor.userData.pose,
    yaw = formationMarks[id][2];
  let last = null,
    peak = 0;
  const soles = [];
  for (let i = 0; i <= 120; i++) {
    const a = approach(id, i / 120, yaw);
    actor.position.set(0, 0, a.z);
    animate(
      actor,
      { walk: 0, formation: true, moving: false, attack: 0, pace: a },
      id,
      i / 120,
      0.01,
      yaw,
    );
    actor.updateMatrixWorld(true);
    const feet = [-1, 1].map((s, k) => {
      const bone = j["foot" + s],
        bind = actor.geometry.userData.rig.find((b) => b.name === bone.name);
      const p = bone.localToWorld(v(0, -bind.y, 2.5));
      lowest = Math.min(lowest, p.y);
      peak = Math.max(peak, p.y);
      if (last && a.plant[k].up < 0.01 && last[k].up < 0.01)
        drift = Math.max(
          drift,
          Math.hypot(p.x - last[k].p.x, p.z - last[k].p.z),
        );
      if (i === 0) soles.push(p);
      if (i === 120) assert(Math.abs(p.z - soles[k].z - a.z) < 0.5);
      return { p, up: a.plant[k].up };
    });
    assert(
      feet.some((f) => f.p.y < 2),
      "Both feet in air",
    );
    last = feet;
  }
  console.log(
    "Step",
    id,
    "peak (cm)",
    peak.toFixed(2),
    "lowest",
    lowest.toFixed(2),
    "anchor drift",
    drift.toFixed(3),
  );
  assert(peak > 8 && peak < 16);
  assert(drift < 0.8 && lowest > -0.65);
  actor.geometry.dispose();
  actor.skeleton.dispose();
}
let value = 0;
for (let i = 0; i < 23; i++) value = advance(value, true, 1 / 60);
for (let i = 0; i < 23; i++) value = advance(value, false, 1 / 60);
assert(value < 0.001);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 118)));
  await p.addInitScript(() => {
    const q = [];
    let t = 0;
    window.requestAnimationFrame = (f) => q.push(f);
    window.step = (n, dt = 1 / 30) => {
      for (let i = 0; i < n; i++) {
        t += dt * 1000;
        for (const f of q.splice(0)) f(t);
      }
    };
    localStorage.setItem(
      "ember-oath-v2",
      JSON.stringify({ schema: 2, options: { muted: true } }),
    );
  });
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  const snap = async (name, n = 1) => {
    await p.evaluate((n) => step(n), n);
    await p.waitForTimeout(74);
    await p.screenshot({ path: dir + name + ".jpg", quality: 96 });
  };
  const act = (a) =>
    p
      .locator('button[data-act="' + a + '"]:visible')
      .first()
      .click();
  const chosen = () =>
    p.locator(".pick.chosen").first().getAttribute("data-act");
  await snap("camp", 32);
  for (let [k, i] of order.entries()) {
    await p.keyboard.press(String(k + 1));
    assert.equal(await chosen(), "pick:" + i);
    if (i === 2 || i === 3) await snap("cross" + i, 11);
    await snap("held" + i, 28);
  }
  for (let [i, [x]] of formationMarks.entries()) {
    await p.mouse.click(971 + x * 3.085 * 0.625, 411);
    assert.equal(await chosen(), "pick:" + i);
    await p.evaluate(() => step(6));
  }
  await p.keyboard.press("ArrowLeft");
  assert.equal(await chosen(), "pick:3");
  await act("inspect3d");
  await act("formation");
  await snap("lineup", 3);
  await p.mouse.click(720 + 85 * 3.085, 420);
  await snap("first", 10);
  await snap("second", 7);
  await snap("close", 10);
  await snap("final", 8);
  assert(await p.locator('button.chosen[data-act="look:3"]').isVisible());
  assert.deepEqual(errors, []);
  console.log(
    "All five selected by direct 3D click and keys, formation entry and single view passed.",
  );
} finally {
  await browser.close();
}
