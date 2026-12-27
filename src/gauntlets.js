import { castingHand } from "./fingers.js";
import { PI, TAU, cos, sin, tone } from "./mesh.js";

// The scanned palm still joins each forearm at the original skin weights.
// A cushioned lining closes behind the shaft. Separate rolled strips wrap
// the handle, so the knuckles stay registered even in a reverse cut.
const finish = [
  [0x42342e, 0x92847b, 0xc8a578],
  [0x4f4a4b, 0x58636a, 0xbab6a6],
  [0x423639, 0x876a50, 0x947560],
  [0x523e36, 0xb59064, 0xe5bd80],
  [0x483742, 0x766277, 0xac9892],
];
const scales = [1, 0.94, 0.94, 1.08, 0.94];

function settle(g, count, palm, how) {
  const h = g.bones[palm];
  for (let i = 0; i < count; i++) {
    if (g.j[4 * i] !== palm && g.j[4 * i] !== h.parent) continue;
    const k = i * 3,
      x = g.p[k] - h.x,
      y = g.p[k + 1] - h.y,
      z = g.p[k + 2] - h.z;
    if (Math.abs(x) > 10 || Math.abs(y) > 10 || Math.abs(z) > 10) continue;
    const r = Math.hypot(x, y, z);
    const t = Math.min(1, Math.max(0, (10 - r) / 5.25));
    if (t === 0) continue;
    const q = how * t * t * (3 - 2 * t);
    g.p[k] -= x * q;
    g.p[k + 1] -= y * q;
    g.p[k + 2] -= z * q;
  }
}
function hold(g, id, s) {
  const [hide, metal, edge] = finish[id],
    plate = id === 3 || id === 0;
  const width = [0.863, 0.929, 0.787, 0.854, 0.937][id];
  const x = s * width;
  const yShift = id === 2 ? -0.37 : 0;
  const tint = tone(hide, 0.67);
  const pos = (a, y, z) => [a * x, y + yShift, z * width];
  g.oval(
    ...pos(0.64, 0.23, -1.58),
    3.92 * width,
    4.76,
    2.94 * width,
    tint,
    0.25,
    18,
    12,
  );
  g.oval(
    ...pos(-0.38, -0.65, -2.1),
    3.71 * width,
    3.76,
    2.35 * width,
    hide,
    0.25,
    16,
    9,
  );
  g.oval(
    ...pos(2.13, 0.53, -0.31),
    2.173 * width,
    4.17,
    2.932 * width,
    tint,
    0.25,
    16,
    9,
  );
  const top = [-2.76, -1.018, 0.951, 2.846],
    envelope = [0.979, 1.122, 1.12, 1.075];
  for (let k = 0; k < 4; k++) {
    const rise = top[k],
      r = envelope[k],
      last = k === 0 ? 0.73 : 0;
    const f = (a, b, c) =>
      pos(
        a,
        rise +
          b +
          0.013 * (k - 2) * c -
          0.077 * c +
          (0.104 - 0.04 * k) * Math.abs(a),
        c,
      );
    const shape = [
      [2.36, 0.56, -2.95, 0.76],
      [3.18, 0.37, -1.82, 1.114],
      [3.34, 0.31, -1.17, 1.09],
      [3.55, 0.24, -0.16, 1.105],
      [3.56, 0.2, 0.26, 0.983],
      [3.55, 0.18, 0.49, 1.03],
      [3.39, 0.105, 1.32, 1.013],
      [3.08, 0.146, 1.987, 0.942],
      [3.07, 0.104, 2.12, 1.079],
      [2.67, 0.09, 2.65, 1.053],
      [2.32, 0.054, 2.86, 0.997],
      [2.06, 0.018, 2.955, 0.879],
      [1.83, -0.01, 3.043, 0.92],
      [0.85, -0.091, 3.19, 0.91],
      [0.14, -0.16, 3.21, 0.865],
      [-0.196, -0.17, 3.157, 0.95],
      [-0.547, -0.184, 3.083, 0.942],
      [-1.235, -0.201, 2.894, 0.81],
      [-1.81 + last * 0.3, -0.224, 2.65, 0.816],
      [-2.37 + last * 0.6, -0.287, 2.03 + last * 0.31, 0.84],
      [-2.639 + last * 0.42, -0.252, 1.659 + last * 0.692, 0.745],
      [-2.74 + last * 0.4, -0.25, 1.39 + last * 0.721, 0.48],
      [-2.8 + last * 0.4, -0.25, 1.19 + last * 0.72, 0.014],
    ];
    const row = shape.map(([a, b, c, d]) => [...f(a, b, c), r * d]);
    g.path(row, tone(hide, [0.86, 0.99, 1.04, 1.1][k]), 0.25, 11);
    // Reinforced outside seam runs from the nail to the first hinge.
    for (const d of [-1, 1]) {
      const seam = shape.slice(4, 20).map(([a, b, c, w]) => {
        const phi = Math.atan2(c, a);
        return f(
          a + (0.71 * r * w * cos(phi)) / width,
          b + 0.642 * d * r * w,
          c + (0.71 * r * w * sin(phi)) / width,
        );
      });
      g.line(seam, 0.058, tint, 0.25, 5);
    }
    function cap(phi, py, H) {
      const bend = 0.11 * (py - 0.5);
      const a = phi + bend;
      const round = 1 - (2 * py - 1) ** 4;
      const face =
        1 + 0.048 * (1 - Math.abs(cos(a))) + 0.08 * Math.max(0, cos(a));
      const R = (3.25 + (r + H + round * 0.136) / width) * face;
      return f(
        R * cos(a),
        r * (2 * py - 1) * 0.945 + 0.23 - 0.24 * sin(a),
        R * sin(a),
      );
    }
    if (plate) {
      // Lames overlap the hinge. Dark borders separate the plates at a glancing angle.
      for (const [a, b] of [
        [-0.62, 0.463],
        [0.479, 1.127],
        [1.175, 1.573],
      ]) {
        const phi = (u, t) =>
          a + (b - a) * (0.5 + (u - 0.5) * (0.87 + 0.132 * sin(t * PI)));
        const R = (u, t) =>
          0.119 +
          0.171 * sin(u * PI) * sin(t * PI) -
          0.179 * (Math.abs(2 * t - 1) ** 4 + Math.abs(2 * u - 1) ** 4);
        g.grid(7, 6, (u, t) => {
          const p = phi(u, t);
          g.point(
            ...cap(p, t, R(u, t)),
            metal,
            2,
            u,
            t,
            0.61 + 0.35 * sin(t * PI) + 0.083 * cos(u * TAU),
          );
        });
        if (a < 1) {
          const seam = Array.from({ length: 7 }, (_, i) =>
            cap(phi(0.912, i / 6), i / 6, 0.103),
          );
          g.line(seam, 0.073, edge, 2, 6);
        }
      }
      g.oval(...cap(-0.136, 0.56, 0.316), 0.135, 0.184, 0.18, edge, 2, 7, 5);
    } else if (k === 1 || id === 2) {
      // Low profile bands are sized for leather. An archer has to be able
      // to flex all four fingers, even at the widest part of the dagger.
      const a = id === 2 ? 0.58 : 0.07;
      const line = Array.from({ length: 12 }, (_, i) =>
        cap(a, i / 11, 0.06 + 0.18 * sin((PI * i) / 11)),
      );
      g.line(line, id === 2 ? 0.082 : 0.122, id === 2 ? metal : edge, 2, 7);
    }
  }
  // Thumb lies obliquely over the middle phalanx.
  const pad = [
    [-1.39, 0.62, -2.96, 0.68],
    [-2.34, 1.33, -2.01, 1.791],
    [-2.96, 2.271, -1.366, 1.759],
    [-3.07, 2.974, -0.13, 1.49],
    [-3.14, 3.21, 0.94, 1.441],
    [-3.2, 3.11, 1.81, 1.398],
    [-3.214, 2.99, 2.297, 1.22],
    [-3.142, 2.789, 2.661, 1.339],
    [-2.835, 2.554, 3.16, 1.316],
    [-2.454, 2.142, 3.491, 1.15],
    [-2.265, 1.849, 3.717, 1.04],
    [-1.521, 1.127, 3.951, 1.137],
    [-1.093, 0.824, 4.111, 1.021],
    [-0.623, 0.571, 4.092, 0.642],
    [-0.368, 0.443, 4.095, 0.013],
  ];
  g.path(
    pad.map(([a, b, c, r]) => [...pos(a, b, c), r * 0.94]),
    tone(hide, 1.12),
    0.25,
    13,
  );
  for (const side of [-1, 1]) {
    const rim = pad.slice(3, -1).map(([a, b, c, r], i) => {
      const q = Math.min(1, i * 0.16);
      return pos(
        a - r * (0.76 * (1 - q) + side * q * 0.51),
        b - r * side * 0.68,
        c + r * 0.704 * q,
      );
    });
    g.line(rim, 0.068, tint, 0.25, 5);
  }
  if (plate) {
    g.path(
      [
        [-3.99, 2.691, -1.47, 0.237],
        [-4.156, 3.405, -0.035, 0.61],
        [-4.249, 3.58, 0.84, 0.593],
        [-4.214, 3.51, 1.76, 0.433],
        [-4.17, 3.25, 2.22, 0.031],
      ].map(([a, b, c, r]) => [...pos(a, b, c), r]),
      metal,
      2,
      9,
    );
  }
}
export function gloves(g, id) {
  const count = g.size;
  for (const s of [1, -1]) {
    const wrist = g.bones.findIndex((a) => a.name === "wrist" + s);
    const palm = g.bones.findIndex((a) => a.name === "palm" + s);
    const hand = g.bones[palm];
    if (s < 0 && id !== 2 && id !== 0) {
      settle(g, count, palm, 0.764);
      castingHand(g, id, palm, finish[id], scales[id]);
      continue;
    }
    const yaw =
      s < 0 && id === 0 ? 0.94 : [0.55, 0.19, 0.645, 0.68, 3.25][id] * s;
    settle(g, count, palm, 0.471);
    g.use(wrist);
    g.at(hand.x, hand.y, hand.z, -yaw, scales[id], () => hold(g, id, s));
  }
}
