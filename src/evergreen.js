import { sin, cos, PI, tone } from "./mesh.js";

// Individual fans of needles hug a bowed branch. Patches of snow rest on
// the upper slope, leaving the dark, uneven fringes of the tree visible.
export function spruce(g, r, small = false) {
  const bark = 0x412d25;
  const H = 295 + r() * 71;
  g.rod([0, -60, 0], [0, H, 0], 14, 1.8, bark, 7, 7);
  const n = small ? 28 : 53;
  const theta = 2.399963;
  for (let i = 0; i < n; i++) {
    const q = i / n,
      h = H * (0.2 + 0.79 * q);
    const L = (39 + r() * 66) * (1 - q * 0.82);
    const t = theta * i + 0.23 * r();
    const dip = (0.23 + 0.37 * r()) * L;
    const C = cos(t),
      S = sin(t);
    const colour = tone(0x23423c, 0.72 + 0.69 * r());
    const y = (v) => h - dip * v * (1.49 - 0.57 * v) + v * v * v * v * 9;
    g.rod(
      [0, h - 2, 0],
      [S * L * 0.926, y(0.946) - 2, C * L * 0.926],
      2.49,
      0.4,
      bark,
      7,
      4,
      false,
    );
    const make = (snow) => {
      const l = snow ? 0.64 + 0.33 * r() : 1;
      const steps = small ? 6 : 10;
      const fringe = snow ? 0.227 : 0.354;
      const shift = r() * 0.29;
      g.grid(2, steps, (u, v, i, j) => {
        const f = 0.04 + l * 0.98 * v;
        const edge = Math.abs(2 * u - 1);
        const w = fringe * L * (1.23 - f) * (i === 1 ? 1 : j % 2 ? 0.74 : 1.35);
        const a = (2 * u - 1) * w;
        const z = L * f + edge * w * 0.56;
        const y0 =
          y(f) +
          0.9 * sin(f * 13 + shift) +
          (snow ? 6.22 : 0) -
          w * 0.45 * edge;
        g.point(
          z * S + a * C,
          y0,
          z * C - a * S,
          snow ? 0xb7d4e4 : colour,
          snow ? 11 : 0,
          u,
          v,
          0.7 + v * 0.31,
        );
      });
    };
    make(false);
    if (r() > 0.24) make(true);
  }
}
export function twigs(g, r, L, h, bark) {
  for (const [X, Y, Z] of [
    [L * 0.89, h + 84, 8],
    [1.18 * L, h + 59, 69],
    [0.58 * L, h + 120, 30],
  ]) {
    const dir = r() > 0.52 ? 1 : -1;
    const size = 24 + 42 * r();
    const up = 21 + r() * 37;
    const end = X + size;
    g.path(
      [
        [X, Y, Z, 2.6],
        [X + 10, Y + 14, Z + dir * 14, 1.79],
        [X + size * 0.78, Y + 0.63 * up, Z + dir * 19, 1],
        [end, Y + up, Z + dir * 27, 0.18],
      ],
      bark,
      7,
      4,
    );
    g.path(
      [
        [X + 10, Y + 14, Z + dir * 14, 1.23],
        [X + 0.48 * size, Y + up * 0.89, Z + dir * 9, 0.79],
        [X + 0.42 * size, Y + up * 1.42, Z + dir * 21, 0.13],
      ],
      bark,
      7,
      3,
    );
    if (r() > 0.53)
      g.rod(
        [X + size * 0.78, Y + 0.63 * up, Z + dir * 19],
        [end + 16, Y + 0.72 * up, Z + dir * 40],
        1.52,
        0.05,
        bark,
        7,
        3,
        false,
      );
  }
}
