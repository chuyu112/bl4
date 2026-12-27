// Capture the real game with a browser frame clock. No direct access to its simulation.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { capture } from "./capture.mjs";
const dir = "checks/spells";
mkdirSync(dir, { recursive: true });
const br = await chromium.launch({ channel: "chrome" });
try {
  const { p, errors, draw, action, shot, press, drag } = await capture(br, dir);
  const frames = async (n) => {
    if (n >= 5) await draw(Math.floor(n / 5), 5);
    if (n % 5) await draw(1, n % 5);
  };
  const combat = async (n, name, signal) => {
    await frames(n);
    const msg = await p.locator("#bossbar span").textContent();
    console.log(name, msg);
    if (signal) assert.match(msg, signal);
    await shot(name, "fight");
  };
  const fight = async (hero, chapter) => {
    await action("pick:" + hero);
    await frames(56);
    await action("challenges");
    await action("duel:" + chapter);
    await draw(1);
  };
  const leave = async () => {
    await press("Escape");
    await action("menu");
    await draw(2);
  };
  await frames(61);
  await shot("company", "menu");
  await fight(1, 0);
  await p.mouse.move(1076, 278);
  await p.keyboard.down("Shift");
  await p.keyboard.down("q");
  await combat(60, "aim-frost");
  await p.mouse.click(1076, 278, { button: "right" });
  await p.keyboard.up("q");
  await p.keyboard.up("Shift");
  await combat(72, "charge-early", /断头冲锋/);
  await combat(26, "charge", /断头冲锋/);
  await combat(18, "charge-hit");
  await combat(105, "sweep", /横扫/);
  await combat(28, "sweep-hit");
  await leave();
  await fight(0, 1);
  await p.mouse.move(856, 253);
  await p.keyboard.down("Shift");
  await p.keyboard.down("e");
  await combat(52, "aim-ember");
  await p.mouse.click(856, 253, { button: "right" });
  await p.keyboard.up("e");
  await p.keyboard.up("Shift");
  await combat(121, "ice-wall", /冰墙裂谷/);
  await combat(38, "ice-hit");
  await leave();
  await fight(2, 3);
  await drag(200, 47);
  await combat(155, "sun", /光翼斩/);
  await leave();
  await fight(3, 4);
  await drag(-284, 45);
  await combat(151, "hell", /狱火冲锋/);
  await leave();
  assert.deepEqual(errors, []);
} finally {
  await br.close();
}
