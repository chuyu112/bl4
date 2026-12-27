import { chromium } from "playwright-core";
import { newRun, randomItem, acquire } from "../src/items.js";
import { packCharacter, unpackCharacter } from "../src/records.js";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const runs = {};
for (let h = 0; h < 5; h++)
  for (let hard = 0; hard < 2; hard++) {
    const r = newRun(h, !!hard, h * 2 + hard);
    r.level = 30;
    r.cycle = 2;
    r.l = h;
    for (let i = 0; i < 306; i++) acquire(r, randomItem(r, i % 4, i % 6));
    assert.equal(r.bag.length, 300);
    const a = unpackCharacter(packCharacter(r)).run;
    assert.deepEqual(a.bag, r.bag);
    runs[h + "-" + hard] = a;
  }
const profile = {
  schema: 2,
  h: 0,
  hard: false,
  options: { muted: true },
  runs,
};
const errors = [],
  br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({
    offline: true,
    viewport: { width: 1280, height: 800 },
  });
  p.on("pageerror", (e) => errors.push(e.message));

  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  const ready = () => p.waitForSelector("main[data-ready=yes]");
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]:visible')
      .first()
      .click({ timeout: 6000 });
  await ready();
  // Populate the profile exactly once, so the final reload can catch even complete data loss.
  await p.evaluate(
    (s) => localStorage.setItem("ember-oath-v2", s),
    JSON.stringify(profile),
  );
  await p.reload();
  await ready();
  for (let h = 0; h < 5; h++) {
    await click("pick:" + h);
    await click("mode");
    await click("new");
    await p.keyboard.press("b");
    await p.waitForSelector(".inventory", { timeout: 5000 });
    await click("best");
    await p.keyboard.press("Escape");
    await p.keyboard.press("Escape");
    await click("menu");
  }
  await p.reload();
  await ready();
  const { runs: out } = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("ember-oath-v2")),
  );
  assert.equal(Object.keys(out).length, 10);
  for (const [key, r] of Object.entries(out)) {
    assert.equal(r.bag.length, 300);
    assert.equal(r.level, 30);
    assert.equal(r.h, +key[0]);
    assert.equal(r.hard, !!+key[2]);
    if (r.hard === !(r.h % 2)) {
      assert.notDeepEqual(r.equipped, runs[key].equipped);
    } else {
      assert.deepEqual(r.equipped, runs[key].equipped);
    }
    assert.deepEqual(
      r.bag
        .concat(r.equipped)
        .map((x) => x.id)
        .sort(),
      runs[key].bag
        .concat(runs[key].equipped)
        .map((x) => x.id)
        .sort(),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "10 slots and 3060 items persisted after equipment swaps in 5 campaigns and an offline reload.",
    Buffer.byteLength(JSON.stringify(out)),
    "bytes",
  );
} finally {
  await br.close();
}
