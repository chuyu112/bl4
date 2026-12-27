import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { newRun, randomItem, acquire, stock } from "../src/items.js";
import { Battle } from "../src/battle.js";
import { packCharacter, unpackCharacter } from "../src/records.js";
import { drive } from "./pilot.mjs";

{
  const r = newRun(1);
  delete r.stage.pitch;
  r.stage.position = { x: 603 * 3.4, y: 731 * 3.4 };
  const { run } = unpackCharacter(packCharacter(r, 0));
  for (let n = 0; n < 2; n++) {
    new Battle(run);
    assert.equal(run.stage.pitch, 6);
    assert(
      Math.abs(run.stage.position.x - 603 * 6) < 0.001 &&
        Math.abs(run.stage.position.y - 731 * 6) < 0.001,
    );
  }
}
for (let h = 0; h < 5; h++)
  for (let l = 0; l < 5; l++) {
    const r = newRun(h, l % 2 === 1, 900 + h + l);
    r.l = l;
    r.level = 4 + 3 * l;
    r.known = [2, 4, 3, 8];
    for (let i = 0; i < 16; i++) acquire(r, randomItem(r, i % 4, i % 6));
    stock(r);
    const b = new Battle(r);
    for (let f = 0; f < 400; f++) b.update(1 / 60, drive(b, f));
    b.itemDrop(b.p, 2);
    b.checkpoint();
    const data = packCharacter(r, 111);
    const { run, best } = unpackCharacter(data);
    assert.deepEqual(run.bag, r.bag);
    assert.deepEqual(run.equipped, r.equipped);
    assert.equal(best, 111);
    assert.equal(run.stage.wounds.length, r.stage.wounds.length);
    const c = new Battle(run);
    assert.equal(c.p.hp, b.p.hp);
    assert.equal(c.drops.length, b.drops.length);
    assert.equal(b.en.length, c.en.length);
    assert.equal(c.p.pots, b.p.pots);
    const bad = JSON.parse(data);
    bad.run.bag[0].name = "Not a valid item name";
    assert.equal(
      unpackCharacter(JSON.stringify(bad)).run.bag[0].name,
      r.bag[0].name,
    );
    bad.run.bag[0].mods[0][0] = "unknown";
    assert.throws(() => unpackCharacter(JSON.stringify(bad)));
  }
console.log("25 field states exported, checked and restored");
mkdirSync("checks", { recursive: true });
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    }),
    errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e.message.slice(0, 240));
  });
  p.setDefaultTimeout(7000);
  const click = (s) =>
    p
      .locator('[data-act="' + s + '"]:visible')
      .first()
      .click();
  const ready = () => p.waitForSelector("main[data-ready=yes]");
  const press = (k) => p.keyboard.press(k);
  const screen = async (s) =>
    assert.equal(await p.locator("main").getAttribute("data-screen"), s);
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("ember-oath-v2")));
  const snap = async (n) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: "checks/" + n + ".jpg", quality: 93 });
  };
  const importFile = async (buffer) => {
    let waiting = p.waitForEvent("filechooser");
    await click("import");
    await (
      await waiting
    ).setFiles({ name: "角色.json", mimeType: "application/json", buffer });
  };
  const old = {
    h: 4,
    hard: true,
    muted: true,
    runs: {
      "4-1": {
        h: 4,
        hard: true,
        kills: 239,
        time: 211,
        l: 3,
        perks: [0, 1],
        choices: [0, 2, 4],
      },
      "1-0": { h: 1, hard: false, kills: 10, time: 29, l: 1, perks: [3] },
    },
    best: { "0-0": 180 },
  };
  await p.addInitScript(
    (old) => localStorage.setItem("ember-oath-v1", JSON.stringify(old)),
    old,
  );
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await ready();
  const current = await read();
  assert.deepEqual(current.runs["4-1"].choices, [0, 2, 4]);
  assert.equal(current.runs["4-1"].l, 2);
  assert.equal(current.runs["1-0"].l, 1);
  assert(current.runs["4-1"].equipped.every(Boolean));
  await click("new");
  await screen("reward");
  await click("perk:2");
  await screen("chapter");
  await click("play");
  await press("Escape");
  await click("menu");
  await click("records");
  await snap("records");
  const before = await read();
  assert.equal(before.runs["4-1"].l, 3);
  assert.deepEqual(before.runs["4-1"].perks, [0, 1, 2]);
  const waiting = p.waitForEvent("download");
  await click("export:4-1");
  const download = await waiting;
  const bytes = readFileSync(await download.path());
  const data = unpackCharacter(bytes.toString());
  assert.equal(data.run.kills, 239);
  assert.equal(data.run.l, 3);
  await click("chooseSlot:4-1");
  await click("restart");
  await click("fresh");
  await press("Escape");
  await click("menu");
  const replaced = await read();
  assert.equal(replaced.runs["4-1"].level, 1);
  await click("records");
  await importFile(Buffer.from('{"format":"other"}'));
  await p.waitForTimeout(230);
  await screen("records");
  assert.match(await p.locator("#notice").innerText(), /无法导入/);
  await importFile(bytes);
  await p.waitForSelector("main[data-screen=importing]");
  await snap("restore");
  await click("records");
  assert.equal((await read()).runs["4-1"].level, 1);
  await importFile(bytes);
  await p.waitForSelector("main[data-screen=importing]");
  await click("restore");
  await screen("menu");
  assert.deepEqual(
    (await read()).runs["4-1"].equipped,
    before.runs["4-1"].equipped,
  );
  await p.reload();
  await ready();
  const recovered = await read();
  assert.deepEqual(recovered.runs["4-1"].equipped, before.runs["4-1"].equipped);
  assert.equal(recovered.runs["4-1"].level, 13);
  assert.deepEqual(recovered.runs["1-0"], before.runs["1-0"]);
  assert.deepEqual(
    await p.evaluate(() => JSON.parse(localStorage.getItem("ember-oath-v1"))),
    old,
  );
  // Simulate a private window losing file storage on refresh.
  await p.evaluate(() => localStorage.removeItem("ember-oath-v2"));
  await p.reload();
  await ready();
  assert.deepEqual((await read()).runs, recovered.runs);
  await click("new");
  await screen("fight");
  assert.deepEqual(errors, []);
  console.log(
    "Legacy rewards, real file export, invalid file, cancellation, slot replacement and reload passed",
  );
} finally {
  await br.close();
}
