// Validate the shipping gallery with a controlled clock, exclusively through
// its own controls. Fixed frames must still support orbit, tilt and pan.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
import sharp from "sharp";
const dest = "checks/poses/";
fs.mkdirSync(dest, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const small = process.argv.includes("--quick"),
    width = small ? 1440 : 1920,
    height = small ? 900 : 1080;
  const p = await browser.newPage({
    offline: true,
    viewport: { width, height },
    deviceScaleFactor: small ? 1 : 2,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 256));
  });
  p.setDefaultTimeout(20000);
  await p.addInitScript(() => {
    let list = [],
      t = 0;
    window.requestAnimationFrame = (f) => list.push(f);
    window.framesFor = (n, rate = 1) => {
      while (n--) {
        t += (1000 * rate) / 60;
        for (const f of list.splice(0)) f(t);
      }
    };
    localStorage.setItem(
      "ember-oath-v2",
      JSON.stringify({ schema: 2, options: { muted: true } }),
    );
  });
  await p.goto(
    pathToFileURL(process.cwd() + "/dist/烬誓.html").href + "#gallery",
  );
  await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  const draw = async (n = 1, rate = 1) =>
    p.evaluate(([n, v]) => window.framesFor(n, v), [n, rate]);
  const click = (a) =>
    p.evaluate((a) => {
      const e = Array.from(document.querySelectorAll("button[data-act]")).find(
        (b) =>
          b.dataset.act === a &&
          b.offsetWidth &&
          getComputedStyle(b).visibility !== "hidden",
      );
      if (!e) throw Error("Missing " + a);
      e.click();
    }, a);
  const pressed = (a) =>
    p.locator('[data-act="playback:' + a + '"]').getAttribute("aria-pressed");
  const key = (k) => p.keyboard.press(k);
  const drag = async (x, y, pan = false) => {
    const z = height / 900;
    if (pan) await p.keyboard.down("Shift");
    await p.mouse.move(width / 2, height / 2);
    await p.mouse.down();
    await p.mouse.move(width / 2 + x * z, height / 2 + y * z, { steps: 4 });
    await p.mouse.up();
    if (pan) await p.keyboard.up("Shift");
  };
  async function snap(label) {
    await p.waitForTimeout(108);
    const b = await p.screenshot({ path: dest + label + ".jpg", quality: 97 });
    const info = await sharp(b).metadata();
    assert.deepEqual(
      [info.width, info.height],
      small ? [1440, 900] : [3840, 2160],
    );
    return b;
  }
  const proof = async () =>
    p.evaluate(() => {
      // Inspect exactly the frame just submitted, before the browser clears it.
      window.framesFor(1);
      const g = document.querySelector("#realm").getContext("webgl2");
      const w = g.drawingBufferWidth,
        h = g.drawingBufferHeight;
      const a = new Uint8Array(w * h * 4);
      g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, a);
      if (g.getError()) throw Error("Readback failed");
      let s = 0,
        u = 0;
      for (let i = 0; i < a.length; i += 16) {
        s += a[i];
        u += (a[i] + 2 * a[i + 1] + a[i + 2]) * i;
      }
      if (s < w * h) throw Error("Empty frame");
      return [s, u];
    });
  await draw(4);
  for (const h of [1, 4, 3, 0, 2]) {
    await click("look:" + h);
    await draw(3);
    await click("playback:slow");
    assert.equal(await pressed("slow"), "true");
    await click("move:" + [2, 4, 1, 1, 0][h]);
    await draw([23, 22, 36, 25, 30][h], 4);
    await key("k");
    assert.equal(await pressed("pause"), "true");
    await draw(2);
    const first = await proof();
    await draw(4, 4);
    assert.deepEqual(await proof(), first, "drift after freeze " + h);
    await click("playback:next");
    const step = await proof();
    assert.notDeepEqual(first, step, "single step " + h);
    if (h === 1) await snap("slow-motion");
    await click("portraitMode");
    assert.equal(await p.locator("#page button:visible").count(), 0);
    await draw(1);
    await drag([23, 19, 75, 23, -7][h], [8, -4, 12, 15, 6][h]);
    const turn = await proof();
    assert.notDeepEqual(step, turn);
    await draw(2);
    assert.deepEqual(await proof(), turn, "turn on frozen time");
    await snap("motion-" + h);
    if ([1, 4, 3].includes(h)) {
      await p.mouse.wheel(0, -280);
      await p.waitForTimeout(86);
      await draw(2);
      const zoom = await proof();
      assert.notDeepEqual(zoom, turn);
      await drag(131, -95, true);
      await draw();
      const pan = await proof();
      assert.notDeepEqual(pan, zoom);
      await snap("detail-" + h);
      await key("Backslash");
      await draw();
    }
    await key("Escape");
    await click("homeCamera");
    await key("Period");
    assert.equal(await pressed("pause"), "true");
    await key("i");
    assert.equal(await pressed("normal"), "true");
    assert.equal(await pressed("pause"), "false");
    const after = await proof();
    await draw(5);
    assert.notDeepEqual(after, await proof(), "resume " + h);
    console.log("Pose controls", h, turn[0]);
  }
  await click("formation");
  await draw(3);
  await key("k");
  await draw();
  const hold = await proof();
  await draw(4);
  assert.deepEqual(hold, await proof());
  await key("Period");
  assert.notDeepEqual(hold, await proof());
  await key("2");
  await draw(2);
  assert.equal(await pressed("pause"), "false");
  await click("fieldTest");
  await draw(3);
  assert.equal(await p.locator("main").getAttribute("data-screen"), "fight");
  assert.deepEqual(errors, []);
  console.log(
    "Gallery slow motion, stills, stepping, rotation, framing, live boss fight passed.",
  );
} finally {
  await browser.close();
}
