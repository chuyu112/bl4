import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { form } from "../src/armory.js";
import { lens } from "../src/space.js";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { random } from "../src/geometry.js";
const rng = random(942);
for (let i = 0; i < 21; i++) {
  const a = form(i);
  assert.equal(a.userData.source, "TripoSG");
  if (i < 5) {
    assert.match(a.userData.raw, new RegExp("^hero" + i + "-"));
    assert(a.userData.bodyTris > 58000);
    assert.equal(a.userData.rig.length, [19, 33, 19, 35, 33][i]);
    assert(a.index.count > 90000);
  }
  for (let k in a.attributes)
    assert(a.attributes[k].array.every(Number.isFinite), k);
  assert(a.userData.rig.length >= 6);
  assert(a.index.count > 2500);
  for (let j = 0; j < a.attributes.skinWeight.count; j++)
    assert(
      Math.abs(
        a.attributes.skinWeight.getX(j) +
          a.attributes.skinWeight.getY(j) +
          a.attributes.skinWeight.getZ(j) +
          a.attributes.skinWeight.getW(j) -
          1,
      ) < 0.0001,
    );
  a.dispose();
}
let error = 0;
for (let l = 0; l < 5; l++) {
  const b = new Battle({ ...newRun(l), l });
  for (let i = 0; i < 2000; i++) {
    const cam = lens(b, {}, rng() * 6.28, rng() - 0.4, rng() * 2 + 0.67),
      x = rng() * 1440,
      y = rng() * 900;
    const a = cam.unproject(x, y),
      q = cam.project(a.x, a.y);
    if (i < 100) {
      const close = lens(
        b,
        { zoom: 1.35, shake: false },
        i * 0.17,
        Math.cos(i),
        2.75,
      );
      const head = close.project(b.p.x, b.p.y, 191),
        feet = close.project(b.p.x, b.p.y);
      assert(
        head.y > 44 && feet.y < 713,
        "Fully zoomed hero must stay in frame",
      );
    }
    error = Math.max(error, Math.hypot(q.x - x, q.y - y));
  }
}
console.log("21 rigs, 10,000 inverse projections, maximum error:", error);
assert(error < 1);
mkdirSync("checks", { recursive: true });
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({
    viewport: { width: 1501, height: 942 },
    deviceScaleFactor: 2,
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e.message.slice(0, 178));
  });
  p.on("console", (e) => {
    if (e.type() === "error") {
      console.error(e.text().slice(0, 250));
      errors.push(e.text().slice(0, 240));
    }
  });
  p.setDefaultTimeout(7000);
  const snap = async (n) => {
    await p.waitForTimeout(280);
    await p.screenshot({ path: "checks/3d-" + n + ".jpg", quality: 94 });
  };
  const click = (a) =>
    p
      .locator('button[data-act="' + a + '"]:visible')
      .first()
      .click();
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]");
  const state = () => p.locator("main").getAttribute("data-screen");
  assert.equal(await p.locator("main").getAttribute("data-engine"), "3d");
  const pix = await p
    .locator("#realm")
    .evaluate((c) => [c.width, c.height, !!c.getContext("webgl2")]);
  console.log("Retina canvas", pix);
  assert(pix[0] >= 2990 && pix[1] >= 1860 && pix[2]);
  await click("mute");
  await snap("menu");
  await click("inspect3d");
  assert.equal(await state(), "inspect");
  for (let i = 0; i < 5; i++) {
    await click("look:" + i);
    await snap("hero" + i);
    await click("demoRun");
    assert.equal(
      await p
        .locator('button[data-act="demoRun"]')
        .getAttribute("aria-pressed"),
      "true",
    );
    if (i === 2) await snap("running");
    await click("demoRun");
    assert.equal(
      await p
        .locator('button[data-act="demoRun"]')
        .getAttribute("aria-pressed"),
      "false",
    );
    await click("demoSwing");
    await snap("sorcery" + i);
  }
  await p.mouse.move(785, 449);
  await p.mouse.down();
  await p.mouse.move(1142, 502, { steps: 5 });
  await p.mouse.up();
  await snap("turned");
  const navButton = async (act) =>
    p.locator('button[data-act="' + act + '"]').first();
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press(["j", "q", "e", "r", "f"][i]);
    assert.equal(
      await p.locator(".exhibit-moves button.lit").getAttribute("data-act"),
      "move:" + i,
    );
  }
  await click("exhibit:1");
  for (let id = 5; id < 10; id++) {
    await click("look:" + id);
    await click("demoSwing");
    await snap("boss" + id);
  }
  await click("exhibit:2");
  assert.equal(await p.locator(".picks.beasts button").count(), 11);
  await p.keyboard.press("ArrowLeft");
  assert.equal(
    await p.locator(".beasts .chosen").getAttribute("data-act"),
    "look:20",
  );
  await p.keyboard.press("ArrowRight");
  assert.equal(
    await p.locator(".beasts .chosen").getAttribute("data-act"),
    "look:10",
  );
  for (let id = 10; id < 21; id++) {
    await click("look:" + id);
    await click("demoRun");
    await click("demoSwing");
    await snap("creature" + id);
    const box = await (await navButton("fieldTest")).boundingBox();
    assert(box && box.y + box.height <= 940, "Action outside viewport " + id);
  }
  await click("look:17");
  await click("fieldTest");
  assert.equal(await state(), "fight");
  assert.match(await p.locator(".mission").innerText(), /食尸蛛/);
  await p.keyboard.press("f");
  await snap("drill");
  await p.keyboard.press("m");
  assert.equal(await state(), "map");
  await click("resume");
  await p.keyboard.press("Escape");
  await click("toDrill");
  assert.equal(await state(), "inspect");
  assert.equal(
    await p.locator(".beasts .chosen").getAttribute("data-act"),
    "look:17",
  );
  await click("exhibit:0");
  assert.equal(
    await p.locator(".display-info .chosen").getAttribute("data-act"),
    "look:4",
  );
  await click("look:0");
  for (let i = 0; i < 3; i++) await p.mouse.wheel(0, -360);
  await snap("visor");
  await click("fieldTest");
  assert.equal(await state(), "fight");
  await p.keyboard.press("f");
  await snap("field-test");
  await p.keyboard.press("Escape");
  await click("menu");
  await click("inspect3d");
  await click("confirmLook");
  await click("new");
  assert.equal(await state(), "fight");
  await snap("start");
  await p.mouse.move(685, 621);
  await p.mouse.wheel(0, -400);
  await p.mouse.down({ button: "middle" });
  await p.mouse.move(996, 578, { steps: 6 });
  await p.mouse.up({ button: "middle" });
  await snap("rotate");
  for (let i = 0; i < 3; i++) await p.mouse.wheel(0, -490);
  await p.mouse.down({ button: "middle" });
  await p.mouse.move(1022, 313, { steps: 4 });
  await p.mouse.up({ button: "middle" });
  await snap("close");
  await p.keyboard.press("Backslash");
  await p.keyboard.down("j");
  await p.keyboard.press("q");
  await snap("swing");
  await p.keyboard.press("Backslash");
  await p.keyboard.up("j");
  await p.keyboard.press("Escape");
  await click("menu");
  await click("pick:3");
  await click("challenges");
  await click("duel:4");
  await snap("tyrant");
  await p.keyboard.press("f");
  await snap("lightning");
  await p.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log(
    "Retina, live model rotation, all heroes, attack preview, orbit, reset, boss and ultimate passed.",
  );
} finally {
  await br.close();
}
