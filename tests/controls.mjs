import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { actions, keyName, remap, resolve } from "../src/bindings.js";
const opts = {};
for (let i = 0; i < 180; i++) {
  const a = actions[i % 12][0],
    k = [...actions.map((v) => v[0]), "ArrowLeft", "KeyX", "KeyY"][
      (i * 7) % 15
    ];
  assert(remap(opts, a, k));
  assert.equal(resolve(opts, k), a);
  assert.equal(new Set(actions.map(([c]) => keyName(opts, c))).size, 12);
}
mkdirSync("checks", { recursive: true });
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({ viewport: { width: 1280, height: 720 } }),
    err = [];
  p.setDefaultTimeout(6600);
  p.on("pageerror", (e) => {
    err.push(e);
    console.error(e.message.slice(0, 250));
  });
  const click = (s) =>
      p
        .locator('button[data-act="' + s + '"]:visible')
        .first()
        .click(),
    press = (k) => p.keyboard.press(k);
  const screen = async (s) =>
    assert.equal(await p.locator("main").getAttribute("data-screen"), s);
  const read = () =>
    p.evaluate(() => {
      window.flushGame();
      return JSON.parse(localStorage.getItem("ember-oath-v2"));
    });
  // Under GPU contention wall time can elapse before the next input tick.
  // Observe the real game clock, then assert the saved cooldown and position.
  const advance = async (slot, seconds) => {
    const target = (await read()).runs[slot].time + seconds;
    await p.waitForFunction(
      ([id, t]) => {
        if (document.querySelector("main").dataset.screen !== "fight")
          throw new Error("Unexpected exit or loss of focus");
        window.flushGame();
        return (
          JSON.parse(localStorage.getItem("ember-oath-v2")).runs[id].time >= t
        );
      },
      [slot, target],
      { polling: 45, timeout: 4800 },
    );
  };
  const ready = () => p.waitForSelector("main[data-ready=yes]");
  const snap = (n) =>
    p.screenshot({ path: "checks/" + n + ".jpg", quality: 91 });
  const label = (cmd) =>
    p.locator('button[data-act="bind:' + cmd + '"] kbd').textContent();
  const bind = async (cmd, key) => {
    await click("bind:" + cmd);
    await press(key);
  };
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await ready();
  await click("mute");
  await click("pick:1");
  await click("settings");
  await click("toggle:detail");
  await click("toggle:fps");
  await click("controls");
  await screen("controls");
  await bind("KeyQ", "x");
  assert.equal(await label("KeyQ"), "X");
  await bind("KeyE", "r");
  assert.equal(await label("KeyR"), "E");
  await bind("KeyW", "ArrowUp");
  await bind("KeyG", "z");
  await bind("Space", "b");
  assert.equal(await label("Space"), "请按键");
  await press("Escape");
  assert.equal(await label("Space"), "空格");
  await p.waitForTimeout(400);
  await snap("controls");
  await click("prefs");
  await click("back");
  await screen("menu");
  await p.reload();
  await ready();
  const s = await read();
  assert.equal(s.h, 1);
  assert.equal(s.options.layout.KeyW, "ArrowUp");
  assert.equal(s.options.detail, true);
  assert.equal(s.options.fps, true);
  await click("new");
  await screen("fight");
  assert.equal(await p.locator("#stage").getAttribute("width"), "2400");
  assert.equal(await p.locator("#stage").getAttribute("height"), "1350");
  assert.equal(await p.locator("#hud .s1 kbd").textContent(), "X");
  assert.match(await p.locator(".mission").innerText(), /Z/);
  await press("m");
  assert.match(await p.locator(".log").innerText(), /Z/);
  await press("Escape");
  const run = async () => (await read()).runs["1-0"];
  await press("q");
  await advance("1-0", 0.13);
  assert.equal((await run()).stage.vitals.cd[1], 0);
  await press("x");
  await advance("1-0", 0.18);
  assert.ok((await run()).stage.vitals.cd[1] > 0);
  const first = (await run()).stage.position;
  await p.keyboard.down("ArrowUp");
  await advance("1-0", 0.5);
  await p.keyboard.up("ArrowUp");
  let next = (await run()).stage.position;
  assert(next.y < first.y - 48);
  await p.waitForFunction(() =>
    document.querySelector("#fps").textContent.includes("FPS"),
  );
  await snap("hd");
  await press("Escape");
  await screen("pause");
  await click("settings");
  await click("controls");
  await click("clearbind");
  await press("Escape");
  await press("Escape");
  await screen("pause");
  await click("resume");
  assert.equal(await p.locator("#hud .s1 kbd").textContent(), "Q");
  assert.equal((await read()).options.layout, null);
  await press("Escape");
  await click("menu");
  await click("pick:0");
  await click("new");
  const knight = async () => (await read()).runs["0-0"].stage.position;
  const before = await knight();
  await p.mouse.move(579, 540);
  await p.mouse.down();
  // In the pulled-back camera the hero's feet are at (640,391). Use a
  // definite northern target, then reverse while keeping the button held.
  await p.mouse.move(660, 223, { steps: 10 });
  await advance("0-0", 0.46);
  let middle = await knight();
  await p.mouse.move(690, 574, { steps: 12 });
  await advance("0-0", 0.49);
  await p.mouse.up();
  let after = await knight();
  console.log("Mouse drag", before, middle, after);
  assert(middle.y < before.y - 35 && after.y > middle.y + 35);
  assert.deepEqual(err, []);
  console.log(
    "Rebinding, reserved keys, saved HD controls, live remapping and continuous ground movement passed",
  );
} finally {
  await br.close();
}
