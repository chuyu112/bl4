import assert from "node:assert/strict";
import { Presentation } from "../src/presentation.js";
import { Ribbon } from "../src/ribbon.js";
import { Vector3 } from "three";

const close = (a, b) => assert(Math.abs(a - b) < 1e-7, [a, b].join(" / "));
function scene() {
  return {
    t: 0,
    shake: 0,
    view: { x: 0, y: 0 },
    p: { x: 0, y: 0, walk: 0, attack: 0 },
    en: [{ boss: true, x: 0, attack: 0 }, { active: true, x: 0 }, { x: 7 }],
    allies: [{ x: 0 }],
    shots: [{ x: 0, life: 5 }],
    fx: [{ t: 4 }],
    zones: [{ t: 9 }],
    drops: [{ t: 15 }],
    warn: [{ t: 12 }],
  };
}
const paint = new Presentation();
// A single fixed simulation must cover both commensurate and
// non-commensurate display rates without repeating or skipping poses.
for (const hz of [30, 48, 60, 75, 90, 120, 144, 165, 240]) {
  const b = scene();
  let acc = 0,
    n = 0,
    last;
  const tick = 1 / 60,
    frame = 1 / hz;
  for (let i = 1; i <= hz * 3; i++) {
    acc += frame;
    while (acc + 1e-9 >= tick) {
      if (acc + 1e-9 < tick * 2) paint.snapshot(b);
      b.t = ++n * tick;
      b.p.x = b.view.x = b.p.walk = n * 5;
      b.en[0].x = -4 * n;
      b.en[1].x = n;
      b.allies[0].x = n * 3;
      b.shots[0].x = n * 19;
      b.shots[0].life = 5 - b.t;
      b.fx[0].t = 4 - b.t;
      acc = Math.max(0, acc - tick);
    }
    const expect = Math.max(0, i * frame - tick);
    const current = structuredClone(b);
    paint.draw(
      {
        draw(o) {
          assert.equal(o, b);
          close(o.t, expect);
          close(o.view.x, o.p.x);
          close(o.p.x, expect * 300);
          close(o.p.walk, o.p.x);
          close(o.en[0].x, -240 * expect);
          close(o.en[1].x, 60 * expect);
          close(o.en[2].x, 7);
          close(o.allies[0].x, 180 * expect);
          close(o.shots[0].x, 1140 * expect);
          close(o.shots[0].life, 5 - expect);
          close(o.fx[0].t, 4 - expect);
          if (last !== undefined && i * frame >= frame + tick)
            close(o.p.x - last, 300 * frame);
          last = o.p.x;
        },
      },
      b,
      {},
      acc / tick,
    );
    assert.deepEqual(b, current);
  }
  paint.clear();
  assert.equal(n, 180);
}
const b = scene();
b.en.push(
  ...Array.from({ length: 401 }, () => ({ active: true, walk: 1, x: 1, y: 1 })),
);
paint.snapshot(b);
b.t += 0.016;
b.p.x = 135;
b.p.y = 4;
b.p.attack = 0.4;
b.p.walk = null;
delete b.shots[0].life;
b.en.at(-1).walk = 3;
b.en.at(-2).x = 2;
b.fx[0].t = 3;
const saved = structuredClone(b);
assert.throws(
  () =>
    paint.draw(
      {
        draw(o) {
          assert.equal(o.p.x, 135);
          assert.equal(o.p.y, 1);
          assert.equal(o.p.attack, 0.4);
          assert.equal(o.p.walk, null);
          assert(!("life" in o.shots[0]));
          close(o.en.at(-1).walk, 1.5);
          close(o.en.at(-2).x, 1.25);
          close(o.fx[0].t, 3.75);
          throw Error("lost context");
        },
      },
      b,
      {},
      0.25,
    ),
  /lost context/,
);
assert.deepEqual(b, saved);
b.en = [];
paint.snapshot(b);
assert.equal(paint.nodes.at(-1), null);
paint.draw(
  {
    draw(o) {
      assert.equal(o.p.x, 135);
    },
  },
  b,
  {},
  0.1,
);
paint.draw(
  {
    draw(o) {
      assert.equal(o.p.x, 0);
    },
  },
  scene(),
  {},
  0.2,
);

const frames = [];
for (let i = 0; i <= 5; i++) {
  const a = (i * Math.PI) / 6;
  frames.push({
    t: i / 60,
    samples: [
      [20, 94, 100].map(
        (r) => new Vector3(r * Math.cos(a), 4, r * Math.sin(a)),
      ),
    ],
  });
}
const points = [];
const ribbon = new Ribbon();
ribbon.draw(
  {
    tri() {},
    ray(a, b) {
      points.push(a.clone(), b.clone());
    },
  },
  frames,
  5 / 60,
);
assert(points.length >= 30);
for (let i = 1; i < points.length; i += 2) {
  if (i > 1) close(points[i - 1].distanceTo(points[i - 2]), 0);
  assert(points[i - 1].distanceTo(points[i]) < 22);
}
for (const p of points.slice(6, -6))
  assert(Math.abs(Math.hypot(p.x, p.z) - 100) < 0.24);
frames.at(-1).samples[0][2].x += 1000;
ribbon.draw(
  {
    tri() {
      assert.fail("A teleport must never connect two cuts");
    },
  },
  frames.slice(-2),
  5 / 60,
);
console.log(
  "Nine display rates, hit-stop, missing fields, interrupted draws, and weapon trajectory passed.",
);
