import { lens } from "../src/space.js";
import assert from "node:assert/strict";
// Follow the map pins and play the five optional side rooms in one uninterrupted campaign.
export async function explore({
  p,
  l,
  c,
  advance,
  read,
  screen,
  click,
  gear,
  snap,
  visit,
}) {
  for (const [key, dest] of [
    ["shrine", c.shrine],
    ["camp", c.camp],
    ...c.chests.map((dest, i) => ["box" + i, dest]),
  ]) {
    if ((await read()).stage.taken.includes(key)) continue;
    assert.equal(await visit(dest, key), "taken", "reach " + key);
  }
  assert.equal(await visit(c.lore, "lore"), "lore");
  await click("resume");
  await gear();
  assert((await read()).lore.includes(l));
  assert.equal(await visit(c.trial, "trial"), "trial");
  const location = (await read()).stage.position;
  await click("accept");
  // Aim using the same projection as the 3D trial. The fallback canvas
  // still fits its 1800 x 1125 background into the entire viewport.
  const project =
    (await p.locator("main").getAttribute("data-engine")) === "3d"
      ? lens({ t: 0, room: true, vault: true, view: { x: 900, y: 562.5 } })
          .project
      : (x, y) => ({ x: x * 0.8, y: y * 0.8 });
  const move = async (x, y, s) => {
    if ((await screen()) !== "fight") return;
    await p.mouse.move(85, 164);
    await p.mouse.down();
    const at = project(x, y);
    await p.mouse.move(at.x, at.y);
    await advance(s);
    await p.mouse.up();
  };
  const corners = [
    [407, 350],
    [1385, 350],
    [1385, 844],
    [407, 844],
  ];
  if (l === 0) {
    await move(900, 570, 1.5);
    await advance(55);
  }
  if (l === 1) {
    for (let j of [3, 0, 1, 2, 3, 0, 1, 2]) await move(...corners[j], 4.5);
  }
  if (l === 2) {
    await move(900, 564, 2.4);
    for (let i = 0; i < 3 && (await screen()) === "fight"; i++) {
      for (const j of [0, 1, 2, 3]) {
        if ((await screen()) !== "fight") break;
        const [x, y] = corners[j];
        // Sweep the inner arcs and then the actual outer corners on the second pass.
        const fraction = i === 1 ? 1.0 : 0.79;
        await move(
          900 + (x - 900) * fraction,
          564 + (y - 564) * fraction,
          3.65,
        );
        if ((await screen()) === "fight") {
          const status = await p.locator(".qcount").innerText();
          console.log("Lantern", i, j, status);
          await snap("lantern-" + i + "-" + j);
          if (
            (await p.locator(".mission").innerText()).includes("返回中央") ||
            j === 3
          )
            await move(900, 564, 2.9);
        }
      }
    }
  }
  if (l === 3) {
    for (const j of [0, 2, 1, 3]) {
      for (let n = 0; n < 3 && (await screen()) === "fight"; n++) {
        const prior = await p.locator(".qcount").innerText();
        await move(...corners[j], 5.6);
        if (
          (await screen()) !== "fight" ||
          prior !== (await p.locator(".qcount").innerText())
        )
          break;
      }
    }
  }
  if (l === 4) {
    await move(900, 564, 1.5);
    await advance(65);
  }
  if ((await screen()) === "fight") {
    await snap("lastroom-" + l);
    await advance(65);
  }
  assert.equal(await screen(), "trophy");
  await snap("trial-" + l);
  assert(
    await p.locator(".vault-prize").count(),
    "Complete " + c.name + " trial",
  );
  await click("leaveVault");
  assert.equal(await screen(), "fight");
  const result = await read();
  assert.deepEqual(result.stage.position, location);
  assert(result.stage.trial && result.stage.grace && result.stage.lit);
  assert.equal(result.crests.length, l + 1);
  assert.equal(result.lore.length, l + 1);
  assert.deepEqual(result.stage.taken.sort(), [
    "box0",
    "box1",
    "box2",
    "box3",
    "camp",
    "lore",
    "shrine",
    "trial",
  ]);
  console.log(c.name, "all secrets restored", result.crests);
  await gear();
}
