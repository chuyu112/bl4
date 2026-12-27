import { Vector3, Matrix4, Quaternion, Euler } from "three";
import { v, cos, sin, PI, TAU, tone } from "./mesh.js";
const shafts = ["index", "middle", "ring", "little", "thumb"];
// Bind the open hand along the measured line of the forearm. In this
// coordinate system +Y is the palm normal, +Z is fingertip extension.
function plane(direction) {
  const z = direction.clone().normalize(),
    x = v(1, 0, 0).cross(z).normalize(),
    y = z.clone().cross(x);
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(x, y, z),
  );
}
const limit = (x) => Math.min(1, Math.max(x, 0));
const ease = (a, b, x) => {
  const t = limit((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const detailed = (g, c, w, h, s) => {
  g.line(c, w, h, s, 6);
};
export function castingHand(g, id, palm, materials, scale) {
  const [leather, metal, trim] = materials,
    flap = id === 3;
  const c = g.bones[palm],
    origin = v().copy(c);
  const elbow = c.parent;
  const basis = plane(v().subVectors(c, g.bones[elbow]));
  const start = g.size;
  g.digits = [];
  const convert = (x, y, z) =>
    v(x, y, z).multiplyScalar(scale).applyQuaternion(basis).add(origin);
  const joint = (name, parent, ...where) =>
    g.bone(name, ...convert(...where).toArray(), parent);
  g.use(palm);
  const shade = tone(leather, 0.65),
    light = tone(leather, 1.11);
  const shape = [
    [-7.12, 2.41, 1.64, -0.06],
    [-6.62, 2.99, 2.26, -0.14],
    [-5.36, 3.03, 2.23, -0.19],
    [-4.76, 3.11, 2.28, -0.23],
    [-4.44, 3.19, 2.24, -0.31],
    [-4.17, 2.98, 2.13, -0.36],
    [-3.69, 3.28, 2.07, -0.31],
    [-2.2, 3.87, 2.16, -0.24],
    [-0.74, 4.03, 2.064, -0.13],
    [0.64, 4.166, 1.976, -0.06],
    [1.63, 4.171, 1.886, 0],
    [2.397, 4.045, 1.54, 0],
    [2.86, 3.65, 1.262, -0.24],
    [3.41, 3.03, 1.024, -0.55],
    [3.721, 1.84, 0.65, -0.92],
    [3.76, 0.03, 0.03, -1.1],
  ];
  function surface(k, a, thickness = 0) {
    const [z, w, h, l] = shape[k];
    const high = cos(a);
    const f = Math.sign(high) * Math.pow(Math.abs(high), 0.77);
    return [
      l + (w + thickness) * sin(a),
      (h + thickness) * f + 0.29 * sin(a) ** 2 - 0.112 * sin(a * 5.8),
      z - 0.52 * sin(a) * ease(-2, 3, z),
    ];
  }
  g.grid(26, shape.length - 1, (u, t, j, i) => {
    g.point(
      ...surface(i, TAU * u),
      leather,
      0.25,
      u,
      t,
      0.86 + 0.1 * sin(t * 4.6),
    );
  });
  g.oval(-2.15, 0.99, -1.18, 2.069, 1.461, 3.226, light, 0.25, 15, 9);
  g.oval(1.982, 0.9, -0.133, 1.858, 1.141, 2.784, leather, 0.25, 13, 8);
  for (const k of [2, 4]) {
    const seam = Array.from({ length: 25 }, (_, i) =>
      surface(k, (i * TAU) / 24, 0.052),
    );
    g.line(seam, 0.101, k === 4 ? trim : metal, 2, 6);
  }
  // A peaked leather or brass plate over the metacarpals, under the cuff.
  for (let j = 0; j < 3; j++) {
    function plate(u, t) {
      const a = PI + (u - 0.5) * (2 + 0.18 * j);
      const p = surface(
        6 + j * 2 + Math.floor(t * 1.999 + 0.001),
        a,
        0.096 + 0.09 * sin(u * PI) - 0.14 * Math.abs(2 * t - 1),
      );
      p[2] += 0.261 - 0.64 * sin(u * PI) + 0.088 * (1 - t);
      return p;
    }
    g.grid(12, 2, (u, t) =>
      g.point(
        ...plate(u, t),
        flap ? metal : leather,
        flap ? 2 : 0.25,
        u,
        t,
        0.868 + 0.172 * t,
      ),
    );
    g.line(
      Array.from({ length: 13 }, (_, i) => plate(i / 12, 1)),
      0.087,
      flap ? trim : shade,
      flap ? 2 : 0.25,
      6,
    );
    if (flap) {
      g.line(
        Array.from({ length: 13 }, (_, i) => plate(i / 12, 0.5)),
        0.059,
        tone(metal, 0.41),
        2,
        4,
      );
      for (const u of [0.17, 0.83]) {
        const [x, y, z] = plate(u, 0.5);
        g.oval(x, y - 0.074, z, 0.196, 0.15, 0.197, trim, 2, 8, 5);
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const x = [-2.907, -0.867, 1.09, 2.92][k],
      y = [0.07, 0.02, 0.08, 0.284][k],
      z = [3.128, 3.462, 3.197, 2.383][k];
    const adult = [1, 1.012, 0.932, 0.811][k];
    const l = [7.175, 7.793, 7.244, 5.925][k];
    const a = l * 0.454,
      b = l * 0.753;
    const tag = shafts[k];
    const base = joint(tag, palm, x, y, z),
      pivot = joint(tag + "B", base, x, y, z + a),
      end = joint(tag + "C", pivot, x, y, z + b);
    const terminal = convert(x, y + 0.068 * l + 0.076, z + l + 0.081).sub(
      g.bones[end],
    );
    g.digits.push({ joint: tag + "C", point: terminal.toArray() });
    const digitStart = g.size;
    const rows = [
      [-2, 1.107],
      [-1.17, 1.124],
      [-0.49, 1.104],
      [0, 1.02],
      [0.55, 1.069],
      [1.23, 0.952],
      [1.55, 0.906],
      [1.76, 0.944],
      [2.148, 0.91],
      [a - 0.441, 0.966],
      [a - 0.11, 0.987],
      [a, 0.935],
      [a + 0.138, 0.986],
      [a + 0.49, 0.883],
      [b - 0.625, 0.789],
      [b - 0.271, 0.814],
      [b, 0.844],
      [b + 0.204, 0.786],
      [b + 0.493, 0.745],
      [l - 0.713, 0.805],
      [l - 0.445, 0.748],
      [l - 0.25, 0.66],
      [l - 0.065, 0.494],
      [l + 0.081, 0.224],
      [l + 0.106, 0.026],
    ];
    const point = (s, t, r) => [
      x + sin(t) * r * adult,
      y + cos(t) * r * adult + 0.068 * s + 0.087 * sin(s * 1.36),
      z + s,
    ];
    g.grid(11, rows.length - 1, (u, t, j, i) => {
      const [s, r] = rows[i],
        phi = u * TAU;
      const folds =
        1 + 0.021 * cos(5 * phi + 0.31 * s) + 0.017 * sin(11 * s + 0.79 * phi);
      g.point(
        ...point(s, phi, r * folds),
        leather,
        0.25,
        u,
        t,
        (0.87 + 0.12 * Math.abs(cos(phi))) * (0.96 + 0.062 * sin(4 * s)),
      );
    });
    for (const dir of [-1, 1]) {
      const seam = rows
        .slice(2, -2)
        .map(([s, r]) => point(s, dir * 1.816, r + 0.001));
      detailed(g, seam, 0.051, shade, 0.25);
    }
    // Small incised lines at both interphalangeal folds.
    for (const s of [a, b]) {
      const line = Array.from({ length: 9 }, (_, j) =>
        point(
          s + 0.089 * cos(j),
          PI + 0.255 * (j - 4),
          s === a ? 0.983 : 0.837,
        ),
      );
      detailed(g, line, 0.051, shade, 0.25);
    }
    if (flap) {
      for (const [from, to, size] of [
        [-0.49, a - 0.25, 1.09],
        [a + 0.01, b - 0.167, 0.979],
        [b + 0.17, l - 0.206, 0.837],
      ]) {
        const cap = (u, t) =>
          point(
            from + t * (to - from),
            PI + (2 * u - 1) * 1.207,
            (1.05 + 0.062 * sin(PI * t) - 0.061 * t) * size,
          );
        g.grid(10, 4, (u, t) =>
          g.point(
            ...cap(u, t),
            metal,
            2,
            u,
            t,
            0.73 + 0.245 * sin(t * PI) + 0.05 * sin(TAU * u),
          ),
        );
        detailed(
          g,
          Array.from({ length: 10 }, (_, j) => cap(j / 9, 0.946)),
          0.069,
          trim,
          2,
        );
      }
    } else if (k === (id === 4 ? 2 : 0)) {
      for (const dz of [1.18, 1.5]) {
        g.line(
          Array.from({ length: 17 }, (_, i) =>
            point(dz, (TAU * i) / 16, 0.985),
          ),
          0.13,
          trim,
          2,
          6,
        );
      }
      g.oval(x, y - 0.993, z + 1.38, 0.46, 0.29, 0.49, metal, 2, 10, 7);
      g.oval(
        x,
        y - 1.18,
        z + 1.38,
        0.31,
        0.18,
        0.403,
        id === 4 ? 0x561658 : 0x39647b,
        0.25,
        9,
        7,
      );
    }
    // Blend adjacent finger sections through the joint centre. The leather
    // folds share these weights so the seams cannot slide on extension.
    for (let i = digitStart; i < g.size; i++) {
      const d = g.p[i * 3 + 2] - z;
      const jointIDs =
        d < 1.84
          ? [palm, base, 0, 1.44]
          : d < (a + b) * 0.5
            ? [base, pivot, a, 0.99]
            : [pivot, end, b, 0.82];
      const [p, q, centre, r] = jointIDs,
        w = ease(centre - r, centre + r, d);
      g.j[i * 4] = p;
      g.j[i * 4 + 1] = q;
      g.w[i * 4] = 1 - w;
      g.w[i * 4 + 1] = w;
    }
  }
  const first = joint("thumb", palm, -3.339, 1.05, -1.433),
    tip = joint("thumbB", first, -5.172, 1.674, 1.133);
  g.digits.push({
    joint: "thumbB",
    point: convert(-6.59, 2.46, 4.455).sub(g.bones[tip]).toArray(),
  });
  const thumbStart = g.size;
  const thumb = [
    [-2.037, 0.59, -3.71, 0.73],
    [-2.663, 1.083, -2.56, 1.53],
    [-3.206, 1.232, -1.18, 1.416],
    [-3.876, 1.277, -0.66, 1.342],
    [-4.847, 1.533, 0.514, 1.2],
    [-5.189, 1.657, 1.07, 1.185],
    [-5.2, 1.764, 1.375, 1.077],
    [-5.451, 1.819, 1.928, 1.096],
    [-5.756, 2.008, 2.297, 1.007],
    [-6.087, 2.175, 2.918, 0.91],
    [-6.38, 2.305, 3.557, 0.97],
    [-6.539, 2.379, 4.055, 0.788],
    [-6.594, 2.448, 4.355, 0.512],
    [-6.611, 2.496, 4.557, 0.032],
  ];
  g.path(thumb, light, 0.25, 11);
  const seam = thumb
    .slice(2, -1)
    .map(([x, y, z, r]) => [x - 0.857 * r, y - 0.38 * r, z - 0.334 * r]);
  detailed(g, seam, 0.061, shade, 0.25);
  if (flap)
    g.path(
      thumb
        .slice(1, -2)
        .map(([x, y, z, r]) => [
          x - 0.704 * r,
          y - 0.413 * r,
          z - 0.34 * r,
          0.513 * r,
        ]),
      metal,
      2,
      9,
    );
  for (let i = thumbStart; i < g.size; i++) {
    const d = g.p[i * 3 + 2] - 0.272 * (g.p[i * 3] + 5.191),
      w = d < 0.23 ? ease(-2.49, 0.13, d) : ease(0.23, 2.098, d);
    g.j[i * 4] = d < 0.23 ? palm : first;
    g.j[i * 4 + 1] = d < 0.23 ? first : tip;
    g.w[i * 4] = 1 - w;
    g.w[i * 4 + 1] = w;
  }
  for (let i = start; i < g.size; i++) {
    const k = 3 * i,
      z = g.p[k + 2];
    if (g.j[4 * i] === palm && z < -1.89) {
      const q = ease(-1.89, -6.55, z);
      g.j[4 * i + 1] = elbow;
      g.w[4 * i] = 1 - q;
      g.w[4 * i + 1] = q;
    }
    convert(...g.p.slice(k, k + 3)).toArray(g.p, k);
  }
}

// Use the same three stages as the spine and the emitting effects, delaying
// the shorter fingers a few frames. Each joint has its own axis and envelope.
export function fingerPose(j, id, phase, t, gait, formation, spell) {
  const palm = j["palm-1"];
  if (!palm || !j.index) return;
  const q = (palm.userData.basis ??= plane(palm.userData.rest));
  const inv = (palm.userData.undo ??= q.clone().invert());
  const x = (palm.userData.u ??= new Vector3(1, 0, 0).applyQuaternion(q));
  const spare = (palm.userData.temp ??= new Quaternion()),
    r = (palm.userData.euler ??= new Euler());
  const guard = id === 3;
  const collect = sin(PI * ease(0, 0.456, phase));
  const thrust = ease(0.24, 0.48, phase) - ease(0.682, 1, phase);
  const pulse = sin(2.54 * t + 0.926 * id);
  function orient(bone, rx, ry, rz) {
    bone.quaternion
      .copy(q)
      .multiply(spare.setFromEuler(r.set(rx, ry, rz, "ZYX")))
      .multiply(inv);
  }
  const roll = guard ? 0.041 : formation ? 1.427 : 0.806 - 0.71 * gait;
  const push = guard
    ? [0.19, 0.36, 1, 0.83, 0.619][spell]
    : [0.87, 1, 0.879, 0.916, 1][spell];
  orient(
    palm,
    (formation && !guard ? -0.33 : -0.053) -
      0.216 * thrust * push +
      0.141 * collect +
      0.038 * pulse,
    -0.072 - 0.115 * collect + 0.166 * thrust,
    roll +
      0.172 * collect +
      (0.721 - 0.146 * Number(guard)) * thrust * push +
      0.086 * pulse,
  );
  for (let k = 0; k < 4; k++) {
    const tag = shafts[k];
    const delay = k * 0.022,
      frame = phase - delay;
    const reach =
      (ease(0.226, 0.461, frame) - ease(0.654, 0.927, frame)) * push;
    const idle = guard
      ? 0.863
      : formation
        ? 0.373 + 0.037 * k
        : 0.471 + 0.084 * gait + 0.075 * k;
    const drive = sin(PI * ease(0, 0.46, frame));
    const flex = limit(
      idle * (1 - 0.946 * reach) +
        drive * 0.374 +
        0.037 * sin(2.54 * t - k * 0.43 + id),
    );
    const splay =
      [-0.213, -0.062, 0.063, 0.224][k] *
      (0.26 + 0.72 * reach + 0.31 * Number(!!formation)) *
      (1 - 0.56 * flex);
    orient(j[tag], -0.786 * flex + 0.134 * reach, splay, 0.028 * splay);
    j[tag + "B"].quaternion.setFromAxisAngle(x, -1.416 * flex - 0.027);
    j[tag + "C"].quaternion.setFromAxisAngle(x, -0.858 * flex - 0.031);
  }
  const grip = limit(
    (guard ? 0.96 : formation ? 0.42 : 0.61 + 0.09 * gait) *
      (1 - 0.832 * thrust * push) +
      0.33 * collect +
      0.037 * pulse,
  );
  orient(j.thumb, -0.327 * grip, 0.512 * grip - 0.24, -0.528 * grip);
  orient(j.thumbB, -0.431 * grip, 0.69 * grip, -0.182 * grip);
}
