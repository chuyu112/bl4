import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { newRun } from "../src/items.js";
import { from } from "../src/geometry.js";
import { lands } from "../src/lands.js";
fs.mkdirSync("checks", { recursive: true });
const summaries = [];
const duels = process.argv.includes("--duels");
const prefix = duels ? "checks/uhd-duel-" : "checks/uhd-";
const target = duels ? "checks/4k-duels.json" : "checks/4k-measurements.json";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (let level of process.argv.includes("--all") ? [0, 1, 2, 3, 4] : [0]) {
    const p = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 2,
      offline: true,
    });
    const errors = [];
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 620));
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message.slice(0, 120));
    });
    const click = (key) =>
      p
        .locator('button[data-act="' + key + '"]:visible')
        .first()
        .click({ timeout: 7500 });
    if (duels) {
      await p.addInitScript(() =>
        localStorage.setItem(
          "ember-oath-v2",
          JSON.stringify({
            schema: 2,
            options: { muted: false, detail: true },
          }),
        ),
      );
    } else if (level) {
      const r = newRun(level, false, 13161);
      r.level = 30;
      r.l = level;
      r.stage.lit = true;
      r.stage.position = from(lands[level].camp);
      await p.addInitScript(
        (run) =>
          localStorage.setItem(
            "ember-oath-v2",
            JSON.stringify({
              schema: 2,
              h: run.h,
              hard: false,
              runs: { [run.h + "-0"]: run },
              options: { muted: false, detail: true },
            }),
          ),
        r,
      );
    }
    await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
    await p.waitForSelector("main[data-ready=yes]");
    await click("mute");
    if (duels) await click("mode");
    await click("pick:" + level);
    if (duels) {
      await click("challenges");
      await click("duel:" + level);
    } else await click("new");
    await p.waitForTimeout(600);
    const verifyField = async () => {
      assert.equal(
        await p.locator("main").getAttribute("data-screen"),
        "fight",
      );
      if (duels)
        assert(
          (await p.locator("#bossbar b").textContent()).startsWith(
            lands[level].boss,
          ),
        );
      else
        assert.equal(
          await p.locator(".qtitle strong").textContent(),
          lands[level].name,
        );
    };
    await verifyField();
    const data = await p.evaluate(() => {
      let canvas = document.querySelector("#realm"),
        gl = canvas.getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info"),
        rect = canvas.getBoundingClientRect();
      return [
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
        rect.width,
        rect.height,
        ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      ];
    });
    console.log("Actual backing buffer, viewport, GPU", data);
    assert.deepEqual(
      data.slice(0, 4).map(Math.round),
      [3840, 2160, 1920, 1080],
    );
    await p.screenshot({
      path: prefix + "start" + level + ".jpg",
      quality: 94,
    });
    await p.keyboard.down("j");
    if (duels) await p.keyboard.down("w");
    await p.keyboard.press("q");
    await p.waitForTimeout(680);
    if (duels) await p.keyboard.up("w");
    await p.evaluate((duels) => {
      const c = document.querySelector("#realm"),
        gl = c.getContext("webgl2");
      let prev = 0,
        queue = [],
        data = (window.stats4 = {
          ms: [],
          elapsed: 0,
          lateUploads: 0,
          pending: 0,
          ok: 0,
          failed: 0,
          errors: 0,
          peak: 0,
          skipped: 0,
        }),
        done = false;
      let start;
      // Count large, newly uploaded images only. An emergency summoning
      // wave must not decode or upload a costume on its first attack.
      for (const method of ["texImage2D", "texSubImage2D"]) {
        const send = gl[method];
        gl[method] = function (...a) {
          if (!done && a.at(-1)?.width >= 1024) data.lateUploads++;
          return send.apply(this, a);
        };
      }
      // GPU fences confirm that submitted work completes without a growing queue.
      function loop(t) {
        while (queue.length) {
          const st = gl.clientWaitSync(queue[0], 0, 0);
          if (st === gl.TIMEOUT_EXPIRED) break;
          if (st === gl.WAIT_FAILED) data.failed++;
          else data.ok++;
          gl.deleteSync(queue.shift());
        }
        data.pending = queue.length;
        if (
          duels &&
          document.querySelector("main").dataset.screen === "duelEnd"
        )
          done = true;
        if (done) {
          if (queue.length) requestAnimationFrame(loop);
          return;
        }
        if (document.querySelector("main").dataset.screen !== "fight")
          data.skipped++;
        if (duels)
          data.ending = document.querySelector("#bossbar b")?.textContent;
        start ??= performance.now();
        data.elapsed = performance.now() - start;
        if (prev) data.ms.push(t - prev);
        prev = t;
        queue.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
        data.peak = Math.max(data.peak, queue.length);
        if (gl.getError() !== gl.NO_ERROR) data.errors++;
        requestAnimationFrame(loop);
      }
      window.end4 = () => {
        done = true;
      };
      requestAnimationFrame(loop);
    }, duels);
    if (duels) {
      // Move in a loop for long enough to reach the reinforcement wave.
      const moves = ["a", "w", "d", "s"];
      for (let s = 0; s < (level === 4 ? 90 : 56); s++) {
        if ((await p.locator("main").getAttribute("data-screen")) !== "fight")
          break;
        if (s % 5 === 0) {
          for (const k of moves) await p.keyboard.up(k);
          await p.keyboard.down(moves[(s / 5) % 4]);
          if (s % 10 === 5) await p.keyboard.press("Space");
        }
        if (s % 7 === 5) await p.keyboard.press("1");
        await p.keyboard.press(["q", "e", "r", "f"][s % 4]);
        await p.waitForTimeout(225);
      }
      for (const k of moves) await p.keyboard.up(k);
    } else {
      if (!level) await p.keyboard.down("w");
      for (const key of [
        "e",
        "r",
        "q",
        "f",
        "Space",
        "q",
        "e",
        "r",
        "f",
        "q",
      ]) {
        if (level) await p.keyboard.press("BracketRight");
        await p.keyboard.press(key);
        await p.waitForTimeout(level ? 525 : 900);
      }
    }
    await p.keyboard.up("j");
    await p.keyboard.up("w");
    await p.evaluate(() => window.end4());
    await p.waitForTimeout(250);
    const stats = await p.evaluate(() => {
      let { ms, ...rest } = stats4;
      ms.sort((a, b) => a - b);
      return {
        ...rest,
        frames: ms.length,
        meanFPS: +((ms.length * 1000) / ms.reduce((a, b) => a + b, 0)).toFixed(
          2,
        ),
        p50ms: ms[Math.floor(0.5 * ms.length)],
        p95ms: ms[Math.floor(0.95 * ms.length)],
        p99ms: ms[Math.floor(0.99 * ms.length)],
        long: ms.filter((x) => x > 34).length,
        wallFPS: +((1000 * ms.length) / rest.elapsed).toFixed(2),
        worstMs: +ms.at(-1).toFixed(2),
        kills: document.querySelector(".qcount")?.innerText,
      };
    });
    if (duels) assert(stats.ending.startsWith(lands[level].boss));
    else await verifyField();
    const result = {
      chapter: level + 1,
      name: duels ? lands[level].boss : lands[level].name,
      buffer: data.slice(0, 2),
      viewport: data.slice(2, 4),
      gpu: data[4],
      ...stats,
    };
    console.log(result);
    summaries.push(result);
    fs.writeFileSync(
      target,
      JSON.stringify(
        { browser: browser.version(), levels: summaries },
        null,
        2,
      ) + "\n",
    );
    assert.equal(stats.lateUploads, 0);
    assert.equal(stats.skipped, 0);
    assert.deepEqual(errors, []);
    assert.equal(stats.failed + stats.errors + stats.pending, 0);
    assert(stats.ok >= stats.frames && stats.frames > 150);
    await p.screenshot({
      path: prefix + "court" + level + ".jpg",
      quality: 94,
    });
    await p.close();
  }
} finally {
  await browser.close();
}
