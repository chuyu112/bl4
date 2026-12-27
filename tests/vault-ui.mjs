import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { newRun, acquire, randomItem } from "../src/items.js";
import { lands } from "../src/lands.js";
import { from } from "../src/geometry.js";
import assert from "node:assert/strict";
const br = await chromium.launch({ channel: "chrome" });
const p = await br.newPage({ viewport: { width: 1440, height: 900 } });
let errors = [];
p.on("pageerror", (e) => errors.push(e));
const html = pathToFileURL(process.cwd() + "/dist/烬誓.html").href;
const press = (k) => p.keyboard.press(k);
const click = (a) =>
  p.evaluate(
    (a) => document.querySelector('button[data-act="' + a + '"]').click(),
    a,
  );
const wait = async (mode) =>
  assert.equal(
    await p.evaluate(() => document.querySelector("main").dataset.screen),
    mode,
  );
const snap = async (name) => {
  await p.waitForTimeout(240);
  await p.screenshot({ path: "checks/vault-" + name + ".jpg", quality: 92 });
};
const tick = (n, fight = true) =>
  p.evaluate(([n, fight]) => window.simulate(n, fight), [n, fight]);
try {
  await p.addInitScript(() => {
    let t = 0,
      n = 0;
    window.requestAnimationFrame = (f) => {
      window.frameTick = f;
    };
    window.simulate = (s, fight) => {
      const down = (code) =>
        window.dispatchEvent(new KeyboardEvent("keydown", { code }));
      const up = (code) =>
        window.dispatchEvent(new KeyboardEvent("keyup", { code }));
      if (fight) down("KeyJ");
      for (
        let j = 0;
        j < s * 10 && document.querySelector("main").dataset.screen === "fight";
        j++, n++
      ) {
        if (fight && n % 2 === 0) {
          const k = ["KeyQ", "KeyF", "KeyR", "KeyE", "Digit1"][(n / 2) % 5];
          down(k);
          up(k);
        }
        window.frameTick((t += 100));
      }
      up("KeyJ");
      return document.querySelector("main").dataset.screen;
    };
  });
  await p.goto(html);
  await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
  for (let l = 0; l < 5; l++) {
    const r = newRun(3, false, 222);
    r.l = l;
    r.stage.position = from(lands[l].trial);
    r.level = l * 4 + 4;
    r.runes = [1, 1, 1, 0, 0];
    for (let k = 0; k < 6; k++) acquire(r, randomItem(r, 2, k));
    const start = { ...r.stage.position };
    await p.evaluate((r) => {
      const v = JSON.parse(localStorage.getItem("ember-oath-v2"));
      v.h = r.h;
      v.runs["3-0"] = r;
      v.options.muted = true;
      localStorage.setItem("ember-oath-v2", JSON.stringify(v));
    }, r);
    await p.reload();
    await p.waitForSelector("main[data-ready=yes]", { state: "attached" });
    await click("new");
    await wait("fight");
    await press("g");
    await wait("trial");
    if (!l) await snap("offer");
    await click("accept");
    await wait("fight");
    await tick(3.4, false);
    await snap(l);
    await press("m");
    await wait("map");
    await press("Escape");
    await wait("fight");
    if (l === 0) {
      let end = await tick(55, false);
      assert.equal(end, "trophy");
      await snap("defeat");
      await click("retry");
      await wait("fight");
      for (let i = 0; i < 5; i++) {
        if ((await tick(6)) === "trophy") break;
      }
      await wait("trophy");
      await snap("win");
      assert(await p.locator(".vault-prize").count());
    } else {
      await press("Escape");
      await wait("pause");
    }
    await click("leaveVault");
    await wait("fight");
    const restored = await p.evaluate(
      () => JSON.parse(localStorage.getItem("ember-oath-v2")).runs["3-0"],
    );
    assert.equal(restored.vault, false);
    assert.deepEqual(restored.stage.position, start);
    if (!l) assert(restored.stage.trial && restored.crests[0] === 0);
    console.log("Returned", l, restored.stage.position, restored.crests);
    await press("Escape");
    await click("menu");
    await wait("menu");
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await snap("failed");
  console.log(errors.map((e) => e.message).slice(0, 3));
  throw e;
} finally {
  await br.close();
}
