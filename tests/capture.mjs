// Capture only the offline product. No stat multipliers or tests embedded
// in the published page. The driver controls the frame clock and inputs.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { lands } from "../src/lands.js";
import { newRun } from "../src/items.js";
import { from } from "../src/geometry.js";
import sharp from "sharp";
export async function capture(br, dir, chapters = [], draft = false) {
  const p = await br.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 142));
  });
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 1300));
  });
  const runs = {};
  for (const i of chapters) {
    const r = newRun(i, false, 285 + 321 * i);
    r.l = i;
    r.level = 3 + i * 4;
    r.stage.lit = false;
    r.stage.position = from(lands[i].spawn);
    runs[i + "-0"] = r;
  }
  await p.addInitScript((runs) => {
    localStorage.setItem(
      "ember-oath-v2",
      JSON.stringify({
        schema: 2,
        h: 0,
        hard: false,
        runs,
        options: { muted: true, detail: true, shake: false },
      }),
    );
    let queue = [],
      time = 0;
    window.requestAnimationFrame = (f) => queue.push(f);
    window.runFrames = (n, step) => {
      for (let i = 0; i < n; i++) {
        time += (1000 * step) / 60;
        for (let f of queue.splice(0)) f(time);
      }
    };
  }, runs);
  const draw = async (n, step = 1) =>
    p.evaluate(([n, step]) => window.runFrames(n, step), [n, step]);
  const action = async (a) =>
    p.evaluate((a) => {
      const el = [
        ...document.querySelectorAll('button[data-act="' + a + '"]'),
      ].find((e) => e.offsetWidth);
      if (!el)
        throw Error(
          "Missing button " +
            a +
            " in " +
            document.querySelector("main").dataset.screen,
        );
      el.click();
    }, a);
  const shot = async (n, mode) => {
    await p.waitForTimeout(127);
    assert.equal(await p.locator("main").getAttribute("data-screen"), mode);
    const dims = await p.evaluate(() => {
      const gl = document.querySelector("#realm").getContext("webgl2");
      return [gl.drawingBufferWidth, gl.drawingBufferHeight, gl.getError()];
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(dims, [3840, 2160, 0]);
    const frame = await p.screenshot({
      path: dir + "/" + n + ".jpg",
      quality: 96,
    });
    const { width, height } = await sharp(frame).metadata();
    assert.deepEqual([width, height], [3840, 2160]);
    if (draft && mode === "fight") {
      const style = await p.addStyleTag({
        content: "#stage{visibility:hidden!important}",
      });
      await p.screenshot({ path: dir + "/layer-" + n + ".jpg", quality: 96 });
      await style.evaluate((e) => e.remove());
    }
    assert.deepEqual(errors, []);
    console.log(n);
  };
  const press = (k) => p.keyboard.press(k);
  const drag = async (x, y) => {
    await p.mouse.move(840, 560);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(840 + x, 560 - y);
    await p.mouse.up({ button: "middle" });
    await p.mouse.move(943, 455);
  };
  await p.goto(
    pathToFileURL(
      path.resolve(draft ? "checks/tripo/pilot.html" : "dist/烬誓.html"),
    ).href,
  );
  await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  return { p, errors, draw, action, shot, press, drag };
}
