import { TAU, PI, sin, cos, tone } from "./mesh.js";
import { random, K, S } from "./geometry.js";
const iron = 0x534d48,
  stem = 0x452e22,
  stone = 0x786855;
const verge = ["vespers", "hoarfrost", "bracken", "vespers", "embers"];
export function vergeDetails(g, name, l, r, seed) {
  if (name === "vespers") {
    const h = l === 3 ? 0xe6c898 : 0xc7b58b;
    for (let n = 0; n < 7; n++) {
      const theta = n * 2.4,
        radius = n * 5.22;
      const x = radius * cos(theta),
        z = radius * sin(theta);
      const w = 2.9 + r() * 1.5,
        H = 8 + r() * 19 + (n % 4 === 0 ? 17 : 0);
      g.rod([x, 0, z], [x, H, z], w + 0.3, w, h, 0, 7);
      for (let i = 0; i < 2; i++)
        g.rod(
          [x + w, H - 1, z + i],
          [x + w + 0.15, H - 4 - r() * H * 0.4, z + i],
          0.81,
          0.37,
          h,
          0,
          4,
          false,
        );
      g.rod([x, H, z], [x, H + 4, z], 0.53, 0.35, 0x30241f, 0, 3);
      if (n === 0 || n === 3 || n === 5) {
        g.shell(
          x,
          z,
          [
            [H + 1, 0],
            [H + 4, 2.36],
            [H + 8, 1.38, 1.3, 1.16, 0.3],
            [H + 12.4, 0, 0, 1.68, 1.27],
          ],
          0xffbc4e,
          5,
          5,
        );
      }
    }
    // Brass incense stand, with a broad foot and perforated bowl.
    g.shell(
      -21,
      -12,
      [
        [1, 11],
        [3, 12],
        [6, 7],
        [8, 4],
        [29, 3],
        [34, 8],
        [39, 13],
        [42, 13],
        [42, 9],
        [37, 6],
        [36, 0],
      ],
      0xb68d56,
      1,
      9,
    );
    g.ring(-21, 42, -12, 12.4, 1.33, iron, 1, 10);
  }
  if (name === "hoarfrost" || name === "embers") {
    const ice = name === "hoarfrost";
    for (let i = 0; i < 9; i++) {
      const a = TAU * r(),
        R = r() * 45,
        w = 6 + r() * 15;
      const h = (ice ? 19 : 11) + r() * (ice ? 62 : 29);
      const x = R * sin(a),
        z = R * cos(a);
      const dx = h * 0.43 * sin(a),
        dz = h * 0.52 * cos(a);
      const c = tone(ice ? 0x74aed7 : 0x4f3938, r() * 0.57 + 0.71);
      g.shell(
        x,
        z,
        [
          [-9, w, w, 0, 0, 0.4],
          [0.13 * h, w * 1.1, w, dx * 0.26, dz * 0.26, 0.7],
          [0.77 * h, w * 0.7, w * 0.69, dx * 0.87, dz * 0.77, 0.94],
          [h, 0.16, 0.16, dx, dz, 1.22],
        ],
        c,
        ice ? 11 : 7,
        5,
      );
      if (ice && i % 3 === 0)
        g.rod(
          [x, h * 0.52, z],
          [x + dx, h + 4, z + dz],
          w * 0.49,
          0,
          0xd0ebff,
          11,
          5,
        );
      if (!ice && i < 4)
        g.rod(
          [x - w, 8, z],
          [x + w, 4, z + w],
          2.1,
          0.18,
          i % 2 ? 0xdc3811 : 0xea6718,
          5,
          4,
        );
    }
  }
  if (name === "bracken") {
    for (let k = 0; k < 3; k++)
      g.at(
        18 * sin(2.2 * k),
        1,
        19 * cos(2.2 * k),
        r() * PI,
        0.49 + 0.43 * r(),
        () => {
          for (let i = 0; i < 8; i++) {
            const a = i * 2.4,
              rise = 21 + 31 * r(),
              length = 25 + r() * 37;
            const c = tone(0x6c8149, 0.58 + r() * 0.75);
            g.at(0, 0, 0, a, 1, () => {
              g.grid(2, 8, (u, v) => {
                const w = sin(PI * v) ** 0.61 * (i % 3 ? 6.7 : 9.8);
                g.point(
                  (u * 2 - 1) * w,
                  1 + rise * sin(2.51 * v) - Math.abs(2 * u - 1) * w * 0.32,
                  length * v,
                  c,
                  19,
                  u,
                  v,
                  0.36 + v * 0.81,
                );
              });
            });
          }
        },
      );
    for (let j = 0; j < 3; j++) {
      const x = 25 * r() - 18,
        z = 31 * r() - 20,
        h = 7 + r() * 7;
      g.rod([x, 0, z], [x + 1, h, z], 1.5, 0.84, 0xcdba88, 0, 5);
      g.oval(x + 1, h, z, 4.84, 3.45, 4.84, 0xb47242, 3, 7, 4);
    }
  }
  if (name === "fallen" && seed === 2) {
    // A splintered oak cartwheel. Remove most of the rim and three spokes.
    for (const R of [31, 35]) {
      const p = [];
      for (let j = 0; j <= 19; j++) {
        const a = (TAU * j) / 24;
        p.push([R * cos(a), 7 - 4 * sin(a), R * sin(a)]);
      }
      g.line(
        p,
        R === 31 ? 3.84 : 1.1,
        R === 31 ? stem : iron,
        R === 31 ? 7 : 1,
        5,
      );
    }
    for (let j = 0; j < 10; j++) {
      const a = (TAU * j) / 12;
      g.rod(
        [0, 8, 0],
        [30 * cos(a), 7 - 4 * sin(a), 30 * sin(a)],
        2.59,
        1.85,
        stem,
        7,
        4,
      );
    }
    g.rod([0, 0, 0], [0, 19, 0], 7, 5, iron, 1, 8);
    for (let j = 0; j < 5; j++)
      g.rod(
        [-32 + j * 4, 4, 33 + r() * 12],
        [42 + r() * 19, 3, 36 - r() * 61],
        3.2,
        0.51,
        stem,
        7,
        4,
      );
  }
  if (name === "fallen" && seed === 3) {
    for (let i = 0; i < 6; i++) {
      const x = r() * 46 - 15,
        z = r() * 28 - 11;
      g.box(
        x,
        3,
        z,
        8 + r() * 21,
        1.7,
        9 + r() * 19,
        tone(stone, 0.84 + r() * 0.85),
        3,
        0.33,
      );
    }
    // A broken sword and the two halves of its scabbard.
    g.rod([-48, 4, -14], [32, 9, 12], 3.73, 1.52, iron, 1, 5);
    g.rod([-51, 4, -6], [-43, 4, -24], 2.19, 1.7, 0xab874c, 1, 6);
    g.rod([-48, 4, -14], [-65, 3, -20], 2.37, 2.72, stem, 7, 5);
    g.rod([24, 4, 37], [64, 6, 9], 4.1, 3.84, stem, 7, 6);
  }
}
export function scatter(put, field, b) {
  const l = b.l,
    r = random(111463 + l * 621),
    type = verge[l],
    room = b.room;
  const sites = room
    ? [[900, 564 / K]]
    : [b.cfg.spawn, ...b.cfg.goals, b.cfg.gate, b.cfg.camp].map(([x, y]) => [
        x * S,
        (y * S) / K,
      ]);
  const sparse = [];
  for (const [x, z] of sites) {
    const spread = room ? 401 : 146;
    for (let k = 0; k < (room ? 10 : 7); k++) {
      const a = k * 2.4 + 0.63 * r();
      const R = spread + r() * (room ? 125 : 208);
      const X = x + R * sin(a),
        Z = z + R * cos(a);
      const d = field.sample(X, Z);
      if (d > -32 || (d < -117 && type === "hoarfrost")) continue;
      const s = 0.43 + r() * 0.37;
      put(type, X, Z, s, r() * TAU, 2);
      sparse.push([X, Z]);
      if (l === 2 || l === 1) put(type, X - 25, Z + 28, 0.38, r() * TAU, 1);
    }
  }
  if (room) return;
  const area = b.nav;
  for (let k = 0; k < (l === 2 ? 11230 : 4800); k++) {
    const x = area.w * r(),
      z = (area.h * r()) / K;
    const d = field.sample(x, z);
    if (
      d > -24 ||
      d < -151 ||
      sparse.some(
        ([u, v]) => (u - x) ** 2 + (v - z) ** 2 < (l === 2 ? 69 : 147) ** 2,
      )
    )
      continue;
    const s = 0.29 + r() * (l === 2 ? 0.68 : 0.51);
    put(type, x, z, s, r() * TAU, 1.4);
    sparse.push([x, z]);
  }
}
