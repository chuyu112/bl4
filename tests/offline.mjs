// Keep both launches in one disposable profile so this tests a real disk reload.
import { chromium } from "playwright-core";
import { mkdtemp, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const folder = await mkdtemp(join(tmpdir(), "ember-offline-"));
const link = pathToFileURL(process.cwd() + "/dist/烬誓.html").href;
const remote = [],
  errors = [];
let context, p;
async function boot() {
  context = await chromium.launchPersistentContext(folder, {
    channel: "chrome",
    headless: true,
    offline: true,
    viewport: { width: 1180, height: 750 },
  });
  p = context.pages()[0] || (await context.newPage());
  p.on("request", (req) => {
    if (/^https?:/.test(req.url())) remote.push(req.url().slice(0, 130));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(link);
  await p.waitForSelector("main[data-ready=yes]");
  assert.equal(await p.evaluate(() => navigator.onLine), false);
  assert.equal(await p.locator("video,iframe").count(), 0);
}
const click = (a) =>
  p
    .locator('button[data-act="' + a + '"]:visible')
    .first()
    .click({ timeout: 5000 });
const read = () =>
  p.evaluate(() => JSON.parse(localStorage.getItem("ember-oath-v2")));
try {
  await boot();
  await click("mute");
  await click("pick:3");
  await click("new");
  await p.keyboard.down("j");
  await p.keyboard.press("q");
  await p.waitForFunction(
    () => /击杀 [1-9]/.test(document.querySelector(".qcount")?.textContent),
    null,
    { timeout: 9500 },
  );
  await p.keyboard.up("j");
  await p.keyboard.press("Escape");
  const before = await read(),
    r = before.runs["3-0"];
  assert(r.time > 0 && r.kills > 0);
  await context.close();
  context = null;
  await boot();
  const after = await read();
  assert.deepEqual(after.runs, before.runs);
  assert.equal(after.h, 3);
  assert(after.options.muted);
  assert.match(await p.locator('[data-act="new"]').textContent(), /继续征途/);
  await click("new");
  await p.waitForFunction(
    () => document.querySelector("main").dataset.screen === "fight",
  );
  assert.match(await p.locator(".qcount").innerText(), /击杀 [1-9]/);
  await p.keyboard.press("Escape");
  await click("menu");
  await click("pick:1");
  await click("mode");
  await click("new");
  await p.keyboard.press("Escape");
  const next = await read();
  assert.deepEqual(Object.keys(next.runs).sort(), ["1-1", "3-0"]);
  assert(next.runs["3-0"].kills >= r.kills);
  assert.deepEqual(remote, []);
  assert.deepEqual(errors, []);
  console.log(
    "Offline file launch, real browser restart, resume, persistent settings and separate difficulty slots passed.",
    r.kills,
    "kills before quit.",
  );
} finally {
  if (context) await context.close();
  await rm(folder, { recursive: true, force: true });
}
