import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { newRun, randomItem, acquire } from "../src/items.js";
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({ viewport: { width: 1440, height: 900 } });
  const err = [];
  p.on("pageerror", (e) => {
    err.push(e);
    console.error(e);
  });
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text());
  });
  p.setDefaultTimeout(6000);
  const click = (s) =>
      p
        .locator('[data-act="' + s + '"]')
        .first()
        .click(),
    key = (k) => p.keyboard.press(k),
    snap = async (n) => {
      await p.waitForTimeout(420);
      await p.screenshot({ path: "checks/" + n + ".jpg", quality: 91 });
    };
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]");
  await snap("select0");
  await click("pick:2");
  await snap("select2");
  await click("book");
  await snap("book");
  await key("Escape");
  await click("settings");
  await snap("settings");
  await key("Escape");
  await click("help");
  await snap("help");
  await key("Escape");
  await click("new");
  await snap("start");
  await p.keyboard.down("j");
  await key("q");
  await key("f");
  await p.waitForTimeout(393);
  await snap("attack");
  await p.keyboard.up("j");
  await key("b");
  await snap("bag0");
  await key("Escape");
  await key("m");
  await snap("map0");
  await p.locator("#chart").click({ position: { x: 155, y: 205 } });
  await p.waitForTimeout(1000);
  await snap("travel");
  await key("Escape");
  await snap("pause2");
  await click("menu");
  const r = newRun(4, false, 8765);
  r.level = 21;
  r.gold = 735;
  r.parts = 37;
  r.l = 3;
  r.runes = [1, 2, 0, 0, 1];
  r.passives = [1, 1, 0, 2, 0];
  for (let i = 0; i < 34; i++)
    acquire(r, randomItem(r, i < 6 || i >= 26 ? 3 : i % 3, i % 6));
  await p.evaluate((r) => {
    let v = JSON.parse(localStorage.getItem("ember-oath-v2"));
    v.h = r.h;
    v.runs["4-0"] = r;
    localStorage.setItem("ember-oath-v2", JSON.stringify(v));
  }, r);
  await p.reload();
  await p.waitForSelector("main[data-ready=yes]");
  await snap("select4");
  await click("new");
  await key("b");
  await snap("bagfull");
  await click("forge:34");
  await click("equip:34");
  await snap("wear");
  await key("k");
  await snap("tree");
  await click("rune:3:2");
  await click("passive:1");
  await click("swapstudy");
  await click("mastery:2");
  await snap("mastery");
  await key("Escape");
  await key("m");
  await snap("map3");
  await key("Escape");
  await key("Escape");
  await click("menu");
  const saved = await p.evaluate(
    () => JSON.parse(localStorage.getItem("ember-oath-v2")).runs["4-0"],
  );
  assert.equal(saved.equipped[3].id, 34);
  assert.equal(saved.equipped[3].rank, 1);
  assert.equal(saved.runes[3], 2);
  assert.equal(saved.passives[1], 2);
  assert.equal(saved.mastery[2], 1);
  assert.deepEqual(err, []);
  console.log("UX passed");
} finally {
  await br.close();
}
