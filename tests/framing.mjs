import assert from "node:assert/strict";
import { form, animate } from "../src/armory.js";
import { puppet, v } from "../src/mesh.js";
import { portraitLens, preparePortrait } from "../src/framing.js";
import { lens } from "../src/space.js";
import { Battle } from "../src/battle.js";
import { newChallenge } from "../src/rush.js";
import { K } from "../src/geometry.js";
const pitch = 0.103,
  origin = v(),
  t = 0.83;
let count = 0;
for (let id = 0; id < 21; id++) {
  const g = form(id),
    m = puppet(g);
  if (g.userData.feet) {
    m.skeleton.dispose();
    g.dispose();
    continue;
  }
  let low = 999,
    high = -999;
  const spec = g.userData.sockets;
  for (let slot = id >= 5 ? 4 : 0; slot < 5; slot++) {
    for (const rate of [30, 60, 120]) {
      const state = { framing: 0, resume: 0, swing: t };
      for (let i = 0; i < rate * t; i++) {
        const dt = 1 / rate;
        state.swing = Math.max(0, state.swing - dt);
        const progress = preparePortrait(state, dt);
        const { zoom, base } = portraitLens(id, 1, pitch, progress);
        const fixed = portraitLens(id, 2.75, pitch, progress);
        assert.equal(fixed.zoom, portraitLens(id, 2.75, pitch, 0).zoom);
        animate(
          m,
          { attack: state.swing, swingDuration: t, cast: slot },
          id,
          1.24 + i * dt,
          dt,
          -0.24,
          0,
        );
        m.updateMatrixWorld(true);
        const project = (point) =>
          450 -
          3.94 *
            zoom *
            ((point.y - base) * Math.cos(pitch) - point.z * Math.sin(pitch));
        for (const [s, point] of Object.entries(spec)) {
          const tip = m.userData.pose["wrist" + s].localToWorld(
            origin.fromArray(point),
          );
          low = Math.min(low, project(tip));
        }
        for (let s of [-1, 1]) {
          const foot = m.userData.pose["foot" + s].getWorldPosition(origin);
          high = Math.max(high, project(foot));
        }
        count++;
      }
      state.swing = 0;
      for (let k = 0; k < rate; k++) preparePortrait(state, 1 / rate);
      assert.equal(state.framing, 0);
    }
  }
  assert(
    low > 17 && high < 832,
    "weapon or boots clipped for " + id + " at " + low + " / " + high,
  );
  m.skeleton.dispose();
  g.dispose();
}
for (let h = 0; h < 5; h++) {
  const b = new Battle(newChallenge(h, false, h));
  for (let k = 0; k <= 54; k++) {
    b.p.y = b.boss.y + K * (73 + 3 * k);
    for (let a of [-1.55, 1.53, 0, 0.68, -0.41]) {
      const near = lens(b, { zoom: 1.35, shake: false }, a, -0.31, 2.75);
      assert(near.project(b.p.x, b.p.y).y < 713);
      assert(near.project(b.p.x, b.p.y, 191).y > 44);
      const wide = lens(b, { zoom: 1.05, shake: false }, a, -0.31, 1.1);
      assert(wide.project(b.p.x, b.p.y).y < 717);
      assert(wide.project(b.boss.x, b.boss.y, 274).y > 107);
    }
  }
}
console.log("Gallery and arena framing", count, "poses passed");
