// Check the exact macOS entry point outside of the signed app. Simulate a damaged
// installation only in a fresh temporary directory, never in a real app.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, rename, rm, writeFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const base = await mkdtemp(path.join(tmpdir(), "ember-boot-"));
const folder = path.join(base, "Resources");
const file = (name) => path.join(folder, name);
const url = pathToFileURL(file("index.html")).href;
const build = (...args) =>
  execFileSync(process.execPath, ["mac-assets.mjs", folder, ...args], {
    stdio: "pipe",
  });
let browser;
try {
  await mkdir(folder);
  build();
  build("--verify");
  assert((await stat(file("index.html"))).size < 128 * 1024);
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1024, height: 640 },
  });
  p.setDefaultTimeout(15000);
  const remote = [];
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) remote.push(r.url().slice(0, 80));
  });
  await p.addInitScript(() => {
    window.ticks = [];
    const observer = new MutationObserver(() => {
      const el = document.querySelector("#boot [role=progressbar]");
      if (!el) return;
      const amount = Number(el.getAttribute("aria-valuenow"));
      if (amount !== window.ticks.at(-1)) window.ticks.push(amount);
    });
    observer.observe(document, {
      attributes: true,
      subtree: true,
      attributeFilter: ["aria-valuenow"],
    });
  });
  // The real first script is purposely omitted, then the second, and
  // finally restored. No network access and no external fallback.
  const entry = file("engine.js"),
    data = file("media.js");
  await rename(entry, entry + ".saved");
  await rename(data, data + ".saved");
  await writeFile(entry, "");
  await p.goto(url);
  const retry = p.locator("#boot em");
  await p.waitForFunction(() =>
    document.querySelector("#boot em")?.textContent.includes("点击重试"),
  );
  assert.match(await retry.textContent(), /失败/);
  await rename(data + ".saved", data);
  await rename(entry, entry + ".blank");
  await Promise.all([p.waitForEvent("load"), retry.click()]);
  await p.waitForFunction(() =>
    document.querySelector("#boot em")?.textContent.includes("点击重试"),
  );
  assert.match(await retry.textContent(), /失败/);
  assert.throws(() => build("--verify"));
  // Watchdog and image failure, using a tiny fault-injection substitute.
  await writeFile(entry, "window.gameLoaded = new Promise(() => {});");
  await p.clock.install();
  await p.reload();
  await p.clock.fastForward(13000);
  assert.match(await retry.textContent(), /继续等待/);
  await writeFile(
    entry,
    "window.gameLoaded = Promise.reject(Error('test asset'));",
  );
  await p.reload();
  await p.waitForFunction(() =>
    document.querySelector("#boot em")?.textContent.includes("点击重试"),
  );
  assert.match(await retry.textContent(), /失败/);
  await rename(entry + ".saved", entry);
  build("--verify");
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message.slice(0, 100)));
  await Promise.all([p.waitForEvent("load"), retry.click()]);
  await p.waitForSelector(
    'main[data-ready=yes][data-engine="3d"][data-screen=menu]',
  );
  assert.equal(await p.locator("#boot").count(), 0);
  const steps = await p.evaluate(() => ticks);
  assert.equal(steps[0], 6);
  assert(
    steps.includes(32) && steps.includes(50) && steps.at(-1) > 80,
    steps.join(),
  );
  assert.deepEqual(
    steps,
    [...steps].sort((a, b) => a - b),
  );
  await p.locator("button[data-act='pick:3']").click();
  await p.locator("button[data-act='new']").click();
  await p.waitForSelector("main[data-screen=fight] .qcount");
  await p.keyboard.press("Escape");
  await p.waitForSelector("main[data-screen=pause]");
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  console.log(
    "Offline Mac payload passed two missing scripts, slow startup, failed art, retry, " +
      steps.length +
      " progress updates, menu, battle and pause.",
  );
} finally {
  await browser?.close();
  await rm(base, { recursive: true, force: true });
}
