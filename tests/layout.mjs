import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { newRun, randomItem, acquire } from "../src/items.js";
import { lands } from "../src/lands.js";
import { from } from "../src/geometry.js";
mkdirSync("checks", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const click = (act) =>
  p.evaluate((act) => {
    const el = [...document.querySelectorAll("button[data-act]")].find(
      (x) => x.dataset.act === act && x.offsetWidth,
    );
    if (!el)
      throw new Error(
        "Missing action: " +
          act +
          " on " +
          document.querySelector("main").dataset.screen,
      );
    el.click();
  }, act);
const press = (key) => p.keyboard.press(key);
let screens = 0,
  targets = 0,
  maxHeight = 0;
async function check(expected) {
  const { state, issues, buttons, height } = await p.evaluate(() => {
    const main = document.querySelector("main");
    const state = main.dataset.screen;
    const bound = main.getBoundingClientRect();
    const issues = [];
    const measure = (el) => el.getBoundingClientRect();
    const visible = (el) =>
      !!el.offsetWidth && getComputedStyle(el).visibility !== "hidden";
    const text = (el) => el.dataset.act || el.className || el.tagName;
    let buttons = 0;
    for (const el of document.querySelectorAll(
      ".panel,.select,.subaction,.menu-foot,button,#chart,input[type=range]",
    )) {
      if (!visible(el)) continue;
      let rect = measure(el);
      if (
        rect.left < bound.left - 1 ||
        rect.top < bound.top - 1 ||
        rect.right > bound.right + 1 ||
        rect.bottom > bound.bottom + 1
      ) {
        issues.push([text(el), "outside", rect.toJSON()]);
      }
      if (
        el.matches("button,#chart,input[type=range]") &&
        getComputedStyle(el).pointerEvents !== "none" &&
        !el.disabled
      ) {
        const hit = document.elementFromPoint(
          rect.x + rect.width * 0.5,
          rect.y + rect.height * 0.5,
        );
        if (!el.contains(hit))
          issues.push([text(el), "occluded", hit?.outerHTML.slice(0, 120)]);
        buttons++;
      }
    }
    const sub = document.querySelector(".subaction"),
      foot = document.querySelector(".menu-foot");
    if (sub && foot && measure(sub).bottom >= measure(foot).top)
      issues.push(["footer overlaps selection"]);
    return {
      state,
      issues,
      buttons,
      height: document.querySelector(".panel")?.offsetHeight || 0,
    };
  });
  if (state !== expected || issues.length)
    await p.screenshot({
      path: "checks/layout-" + expected + ".jpg",
      quality: 92,
    });
  assert.equal(state, expected);
  assert.deepEqual(
    issues,
    [],
    expected + " " + JSON.stringify(issues.slice(0, 4)),
  );
  maxHeight = Math.max(maxHeight, height);
  screens++;
  targets += buttons;
}
try {
  const r = newRun(4, false, 3872);
  r.l = 3;
  r.level = 30;
  r.gold = 570000;
  r.parts = 9807;
  r.stage.lit = true;
  r.stage.position = from(lands[3].camp);
  r.known = Array.from({ length: 12 }, (_, i) => i);
  r.perks = [0, 1, 2];
  for (let i = 0; i < 104; i++) {
    const it = randomItem(r, 3, i % 6);
    it.rank = 3;
    acquire(r, it);
  }
  await p.addInitScript(
    (r) =>
      localStorage.setItem(
        "ember-oath-v2",
        JSON.stringify({
          schema: 2,
          h: 4,
          hard: false,
          options: { muted: true },
          runs: { "4-0": r },
          book: [0, 1, 2, 3, 4],
        }),
      ),
    r,
  );
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]");
  await p.addStyleTag({
    content:
      "*,*:before,*:after{animation:none!important;transition:none!important}",
  });
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1080, 850],
    [800, 510],
    [2560, 1440],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(
      () =>
        Math.abs(
          document.querySelector("main").getBoundingClientRect().width -
            Math.min(innerWidth, innerHeight * 1.6),
        ) < 1,
    );
    for (let i = 0; i < 5; i++) {
      await click("pick:" + i);
      await check("menu");
    }
    for (const act of ["help", "book", "records", "challenges", "settings"]) {
      await click(act);
      await check(act);
      if (act === "settings") {
        await click("controls");
        await check("controls");
        await press("Escape");
      }
      await press("Escape");
      await check("menu");
    }
    await click("new");
    await check("fight");
    await press("b");
    await check("bag");
    for (let batch = 0; batch < 3; batch++) {
      const ids = await p
        .locator('button.gear[data-act^="inspect:"]')
        .evaluateAll((a) => a.map((e) => e.dataset.act));
      assert.equal(ids.length, batch === 2 ? 26 : 36);
      for (const id of ids) {
        await click(id);
        await check("bag");
      }
      await p
        .locator(".pager .pagekey")
        .last()
        .evaluate((el) => el.click());
    }
    await press("k");
    await check("talents");
    await click("swapstudy");
    await check("talents");
    await press("Escape");
    await press("m");
    await check("map");
    await press("Escape");
    await press("Escape");
    await check("pause");
    await click("menu");
  }
  assert.deepEqual(errors, []);
  console.log(
    screens,
    "views at 5 window sizes,",
    targets,
    "visible controls checked, tallest panel",
    maxHeight,
    "of 900.",
  );
} finally {
  await browser.close();
}
