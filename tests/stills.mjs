// Capture only the offline product. No stat multipliers or tests embedded
// in the published page. The driver controls the frame clock and inputs.
import fs from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { lands } from "../src/lands.js";
import { capture } from "./capture.mjs";
const args = process.argv.slice(2);
const chapters = args.filter((s) => /^\d$/.test(s)).map(Number);
if (!chapters.length) chapters.push(0, 1, 2, 3, 4);
const draft = args.includes("--study");
const dir = draft ? "checks/tripo/stills" : "checks/stills";
fs.mkdirSync(dir, { recursive: true });
const br = await chromium.launch({ channel: "chrome" });
try {
  const { p, errors, draw, action, shot, press, drag } = await capture(
    br,
    dir,
    chapters,
    draft,
  );
  await draw(3);
  await action("inspect3d");
  for (const h of chapters) {
    await action("look:" + h);
    await draw(5);
    await action("move:" + [1, 2, 1, 4, 4][h]);
    await draw([27, 24, 25, 29, 24][h]);
    await shot("cast-" + h, "inspect");
  }
  await action("menu");
  for (const h of chapters) {
    await action("pick:" + h);
    await draw(3);
    await action("new");
    await draw(56, 4);
    assert.equal(await p.locator(".qtitle strong").innerText(), lands[h].name);
    await shot("wide-" + h, "fight");
    await drag([104, -43, 61, -91, 62][h], [69, 51, 45, 72, 68][h]);
    await p.mouse.wheel(0, -185);
    await p.waitForTimeout(88);
    await draw(4);
    await shot("land-" + h, "fight");
    await press("Escape");
    await action("menu");
    await action("challenges");
    await action("duel:" + h);
    await draw(7, 4);
    await p.keyboard.down("w");
    await draw(8, 4);
    await p.keyboard.up("w");
    await draw(9, 4);
    await drag([298, -309, 312, -348, 319][h], [61, 45, 46, 55, 64][h]);
    for (let z = 0; z < 2; z++) {
      await p.mouse.wheel(0, -390);
      await p.waitForTimeout(95);
    }
    await draw(4);
    await press("q");
    await draw([12, 13, 11, 6, 13][h]);
    await shot("combat-" + h, "fight");
    await press("Escape");
    await action("menu");
  }
  assert.deepEqual(errors, []);
} finally {
  await br.close();
}
