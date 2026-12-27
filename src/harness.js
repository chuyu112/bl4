// Armour and clothing in the same bind space as the combat rig.
// A traveller is roughly 7.5 heads high before the helmet and crest.
import { Foundry, TAU, PI, sin, cos, abs, max, min, tone } from "./mesh.js";
import { random, clamp } from "./geometry.js";
const iron = 0x45474c,
  linen = 0x837762,
  hide = 0x432c22,
  pitch = 0x141416,
  edge = 0xafafaa,
  brass = 0x977953;
const sides = [-1, 1];
function bead(g, x, y, z, c = brass, r = 0.43) {
  g.oval(x, y, z, r, r, r * 0.92, c, 1, 6, 4);
}
function helmet(g, id, p, t, c, flame) {
  const sallet = id === 0,
    saint = id === 3;
  const dark = 0x161314;
  // Recessed black slit behind a separate pointed bevor.
  g.shell(
    0,
    0.2,
    [
      [130, 5.4, 6.8],
      [134, 8, 9],
      [142, 9.2, 10.2],
      [147, 9.3, 10.3],
      [152, 8.6, 9],
      [156, 3.5, 4],
      [157, 0],
    ],
    dark,
    0,
    28,
  );
  g.shell(
    0,
    -1,
    [
      [135, 9, 9, 0, -3],
      [141.6, 10.2, 11.2],
      [147, 10, 11.4],
      [152, 9, 10.7],
      [155.6, 6.6, 8.8],
      [158, 2, 5],
      [159, 0],
    ],
    p,
    1,
    32,
  );
  const arc = (a, h, w, d, b = 0) => [
    sin(a) * w,
    h + abs(sin(a)) * b,
    cos(a) * d + 0.38,
  ];
  const brow = (from, to, y, depth, r, c, m = 1) =>
    g.path(
      Array.from({ length: 23 }, (_, j) => {
        let a = from + ((to - from) * j) / 22;
        return [...arc(a, y, 10.4, depth, 1.5), r];
      }),
      c,
      m,
      6,
    );
  for (let s of sides) {
    for (const [lo, hi, material] of [
      [0, 1, p],
      [1, 2, p],
      [2, 3, p],
      [3, 4, t],
    ]) {
      const stations = [
        [132.2, 6.1, 10.9, 1],
        [135, 8.6, 13.8, 2],
        [139.5, 10, 15.4, 1.1],
        [142, 10.1, 13, 1],
        [142.42, 10.2, 13.1, 1],
      ];
      g.grid(18, 1, (u, v) => {
        const [h, w, d, b] = stations[v ? hi : lo],
          a = s * u * 1.69;
        let [x, y, z] = arc(a, h, w, d, b);
        g.point(
          x,
          y,
          z - 1.45 * sin(abs(a) * 1.7),
          material,
          1,
          u,
          v,
          0.79 + 0.21 * v,
        );
      });
    }
    // Seven narrow, tapered air holes punched into each cheek.
    for (let i = 0; i < 7; i++) {
      const a = (0.13 + i * 0.135) * s,
        d = Math.abs(a);
      g.path(
        [
          [
            sin(a) * 8.8,
            135 + d * 1.6,
            14.3 * cos(a) - 1.39 * sin(d * 1.7),
            0.1,
          ],
          [sin(a) * 9.7, 138.8 + d, 15.85 * cos(a) - 1.32 * sin(d * 1.7), 0.38],
        ],
        pitch,
        0,
        6,
      );
    }
    g.oval(9.6 * s, 144, 0, 1.7, 3.3, 3.3, t, 1, 12);
    g.oval(10.9 * s, 144, 0, 0.8, 1.93, 1.93, p, 1, 10);
    g.path(
      [
        [0, 144.25, 13, 0.45],
        [s * 5, 145.3, 11.1, 0.76],
        [s * 10.4, 146, 2, 1.2],
        [s * 9, 144, -6, 0.4],
      ],
      t,
      1,
    );
    g.path(
      [
        [s * 1.1, 143, 11.4, 0.11],
        [s * 4, 143.8, 10.5, 0.22],
        [s * 7.4, 144.5, 7.9, 0],
      ],
      flame,
      5,
      5,
    );
    for (let j = 0; j < 6; j++)
      bead(g, ...arc(s * (0.22 + j * 0.23), 147, 10.22, 11.74, 1), t);
    if (saint)
      for (let j = 0; j < 7; j++) {
        let x = s * (8 + j * 0.8),
          z = 4 - j * 1.8;
        g.path(
          [
            [s * 9, 143, z, 1.3],
            [x, 151, z - 2, 1.56],
            [s * (12 + j * 1.4), 169 - j * 2, z - 9, 0],
          ],
          tone(t, 1 - j * 0.045),
          4,
          6,
        );
      }
  }
  brow(-1.68, 1.68, 146.45, 11.56, 0.58, t);
  g.path(
    [
      [0, 131.8, 11, 0],
      [0, 138.8, 15.89, 0.48],
      [0, 142.45, 13.77, 0.6],
      [0, 149, 11.8, 0.84],
      [0, 156, 8, 1.12],
      [0, 160, -2, 1.35],
      [0, 154, -11, 0.6],
      [0, 141, -14, 0],
    ],
    t,
    1,
  );
  if (sallet) {
    // Swept horsehair and a blackened ridged comb.
    const rng = random(2025);
    g.path(
      [
        [0, 153, 6, 0.12],
        [0, 163, -1, 1.6],
        [0, 161, -10, 1.7],
        [0, 151, -14, 0],
      ],
      iron,
      4,
    );
    for (let j = 0; j < 31; j++) {
      const x = (rng() - 0.5) * 6,
        dy = rng() * 5,
        z = rng() * 6;
      g.path(
        [
          [x * 0.2, 157, -4, 0.48],
          [x * 0.66, 164 + dy, -8, 0.95],
          [x, 162 + dy, -17 - z, 0.91],
          [x, 150 + dy, -22 - z, 0.53],
          [x + 2, 129 + dy * 2, -21 - z, 0],
        ],
        tone(c, 0.45 + rng() * 0.62),
        2,
        5,
      );
    }
  } else {
    g.ring(0, 145, -18, 22, 0.85, t, 1, 52, true);
    for (let j = -13; j <= 13; j++) {
      const a = j * 0.146,
        l = 23 + ((j + 15) % 5 === 0 ? 12 : j % 2 ? 4 : 1.7);
      g.rod(
        [sin(a) * 21, 145 + 21 * cos(a), -18],
        [sin(a) * l, 145 + cos(a) * l, -19],
        0.83,
        0,
        t,
        1,
        5,
      );
    }
  }
}
function cowl(g, id, p, t, c, flame) {
  // An open crescent hood frames a chased funerary mask.
  const pale = id === 1,
    witch = id === 4,
    rng = random(id * 701);
  const mask = witch ? 0x6e6257 : pale ? 0x958f80 : 0x322b27;
  g.shell(
    0,
    1,
    [
      [131, 4, 5, 0, 4],
      [134, 6, 8, 0, 2],
      [141, 8.5, 9.5],
      [146, 8.9, 9.7],
      [153, 7, 8.9],
      [156, 0],
    ],
    mask,
    1,
    26,
  );
  for (let s of sides) {
    g.path(
      [
        [s * 0.8, 143, 11.1, 0.16],
        [s * 4.1, 143.9, 10.28, 1.07],
        [s * 7.8, 145.3, 6, 0],
      ],
      pitch,
      0,
      8,
    );
    g.path(
      [
        [s * 2, 143, 11.23, 0.04],
        [s * 4.2, 143.8, 11.31, 0.22],
        [s * 6.8, 144.6, 8.3, 0],
      ],
      flame,
      5,
      5,
    );
    g.path(
      [
        [s * 0.8, 143.8, 11.2, 0.22],
        [s * 4, 145, 10.4, 0.69],
        [s * 9, 146.7, 5, 0.24],
      ],
      t,
      1,
    );
    g.path(
      [
        [s * 7.8, 142, 6, 1],
        [s * 5, 139, 9.6, 1.22],
        [s * 2.4, 132, 10, 0.14],
      ],
      p,
      4,
    );
    for (let i = 1; i < 4; i++)
      g.rod(
        [s * i, 133, 10.4 - i * 0.21],
        [s * i * 1.24, 137, 10.9 - i * 0.22],
        0.18,
        0.37,
        darkLeather,
        0,
      );
    for (let j = 0; j < 11; j++) {
      let x = s * (7.6 + rng() * 3),
        z = 6 - rng() * 8;
      g.path(
        [
          [x, 149, z, 1.15],
          [x * 1.13, 135, z + 2, 1],
          [x * 1.4, 119 + rng() * 10, z + 5, 0.82],
          [x * 1.32, 99 + rng() * 15, z + 9, 0],
        ],
        tone(pale ? 0xbeb4a3 : 0x201a19, 0.51 + rng() * 0.54),
        0,
        5,
      );
    }
  }
  g.path(
    [
      [0, 138, 13, 0.34],
      [0, 141, 12.5, 1.15],
      [0, 150, 10, 0.91],
      [0, 156, 7, 0.12],
    ],
    t,
    1,
  );
  const rows = [
    [121, 19, 15, -4, 0.88],
    [129, 14.4, 14, -1, 0.68],
    [140, 12, 15, 0, 0.6],
    [151, 11.5, 16, 0, 0.43],
    [158, 8, 13, -2, 0.05],
    [162, 2, 6, -6, 0],
    [164, 0, 0, -13, 0],
  ];
  function rim(side, i, u) {
    const [y, w, d, z, b] = rows[i],
      a = side * (b + u * (PI - b)),
      fold = 1 + 0.051 * sin(a * 10 - i * 0.53);
    return [sin(a) * w * fold, y + 1.4 * sin(a * 4), z + cos(a) * d * fold];
  }
  for (let s of sides) {
    g.grid(32, 6, (u, v, j, i) =>
      g.point(
        ...rim(s, i, u),
        c,
        2,
        u,
        v,
        0.82 + 0.16 * sin(u * 28 + i * 0.45),
      ),
    );
    for (const d of [0, 0.028])
      g.line(
        rows.map((a, i) => rim(s, i, d)),
        d ? 0.24 : 0.52,
        d ? t : darkLeather,
        1,
      );
    if (id !== 2) {
      for (let i = 0; i < 6; i++) {
        const x = s * (6 + i * 0.92),
          y = 151 - i,
          z = 12 - 3 * i;
        g.path(
          [
            [x * 0.63, y, z, 1],
            [x * 1.38, 158 - i, z - 2, 2],
            [s * (15 + 2 * i), 171 - i, z - 9, 0],
          ],
          t,
          1,
          6,
        );
      }
      if (witch) {
        g.path(
          [
            [s * 10, 148, -3, 4.5],
            [s * 20, 156, -8, 3.8],
            [s * 26, 169, -7, 2.4],
            [s * 23, 180, 0, 1.3],
            [s * 17, 184, 4, 0],
          ],
          0x544339,
          3,
          12,
        );
        for (let j = 0; j < 6; j++)
          g.ring(
            s * (20 + j),
            157 + j * 1.94,
            -8,
            3.84 - j * 0.23,
            0.42,
            t,
            1,
            10,
          );
      }
    }
  }
}
const darkLeather = 0x261c19;

export function sword(g, id, x, y, z, t) {
  const L = id === 0 ? 104 : 54,
    w = id === 0 ? 4.4 : 3.2;
  g.at(x, y, z, 0, 1, () => {
    g.rod([0, -16, 0], [0, 13, 0], 1.9, 1.65, hide, 0, 10);
    for (let i = -14; i < 12; i += 2)
      g.ring(0, i, 0, 1.8, 0.26, darkLeather, 0, 9);
    g.shell(
      0,
      0,
      [
        [-21, 0],
        [-19, 3],
        [-16, 3.7],
        [-13, 1.8],
      ],
      t,
      4,
      9,
    );
    g.shell(
      0,
      0,
      [
        [8, 1.9],
        [11, 4.5],
        [16, 3.1],
        [21, 0],
      ],
      t,
      4,
      8,
    );
    for (let s of sides) {
      g.path(
        [
          [0, 12, 0, 2.9],
          [0, 12, s * 9, 1.7],
          [0, 10, s * w * 4, 0.84],
          [0, 12, s * w * 4.5, 1.45],
          [0, 15, s * w * 4.5, 0],
        ],
        t,
        1,
      );
      for (let k of sides) {
        const curve = id === 2 ? 5 : 0;
        const rows = [
          [14, w * 0.71, 1.6, 0],
          [23, w, 1.5, 0],
          [L * 0.77, w * 0.58, 1, curve * 0.4],
          [L, 0, 0.1, curve],
        ];
        for (let j = 0; j < 3; j++) {
          let at = (i, u) => [
            k * rows[i][2] * (1 - u),
            rows[i][0],
            rows[i][3] + s * rows[i][1] * u,
          ];
          for (let [u, v, c] of [
            [0, 0.24, iron],
            [0.24, 0.8, 0x929896],
            [0.8, 1, 0xe0dfd5],
          ])
            g.quad(at(j, u), at(j, v), at(j + 1, v), at(j + 1, u), c, 1);
        }
      }
      for (let j = 0; j < 6; j++)
        g.rod(
          [s * 1.5, 24 + j * 3, 0],
          [s * 1.39, 25.2 + j * 3, 1.2],
          0.24,
          0.11,
          t,
          1,
          5,
        );
      bead(g, s * 4, 12, 0, 0x631711, 1.7);
    }
  });
}
export function shield(g, x, y, z, p, t, c) {
  g.at(x - 7, y, z, -PI / 2, 1, () => {
    const rows = [
      [24, 19],
      [22, 20],
      [7, 19],
      [-10, 15],
      [-23, 9],
      [-35, 0],
    ];
    const point = (i, u, h = 0) => [
      u * rows[i][1],
      rows[i][0] - abs(u) * 2,
      7 * (1 - u * u) + h,
    ];
    g.grid(32, 5, (u, v, j, i) =>
      g.point(...point(i, 2 * u - 1), abs(u - 0.5) < 0.17 ? c : p, 4, u, v),
    );
    for (let s of sides) {
      g.line(
        rows.map((_, i) => point(i, s)),
        1.05,
        t,
      );
      g.line(
        rows.map((_, i) => point(i, s * 0.9, 0.6)),
        0.46,
        edge,
      );
      for (let i = 1; i < 5; i++) bead(g, ...point(i, s * 0.79, 1), t, 0.8);
      g.path(
        [
          [0, 10, 8, 2],
          [s * 6, 11, 8, 1],
          [s * 13, 14, 4.7, 2.5],
          [s * 15, 20, 3.4, 0],
        ],
        t,
        1,
      );
    }
    g.line(
      Array.from({ length: 25 }, (_, j) => point(0, j / 12 - 1)),
      0.84,
      t,
    );
    g.path(
      [
        [0, 21, 8, 0.23],
        [0, 10, 8, 2.83],
        [0, 2, 8, 1.24],
        [0, -30, 8, 0],
      ],
      t,
      4,
    );
    g.ring(0, 10, 8, 4.33, 0.82, t, 1, 20, true);
  });
}
function cloak(g, id, spine, c, t) {
  const a = g.bone("cape", 0, 127, -10, spine),
    b = g.bone("hem", 0, 88, -20, a),
    rng = random(24 + id);
  g.use(a);
  const L = [105, 114, 86, 107, 115][id],
    w = [26, 24, 17, 27, 25][id];
  const fray = Array.from({ length: 81 }, () => rng() ** 5 * 14 + rng() * 3);
  function point(u, v, j) {
    let f = u * 2 - 1,
      k = v ** 4,
      ripples = sin(39 * u + 1.3 * v) * 2.45 + sin(70 * u - 2.4 * v) * 1.26;
    const x = f * (w + sin(v * PI) * 3 + 6 * v) + 6 * v * v;
    const y = 126 - L * v + k * (8 * sin(7 * u) + 8 * abs(f) + fray[j]);
    const z =
      -13 - 21 * v - 7 * sin(PI * v) + ripples * (0.8 + v * 0.67) + f * f * 9;
    return [x, y, z];
  }
  g.grid(80, 24, (u, v, j) => {
    const hem = j === 2 || j === 78 || (v > 0.95 && v < 0.98);
    g.point(
      ...point(u, v, j),
      hem ? t : c,
      2,
      u,
      1 - v,
      (0.68 - 0.17 * sin(39 * u + 1.3 * v) - 0.1 * sin(70 * u - 2.4 * v)) *
        (1 - v * v * 0.33),
    );
    g.blend(b, clamp((v - 0.21) * 2.7, 0, 1));
  });
  for (let s of sides) {
    const line = [];
    for (let k = 0; k < 14; k++) {
      const q = point(0.5 + s * (0.21 - (0.21 * k) / 13), 0.075 + k * 0.016, 0);
      q[2] -= 0.65;
      line.push(q);
    }
    g.line(line, 0.39, t, 1);
  }
}
function shoulder(g, id, x, s, p, t, c) {
  const heavy = id === 0 || id === 3;
  const big = heavy ? (s < 0 ? 13.5 : 11.9) : 8.9;
  for (let j = 0; j < 4; j++) {
    const w = big - j * 0.74,
      y = 118 - j * 3.6;
    const col = heavy ? p : j === 0 ? t : darkLeather;
    g.shell(
      x + s * j * 1.6,
      0,
      [
        [y - 4, w * 0.96, w * 1.1],
        [y - 3, w, w * 1.12],
        [y + 2, w * 0.92, w],
        [y + (j ? 4 : 7), w * 0.66, w * 0.83],
        [y + (j ? 6 : 9), 0],
      ],
      tone(col, 1 - 0.09 * j),
      heavy ? 1 : 4,
      24,
      0.028,
    );
    g.shell(
      x + s * j * 1.6,
      0,
      [
        [y - 4.1, w, w * 1.13],
        [y - 3.36, w * 1.021, w * 1.14],
      ],
      t,
      1,
      24,
      0.028,
    );
    for (let k of sides)
      bead(g, x + s * (j * 1.6 + w * 0.58), y - 2, k * w * 0.91, t, 0.67);
  }
  if (heavy) {
    for (let i = -3; i <= 3; i++) {
      let q = i * 0.32;
      g.path(
        [
          [x + s * big * 0.38, 126, q * big * 0.59, 0.18],
          [x + s * big * 0.78 * cos(q), 122.7, big * 0.93 * sin(q), 0.7],
          [x + s * big * cos(q), 115, 1.11 * big * sin(q), 0.11],
        ],
        i === 0 ? t : edge,
        1,
        5,
      );
    }
    g.path(
      [
        [x + s * 1.5, 126, 7, 0.16],
        [x + s * 4.7, 128, 0, 1.55],
        [x + s * 3, 133, -8, 1.08],
        [x - s * 1.4, 135, -14, 0],
      ],
      t,
      1,
    );
  } else {
    const rng = random(786);
    for (let i = 0; i < 39; i++) {
      let u = rng(),
        z = rng() * 16 - 8,
        y = 118 + u * 5,
        X = x + s * (6 + 5 * rng());
      g.path(
        [
          [x, y + 4, z, 1.65],
          [X, y + 1, z, 1.82],
          [X + s * (5 + rng() * 6), y - 6 - rng() * 11, z - rng() * 12, 0],
        ],
        tone(id === 1 ? 0x978f86 : 0x292329, 0.47 + rng() * 0.8),
        2,
        4,
      );
    }
  }
}
function torso(g, id, spine, p, t, c, w) {
  const heavy = id === 0 || id === 3;
  g.use(spine);
  g.shell(
    0,
    0,
    [
      [82, 14 * w, 9],
      [93, 13 * w, 9.6],
      [103, 15 * w, 10],
      [113, 20 * w, 12],
      [120, 22 * w, 11],
      [126, 16 * w, 8],
      [129, 6, 6],
    ],
    darkLeather,
    2,
    32,
    0.048,
  );
  for (let i = 0; i < 4; i++) {
    const h = 91 + i * 3.7,
      d = 10 + i * 0.81,
      r = (15 + i * 1.22) * w;
    g.shell(
      0,
      0,
      [
        [h, r, d],
        [h + 1, r + 0.23, d + 0.43],
        [h + 5, r - 0.41, d - 0.48],
      ],
      heavy ? p : hide,
      4,
      32,
    );
    g.shell(
      0,
      0,
      [
        [h, r + 0.23, d + 0.24],
        [h + 0.52, r + 0.35, d + 0.54],
      ],
      i === 0 ? t : iron,
      1,
      32,
    );
  }
  g.shell(
    0,
    1,
    [
      [102, 16 * w, 11],
      [104, 17.5 * w, 12.6],
      [112, 21 * w, 14],
      [117, 21 * w, 13],
      [124, 16 * w, 9],
      [127, 9, 7],
    ],
    p,
    4,
    36,
    0.026,
  );
  for (let s of sides) {
    for (let j = 0; j < 5; j++) {
      let k = j * 0.19;
      g.path(
        [
          [s * (1 + j * 1.18), 102.5, 12.7 - k * 1.1, 0.22],
          [s * (1.4 + j * 2.26), 112.5, 15.3 - 4.2 * k, 0.64],
          [s * (8 + j * 1.66), 122.5, 10 - k * 6.4, 0.18],
        ],
        j === 0 ? t : edge,
        1,
        5,
      );
    }
    g.path(
      [
        [s * 20, 120, 3, 2],
        [s * 14, 116, 11, 1.74],
        [0, 100, 12.8, 1.14],
      ],
      hide,
      0,
      8,
    );
    for (let i = 0; i < 8; i++)
      bead(g, s * (16 - 2 * i), 117 - i * 2, 11 + sin(i * 0.4) * 3, t, 0.56);
    const links = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18,
        pt = [s * 16 * u, 111 + 10 * u * u, 16.3 - 7 * u * u];
      links.push(pt);
      bead(g, ...pt, i % 2 ? t : iron, 0.58);
    }
    g.line(links, 0.3, t);
    g.oval(s * 15, 121, 8, 2.72, 2.74, 1.33, t, 4, 12);
  }
  g.ring(0, 111, 16.8, 2.6, 0.52, t, 1, 20, true);
  g.rod([0, 111, 17], [0, 105, 16], 1.2, 0.05, t, 1, 5);
  for (let i = 0; i < 5; i++)
    g.shell(
      0,
      0,
      [
        [120 + i * 2, 16 - i, 14 - i],
        [122 + i * 2, 16.8 - i, 14.3 - i],
        [124 + i * 2, 15 - i, 12 - i],
      ],
      tone(c, 0.65 + i * 0.055),
      2,
      32,
      0.059,
    );
  g.rod([0, 124, 0], [0, 137, 0], 9, 6.5, pitch, 0);
}

export function outfitter(g, id, p, t, c, fire, spine, w) {
  torso(g, id, spine, p, t, c, w);
  return {
    shoulders: (x, s) => shoulder(g, id, x, s, p, t, c),
    helm: () =>
      id === 0 || id === 3
        ? helmet(g, id, p, t, c, fire)
        : cowl(g, id, p, t, c, fire),
    cape: () => cloak(g, id, spine, c, t),
    weapon(x, y, z, s) {
      if (id === 0 && s < 0) {
        shield(g, x, y, z, p, t, c);
        return true;
      }
      if (id === 0 || id === 2) {
        sword(g, id, x, y, z, t);
        return true;
      }
      return false;
    },
  };
}
