// Calibrated dimensions of the physical weapons. Units in each profile are
// pixels on the source prop sheet. Meshes have a lenticular cross section,
// grip, fullers, actual sharpened edges and a closed, curved shield rim.
import { PI, TAU, cos, sin } from "./mesh.js";
const both = [-1, 1];
function row(rows, t) {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < t) i++;
  const q = (t - rows[i][0]) / (rows[i + 1][0] - rows[i][0]);
  return rows[i].map((a, k) => a + q * (rows[i + 1][k] - a));
}
function mark(g, x, y, z, u, v, polish = 0.85) {
  g.point(
    x,
    y,
    z,
    (Math.round(polish * 255) << 16) + 0x00ffff,
    17,
    u / 2048,
    v / 1536,
  );
}
export function heater(g, foe = 0) {
  g.rod([0, 5, 0], [0, -6, 0], 1.72, 1.72, 0x422a1e, 0);
  for (const s of both) {
    g.rod([0, s * 5, 0], [-10, s * 7, 0], 1.5, 2, 0x493b2d, 1);
  }
  g.at(-6, 0, 0, -PI / 2, 1, () => {
    const edges = [
      [3, 2],
      [79, 423],
      [162, 493],
      [263, 493],
      [432, 485],
      [566, 467],
      [734, 440],
      [881, 403],
      [1030, 352],
      [1178, 276],
      [1328, 175],
      [1486, 44],
      [1532, 0.62],
    ];
    function at(u, v) {
      const y = 1532 - 1529 * v,
        [, w] = row(edges, y),
        x = (u * 2 - 1) * w;
      const r = Math.hypot(x, y - 464);
      const boss =
        Math.exp(-(r * r) / (176 * 176)) * 1.75 +
        Math.exp(-(((r - 205) / 25) ** 2)) * 0.44;
      const wear = foe
        ? Math.sin(y * 0.079 + 1) *
          Math.sin(y * 0.103 - 0.65) *
          Math.sin(y * 0.147) *
          1.69
        : 0;
      const damage =
        foe === 10 && x < 0 ? Math.exp(-(((y - 338) / 104) ** 2)) * 4.24 : 0;
      const px =
          x * (foe === 10 ? 0.045 : foe ? 0.039 : 0.036) +
          (wear + damage) * Math.pow(Math.abs(x) / 489, 4),
        py = (609 - y) * (foe === 10 ? 0.033 : foe ? 0.041 : 0.036);
      const z =
        5.64 -
        (foe === 10 ? 0.011 : 0.016) * px * px +
        0.35 * cos(v * PI) +
        wear * 0.46 * (0.3 + u);
      return { px, py, z, u: 512 + x, v: y, boss };
    }
    // Front and back both follow the laminate curvature. Only the front
    // projects the hammered eclipse, the back is braced with hide straps.
    for (const s of both) {
      g.grid(foe ? 14 : 40, foe ? 31 : 69, (u, v) => {
        const a = at(s > 0 ? u : 1 - u, v);
        if (s > 0) mark(g, a.px, a.py, a.z + a.boss, a.u, a.v, 0.72);
        else g.point(a.px, a.py, a.z - 1.56, 0x36251c, 0, u, v);
      });
    }
    for (let s of both) {
      const border = [];
      g.grid(2, foe ? 34 : 76, (u, v) => {
        const a = at(s === 1 ? 1 : 0, s === 1 ? v : 1 - v);
        g.point(a.px, a.py, a.z - 1.56 + 1.64 * u, 0x654e36, 1, u, v);
      });
      const steps = foe ? 31 : 68;
      for (let j = 0; j <= steps; j++) {
        const a = at(s === 1 ? 1 : 0, j / steps);
        border.push([a.px, a.py, a.z + 0.12]);
      }
      g.line(
        border,
        foe ? 0.42 : 0.25,
        foe ? 0x4a3426 : 0x69523a,
        1,
        foe ? 4 : 5,
      );
      if (foe === 10 && s === -1) {
        // Shafts snapped off in the rotting shield leather.
        for (const [X, Y, Z, H] of [
          [-8, -5, 5, 7],
          [8, 9, 5, 12],
          [-12, 2, 4, 5],
        ]) {
          g.rod(
            [X, Y, Z - 2],
            [X + 0.32 * H, Y + H * 0.53, Z + H],
            0.46,
            0.31,
            0x543521,
            0,
            6,
          );
          g.rod(
            [X - 0.15, Y - 0.24, Z - 2],
            [X + 0.73, Y + 1.19, Z + 1.77],
            1.41,
            0.61,
            0x372b25,
            1,
            5,
          );
        }
      }
      g.path(
        [
          [s * 9, 3, 2, 1],
          [s * 9, 2, -6, 1.55],
          [s * 8, -6, -8, 1.77],
          [s * 7, -14, 3, 1.5],
        ],
        0x422e20,
        0,
        7,
      );
    }
  });
}

export function steel(g, id, side, length) {
  const old = id === 10 || id === 15;
  const dagger = id === 2,
    cx = dagger ? 726 : 259,
    center = dagger ? 1207 : 1268;
  const tip = dagger ? 12 : 7,
    scale = length / (center - tip);
  const rows = dagger
    ? [
        [12, 821, 821],
        [62, 786, 800],
        [133, 751, 779],
        [245, 707, 748],
        [344, 684, 746],
        [437, 671, 743],
        [587, 670, 746],
        [689, 675, 759],
        [812, 680, 773],
        [932, 687, 766],
        [996, 683, 777],
      ]
    : [
        [7, 259, 259],
        [51, 249, 268],
        [142, 238, 279],
        [354, 231, 285],
        [655, 226, 292],
        [838, 224, 294],
        [991, 221, 297],
        [1099, 216, 303],
      ];
  const base = dagger ? 996 : 1099;
  function coord(x, y) {
    return [(x - cx) * scale, (center - y) * scale];
  }
  g.at(0, 0, 0, dagger ? -0.77 * side : -0.43, 1, () => {
    // Each edge has its own face. A recessed central blood groove and the
    // two bevelled lands catch different reflections during a swing.
    for (const s of both) {
      const section = [
        [-1, 0.016],
        [-0.84, 0.49],
        [-0.22, 0.94],
        [-0.15, 0.69],
        [0, 0.65],
        [0.15, 0.69],
        [0.22, 0.94],
        [0.84, 0.49],
        [1, 0.016],
      ];
      g.grid(8, old ? 21 : 58, (_, v, k) => {
        const [q, h] = section[s === 1 ? k : 8 - k];
        const y = base - (base - tip) * v;
        const [, l, r] = row(rows, y);
        const x = l + ((r - l) * (q + 1)) / 2;
        const [X, Y] = coord(x, y);
        mark(
          g,
          old
            ? X -
                q ** 5 *
                  Math.abs(Math.sin(v * 32 + q * 2) * Math.cos(v * 13)) *
                  0.76
            : X,
          Y,
          s * h * (dagger ? 0.67 : 0.92) * Math.min(1, (1 - v) * 8),
          1024 + x,
          y,
          0.93,
        );
      });
    }
    const guard = dagger
      ? [
          [0, 975, 1032],
          [32, 966, 1031],
          [64, 957, 1025],
          [97, 996, 1022],
          [142, 1002, 1024],
          [176, 1029, 1052],
          [189, 1077, 1086],
        ]
      : [
          [0, 1047, 1120],
          [32, 1060, 1117],
          [58, 1071, 1115],
          [122, 1080, 1109],
          [173, 1066, 1106],
          [187, 1051, 1106],
          [197, 1084, 1112],
          [208, 1116, 1122],
        ];
    const span = guard.at(-1)[0];
    g.grid(old ? 8 : 13, old ? 21 : 56, (u, v) => {
      const x = span * (2 * v - 1);
      const [, a, b] = row(guard, Math.abs(x));
      const y = a + (b - a) * (0.5 + 0.5 * cos(TAU * u));
      const [X, Y] = coord(cx + x, y);
      const thickness = Math.min(dagger ? 2.28 : 2.97, (b - a) * scale * 0.56);
      mark(g, X, Y, thickness * sin(u * TAU), 1024 + cx + x, y, 0.74);
    });
    const grip = dagger
      ? [
          [988, 28],
          [1020, 40],
          [1041, 38],
          [1150, 36],
          [1300, 31],
          [1388, 34],
          [1404, 31],
          [1443, 49],
          [1503, 36],
          [1529, 3],
        ]
      : [
          [1091, 31],
          [1119, 36],
          [1143, 33],
          [1159, 29],
          [1281, 27],
          [1410, 24],
          [1428, 27],
          [1473, 47],
          [1511, 29],
          [1529, 3],
        ];
    const ring = old ? 8 : dagger ? 12 : 16;
    g.grid(ring, grip.length - 1, (u, v, k, j) => {
      const [y, r] = grip[grip.length - 1 - j];
      const x = r * 0.97 * sin(TAU * u),
        [X, Y] = coord(cx + x, y);
      mark(
        g,
        X,
        Y,
        Math.min(3.2, r * scale * 0.95) * cos(TAU * u),
        1024 + cx + x,
        y,
        y > base + 52 && y < 1404 ? 0.09 : 0.69,
      );
    });
    for (let s of both) {
      const y = dagger ? 1006 : 1086;
      const [X, Y] = coord(cx, y);
      g.oval(
        X,
        Y,
        s * (dagger ? 1.72 : 2.86),
        dagger ? 0.58 : 0.78,
        dagger ? 0.59 : 1.28,
        0.36,
        dagger ? 0x7f6954 : 0x461214,
        1,
        9,
        5,
      );
    }
  });
}
