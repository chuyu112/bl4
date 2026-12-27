// The walking surface stays continuous under the raised masonry. All four corners
// follow the same grade as the game terrain, so the curb never floats on a hill.
import { sanctuaries, tessellate } from "./inlays.js";
import { PI, TAU, abs, sin, cos, tone, min, max } from "./mesh.js";
import { random, K, S, clamp } from "./geometry.js";
const umber = 0x443c35,
  copper = 0x93774c,
  black = 0x302f30;
export function paving(g, b, field, height) {
  const l = b.l,
    rand = random(1951 + l * 413),
    pick = (x, y) => x + (y - x) * rand();
  const sanctums = sanctuaries(b, field);
  const seams = random(42941 + l * 174);
  const size = l === 3 ? 85 : 89,
    H = l === 3 ? 70 : 56,
    room = b.room;
  const W = b.nav.w,
    D = b.nav.h / K;
  const stone = [0x797574, 0x7a8893, 0x726d61, 0x95836b, 0x665855][l];
  // A broken edge can expose up to three facets. Light and shadow vary by face.
  function lay(x, z, w, d, m, profile) {
    const A = w * 0.5 - pick(0.9, 2.3),
      B = d * 0.5 - pick(1.2, 2.15);
    const corners = [],
      y = pick(1.3, 5.1),
      wx = pick(-0.034, 0.034),
      wz = pick(-0.042, 0.042);
    const joint = tone(stone, pick(0.78, 1.14)),
      deep = tone(joint, 0.52);
    for (let [i, k] of [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ]) {
      const cut = rand() ** 3 * min(A, B) * 0.43 + 1.77;
      const a = i * A,
        b = k * B;
      const pts = [
        [a - i * cut, b],
        [a, b - k * cut],
      ];
      if (i === k) pts.reverse();
      corners.push(...pts);
    }
    const ring = (scale, offset, c, ao) => {
      for (let [a, b] of corners) {
        const X = x + a * scale,
          Z = z + b * scale;
        g.point(
          X,
          height(X, Z) + offset + y + wx * a + wz * b,
          Z,
          c,
          m,
          0.5 + a / w,
          0.5 + b / d,
          ao,
        );
      }
    };
    let o = g.size;
    ring(1, -12, deep, 0.67);
    ring(1, -2.85, deep, 0.72);
    ring(0.925, 0, joint, 1.04);
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 8; k++) {
        let a = o + j * 8 + k,
          c = o + j * 8 + ((k + 1) % 8);
        g.f.push(a, a + 8, c, c, a + 8, c + 8);
      }
    o = g.size;
    // Split normals at the chamfer. Faces have a low crown.
    ring(0.925, 0, joint, 0.91);
    g.point(x, height(x, z) + y + 1.26, z, joint, m, 0.5, 0.5, 1.03);
    for (let i = 0; i < 8; i++) g.f.push(o + 8, o + ((i + 1) % 8), o + i);
    if (profile) {
      const rim = tone(copper, 0.75);
      for (let a of [-1, 1]) {
        let X = x + a * A * 0.77;
        g.rod(
          [X, height(X, z - B * 0.75) + y + 1, z - B * 0.75],
          [X, height(X, z + B * 0.75) + y + 1, z + B * 0.75],
          1,
          1,
          rim,
          1,
          4,
          false,
        );
      }
    }
  }
  for (let j = 0; j < D / H; j++) {
    const z = (j + 0.5) * H;
    for (let i = 0; i < W / size; i++) {
      let x = (i + (l === 3 ? 0.5 : j % 2 ? 0.5 : 0)) * size;
      if (
        sanctums.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + 26) ** 2)
      )
        continue;
      const m = field.sample(x, z);
      if (m > -57) continue;
      const r = Math.hypot(x - 900, z - 564 / K);
      if (room && r < (b.vault ? 247 : 364)) continue;
      const patina =
        sin(0.0073 * x + 0.011 * z) +
        cos(0.015 * x - 0.0046 * z) +
        sin(0.027 * z - 0.0089 * x);
      let threshold = [0.74, 0.22, 0.24, 0.88, 0.59][l] + patina * 0.21;
      if (rand() > threshold) continue;
      const carved =
        (l === 3 && i % 4 === 1 && j % 4 === 0) ||
        (l !== 1 && l !== 2 && rand() < 0.036);
      // Split weathered pavers along one of two cuts, with the same
      // pitch as adjacent blocks. Keep carved cornerstones intact.
      const breakage = [0.29, 0.51, 0.41, 0.147, 0.39][l];
      if (!carved && seams() < breakage) {
        const split = 0.31 + 0.38 * seams();
        if (seams() < 0.74) {
          lay(x - size * (1 - split) * 0.5, z, size * split, H, 16, false);
          if (seams() > 0.15)
            lay(x + size * split * 0.5, z, size * (1 - split), H, 16, false);
        } else {
          lay(x, z - H * (1 - split) * 0.5, size, H * split, 16, false);
          if (seams() > 0.18)
            lay(x, z + H * split * 0.5, size, H * (1 - split), 16, false);
        }
      } else lay(x, z, size, H, carved ? 15 : 16, carved);
    }
  }
  tessellate(g, b, field, height, sanctums);
  // The way into each shrine is marked by a damaged brass compass. The grooves
  // are true bevelled strips laid along the changing elevation, not a sprite.
  if (!room) {
    for (let [xx, yy] of [...b.cfg.goals, b.cfg.gate, b.cfg.camp]) {
      const x = xx * S,
        z = (yy * S) / K,
        R = l === 1 ? 122 : l === 3 ? 191 : 159;
      for (let r of [R - 24, R - 17, R, R + 6]) {
        let nodes = [];
        for (let i = 0; i <= 96; i++) {
          const a = (i * TAU) / 96,
            X = x + r * cos(a),
            Z = z + r * sin(a);
          if (field.sample(X, Z) > -24) {
            if (nodes.length > 1) g.line(nodes, 1.64, copper, 1, 5);
            nodes = [];
            continue;
          }
          nodes.push([X, height(X, Z) + 5.6, Z]);
        }
        if (nodes.length > 1)
          g.line(nodes, r === R ? 2.21 : 1.26, copper, 1, 6);
      }
      for (let j = 0; j < 48; j++) {
        const ang = (j * PI) / 24,
          r = R - 8,
          x0 = x + r * sin(ang),
          z0 = z + r * cos(ang);
        if (field.sample(x0, z0) > -25) continue;
        g.at(x0, height(x0, z0) + 5.9, z0, ang, 1, () =>
          g.box(0, 0, 0, j % 6 ? 3 : 9, 2, j % 6 ? 8 : 17, copper, 1, 0.45),
        );
      }
    }
  }
}
function stoneFrieze(g, w, h, z, c, mode) {
  // Densely sampled sculpted relief. Material height offsets are evaluated on GPU.
  g.grid(mode === 14 ? 49 : 23, mode === 14 ? 39 : 23, (u, v) => {
    const q = sin(PI * u) * sin(PI * v);
    g.point((u - 0.5) * w, h * v, z + q * 1.73, c, mode, u, v, 0.72 + 0.26 * q);
  });
}
export function arcade(g, l, stone, cap) {
  // A partly buried free-standing length of abbey wall, buttressed on both sides.
  g.box(0, -169, 0, 338, 744, 54, stone, 8, 3);
  for (let s of [-1, 1])
    g.at(0, 0, 0, s === 1 ? 0 : PI, 1, () => {
      stoneFrieze(g, 302, 197, 29, cap, 14);
      for (let [y, d] of [
        [1, 92],
        [13, 77],
        [194, 79],
        [207, 99],
      ])
        g.box(0, y, 0, 345, 11, d, cap, 7, 1.9);
      for (let j of [-1, 1]) {
        const X = j * 161;
        g.box(X, 68, 13, 37, 303, 79, stone, 8, 3);
        for (let y of [19, 36, 165, 198, 218])
          g.box(X, y, 8, 48, 8, 100, cap, 7, 1.4);
        for (let k of [-1, 0, 1])
          g.rod(
            [X + k * 11, 34, 56],
            [X + k * 11, 166, 56],
            5.96,
            5.35,
            cap,
            7,
            9,
          );
        g.rod([X, 220, 3], [X, 324, 3], 23, 0, stone, 8, 6);
        g.rod([X, 259, 3], [X, 341, 3], 6.5, 0, copper, 1, 6);
      }
    });
  for (let i = -5; i <= 5; i++) {
    g.rod(
      [i * 26, 213, 0],
      [i * 26, 239 + 6 * cos(i * 17), 0],
      2,
      1.75,
      black,
      1,
      6,
    );
    g.rod(
      [i * 26, 238 + 6 * cos(i * 17), 0],
      [i * 26, 254 + 6 * cos(i * 17), 0],
      4.23,
      0,
      black,
      1,
      5,
    );
  }
  g.rod([-143, 231, 0], [143, 231, 0], 2.5, 2.5, black, 1, 6);
}
export function shrine(g, l, stone, cap) {
  g.box(0, -116, 0, 94, 480, 79, stone, 8, 3.2);
  for (let y of [6, 17, 113, 128]) g.box(0, y, 0, 108, 9, 86, cap, 7, 1.1);
  for (let a of [0, PI])
    g.at(0, 23, 0, a, 1, () => stoneFrieze(g, 85, 85, 41, cap, 15));
  for (let s of [-1, 1]) {
    g.rod([s * 42, 131, 0], [s * 42, 211, 0], 15, 0, cap, 8, 6);
    g.rod([s * 42, 176, 0], [s * 42, 230, 0], 4.6, 0, copper, 1, 5);
  }
  g.rod([0, 132, 0], [0, 152, 0], 14, 11, black, 1, 8);
  g.rod([0, 149, 0], [0, 253, 0], 6, 4, cap, 7, 8);
  g.rod([-36, 216, 0], [36, 216, 0], 5, 5, cap, 7, 8);
  g.ring(0, 216, 1, 16, 1.5, copper, 1, 24, true);
}
export function districtWalls(put, b, field) {
  // Use the terrain gradient to align façades tangentially to the road.
  const rng = random(781 + b.l * 911),
    small = b.room,
    w = b.nav.w,
    d = b.nav.h / K;
  const walls = [];
  for (let i = 0; i < (small ? 200 : 6200); i++) {
    const x = rng() * w,
      z = rng() * d,
      s = field.sample(x, z);
    if (s < 70 || s > 145) continue;
    const dx = field.sample(x + 78, z) - field.sample(x - 78, z);
    const dz = field.sample(x, z + 78) - field.sample(x, z - 78);
    const a = Math.atan2(-dx, -dz);
    const monument = b.l === 2 || b.l === 1 || rng() < 0.27;
    if (monument && b.l === 1 && rng() < 0.66) continue;
    if (
      walls.some(
        ([X, Z]) => (X - x) ** 2 + (Z - z) ** 2 < (monument ? 241 : 414) ** 2,
      )
    )
      continue;
    const scale = monument ? 0.71 + rng() * 0.42 : 0.76 + rng() * 0.32;
    if (
      !monument &&
      [-157, 157].some(
        (r) =>
          field.sample(x + scale * r * cos(a), z - scale * r * sin(a)) < 41,
      )
    )
      continue;
    put(monument ? "shrineWall" : "gallery", x, z, scale, a, -28 - rng() * 43);
    walls.push([x, z]);
  }
}
