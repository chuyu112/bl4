import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
const study = process.argv.includes("--study");
const out = study ? "checks/tripo/proofs" : "checks/portraits";
fs.mkdirSync(out, { recursive: true });
const br = await chromium.launch({ channel: "chrome" });
try {
  const ww = study ? 2160 : 3840,
    hh = study ? 1350 : 2160;
  const p = await br.newPage({
    viewport: { width: ww / 2, height: hh / 2 },
    deviceScaleFactor: 2,
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e.message.slice(0, 165));
  });
  p.on("console", (e) => {
    if (e.type() === "error") {
      errors.push(e);
      console.log(e.text().slice(0, 195));
    }
  });
  p.setDefaultTimeout(22000);
  const a = Date.now();
  await p.goto(
    pathToFileURL(
      path.resolve(study ? "checks/tripo/pilot.html" : "dist/烬誓.html"),
    ).href + "#gallery",
  );
  await p.waitForSelector("main[data-ready=yes]");
  assert.equal(await p.locator("main").getAttribute("data-screen"), "inspect");
  console.log("ready", Date.now() - a);
  const click = (act) =>
    p
      .locator('[data-act="' + act + '"]')
      .first()
      .click();
  const capture = async (n) => {
    await p.waitForTimeout(385);
    const image = await p.screenshot({
      path: out + "/" + n + ".jpg",
      type: "jpeg",
      quality: 97,
    });
    const stat = await sharp(image).metadata();
    assert.equal(stat.width, ww);
    assert.equal(stat.height, hh);
    assert((await sharp(image).stats()).channels[0].stdev > 13);
    return image;
  };
  const buffer = await p.locator("#realm").evaluate((c) => {
    const gl = c.getContext("webgl2");
    return [gl.drawingBufferWidth, gl.drawingBufferHeight];
  });
  if (!study) assert.deepEqual(buffer, [3840, 2160]);
  await click("formation");
  await p.waitForSelector(".company-name");
  assert.equal(await p.locator(".company-name").count(), 5);
  await capture("formation");
  await click("portraitMode");
  assert(!(await p.locator(".company-names").isVisible()));
  const screenshot = await capture("company");
  await p.mouse.click(ww / 4, hh / 4);
  assert(await p.locator(".company-names").isVisible());
  await p.keyboard.press("2");
  assert(await p.locator('[data-act="look:1"].chosen').isVisible());
  await click("portraitMode");
  await p.keyboard.press("Escape");
  assert(await p.locator(".exhibit-nav").isVisible());
  await click("formation");
  await click("look:3");
  assert(await p.locator('[data-act="look:3"].chosen').isVisible());
  if (!study) {
    for (const actor of Array.from({ length: 21 }, (_, i) => i)) {
      if (actor === 5) await click("exhibit:1");
      if (actor === 10) await click("exhibit:2");
      await click("look:" + actor);
      await capture("view-" + actor);
      if (actor >= 10) continue;
      await click("portraitMode");
      await p.mouse.wheel(0, -650);
      await p.waitForTimeout(131);
      await p.mouse.wheel(0, -530);
      await p.waitForTimeout(131);
      await p.mouse.wheel(0, -620);
      await p.waitForTimeout(131);
      await p.mouse.wheel(0, -510);
      await capture("bust-" + actor);
      await p.keyboard.press("Escape");
    }
  }
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("main").getAttribute("data-screen"), "menu");
  if (!study) {
    await p.goto(
      pathToFileURL(path.resolve("dist/烬誓.html")).href + "#formation",
    );
    await p.reload();
    await p.waitForSelector(".company-name");
    await p.keyboard.press("5");
    assert(await p.locator('[data-act="look:4"].chosen').isVisible());
    await click("confirmLook");
    await click("new");
    assert.equal(await p.locator("main").getAttribute("data-screen"), "fight");
  }
  assert(!errors.length, "error(s) in preview");
  if (!study) fs.writeFileSync("dist/烬誓-五英雄实机.jpg", screenshot);
  console.log("Verified gallery, formation and clean portraits at", ww, hh);
} finally {
  await br.close();
}
