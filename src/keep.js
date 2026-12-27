import { Foundry, PI, TAU, abs, max, min, sin, cos, tone } from "./mesh.js";
import { arcade, shrine } from "./masonry.js";
import { remains } from "./remnants.js";
import { random } from "./geometry.js";
const gold = 0x93724c,
  iron = 0x575363,
  dark = 0x312b32,
  wood = 0x623924;
export const chapters = [
  // masonry, capstones, accents, light, paving
  [0x695f57, 0x8d8174, 0x681f14, 0xff8b29, 0x877c76],
  [0x66758c, 0xc6e6ee, 0x3363ac, 0x62ccff, 0x9dbde1],
  [0x544f4c, 0x979174, 0x39534c, 0x7afbbc, 0x706e5d],
  [0x9e9182, 0xb39972, 0x78222a, 0xffbb48, 0xc8b296],
  [0x514346, 0x925640, 0xb9310b, 0xff4611, 0x635659],
];
function col(g, x, z, w, y, h, c, m = 8, n = 8) {
  g.rod([x, y, z], [x, h, z], w, w, c, m, n);
}
function pillar(g, l, h = 257) {
  const [stone, cap, cloth, flame] = chapters[l];
  let brass = l === 1 ? 0xaccada : l === 4 ? 0xab5431 : gold;
  g.box(0, 13, 0, 96, 52, 96, stone, 8, 4);
  for (let s of [40, 48, h - 55, h - 38, h]) {
    g.box(
      0,
      s,
      0,
      s === 40 || s === h ? 91 : 79,
      9,
      s === 40 || s === h ? 91 : 79,
      cap,
      7,
      2,
    );
  }
  col(g, 0, 0, 34, 40, h, stone, 8, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      x = sin(a) * 31,
      z = cos(a) * 31;
    col(g, x, z, 6.5, 53, h - 55, i % 2 ? stone : cap, 7, 6);
    g.rod([x, h - 60, z], [x * 1.3, h - 29, z * 1.3], 6, 10, brass, 4, 6);
    g.rod(
      [x * 1.27, h - 27, z * 1.27],
      [x * 1.52, h + 43, z * 1.52],
      9,
      0,
      stone,
      7,
      5,
    );
  }
  col(g, 0, 0, 38, h - 48, h - 42, brass, 1);
  g.box(0, h - 15, 0, 73, 25, 73, stone, 9);
  g.rod([0, h, 0], [0, h + 118, 0], 38, 0, stone, 8);
  g.rod([0, h + 62, 0], [0, h + 143, 0], 10, 0, brass, 1);
  for (let i = 0; i < 4; i++)
    g.at(0, 0, 0, (i * PI) / 2, 1, () => {
      g.box(0, h - 14, 38, 11, 11, 5, brass, 4);
      g.oval(0, h - 14, 42, 3, 5, 3, flame, 5, 6, 5);
    });
}
function windowPane(g, W, h, stone, lit) {
  const z = 2;
  g.box(0, h * 0.33, z, W * 2, h * 0.66, 6, dark);
  for (const s of [1, -1]) {
    const line = [
      [s * W, 0, z + 4],
      [s * W, h * 0.65, z + 4],
      [s * W * 0.78, h * 0.82, z + 4],
      [0, h, z + 4],
    ];
    g.line(line, 5.6, stone, 7, 7);
    g.line(
      line.map(([x, y, z]) => [x * 0.85, y * 0.92, z + 2]),
      1.3,
      gold,
      1,
    );
    g.quad(
      [s * W, h * 0.65, z],
      [0, h * 0.65, z],
      [0, h, z],
      [s * 0.8 * W, h * 0.8, z],
      dark,
    );
    for (let j = 0; j < 2; j++) {
      const x = s * W * (0.16 + 0.4 * j),
        height = h * (0.78 - j * 0.15);
      g.box(x, height * 0.54, 6, W * 0.26, height * 0.86, 4, lit, 5);
      g.rod(
        [x, height * 0.97, 6],
        [x, height * 1.12, 6],
        W * 0.14,
        0,
        lit,
        5,
        4,
      );
    }
  }
  g.box(0, 0, 7, 2.5 * W, 9, 24, stone, 8, 1);
  for (let j = 1; j < 5; j++) g.box(0, j * h * 0.14, 10, W * 1.64, 3, 4, iron);
  g.ring(0, h * 0.74, 10, W * 0.33, 2, gold, 1, 12, true);
}
function spire(g, l) {
  let [stone, cap, cloth, fire] = chapters[l];
  g.box(0, -135, 0, 206, 892, 206, stone, 8, 6);
  for (let j of [-56, 28, 46, 257, 294])
    g.box(0, j, 0, 225, 13, 225, cap, 7, 4);
  for (let i = 0; i < 4; i++)
    g.at(0, 0, 0, PI * 0.5 * i, 1, () => {
      g.at(0, 68, 106, 0, 1, () => windowPane(g, 37, 171, cap, fire));
      g.box(92, 59, 98, 37, 508, 38, cap, 8, 3);
      g.rod([92, 300, 98], [92, 426, 98], 29, 0, stone, 7, 5);
      g.box(0, 275, 107, 162, 21, 9, cap, 9);
    });
  let roof = l === 3 ? 0xb1783e : l === 1 ? 0x7b9ba9 : 0x433844;
  g.rod([0, 300, 0], [0, 631, 0], 153, 0, roof, 7, 8);
  for (let i = 0; i < 8; i++) {
    const a = (PI / 4) * i;
    g.rod([151 * sin(a), 298, 151 * cos(a)], [0, 642, 0], 5, 1, cap, 1, 5);
  }
  col(g, 0, 0, 4, 581, 692, cap, 1);
  g.rod([-24, 662, 0], [24, 662, 0], 4, 4, cap, 1);
}
function arch(g, l) {
  const [stone, cap, cloth, fire] = chapters[l];
  for (let s of [-1, 1]) {
    let row = [
      [s * 135, -40, 0],
      [s * 135, 132, 0],
      [s * 126, 173, 0],
      [s * 106, 213, 0],
      [s * 56, 254, 0],
      [0, 294, 0],
    ];
    g.line(row, 27, stone, 8, 8);
    for (let j of [-1, 1]) {
      g.line(
        row.map(([x, y]) => [x * 0.93, y * 0.92, 19 * j]),
        7,
        cap,
        7,
        7,
      );
      g.line(
        row.map(([x, y]) => [x * 0.9, y * 0.88, 13 * j]),
        3,
        gold,
        1,
      );
    }
    g.box(s * 135, 24, 0, 72, 83, 69, cap, 8, 4);
    g.box(s * 135, 130, 0, 67, 26, 65, cap, 9, 3);
    g.rod([135 * s, 128, 0], [135 * s, 289, 0], 23, 0, stone, 8, 5);
  }
  g.ring(0, 253, 0, 32, 6, cap, 1, 22, true);
  for (let i = 0; i < 6; i++)
    g.rod(
      [0, 253, 0],
      [31 * sin((i * PI) / 3), 253 + 31 * cos((i * PI) / 3), 0],
      3,
      3,
      cap,
      1,
      5,
    );
  g.oval(0, 253, 0, 8, 9, 8, fire, 5);
}
function pennant(g, l) {
  let [stone, cap, cloth] = chapters[l];
  col(g, 0, 0, 17, 0, 19, cap);
  col(g, 0, 0, 4, 0, 256, iron, 1);
  g.rod([0, 232, 0], [0, 283, 0], 9, 0, gold, 1);
  g.rod([-46, 227, 0], [46, 227, 0], 3, 3, gold, 1);
  g.grid(14, 10, (u, v) => {
    const f = u * 2 - 1;
    g.point(
      f * 35 + 6 * sin(v * 6),
      222 * v + (1 - v) * (61 + 28 * abs(f)),
      8 + sin(u * 16 + v * 1.7) * 3 + 13 * (1 - v),
      abs(f) > 0.86 ? gold : cloth,
      2,
      u,
      v,
    );
  });
  g.ring(-4, 158, 26, 19, 2.6, gold, 1, 20, true);
  g.rod([-4, 107, 26], [-4, 195, 26], 1, 5, gold, 1);
}
function brazier(g, l) {
  const [stone, cap] = chapters[l];
  g.box(0, 5, 0, 67, 33, 67, stone, 8, 4);
  for (const [a, b, r, q, c] of [
    [18, 28, 36, 29, cap],
    [27, 84, 24, 18, stone],
    [34, 43, 26, 25, gold],
    [71, 78, 24, 25, gold],
    [84, 103, 21, 39, iron],
    [100, 108, 38, 38, gold],
  ]) {
    g.rod([0, a, 0], [0, b, 0], r, q, c, c === stone ? 8 : 1, 8);
  }
  for (let j = 0; j < 8; j++) {
    let x = sin((j * PI) / 4),
      z = cos((j * PI) / 4);
    g.rod([x * 26, 96, z * 26], [x * 42, 145, z * 42], 6, 0, iron, 1, 5);
  }
  col(g, 0, 0, 32, 108, 110, chapters[l][3], 5, 12);
}
function tree(g, l, rng) {
  const dead = l === 2,
    bark = dead ? 0x534035 : 0x443436;
  if (l === 1) {
    col(g, 0, 0, 12, -35, 242, bark, 7);
    for (let i = 0; i < 5; i++) {
      let y = 32 + i * 41,
        w = 110 - i * 15;
      for (let j = 0; j < 11; j++) {
        const a = (j * TAU) / 11 + i * 2.31,
          s = sin(a),
          t = cos(a),
          h = w * (0.62 + rng() * 0.42);

        const dip = rng() * 23;
        g.path(
          [
            [0, y + 50, 0, 4],
            [s * h * 0.54, y + 24, t * h * 0.54, 2.74],
            [s * h, y - dip, t * h, 0],
          ],
          bark,
          7,
          5,
        );
        for (let k = 0; k < 7; k++) {
          let angle = a + (rng() - 0.5) * 0.9,
            d = sin(angle),
            e = cos(angle),
            f = 0.24 + rng() * 0.56,
            J = 11 + rng() * 19;
          const x = s * h * f,
            z = t * h * f,
            Y = y + 56 - f * (41 + dip),
            u = h * (1 - f) * 0.68;
          g.path(
            [
              [x, Y, z, 5],
              [x + d * u * 0.55, Y - J * 0.63, z + e * u * 0.55, 10.4],
              [x + d * u, Y - J, z + e * u, 0],
            ],
            k % 3 === 1 ? 0xa8b7bf : 0x263738,
            k % 3 === 1 ? 11 : 7,
            4,
          );
        }
      }
    }
    return;
  }
  g.path(
    [
      [0, -40, 0, 51],
      [0, 20, 0, 33],
      [16, 73, 4, 18],
      [-7, 143, 9, 18],
      [23, 215, -7, 9],
      [-5, 342, 36, 2],
    ],
    bark,
    7,
  );
  for (let i = 0; i < 9; i++) {
    let a = i * 2.43,
      L = 71 + rng() * 91,
      h = 82 + rng() * 124;
    g.at(0, 0, 0, a, 1, () => {
      g.path(
        [
          [2, 15, 0, 23],
          [42, 4, 5, 14],
          [79, -7, 13, 6],
          [119, -13, -4, 0],
        ],
        bark,
        7,
        6,
      );
      g.path(
        [
          [0, h, 0, 13],
          [0.58 * L, h + 24, 16, 9],
          [0.89 * L, h + 84, 8, 4],
          [L, h + 150, -5, 0],
        ],
        bark,
        7,
        6,
      );
      g.path(
        [
          [0.57 * L, h + 23, 15, 6],
          [0.85 * L, h + 26, 59, 3],
          [1.24 * L, h + 66, 71, 0],
        ],
        bark,
        7,
        5,
      );
      g.path(
        [
          [0.8 * L, h + 69, 9, 4],
          [0.76 * L, h + 97, 19, 3],
          [0.58 * L, h + 120, 30, 0],
        ],
        bark,
        7,
        5,
      );
    });
  }
}
function shard(g, x, y, z, h, w, c, lean, m) {
  g.shell(
    x,
    z,
    [
      [y - h * 0.18, w * 0.8],
      [y + h * 0.24, w, w, lean * 0.23, 0],
      [y + h * 0.8, w * 0.65, w * 0.7, lean * 0.8, 0],
      [y + h, 0, 0, lean, 0],
    ],
    c,
    m,
    6,
  );
}
export function stonework(name, l, seed = 1) {
  const g = new Foundry(),
    rng = random(seed * 777 + 98),
    [rock, cap, cloth, fire] = chapters[l];
  remains(g, name, l, rng, rock);
  if (name === "gallery") arcade(g, l, rock, cap);
  if (name === "shrineWall") shrine(g, l, rock, cap);
  if (name === "plinth") {
    g.box(0, -295, 0, 100, 590, 100, rock, 8, 4);
    g.box(0, -22, 0, 110, 24, 110, cap, 8, 3);
    g.box(0, -63, 0, 104, 8, 104, cap, 7, 1);
    for (let s of [-1, 1]) g.box(0, -269, 50 * s, 26, 412, 12, rock, 7);
  }
  if (name === "rockbase")
    g.shell(
      0,
      0,
      [
        [-621, 81],
        [-234, 45],
        [-80, 58],
        [0, 52],
        [8, 0],
      ],
      rock,
      7,
      9,
      0.21,
    );
  if (name === "pillar") pillar(g, l);
  if (name === "spire") spire(g, l);
  if (name === "arch") arch(g, l);
  if (name === "banner") pennant(g, l);
  if (name === "light") brazier(g, l);
  if (name === "tree") tree(g, l, rng);
  if (name === "hill") {
    g.shell(
      0,
      0,
      [
        [-790, 76],
        [-125, 90],
        [-54, 101],
        [31, 68],
        [60, 0],
      ],
      rock,
      l === 1 ? 11 : 7,
      9,
      0.17,
    );
    for (let j = 0; j < 9; j++) {
      let x = (rng() - 0.5) * 163,
        z = (rng() - 0.5) * 159,
        h = 100 + rng() * 196;
      if (l === 1 || l === 4)
        shard(
          g,
          x,
          -17,
          z,
          h,
          24 + 33 * rng(),
          l === 1 ? 0x92badd : rock,
          x * 0.5,
          l === 1 ? 11 : 7,
        );
      else
        g.oval(
          x,
          13,
          z,
          45 + rng() * 49,
          h * 0.58,
          50 + rng() * 23,
          tone(rock, 0.53 + rng() * 0.41),
          7,
          7,
          5,
        );
    }
  }
  if (name === "tomb") {
    g.box(0, 5, 0, 72, 29, 44, rock, 7, 3);
    g.box(0, 51, 0, 44, 82, 22, cap, 7, 3);
    g.rod([0, 85, 0], [0, 118, 0], 28, 0, cap, 8, 5);
    g.box(0, 67, 12, 5, 46, 4, dark);
    g.box(0, 76, 13, 24, 5, 4, dark);
    for (let i = 0; i < 4; i++)
      g.box(30 - i * 5, 23, 12, 3, 11 + rng() * 11, 4, 0xd6aa72);
  }
  if (name === "rock") g.oval(0, 0, 0, 18, 9, 13, cap, 7, 7, 5);
  return g.finish();
}

export function relic(kind, l, lit) {
  let g = new Foundry(),
    [stone, cap, cloth, fire] = chapters[l];
  const platform = (r) => {
    col(g, 0, 0, r, -8, 11, stone, 8, 8);
    col(g, 0, 0, r * 0.9, 11, 16, cap, 7, 8);
    g.ring(0, 17, 0, r * 0.74, 1.9, gold, 1);
  };
  if (kind === "gate" || kind === "rift" || kind === "trial") {
    const c =
      kind === "trial"
        ? 0xc669ff
        : kind === "rift"
          ? 0xff3210
          : lit
            ? 0xffd35b
            : 0x59526d;
    platform(68);
    for (let s of [-1, 1]) {
      const line = [
        [s * 58, 6, 0, 14],
        [s * 63, 105, 0, 12],
        [s * 48, 154, 0, 9],
        [0, 199, 0, 5],
      ];
      g.path(line, stone, 8);
      g.line(
        line.map(([x, y]) => [x, y, 11]),
        2.7,
        gold,
      );
      g.line(
        line.map(([x, y]) => [x * 0.82, y * 0.85, 3]),
        2.6,
        c,
        5,
      );
      g.rod([s * 59, 108, 0], [s * 72, 195, 0], 11, 0, cap, 7);
      col(g, s * 58, 0, 20, 15, 38, cap);
      g.oval(s * 61, 98, 12, 5, 12, 5, c, 5);
    }
    g.ring(0, 168, 11, 15, 3, gold, 1, 20, true);
    g.oval(0, 170, 11, 6, 12, 5, c, 5);
    if (kind === "rift" || lit || kind === "trial")
      g.oval(0, 81, -3, 46, 72, 6, tone(c, 0.47), 5, 28, 18);
    else
      for (let i = -3; i <= 3; i++)
        col(g, i * 14, 0, 3, 12, 165 - abs(i) * 11, iron, 1);
  } else if (kind === "camp" || kind === "smith") {
    for (let i = 0; i < 9; i++)
      g.at(0, 0, 0, (i * TAU) / 9, 1, () => {
        g.oval(0, 7, 43, 16, 12, 13, stone, 7, 7, 5);
        g.rod([0, 7, 31], [0, 41, -9], 6, 6, wood, 3);
      });
    if (lit) {
      g.box(55, 17, 0, 35, 31, 42, wood, 7, 3);
      g.box(55, 39, 0, 57, 16, 30, iron, 1, 3);
    }
  } else if (kind === "box" || kind === "crate") {
    let c = kind === "crate" ? iron : gold;
    g.box(0, 22, 0, 70, 41, 47, wood, 7, 1.4);
    for (let x of [-29, 0, 29]) g.box(x, 22, 0, 6, 43, 50, c, 1, 1);
    for (let y of [4, 39]) g.box(0, y, 0, 72, 6, 49, c, 1);
    if (kind === "box") {
      if (lit) g.box(0, 64, -23, 70, 45, 12, wood, 7, 2);
      else {
        g.oval(0, 42, 0, 36, 17, 24, wood, 7);
        for (let x of [-29, 0, 29])
          g.rod([x - 3, 40, 0], [x + 3, 40, 0], 21.8, 21.8, c, 1, 10);
        g.box(0, 34, 26, 14, 16, 5, c, 4);
        g.oval(0, 34, 29, 3, 5, 3, 0xffb120, 5);
      }
    }
  } else if (kind === "barrel") {
    g.shell(
      0,
      0,
      [
        [2, 19],
        [36, 25],
        [66, 20],
        [68, 0],
      ],
      wood,
      7,
      11,
    );
    for (const y of [6, 29, 58])
      col(g, 0, 0, y === 29 ? 25 : 22, y, y + 4, iron, 1, 11);
  } else if (kind === "ice") {
    platform(49);
    for (let j = -2; j <= 2; j++)
      shard(g, j * 13, 13, 0, 159 - abs(j) * 42, 22, 0x81daff, j * 14, 11);
  } else if (kind === "grave") return stonework("tomb", l);
  else if (kind === "altar") return stonework("light", l);
  else if (kind === "bell") {
    platform(60);
    col(g, 0, 0, 10, 7, 143, iron);
    g.shell(
      0,
      0,
      [
        [34, 61],
        [42, 52],
        [45, 41],
        [103, 29],
        [125, 24],
        [136, 0],
      ],
      gold,
      4,
      22,
    );
    for (let y of [43, 57, 107])
      g.ring(0, y, 0, y === 43 ? 52 : y === 57 ? 40 : 30, 3, cap, 1);
  } else {
    platform(44);
    col(g, 0, 0, 22, 16, 69, stone, 8);
    col(g, 0, 0, 29, 61, 73, cap, 1);
    if (kind === "lore") {
      for (let s of [-1, 1]) g.box(s * 13, 76, 0, 24, 6, 36, 0xecc88d, 9, 1);
    } else {
      col(g, 0, 0, 6, 69, 114, gold, 1);
      g.ring(0, 120, 0, 37, 4, cap, 1, 24, true);
      g.ring(0, 120, 0, 31, 1.6, fire, 5, 24, true);
      shard(g, 0, 91, 0, 54, 12, kind === "lamp" ? 0x48ffe3 : fire, 0, 5);
    }
  }
  return g.finish();
}
