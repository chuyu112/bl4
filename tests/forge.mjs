import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import {
  newRun,
  acquire,
  randomItem,
  imprints,
  improve,
  salvage,
  engrave,
  purchase,
  stock,
} from "../src/items.js";
import { lands } from "../src/lands.js";
import { from } from "../src/geometry.js";
import assert from "node:assert/strict";
for (let k = 0; k < 6; k++) {
  const r = newRun(2, false, 181 + k);
  r.gold = 800;
  r.parts = 50;
  acquire(r, randomItem(r, 0, k));
  let leg = randomItem(r, 3, k),
    rare = randomItem(r, 2, k);
  acquire(r, leg);
  acquire(r, rare);
  const mods = JSON.stringify(rare.mods);
  assert(salvage(r, leg.id));
  assert.deepEqual(imprints(r, rare), [leg.legend]);
  assert(improve(r, rare));
  assert(engrave(r, rare, leg.legend));
  assert.equal(rare.legend, leg.legend);
  assert.equal(rare.q, 3);
  assert.equal(rare.rank, 1);
  assert.equal(JSON.stringify(rare.mods), mods);
  assert(!engrave(r, rare, leg.legend));
  const p = stock(r)[0].price;
  let prev = r.gold;
  assert(purchase(r, 0));
  assert(!purchase(r, 0));
  assert.equal(r.gold, prev - p);
}
const br = await chromium.launch({ channel: "chrome" });
const p = await br.newPage({ viewport: { width: 1440, height: 900 } });
let errors = [];
p.on("pageerror", (e) => errors.push(e));
const html = pathToFileURL(process.cwd() + "/dist/烬誓.html").href;
const press = (k) => p.keyboard.press(k);
const click = (a) =>
  p
    .locator('[data-act="' + a + '"]:visible')
    .first()
    .click({ timeout: 4000 });
const state = async (mode) =>
  assert.equal(
    await p.evaluate(() => document.querySelector("main").dataset.screen),
    mode,
  );
const snap = async (name) => {
  await p.waitForTimeout(250);
  await p.screenshot({ path: "checks/shop-" + name + ".jpg", quality: 93 });
};
const read = () =>
  p.evaluate(
    () => JSON.parse(localStorage.getItem("ember-oath-v2")).runs["2-0"],
  );
try {
  await p.goto(html);
  await p.waitForSelector("main[data-ready=yes]");
  const r = newRun(2, false, 222);
  r.l = 2;
  r.stage.position = from(lands[2].camp);
  r.level = 14;
  r.gold = 1650;
  r.parts = 25;
  for (let k = 0; k < 83; k++)
    acquire(r, randomItem(r, k < 6 ? 3 : k % 4, k % 6));
  let leg = randomItem(r, 3, 1),
    rare = randomItem(r, 2, 1);
  acquire(r, rare);
  acquire(r, leg);
  assert.equal(r.bag.length, 79);
  await p.evaluate((r) => {
    const v = JSON.parse(localStorage.getItem("ember-oath-v2"));
    v.h = r.h;
    v.runs["2-0"] = r;
    v.options.muted = true;
    localStorage.setItem("ember-oath-v2", JSON.stringify(v));
  }, r);
  await p.reload();
  await p.waitForSelector("main[data-ready=yes]");
  await click("new");
  await press("g");
  await press("g");
  await state("shop");
  await snap("wares");
  let cost = (await read()).stage.stock[2].price;
  await click("purchase:2");
  assert.equal((await read()).gold, 1650 - cost);
  await click("refresh");
  assert.equal((await read()).gold, 1650 - cost - 75);
  await click("bag");
  await state("bag");
  await click("inspect:" + leg.id);
  await click("lock:" + leg.id);
  assert(
    (await p.locator('[data-act="salvage:' + leg.id + '"]').count()) === 0,
  );
  await snap("locked");
  await click("lock:" + leg.id);
  await click("salvage:" + leg.id);
  await state("salvage");
  await snap("confirm");
  await click("scrap:" + leg.id);
  await state("bag");
  await click("inspect:" + rare.id);
  await snap("rare");
  await click("scribe:" + rare.id);
  await state("scribe");
  await snap("scribe");
  await click("imprint:" + rare.id + ":" + leg.legend);
  await state("bag");
  await click("forge:" + rare.id);
  await click("lock:" + rare.id);
  await p.locator(".pager button").last().click();
  await snap("page2");
  await click("recycle");
  await click("confirmSalvage");
  await click("sort");
  await click("best");
  await click("shop");
  await state("shop");
  await press("Escape");
  await press("Escape");
  await click("menu");
  await state("menu");
  await p.reload();
  await p.waitForSelector("main[data-ready=yes]");
  const after = await read(),
    kept = [...after.bag, ...after.equipped].find((it) => it.id === rare.id);
  assert(
    kept.lock && kept.rank === 1 && kept.q === 3 && kept.legend === leg.legend,
  );
  assert(after.bag.every((i) => i.q >= 2 || i.lock));
  assert.equal(after.stage.refresh, 1);
  assert.deepEqual(errors, []);
  console.log(
    "Shop, paging, inventory lock, recycle and 6 engraving slots passed.",
  );
} catch (e) {
  await snap("failed");
  console.log(errors.map((e) => e.message).slice(0, 3));
  throw e;
} finally {
  await br.close();
}
