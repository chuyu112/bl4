import { spruce } from "./evergreen.js";
import { K, random } from "./geometry.js";
import { TAU, PI, sin, cos, tone } from "./mesh.js";

// Continue the terrain down into the chasm. None of these pieces is a
// walkable floor. All are placed beyond the playable edge contour.
export function ravine(g, name, l, r, stone) {
  if (name === "butte") {
    const cold = l === 1,
      grave = l === 2;
    const dark = cold
      ? 0x536780
      : grave
        ? 0x45493e
        : l === 4
          ? 0x422b2c
          : stone;
    for (let k = 0; k < 7; k++) {
      const theta = k * 2.4,
        a = k === 0 ? 0 : 66 + r() * 98;
      const X = cos(theta) * a,
        Z = sin(theta) * a;
      const H = (k === 0 ? 195 : 45) + r() * 153;
      const W = k === 0 ? 132 : 33 + r() * 71;
      const lean = r() * 51 - 25;
      const tint = tone(dark, 0.52 + 0.48 * r());
      const N = k === 0 ? 19 : 11;
      const rough = Array.from({ length: N }, (_, j) => ({
        f: 0.73 + 0.44 * r() + 0.11 * cos(3.28 * j),
        h: 0.32 * r() - 0.19 + 0.058 * sin(j * 1.38),
      }));
      const incline = r() * 0.51 - 0.218;
      const cliff = [
        [-710, W * 2.2, 0.22],
        [-103, W * 1.47, 0.48],
        [0.195 * H, W * 1.29, 0.74],
        [0.58 * H, W * 0.98, 0.74],
        [0.72 * H, W * 1.042, 0.88],
        [H * 0.9, W * 0.82, 0.98],
        [H, W * 0.61, 1],
        [H + 28, W * 0.28, 1],
        [H + 42, 0, 1],
      ];
      const peak = Array.from({ length: N }, () => []);
      g.grid(N, cliff.length - 1, (u, v, i, j) => {
        const angle = TAU * u,
          profile = rough[i % N],
          A = sin(angle),
          B = cos(angle);
        const [y, w, ao] = cliff[j];
        const radial = profile.f + 0.051 * sin((i * 4 * PI) / N + j * 2);
        const t = Math.min(1, 0.26 * j);
        const crown = j > 4 ? (j === 8 ? 0 : j === 7 ? 0.65 : 1) : 0.41;
        const Y = y + crown * W * (profile.h + incline * A);
        const p = X + lean * t + w * radial * A;
        const q = Z + 19 * t + w * radial * 0.824 * B;
        g.point(p, Y, q, tint, 7, u, v, ao);
        if (j >= 5 && i < N) peak[i].push([p, Y, q]);
      });
      if (cold) {
        g.grid(N, 3, (u, v, i, j) => {
          const [p, y, q] = peak[i % N][j];
          const lift = [-12, 6, 8, 7][j];
          g.point(
            p + (p - X) * 0.026,
            y + lift,
            q + (q - Z) * 0.031,
            0xb0cee2,
            11,
            u,
            v,
            0.56 + 0.43 * Math.sqrt(v),
          );
        });
        for (let j = 0; j < N; j += 2) {
          const [x, y, z] = peak[j][0];
          g.rod(
            [x, y - 6, z],
            [x - 1, y - 32 - r() * 79, z + 1.7],
            2 + 5 * r(),
            0.08,
            0x7aafcf,
            11,
            4,
            false,
          );
        }
        if (!k && r() < 0.775) {
          g.at(X + lean, H + 37, Z + 18, 1, 0.69 + r() * 0.217, () =>
            spruce(g, r, true),
          );
        }
      }
      if (l === 4)
        for (let j = 0; j < 3; j++) {
          const u = (TAU * j) / 3;
          const x = X + W * 0.8 * sin(u),
            z = Z + W * 0.72 * cos(u);
          g.path(
            [
              [x, -376, z, 4],
              [x + 15, -110, z - 9, 2.8],
              [x + lean, H * 0.39, z + 4, 1.03],
            ],
            0xe44d0d,
            5,
            3,
          );
        }
      if (grave && k % 2 === 0) {
        for (let j = 0; j < 6; j++) {
          const u = (TAU * (j + r() * 0.62)) / 6;
          const sx = sin(u),
            sz = cos(u);
          g.path(
            [
              [X + lean, H + 4, Z + 16, 4],
              [X + sx * W * 0.78, H * 0.87, Z + sz * W * 0.74 + 16, 5],
              [X + sx * W * 1.16, H * 0.43, Z + sz * W * 0.92, 3],
              [X + sx * W * 1.27, -118, Z + sz * W * 1.06, 1],
            ],
            0x282e19,
            7,
            4,
          );
        }
      }
    }
  }
  if (name === "viaduct") {
    const steel = tone(stone, 0.64),
      trim = tone(stone, 1.26);
    const rise = l === 1 ? 0xbad1da : trim;
    g.box(0, 52, 0, 470, 49, 99, steel, 8, 3);
    for (const x of [-208, 208]) {
      g.box(x, -267, 0, 68, 647, 117, steel, 8, 2);
      g.box(x, 51, 0, 91, 68, 133, stone, 8, 4);
      g.rod([x, 77, 0], [x, 156, 0], 34, 30, stone, 8, 7);
      g.rod([x, 156, 0], [x, 236, 0], 38, 0, rise, 7, 7);
      for (const z of [-55, 55])
        g.rod([x, -426, z], [x, 63, z], 21, 14, trim, 8, 6);
    }
    for (const side of [-1, 1]) {
      const nodes = [];
      for (let i = 0; i <= 16; i++) {
        const t = (i * PI) / 16;
        nodes.push([180 * cos(t), -162 + 177 * sin(t), side * 42]);
      }
      g.line(nodes, 15, trim, 8, 6);
      for (let i = -5; i <= 5; i++) {
        const X = i * 33.5,
          Y = -154 + 173 * Math.sqrt(1 - (X / 184) ** 2);
        g.box(X, (Y + 37) / 2, side * 31, 32, 37 - Y, 30, stone, 8, 2);
      }
    }
    for (let j = -6; j <= 6; j++)
      if (r() > 0.19) g.box(j * 29, 84, 0, 28, 21, 94, rise, 8, 2);
    if (l === 4 || l === 0)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 18; i++) {
          const a = i / 17;
          const x = side * (35 + 145 * a),
            y = 13 - 67 * sin(PI * a) - 95 * a;
          g.at(x, y, 58, (i % 2) * 1.31 - 0.32, 1, () => {
            const path = [];
            for (let n = 0; n <= 8; n++)
              path.push([
                8.5 * sin((TAU * n) / 8),
                14 * cos((TAU * n) / 8),
                0,
                2.7,
              ]);
            g.path(path, 0x4b403c, 1, 4);
          });
        }
      }
  }
}

export function extendRavine(put, field, b) {
  const r = random(210707 + b.l * 751 + Number(b.room) * 13);
  const w = b.nav.w,
    d = b.nav.h / K;
  for (let x = -1650; x < w + 1650; x += 356)
    for (let z = -1650; z < d + 1650; z += 342) {
      const u = x + r() * 228,
        v = z + r() * 229;
      const out = Math.max(0, -u, -v, u - w, v - d);
      const edge = Math.max(field.sample(u, v), out);
      if (edge < 279 || r() > (b.l === 1 || b.l === 2 ? 0.74 : 0.5)) continue;
      const size = (0.55 + r() * 0.68) * Math.min(1, edge / 396);
      // The bottom elevation is chosen independently of the cliff top
      // so that the peaks sit at several distinguishable depths in fog.
      const depth = r() * 191 - 334;
      put("butte", u, v, size, r() * TAU, depth);
      if (edge > 548 && r() < 0.184)
        put("viaduct", u, v, 0.68 + r() * 0.63, r() * PI, depth + 150);
      else if (edge > 422 && b.l === 2 && r() < 0.54)
        put(
          "tree",
          u,
          v,
          size * (0.87 + r() * 0.64),
          r() * TAU,
          depth + size * 274,
        );
    }
}
