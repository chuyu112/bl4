import assert from "node:assert/strict";
import { ShaderMaterial } from "three";
import { District } from "../src/district.js";
import { Battle } from "../src/battle.js";
import { newRun } from "../src/items.js";
import { newChallenge } from "../src/rush.js";
import { lens } from "../src/space.js";

let views = 0,
  glass = 0,
  pavers = 0,
  foliage = 0;
const close = (a, b) => assert(Math.abs(a - b) < 0.002, [a, b]);
for (let level = 0; level < 5; level++) {
  const r = { ...newRun(level, false, 34), l: level };
  for (const b of [
    new Battle(r),
    new Battle(newChallenge(level, false, level)),
    new Battle({ ...r, vault: true }),
  ]) {
    const mat = new ShaderMaterial();
    const map = new District(b, { material: () => mat });
    assert.equal(mat.uniforms.weatherMap.value, map.weather);
    const image = map.weather.image;
    assert.equal(image.width, b.room ? 384 : 1024);
    assert.equal(image.width, image.height);
    const active = [0, 0, 0, 0];
    for (let k = 0; k < image.data.length; k++)
      if (image.data[k] > 8) active[k % 4]++;
    assert(active[0] > 100 && active[1] > 100 && active[2] > 100, active);
    let local = 0;
    for (const g of map.unique) {
      for (const a of Object.values(g.attributes))
        assert(a.array.every(Number.isFinite));
      const ink = g.attributes.ink;
      for (let i = 0; i < ink.count; i++) {
        const id = ink.getW(i);
        if (id === 17) local++;
        else if (id === 18) glass++;
        else if (id === 19) foliage++;
      }
    }
    pavers += local;
    assert(local > 100, "No inlaid paving on " + level);
    const baseline = b.vault ? 0.8 : b.arena ? 1.05 * 0.92 : 1.05 * 0.81;
    close(lens(b).zoom, baseline * (b.arena ? 0.825 : 0.8));
    if (!b.arena) close(lens(b, {}, 0, 0, 2.5).zoom, baseline * 2.5);
    for (const angle of [0, 0.7, -1, 2.63]) {
      for (const zoom of [0.67, 1, 1.3, 2.75]) {
        const view = lens(b, {}, angle, 0.1, zoom);
        const at = view.project(b.p.x, b.p.y, 72);
        const hit = view.unproject(at.x, at.y, 72);
        close(b.p.x, hit.x);
        close(b.p.y, hit.y);
        views++;
      }
    }
    let disposed = false;
    map.weather.addEventListener("dispose", () => (disposed = true));
    map.dispose();
    mat.dispose();
    assert(disposed);
  }
}
assert(glass > 0 && foliage > 0);
console.log("15 areas, projected aim in", views, "views; mesh vertices", {
  pavers,
  glass,
  foliage,
});
