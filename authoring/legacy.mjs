// Original 3.1 Blender construction rig. Kept only for rebuilding EmberOath.blend.
import { gesture } from "../src/gestures.js";
import { outfitter } from "../src/harness.js";
import { Foundry, PI, TAU, cos, sin, abs, max, min, tone } from "../src/mesh.js";
import { random, clamp } from "../src/geometry.js";
const black = 0x211d24,
  leather = 0x593a30,
  bone = 0x998c76,
  steel = 0x99a3b4;
const palette = [
  // plate, piping, velvet, magic, type
  [0x636a6f, 0x9c8058, 0x741e15, 0xff6732, "blade"],
  [0x576574, 0xadac9f, 0x284252, 0x4bb3ca, "frost"],
  [0x483c39, 0x906249, 0x481819, 0xda3928, "pair"],
  [0x928976, 0xb39155, 0x897559, 0xe6b969, "maul"],
  [0x37373f, 0x837569, 0x392435, 0xa97bbb, "sickle"],
  [0x614039, 0xc28e58, 0x740f16, 0xff4b0d, "butcher"],
  [0x52769b, 0xbbeaff, 0x205384, 0x2df4ff, "giant"],
  [0x564336, 0xe6d4a5, 0x24473d, 0x46ec94, "root"],
  [0xd6c8a5, 0xffb931, 0x655040, 0xffec67, "blind"],
  [0x432f3d, 0xd59651, 0x6d0b16, 0xff4c0b, "devil"],
  [0xa49a8c, bone, 0x45322a, 0xff9534, "skull"],
  [0x71372c, 0xc8a282, 0x4b161c, 0xff3a0c, "claw"],
  [0x743031, 0x886847, 0x4d201a, 0xff561f, "priest"],
  [0x665252, 0xc69160, 0x43323a, 0xff6b28, "butcher"],
  [0x62645c, bone, 0x63583a, 0x72f3a9, "archer"],
  [0x444554, 0xc79466, 0x671720, 0xff8c34, "knight"],
  [0x64717a, 0xb5f6ff, 0x475e82, 0x67e8ff, "wolf"],
  [0x53485b, 0x998c6d, 0x6b4058, 0x88ed4e, "spider"],
  [0x79705d, 0xbfa778, 0x742c23, 0xffed94, "angel"],
  [0x5a3331, 0xf3943e, 0x8b1914, 0xff4307, "hound"],
  [0x57456b, 0xb69685, 0x512e66, 0xb444ff, "priest"],
];
function weapon(g, id, x, y, z, k) {
  const [plate, trim, cloth, fire, type] = palette[id];
  const stick = (a, b, r, c, m = 1) =>
    g.rod([x, y + a, z], [x, y + b, z], r, r, c, m, 10);
  if (["claw", "giant", "root"].includes(type)) {
    for (let i = -2; i <= 2; i++)
      g.path(
        [
          [x + i * 2.5, y - 2, z + 1, 2.1],
          [x + i * 3, y - 10, z + 5, 1.7],
          [x + i * 3.2, y - 21 + abs(i) * 2, z + 17, 0],
        ],
        id === 6 ? fire : bone,
        id === 6 ? 1 : 3,
        6,
      );
    return;
  }
  if (type === "archer") {
    if (k < 0) return;
    for (let s of [-1, 1]) {
      g.path(
        [
          [x, y, z, 3],
          [x, y + 29 * s, z - 3, 2.4],
          [x, y + s * 49, z - 15, 1],
          [x, y + s * 56, z - 12, 0],
        ],
        leather,
      );
      g.line(
        [
          [x, y + 49 * s, z - 15],
          [x, y, z - 17],
        ],
        0.5,
        trim,
      );
    }
    return;
  }
  if (k < 0 && type !== "pair") {
    if (!["knight", "skull", "blade"].includes(type)) return;
    g.oval(x - 6, y, z, 4, 24, 20, plate, 4);
    g.at(x - 7, y, z, -PI / 2, 1, () => {
      g.ring(0, 0, 1.7, 19, 1.7, trim, 1, 24, true);
      g.oval(0, 0, 4, 8, 8, 4, trim, 1);
      g.oval(0, 0, 7, 4, 4, 3, fire, 5);
      for (let s of [-1, 1])
        g.rod([0, s * 5, 5], [0, s * 22, 3], 3, 0, trim, 1);
    });
    return;
  }
  if (["maul", "butcher"].includes(type)) {
    stick(-20, 44, 2.8, leather);
    stick(-22, -16, 4, trim);
    stick(17, 43, 3.5, trim, 4);
    const Y = y + 46;
    if (type === "maul") {
      g.box(x, Y, z, 18, 21, 35, plate, 4, 2);
      for (let s of [-1, 1]) {
        g.box(x, Y, z + s * 16, 21, 25, 6, trim, 1, 1.2);
        g.box(x, Y, z + s * 20, 17, 22, 4, steel, 4, 1);
        g.box(x + s * 9, Y, z, 2, 9, 24, trim, 1, 0.6);
        g.oval(x + s * 10, Y, z, 2.3, 5, 5, fire, 5);
        g.line(
          [
            [x + s * 9.9, Y - 6, z - 11],
            [x + s * 10, Y, z],
            [x + s * 9.9, Y + 6, z + 11],
          ],
          0.9,
          fire,
          5,
        );
      }
      g.rod([x, Y + 8, z], [x, Y + 21, z], 6, 0, trim, 1);
    } else {
      for (let s of [-1, 1]) {
        g.path(
          [
            [x, Y - 22, z + s * 32, 0.1],
            [x, Y - 10, z + s * 18, 4, 12],
            [x, Y + 10, z + s * 18, 6, 16],
            [x, Y + 21, z + s * 31, 0],
          ],
          steel,
          4,
          8,
        );
        g.path(
          [
            [x, Y - 22, z + s * 32, 0.1],
            [x, Y, z + s * 32, 2],
            [x, Y + 21, z + s * 31, 0],
          ],
          fire,
          5,
          5,
        );
        g.box(x, Y + 1, z + s * 8, 7, 17, 19, trim, 1, 2);
      }
    }
    return;
  }
  if (["frost", "sickle", "priest"].includes(type)) {
    stick(-53, 68, 1.9, plate);
    stick(-55, -49, 2.8, trim);
    stick(18, 67, 2.2, trim, 4);
    for (const i of [34, 60, 68]) stick(i, i + 2, 3.6, trim);
    for (let s of [-1, 1]) {
      g.path(
        [
          [x, y + 62, z, 3],
          [x + s * 10, y + 73, z, 2],
          [x + s * 13, y + 82, z, 1.7],
          [x + s * 6, y + 96, z, 0],
        ],
        trim,
        1,
      );
      g.path(
        [
          [x, y + 65, z, 2],
          [x, y + 72, z + s * 8, 1.4],
          [x, y + 87, z + s * 10, 0],
        ],
        trim,
        1,
      );
    }
    g.shell(
      x,
      z,
      [
        [y + 70, 0],
        [y + 79, 6],
        [y + 84, 5],
        [y + 94, 0],
      ],
      fire,
      5,
      6,
    );
    if (type === "sickle")
      g.path(
        [
          [x, y + 89, z, 3],
          [x, y + 95, z + 18, 3, 6],
          [x, y + 89, z + 38, 2, 4],
          [x, y + 73, z + 55, 0],
        ],
        0xc387ec,
        1,
        6,
      );
    return;
  }
  const len =
      type === "pair"
        ? 47
        : type === "devil"
          ? 121
          : type === "blade"
            ? 102
            : 79,
    w = type === "pair" ? 4.5 : id === 0 || id === 9 ? 9 : 6;
  stick(-15, 12, 2.5, leather);
  stick(-17, -12, 3.6, trim);
  for (const s of [-1, 1]) {
    g.path(
      [
        [x, y + 13, z, 5],
        [x, y + 14, z + s * w * 1.4, 3.3],
        [x, y + 23, z + s * w * 2.5, 0.1],
      ],
      trim,
      1,
    );
    if (s === 1)
      g.path(
        [
          [x, y + 14, z, 2.7],
          [x, y + 28, z + w * 0.25, 3, w],
          [x, y + len * 0.78, z + w * 0.16, 2, w * 0.68],
          [x, y + len, z + (type === "pair" ? 9 : 0), 0],
        ],
        id === 9 ? 0x862c23 : 0xbdcad8,
        1,
        4,
      );
    g.path(
      [
        [x + s * 3.1, y + 14, z, 1.8],
        [x + s * 3.2, y + 32, z + 0.4, 1.35],
        [x + s * 2, y + len * 0.74, z + 0.1, 1],
        [x, y + len, z + (type === "pair" ? 9 : 0), 0],
      ],
      fire,
      5,
      4,
    );
    g.oval(x + s * 3, y + 14, z, 3, 4.3, 3.7, fire, 5);
  }
}
// A continuous shoulder mantle with three articulated folds, woven border and a pointed hem.
function mantle(g, id, spine, cloth, trim, robe) {
  const long = robe || id === 3 || id === 8 || id === 4,
    L = long ? 113 : 94;
  let a = g.bone("cape", 0, 128, -11, spine),
    b = g.bone("hem", 0, 84, -21, a);
  const pt = (u, t) => {
    let f = u * 2 - 1,
      fall = (L - 15 * abs(f) ** 1.8 + cos(u * 19) * 3) * t;
    return [
      f * (24 + t * 10 + sin(t * 4) * 4),
      129 - fall,
      -12 -
        22 * t -
        7 * sin(t * PI) +
        f * f * 7 +
        sin(u * TAU * 5.5 + t * 2) * (1.2 + 2 * t),
    ];
  };
  const strip = (start, end, col, mode, n, offset) => {
    g.grid(n, 16, (u, t) => {
      let k = start + (end - start) * u,
        [x, y, z] = pt(k, t);
      g.use(a);
      g.point(
        x,
        y,
        z - offset,
        col,
        mode,
        k,
        1 - t,
        0.78 + 0.22 * sin(k * TAU * 5.5 + t * 2 + PI),
      );
      g.blend(b, clamp((t - 0.22) / 0.45, 0, 1));
    });
  };
  strip(0, 1, cloth, 2, 34, 0);
  for (let k of [0.022, 0.958, 0.48]) strip(k, k + 0.018, trim, 1, 2, 0.57);
  for (let s of [-1, 1]) {
    let points = [];
    for (let i = 0; i <= 15; i++) {
      let k = i / 15,
        [x, y, z] = pt(0.5 + s * 0.21 * (1 - k), 0.16 + 0.31 * k);
      points.push([x, y, z - 0.9]);
    }
    g.use(a);
    g.line(points, 0.69, trim);
  }
  g.use(a);
  g.oval(0, 103, -27, 4.4, 7, 2, trim, 4);
}
function face(g, id, body, fire, trim, cloth, helm, kind) {
  const fine = id < 10,
    skin = [0x915c41, 0xeac2ae, 0xbb8c72, 0x704131, 0xdfb496][id] || bone;
  if (helm) {
    g.shell(
      0,
      1,
      [
        [127, 5, 6],
        [133, 10, 10],
        [148, 13, 13],
        [155, 9, 10],
        [160, 2, 4],
        [161, 0],
      ],
      body,
      4,
      18,
    );
    for (let s of [-1, 1]) {
      g.path(
        [
          [0, 142, 14, 1.1],
          [s * 5, 143, 13, 1.4],
          [s * 11, 146, 8, 0.2],
        ],
        fire,
        5,
      );
      g.line(
        [
          [0, 146, 15],
          [s * 6, 147, 13],
          [s * 13, 151, 5],
        ],
        1.4,
        trim,
      );
      for (let j = 0; j < 3; j++)
        g.rod(
          [s * (3 + 2 * j), 134, 11 - j],
          [s * (3 + 2 * j), 140, 13 - j],
          0.5,
          0.85,
          black,
          0,
          4,
        );
      g.path(
        [
          [s * 10, 144, 0, 5],
          [s * 18, 152, -3, 4],
          [s * 22, 165, -6, 2],
          [s * 19, 174, -10, 0],
        ],
        trim,
        1,
        10,
      );
    }
    g.path(
      [
        [0, 131, 10, 0],
        [0, 145, 15, 2],
        [0, 155, 12, 2],
        [0, 164, -4, 0],
      ],
      trim,
      1,
    );
    if (id === 0)
      g.path(
        [
          [0, 154, -5, 4],
          [0, 165, -14, 6, 8],
          [0, 159, -28, 5],
          [0, 144, -35, 4],
          [0, 129, -34, 0],
        ],
        cloth,
        2,
        10,
      );
    return;
  }
  const skull = [7, 10, 14, 20].includes(id),
    covered = [2, 12, 20].includes(id),
    human = id === 1 || id === 3 || id === 4 || id === 8 || id === 18;
  let skinColor = skull ? bone : human ? skin : body;
  if (covered) {
    g.shell(
      0,
      0,
      [
        [120, 20, 18, 0, -6],
        [136, 15, 16, 0, -2],
        [151, 14, 17],
        [158, 10, 14],
        [163, 0, 0, 0, -6],
      ],
      cloth,
      2,
      18,
    );
    g.oval(0, 141, 10, 10, 13, 7, black);
    for (let s of [-1, 1])
      g.path(
        [
          [0, 155, 14, 0.9],
          [s * 10, 147, 15, 1.2],
          [s * 10, 136, 15, 1.1],
          [s * 15, 124, 10, 0.2],
        ],
        trim,
        1,
      );
  }
  const z = covered ? 6 : 0;
  g.shell(
    0,
    z,
    [
      [129, 1, 3, 0, 7],
      [132, 6, 7, 0, 5],
      [138, 9.5, 10, 0, 2],
      [146, 10.5, 11],
      [152, 9, 10],
      [156, 4, 4],
      [157, 0],
    ],
    skinColor,
    human ? 0 : 3,
    18,
  );
  for (let s of [-1, 1]) {
    if (!covered) g.oval(s * 9.5, 141, 0, 1.9, 4, 2, skinColor);
    g.oval(
      s * 4.5,
      143,
      10.6 + z,
      skull ? 3.5 : 2.85,
      skull ? 4 : 1.5,
      1.4,
      black,
      0,
      10,
      5,
    );
    g.oval(
      s * 4.5,
      143,
      11.9 + z,
      skull ? 1.05 : human ? 1.34 : 1.96,
      skull ? 1.4 : human ? 0.48 : 0.72,
      0.57,
      fire,
      5,
      10,
      5,
    );
    if (!skull)
      g.path(
        [
          [s * 1.2, 144, 12.3 + z, 0.52],
          [s * 5.6, 145.3, 11.3 + z, 1],
          [s * 9, 145, 8 + z, 0],
        ],
        black,
        0,
      );
    if (skull) g.oval(s * 6, 138, 10 + z, 4, 2, 2, bone);
  }
  if (!covered && !skull) {
    g.path(
      [
        [0, 146, 10, 0.6],
        [0, 139, 13, 1.7],
        [0, 138, 12, 1.5],
      ],
      skinColor,
    );
    g.path(
      [
        [-3.7, 135, 11.8, 0.1],
        [0, 135.3, 12.6, 1.0],
        [3.7, 135, 11.8, 0.1],
      ],
      0x662729,
    );
  }
  if (covered)
    g.shell(
      0,
      5,
      [
        [121, 13, 11],
        [132, 11, 13],
        [137, 11, 15],
        [141, 10, 15],
      ],
      id === 2 ? 0x23161b : body,
      4,
      16,
    );
  if (skull) {
    for (let i = -2; i <= 2; i++)
      g.box(i * 1.96, 133, 11.7 + z, 1.5, 4, 1.7, bone);
    g.oval(0, 138, 12 + z, 1.6, 1.9, 1, black);
  }
  if (human && !covered) {
    const hair =
      id === 1
        ? 0xe7efff
        : id === 3
          ? 0x25191b
          : id === 4
            ? 0x24132e
            : 0xd7b680;
    g.oval(0, 150, -3, 11.5, 9, 13, hair, 0, 18, 9);
    const rng = random(813);
    for (let j = 0; j < (id === 3 ? 46 : 29); j++) {
      const a = j * 2.4,
        s = sin(a),
        c = cos(a);
      if (id === 3) {
        g.oval(
          s * 10,
          150 + rng() * 5,
          c * 11 - 1,
          3.5,
          4.3,
          3.6,
          hair,
          0,
          7,
          5,
        );
        continue;
      }
      const d = 10.4 + 1.8 * rng(),
        l = c > 0.74 ? 6 : 33 + rng() * 25;
      g.path(
        [
          [s * 4, 157, c * 5 - 3, 2],
          [s * d, 151, c * 12 - 1, 2.5],
          [s * 1.08 * d, 148 - l * 0.34, c * 11 - 1, 2.2],
          [s * d * 1.26, 150 - l * 0.65, c * 13 - 6, 2.3],
          [s * d * 1.55, 149 - l, c * 20 - 7, 0],
        ],
        tone(hair, 0.7 + rng() * 0.5),
        0,
        6,
      );
    }
    if (id === 3) {
      for (let j = -4; j <= 4; j++)
        g.path(
          [
            [j * 2, 137 + abs(j), 12 - abs(j), 1.8],
            [j * 1.8, 131, 11 - abs(j), 2],
            [j, 123 + abs(j), 9, 0],
          ],
          hair,
        );
    }
    if (id === 8 || id === 18)
      g.shell(
        0,
        0,
        [
          [140, 12, 13],
          [147, 13, 14],
        ],
        trim,
        4,
        18,
      );
  }
  if (fine || id === 18) {
    if (id !== 2 && id !== 6) g.ring(0, 149, 0, 12.8, 1.2, trim, 1);
    if (id === 3 || id === 8 || id === 18) {
      g.ring(0, 151, -18, 27, 1.5, trim, 1, 40, true);
      g.ring(0, 151, -18, 24, 0.65, fire, 5, 40, true);
      for (let i = 0; i < 16; i++) {
        const a = (i * PI) / 8,
          L = i % 4 === 0 ? 42 : 31;
        g.rod(
          [sin(a) * 26, 151 + cos(a) * 26, -18],
          [sin(a) * L, 151 + cos(a) * L, -18],
          1.8,
          0,
          trim,
          1,
          5,
        );
      }
    } else if (id !== 2) {
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.65,
          s = sin(a),
          c = cos(a),
          r = id === 9 || id === 7 ? 2 : 1;
        g.path(
          [
            [s * 11, 149, c * 11, 3],
            [s * 15, 157, c * 11, 2.3],
            [s * 21 * r, 170 + cos(i * 4) * 6, c * 6 - 7, 0],
          ],
          trim,
          1,
        );
      }
      g.oval(0, 150, 13, 2.4, 3.6, 1.7, fire, 5);
    }
  }
}

function wings(g, id, spine, trim, cloth, fire) {
  for (const s of [-1, 1]) {
    g.bone("wing" + s, 12 * s, 120, -9, spine);
    const bat = id === 9;
    if (bat) {
      const nodes = [
        [15, 118, -12],
        [47, 158, -16],
        [82, 198, -28],
        [137, 149, -37],
        [161, 83, -47],
      ];
      g.path(
        nodes.map(([x, y, z], i) => [s * x, y, z, 8 - i * 1.75]),
        0x47202b,
        3,
      );
      g.rod([s * 82, 191, -28], [s * 71, 215, -22], 6, 0, bone, 3);
      for (let j = 0; j < 5; j++) {
        const p = (i) => [
          s * (32 + i * 26),
          56 + 9 * sin(i * 2.7),
          -57 + i * 2,
        ];
        const edge = (t, i) => [
          s * 82 * (1 - t) + p(i)[0] * t,
          194 * (1 - t) + p(i)[1] * t,
          -28 - 31 * t + 5 * i * t,
        ];
        g.line([edge(0, j), edge(0.54, j), edge(1, j)], 2.2, 0x3a1b24);
        g.grid(6, 5, (u, t) => {
          let [x, y, z] = edge(t, j + u);
          g.point(
            x,
            y + sin(PI * u) * 18 * t,
            z + sin(PI * u) * 8 * t,
            tone(cloth, 0.5 + 0.44 * u),
            2,
            u,
            t,
          );
        });
      }
    } else {
      for (let i = 0; i < 15; i++) {
        let u = i / 14,
          X = 145 - 93 * u,
          Y = 184 - 128 * u;
        g.path(
          [
            [s * (17 + 18 * (1 - u)), 120, -10, 5],
            [s * (42 + 13 * (1 - u)), 143 - 32 * u, -26, 10, 5],
            [s * X * 0.78, Y * 0.58 + 52, -48, 7, 4],
            [s * X, Y, -62, 0],
          ],
          tone(i % 5 === 0 ? trim : 0xffefcf, 0.94 - u * 0.38),
          i % 5 === 0 ? 4 : 2,
        );
      }
      g.path(
        [
          [s * 13, 117, -8, 9],
          [s * 43, 157, -20, 11],
          [s * 69, 172, -26, 5],
          [s * 113, 185, -43, 0],
        ],
        trim,
        4,
      );
      for (let i = 0; i < 6; i++)
        g.rod(
          [s * (35 + i * 6), 147 + i * 3, -22],
          [s * (42 + i * 10), 180 + i * 4, -25],
          5,
          0,
          fire,
          5,
        );
    }
  }
}
function quadruped(id, detail) {
  let g = new Foundry(detail),
    [body, trim, cloth, fire] = palette[id],
    spider = id === 17;
  let trunk = g.bone("root", 0, 46, 0);
  g.oval(
    0,
    spider ? 32 : 54,
    -20,
    spider ? 28 : 19,
    spider ? 25 : 21,
    38,
    body,
    3,
    14,
  );
  g.oval(0, spider ? 30 : 54, 15, 19, 22, 29, body, 3);
  if (spider) {
    for (let i = 0; i < 8; i++) {
      let s = i % 2 ? 1 : -1,
        z = Math.floor(i / 2) * 16 - 23;
      let x = s * (55 + 16 * cos(z * 0.08)),
        Z = z * 2.7;
      g.bone("paw" + i, 11 * s, 32, z, trunk);
      g.path(
        [
          [11 * s, 30, z, 7],
          [x, 58, Z * 0.72, 4.7],
          [x * 1.19, 16, Z * 0.94, 2],
          [x * 1.22, 1, Z, 0],
        ],
        body,
        1,
        6,
      );
      g.oval(x, 57, Z * 0.72, 5, 5, 5, trim, 1, 6, 5);
    }
    g.use(trunk);
    for (let s of [-1, 1]) {
      for (let i = 1; i < 4; i++)
        g.oval(s * 4 * i, 40, 43 - i * 1.65, 3, 3, 3, fire, 5, 6, 5);
      g.path(
        [
          [s * 9, 29, 35, 6],
          [s * 14, 24, 52, 3],
          [s * 4, 16, 56, 0],
        ],
        bone,
      );
    }
    return g.finish();
  }
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 13 : -13,
      z = i > 1 ? -29 : 24;
    g.bone("paw" + i, x, 48, z, trunk);
    g.path(
      [
        [x, 53, z, 10],
        [x, 29, z + 6, 7],
        [x, 16, z - 2, 4],
        [x, 4, z, 3],
      ],
      body,
      3,
    );
    g.oval(x, 5, z + 4, 5.7, 5.2, 10, body);
  }
  g.bone("jaw", 0, 57, 23, trunk);
  g.oval(0, 57, 39, 16, 16, 19, body, 3);
  g.oval(0, 51, 55, 11, 8, 14, body, 3);
  g.oval(0, 52, 68, 7, 5, 4, black);
  for (let s of [-1, 1]) {
    g.rod([s * 10, 66, 37], [s * 17, 86, 27], 8, 0, body, 3);
    g.oval(s * 9, 60, 54, 3.2, 2, 2, fire, 5);
    g.rod([s * 8, 50, 63], [s * 7, 40, 61], 2, 0, bone);
    for (let j = 0; j < 5; j++)
      g.rod(
        [s * 6, 63, 32 - j * 8],
        [s * 19, 86 - j * 2, 13 - j * 8],
        8,
        0,
        j % 2 ? body : trim,
        1,
        7,
      );
  }
  g.use(trunk);
  g.path(
    [
      [0, 54, -33, 8],
      [0, 62, -59, 7],
      [0, 49, -87, 4],
      [0, 53, -97, 0],
    ],
    body,
  );
  return g.finish();
}
export function blank(id, detail = id < 10 ? 1 : 0.61) {
  if ([16, 17, 19].includes(id)) return quadruped(id, detail);
  const g = new Foundry(detail),
    [plate, trim, cloth, fire, kind] = palette[id],
    rich = id < 10,
    slim = [1, 2, 4, 7, 8, 12, 14, 18, 20].includes(id),
    mage = [1, 4, 7, 12, 20].includes(id),
    brute = [5, 6, 9, 11, 13].includes(id),
    skull = id === 10 || id === 14;
  const width = brute ? 1.35 : slim ? 0.84 : id < 5 ? 0.953 : 1,
    root = g.bone("root", 0, 81, 0);
  const spine = g.bone("spine", 0, 91, 0, root);
  const armor = id === 11 ? 0x6c392e : plate;
  const kit =
    id < 5 ? outfitter(g, id, plate, trim, cloth, fire, spine, width) : null;
  if (skull) {
    for (let j = 0; j < 11; j++)
      g.oval(0, 87 + j * 4, -4, 4.4, 2.6, 4.1, bone, 3, 8, 5);
    g.rod([0, 103, 12], [0, 122, 10], 1, 3, bone, 3);
    for (let s of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const w = 14 + 5 * sin((j + 0.4) * 0.56),
          y = 98 + 4.4 * j;
        g.path(
          [
            [s, y, -5, 1.6],
            [s * w * 0.76, y + 2, -10, 1.55],
            [s * w, y, 0, 1.8],
            [s * w * 0.68, y - 2, 9, 1.4],
            [s * (j < 2 ? 8 : 1), y + 1, 11, 1.1],
          ],
          bone,
          3,
          7,
        );
      }
      g.path(
        [
          [0, 121, 9, 2],
          [s * 14, 124, 6, 2.4],
          [s * 23, 118, 0, 4],
        ],
        bone,
        3,
      );
    }
  } else if (!kit) {
    g.shell(
      0,
      0,
      [
        [80, 15, 10],
        [93, 14 * width, 10],
        [102, 16 * width, 11],
        [114, 23 * width, 15],
        [120, 24 * width, 14],
        [126, 17 * width, 9],
        [128, 8, 6],
      ],
      armor,
      brute && id !== 5 ? 3 : 4,
      24,
    );

    for (const s of [-1, 1]) {
      for (let j = 0; j < (skull ? 6 : 3); j++) {
        let y = 97 + j * 6,
          z = 10 + j * 0.84;
        g.path(
          [
            [0, y - 2, z + 1, 2],
            [s * 10 * width, y + 2, z, skull ? 2 : 1.5],
            [s * width * (15 + j), y + 5, 0, 0.7],
          ],
          skull ? bone : trim,
          1,
        );
      }
      g.path(
        [
          [s * 24 * width, 120, 4, 3],
          [s * 15 * width, 119, 12, 2.5],
          [0, 108, 17, 0.9],
        ],
        trim,
        4,
      );
    }
    if (id === 3 || id === 4 || id === 1) {
      g.ring(0, 112, 15, 8, 1.4, trim, 1, 18, true);
      for (let i = 0; i < 8; i++) {
        let a = i * PI * 0.25;
        g.rod(
          [sin(a) * 7, 112 + cos(a) * 7, 16],
          [sin(a) * 13, 112 + cos(a) * 13, 16],
          1.7,
          0,
          trim,
          1,
          5,
        );
      }
    }
    g.oval(0, 111, 15, 6, 8, 3, trim, 4);
    g.oval(0, 111, 18, 3.2, 5, 2.7, fire, 5);
    g.shell(
      0,
      0,
      [
        [120, 18, 12],
        [125, 20, 15],
        [131, 12, 11],
        [132, 7, 7],
      ],
      cloth,
      2,
      22,
      0.045,
    );
  }
  g.rod(
    [0, 118, 0],
    [0, 138, 0],
    skull ? 4 : 9,
    skull ? 3 : 7,
    skull ? bone : black,
    0,
  );
  if (id === 6 || id === 11 || id === 5) {
    for (let i = -3; i <= 3; i++) {
      let x = i * 7.6,
        h = (id === 6 ? 184 : id === 11 ? 157 : 149) - abs(i) * 6;
      g.path(
        [
          [x, 110, -8, 8],
          [x * 1.4, 132, -16, 5],
          [x * 1.82, h, -33, 0],
        ],
        id === 6 ? 0x96ddff : bone,
        id === 6 ? 11 : 3,
        6,
      );
    }
  }
  g.use(root);
  g.oval(0, 80, 0, 18, 12, 11, black);
  for (let i = 0; i < 3; i++)
    g.shell(
      0,
      0,
      [
        [84 + i * 3, 18 - i, 12],
        [87 + i * 3, 18 - i, 12],
      ],
      i === 1 ? leather : trim,
      1,
      18,
    );
  g.box(0, 88, 12, 10, 8, 4, trim, 4, 1);
  if (mage) {
    const skirt = (i, t, col, material, off = 0) =>
      g.grid(72, 12, (u, r) => {
        let a = u * TAU,
          d = i + (t - i) * r,
          fold = 1 + (0.031 + 0.056 * d) * cos(a * 12 + d);
        g.point(
          sin(a) * fold * (16.2 + 16 * d + 6 * d * d + off),
          86 - (76 - 14 * cos(a) + 3 * cos(a * 6)) * d,
          cos(a) * fold * (12.4 + 18 * d + off) - d * d * 8,
          col,
          material,
          u,
          d,
          0.87 + 0.13 * cos(a * 12 + d),
        );
      });
    skirt(0, 1, cloth, 2);
    for (let t of [0.57, 0.63, 0.93, 0.98]) skirt(t, t + 0.023, trim, 1, 0.53);
  }
  if (id < 5) {
    for (let s of [-1, 1]) {
      g.box(s * 15, 82, 8, 7.6, 10.9, 6, 0x36251c, 0, 1.64);
      g.box(s * 15, 85, 10, 8, 4, 4, leather, 0, 0.81);
      g.oval(s * 15, 84, 12, 1, 1.6, 0.7, trim, 1, 7, 4);
    }
    const end = id === 2 ? 52 : id === 0 ? 39 : id === 3 ? 19 : 24,
      w = id === 3 ? 9.5 : id === 2 ? 5.1 : 6.3;
    for (let s of [-1, 1]) {
      g.grid(24, 19, (u, d) => {
        const k = (u - 0.5) * 2;
        let z =
          14 + d * (id === 2 ? 8 : 19) + sin(PI * d) * 4 + cos(k * PI) * 1.1;
        g.point(
          s * (w * (0.53 + d * 0.74) + k * w + (id === 2 ? -21 * d : 0)),
          84 - (84 - end - abs(k) * 9 + (id === 2 ? s * 17 : 0)) * d,
          z + 1.25 * cos(14 * u + 2 * d),
          u < 0.045 || u > 0.955 || d > 0.957
            ? trim
            : id === 3
              ? 0x4a352b
              : tone(cloth, 0.73),
          2,
          u,
          d,
        );
      });
    }
    g.box(0, 88, 15, 7.6, 4.5, 1.34, leather, 0, 0.45);
    g.box(0, 88, 15.8, 4.8, 1, 1, trim, 1);
  }
  for (let s of [-1, 1]) {
    let x = s * 10;
    let thigh = g.bone("thigh" + s, x, 81, 0, root);
    if (skull)
      g.path(
        [
          [x, 80, 0, 4],
          [x, 63, 1, 2.8],
          [x, 46, 3, 4],
        ],
        bone,
        3,
      );
    else
      g.path(
        [
          [x, 81, 0, 9],
          [x, 67, 1, 9.8],
          [x, 46, 3, 6.2],
        ],
        skull ? bone : black,
      );
    if (!skull && !mage) {
      for (let j = 0; j < 3; j++) {
        const y = 63 + j * 6,
          xx = x + s * (4 - j);
        g.shell(
          xx,
          2,
          [
            [y, 10, 11],
            [y + 1.4, 10.6, 11.4],
            [y + 8, 8.5, 9],
          ],
          plate,
          4,
          13,
        );
        g.shell(
          xx,
          2,
          [
            [y, 10.4, 11.4],
            [y + 1.3, 10.72, 11.65],
          ],
          trim,
          1,
          13,
        );
      }
    }
    const leg = g.bone("leg" + s, x, 45, 3, thigh);
    if (skull) {
      g.oval(x, 46, 4, 5, 5.4, 5, bone, 3);
      for (let j of [-1, 1])
        g.rod([x + j * 2, 42, 3], [x + j, 8, 0], 1.8, 1.46, bone, 3);
    } else {
      g.oval(x, 45, 3, 7.8, 8.5, 7.2, black);
      g.shell(
        x,
        1,
        [
          [7, 6.4, 6],
          [18, 6.8, 7],
          [32, 9.1, 9],
          [39, 9, 8],
          [42, 7, 7.3],
        ],
        plate,
        4,
        14,
      );
      for (let h of [12, 16, 32, 38])
        g.ring(
          x,
          h,
          1,
          h < 26 ? 6.6 : 8.8,
          1.06,
          h === 32 ? leather : trim,
          1,
          14,
        );
      g.rod([x, 41, 10], [x, 12, 7], 2.3, 0.5, trim, 1, 5);
      g.shell(
        x,
        9,
        [
          [32, 0.2, 0.1],
          [43, 8.5, 5],
          [49, 8, 4],
          [56, 0, 0],
        ],
        plate,
        4,
        8,
      );
      for (let k of [-1, 1])
        g.path(
          [
            [x, 35, 11, 0.4],
            [x + k * 7.7, 44, 11, 1.6],
            [x + k * 6, 49, 11, 1.1],
            [x, 55, 10, 0],
          ],
          trim,
          1,
        );
      g.oval(x, 45, 13, 1.9, 3.3, 1.5, trim, 1, 8, 5);
    }
    g.bone("foot" + s, x, 10, 0, leg);
    g.box(x, 2, 6, 14, 3.7, 26, black, 0, 1.5);
    g.shell(
      x,
      5,
      [
        [3, 7.6, 14],
        [5.6, 8, 14],
        [8, 7.7, 12],
        [11, 7, 9, 0, -3],
        [15, 6, 6, 0, -5],
      ],
      skull ? bone : plate,
      4,
      12,
    );
    for (let i = 0; i < 3; i++)
      g.path(
        [
          [x - 7, 4, 9 + i * 3, 1],
          [x - 5, 8, 8 + i * 3, 1],
          [x, 10 - i, 8 + i * 3, 0.88],
          [x + 5, 8, 8 + i * 3, 1],
          [x + 7, 4, 9 + i * 3, 1],
        ],
        trim,
        1,
        5,
      );
    x = 23 * width * s;
    const arm = g.bone("arm" + s, x, 118, 0, spine);
    const X = x + s * 6,
      Y = 92,
      Z = 3;
    if (skull) g.rod([x, 119, 0], [X, Y, Z], 3.6, 3.1, bone, 3);
    else
      g.path(
        [
          [x, 119, 0, 9],
          [x + s * 5, 105, 0, brute ? 12 : 7.4],
          [X, Y, Z, 6],
        ],
        skull ? bone : brute ? armor : leather,
        skull || brute ? 3 : 0,
      );
    let shoulder = mage || id === 2 ? 10.8 : brute ? 19 : id === 3 ? 17 : 15.5;
    if (kit) {
      if (id !== 0 && id !== 3) kit.shoulders(x, s);
    } else if (!skull) {
      g.oval(
        x,
        118,
        0,
        shoulder,
        shoulder * 0.8,
        shoulder * 0.97,
        plate,
        4,
        16,
        9,
      );
      for (let j = 0; j < 2; j++)
        g.shell(
          x,
          0,
          [
            [112 + j * 6, shoulder * 1.03],
            [114 + j * 6, shoulder * 1.04],
          ],
          trim,
          1,
          17,
        );
      g.oval(x + s * shoulder * 0.6, 124, 7, 5, 4.5, 5, trim, 4);
      g.oval(x + s * shoulder * 0.63, 125, 10, 2.8, 2.6, 3, fire, 5);
      if (id === 4 || id === 2 || id === 3) {
        for (let i = 0; i < 10; i++) {
          let z = i * 2.25 - 11,
            plume = id === 3 ? trim : id === 2 ? 0x351a24 : 0x26132e;
          g.path(
            [
              [x + s * 5, 121, z * 0.65, 3],
              [x + s * 15, 124, z, 4, 2],
              [
                x + s * (id === 2 ? 21 : 33),
                id === 2 ? 111 : 135 + sin(i * 0.5) * 7 + i * 0.7,
                z - 9,
                0,
              ],
            ],
            tone(plume, 0.81 + i * 0.04),
            id === 3 ? 1 : 2,
            7,
          );
        }
      } else if (id === 1) {
        for (let i = -2; i <= 2; i++)
          g.path(
            [
              [x + s * 5, 121, i * 3, 3],
              [x + s * 10, 127, i * 4, 3.5],
              [x + s * (19 - i), 145 - i * i * 3, i * 5 - 4, 0],
            ],
            i % 2 ? trim : 0x92eaff,
            1,
            5,
          );
      } else
        for (let i = -1; i <= 1; i++)
          g.path(
            [
              [x + s * 5, 123, i * 7, 5],
              [x + s * 10, 129, i * 9, 3],
              [x + s * (brute ? 25 : 17), id === 6 ? 158 : 140, i * 12 - 6, 0],
            ],
            id === 6 ? fire : trim,
            1,
          );
    }
    const forearm = g.bone("elbow" + s, X, Y, Z, arm);
    const hx = x + 6 * s,
      hy = 69,
      hz = 12;
    if (skull) g.rod([X, Y, Z], [hx, hy, hz], 3.1, 2.7, bone, 3);
    else {
      g.oval(X, Y, Z, 6.7, 7.5, 7, plate, 1);
      g.path(
        [
          [X, Y, Z, 6.8],
          [X, Y - 5, Z + 2, 8.3],
          [hx, 75, 9, 5.8],
          [hx, 69, hz, 4.9],
        ],
        skull ? bone : plate,
        4,
      );
      for (let i of [0, 1, 4]) {
        const y = 73 + i * 3.4,
          z = 10 - i * 1.3;
        g.rod(
          [hx, y, z],
          [hx, y + 1.4, z - 0.5],
          6.5 + i * 0.6,
          6.9 + i * 0.6,
          trim,
          1,
        );
      }
    }
    if (kit) {
      const open = s < 0 && id !== 0 && id !== 2;
      g.oval(hx, hy + 1, hz, 4.6, 5.3, 4.84, 0x291e1b, 0);
      g.oval(hx + s * 3.3, hy + 1, hz, 2.43, 4.95, 4.26, plate, 4);
      for (let i = 0; i < 4; i++) {
        let y = hy + 3.22 - i * 2.17;
        g.path(
          [
            [hx + 3.9 * s, y, hz + 2, 1.35],
            [hx + 3.7 * s, y, hz + 5, 1.26],
            [hx + s, y - (open ? 1 : 0), hz + (open ? 8 : 6), 1.17],
            [hx - s * 1.61, y - (open ? 3 : 0), hz + (open ? 11 : 4), 0.9],
          ],
          i % 2 ? plate : 0x454240,
          4,
          7,
        );
        g.oval(hx + s * 3.5, y, hz + 4.66, 1.31, 1.1, 1.29, trim, 1, 7, 4);
      }
      g.path(
        [
          [hx - s * 2, hy + 4, hz, 2.15],
          [hx - s * 4.36, hy + 2, hz + 3, 1.9],
          [hx - s * 3, hy, hz + 6, 1.11],
        ],
        plate,
        4,
        7,
      );
    } else {
      g.oval(hx, hy, hz, 5.7, 6.9, 5.8, skull ? bone : leather);
      if (rich) g.oval(hx - s * 3, hy + 2, hz + 4, 2.65, 4.1, 2, plate, 4);
      if (rich)
        for (let j = 0; j < 4; j++)
          g.oval(
            hx + s * 3.7,
            hy - 3 + j * 2,
            hz + 1,
            3.2,
            1.2,
            4.9,
            plate,
            1,
            7,
            4,
          );
    }
    g.bone("wrist" + s, hx, hy, hz, forearm);
    if (!kit?.weapon(hx, hy, hz, s)) weapon(g, id, hx, hy, hz, s);
  }
  g.bone("head", 0, 128, 0, spine);
  if (kit) kit.helm();
  else face(g, id, plate, fire, trim, cloth, [0, 5, 13, 15].includes(id), kind);
  if ([8, 9, 18].includes(id)) wings(g, id, spine, trim, cloth, fire);
  if (kit) kit.cape();
  else if ([5, 12, 15, 20].includes(id))
    mantle(g, id, spine, cloth, trim, mage);
  if (id === 7 || id === 6 || id === 9 || id === 11) {
    g.use(g.bones.findIndex((b) => b.name === "head"));
    for (const s of [-1, 1]) {
      g.path(
        [
          [s * 8, 144, 1, 6],
          [s * 22, 153, -4, 5],
          [s * 30, 172, -8, 3],
          [s * 24, 194, -10, 0],
        ],
        id === 6 ? 0x74cded : trim,
        1,
        9,
      );
      if (id === 7)
        for (let i = 0; i < 3; i++)
          g.path(
            [
              [s * (14 + i * 6), 150 + i * 7, -2, 3],
              [s * (35 + i * 6), 163 + i * 6, -14, 2],
              [s * (32 + i * 9), 176 + i * 10, -20, 0],
            ],
            bone,
            0,
            6,
          );
    }
  }
  return g.finish();
}

// Pose changes use simulation time. Movement is distance-driven, so haste
// changes footfall frequency and a paused world always holds its pose.
const mageStance = (id) => [1, 4, 7, 12, 20].includes(id);
export function animate(mesh, u, id, t, dt, angle, fallen = 0) {
  const j = mesh.userData.pose,
    root = j.root,
    hero = id < 5,
    phase = (u.walk || 0) / (hero ? 20 : 15);
  const step = u.moving ? 1 : 0,
    breath = sin(3 * t + (u.seed || 0)),
    cycle = sin(phase) * step,
    hit = clamp((u.flash || 0) * 10, 0, 1);
  let prev = mesh.userData.heading ?? angle,
    diff = angle - prev;
  mesh.rotation.y = mesh.userData.heading =
    prev +
    Math.atan2(sin(diff), cos(diff)) *
      (1 - Math.exp(-dt * (u.attack ? 32 : 15)));
  let swing =
    u.attack > 0
      ? hero
        ? clamp(1 - u.attack / (u.swingDuration || 0.35), 0, 1)
        : clamp(1 - u.attack / (u.boss ? 1.16 : 0.64), 0, 1)
      : 0;
  const cast = !!u.cast || [1, 4, 7, 12, 20].includes(id),
    pulse = sin(swing * PI),
    slash = sin(PI * clamp((swing - 0.07) * 1.55, 0, 1)),
    dash = u.dash || u.rush ? 1 : 0,
    wound = u.stagger > 0 ? 0.84 : 0,
    hurt = hit * 0.24,
    wind = !hero && u.attack > 0 ? min(1, u.attack * 2) : 0,
    slam = u.impact ? min(1, u.impact * 8) : 0;
  root.position.y =
    root.userData.rest.y +
    breath * 1.25 +
    abs(cycle) * 4 -
    8 * dash -
    12 * wound -
    5 * pulse;
  root.rotation.x = 0.08 * step + 0.25 * dash + 0.3 * slam - 0.23 * wind;
  root.rotation.y = 0.14 * cycle;
  if (j.paw0) {
    for (let i = 0; j["paw" + i]; i++) {
      const a = j["paw" + i],
        s = sin(phase + i * 2.3);
      a.rotation.x = (id === 17 ? 0.25 : 0.54) * step * s;
      a.rotation.z =
        (i % 2 ? 1 : -1) * max(0, cos(phase + i * 2.3)) * 0.26 * step;
    }
    if (j.jaw) j.jaw.rotation.x = slam * 0.7 - wind * 0.5;
  } else {
    const hold = (1 - step) * (1 - pulse),
      lean = id === 2 ? 0.24 : id === 11 ? 0.52 : id === 10 ? 0.22 : 0;
    const twist =
      hold * (id === 2 ? -0.39 : id === 0 ? 0.19 : id === 3 ? 0.12 : 0) +
      (cast ? 0.36 * pulse : 1.6 * pulse * Math.cos(swing * PI * 1.14));
    j.spine.rotation.set(
      lean +
        0.05 +
        0.18 * step -
        0.21 * wind -
        hurt +
        0.54 * wound +
        0.25 * slam +
        0.16 * pulse,
      -0.31 * cycle + twist,
      0.12 * hit,
    );
    j.head.rotation.set(
      -lean * 0.75 - 0.08 - 0.18 * step + 0.45 * wound - 0.08 * breath,
      -twist * 0.6 + 0.16 * cycle,
      0.04 * breath,
    );
    for (let s of [-1, 1]) {
      const stride = s * cycle,
        bend = max(0, s * cos(phase)) * step;
      j["thigh" + s].rotation.set(
        -0.11 -
          0.7 * stride -
          0.12 * bend -
          0.37 * dash +
          s * 0.39 * dash +
          s * hold * (mageStance(id) ? 0.06 : 0.18),
        0,
        (mageStance(id) ? 0.046 : 0.14) * s,
      );
      j["leg" + s].rotation.x = 0.19 + 0.76 * bend + 0.48 * dash;
      j["foot" + s].rotation.set(
        -0.08 +
          0.57 * stride -
          0.74 * bend -
          s * hold * (mageStance(id) ? 0.06 : 0.18),
        s * 0.18,
        -s * 0.12,
      );
      const arm = j["arm" + s],
        elbow = j["elbow" + s],
        wrist = j["wrist" + s];
      const attack = s > 0 || id === 2 || cast || id === 11 ? 1 : 0.4,
        draw = (cast ? 1.44 * pulse : 1.93 * slash) * attack,
        heavy = id === 0 || id === 3 || id === 5 || id === 9 || id === 13;
      arm.rotation.order = "YXZ";
      arm.rotation.set(
        stride * 0.46 - 0.12 - draw - 1.54 * wind - 0.76 * slam + 0.21 * dash,
        s * (0.13 + twist * 0.65),
        s * (0.12 + 0.24 * wind + (cast ? 0.73 * pulse : 0.47 * slash)),
        "YXZ",
      );
      elbow.rotation.set(
        -(heavy ? 0.67 : 0.51) - 0.16 * abs(stride) - 0.24 * wind + 0.27 * draw,
        0.05 * s,
        -0.115 * s,
      );
      wrist.rotation.set(
        (cast ? 0.92 : heavy ? 1.58 : 1.23) +
          0.1 * cycle +
          draw * (cast ? 0.86 : 1.31) +
          slam * 1.27 +
          wind * 0.97,
        0.14 * twist,
        -s * (0.25 + 0.08 * cycle),
      );
      if (hero) {
        const open = [0.54, 0.27, 0.52, 0.51, 0.39][id];
        arm.rotation.z += s * (id === 2 ? 0.19 : 0.095);
        arm.rotation.x += (s === 1 ? -0.12 : 0.14) * hold;
        wrist.rotation.z -= s * open * (1 - slash);
        wrist.rotation.y +=
          s * (id === 0 ? 0.94 : id === 2 ? 0.59 : id === 3 ? 0.64 : 0.27);
        if (s === 1 && mageStance(id)) wrist.rotation.x -= 0.08;
        if (s === -1 && id === 0) {
          elbow.rotation.x -= 0.34;
          wrist.rotation.y += 2.46;
          wrist.rotation.z -= 0.87;
        }
        if (s === -1 && mageStance(id)) {
          elbow.rotation.x -= 0.78;
          arm.rotation.z -= 0.26;
        }
      }
      if (j["wing" + s])
        j["wing" + s].rotation.set(
          -0.11 + 0.06 * breath,
          -s * (0.1 + sin(t * 3) * 0.13 + 0.5 * pulse),
          s * (0.16 * breath + 0.25 * wind),
        );
    }
    if (j.cape) {
      j.cape.rotation.set(
        0.07 + step * 0.34 + 0.32 * dash + sin(t * 4) * 0.067,
        -0.2 * cycle,
        0.08 * cycle,
      );
      j.hem.rotation.set(
        0.07 * breath + 0.18 * step + 0.19 * sin(phase + 0.51) * step,
        0.17 * sin(t * 3),
        0.09 * breath,
      );
    }
  }
  if (hero && u.attack > 0) gesture(j, id, u, swing);
  if (fallen) {
    root.rotation.x -= 1.52 * fallen;
    root.position.y -= fallen * (j.paw0 ? 25 : 64);
  }
}
