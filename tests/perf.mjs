import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("checks", { recursive: true });
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  const hd = process.argv.includes("--hd");
  await p.addInitScript(
    (hd) =>
      localStorage.setItem(
        "ember-oath-v2",
        JSON.stringify({ schema: 2, options: { detail: hd, muted: true } }),
      ),
    hd,
  );
  console.log(hd ? "2160 × 1350" : "1440 × 900");
  const start = Date.now();
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]");
  console.log("Launch ms", Date.now() - start);
  await p.locator('button[data-act="pick:1"]').click();
  await p.locator('button[data-act="new"]').click();
  await p.evaluate(() => {
    window.deltas = [];
    let last;
    function observe(t) {
      if (last != null) window.deltas.push(t - last);
      last = t;
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
  });
  assert.equal(
    await p.locator("#stage").getAttribute("width"),
    hd ? "2160" : "1440",
  );
  await p.keyboard.down("j");
  await p.keyboard.press("q");
  await p.waitForTimeout(900);
  await p.keyboard.down("w");
  for (let j = 0; j < 6; j++) {
    await p.keyboard.press(["e", "r", "f", "q", "Space", "q"][j]);
    await p.waitForTimeout(889);
  }
  await p.keyboard.up("w");
  await p.keyboard.up("j");
  let result = await p.evaluate(() => {
    const a = window.deltas.slice(4).sort((x, y) => x - y);
    return {
      frames: a.length,
      meanFPS: Math.round((1000 * a.length) / a.reduce((s, x) => s + x, 0)),
      medianMs: a[(a.length / 2) | 0],
      p95ms: a[Math.floor(a.length * 0.95)],
      longFrames: a.filter((n) => n > 50).length,
      heapMB: Math.round(performance.memory?.usedJSHeapSize / 1024 / 1024),
      kills: document.querySelector(".qcount").innerText,
    };
  });
  console.log(result);
  assert.deepEqual(errors, []);
  assert(result.frames > 100, "Slow or stalled animation");
  await p.keyboard.press("Escape");
  const prev = await p.evaluate(
    () => document.querySelector(".cornerName div").textContent,
  );
  await p.waitForTimeout(1120);
  assert.equal(
    prev,
    await p.evaluate(
      () => document.querySelector(".cornerName div").textContent,
    ),
  );
  console.log("Pause clock held");
} finally {
  await br.close();
}
