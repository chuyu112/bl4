import { TAU, sin, cos, tone } from "./mesh.js";
const profiles = {
  // Ellipse centre, shoulder width, throat depth, upper edge, gap,
  // hide, edging, oxidized metal and the stone of the clasp.
  1: [-0.98, 6.21, 5.39, 140.97, 1.73, 0x27303a, 0xa3a19a, 0x676566, 0x236475],
  3: [-4.38, 7.83, 8.82, 151.61, 1.24, 0x523b26, 0xd3aa79, 0x806043, 0xc29a5d],
  4: [-1.33, 5.17, 4.72, 142.54, 2.48, 0x210e1d, 0x977e7f, 0x695360, 0x4e1850],
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Solid, layered edges bridge the open front of the collar and follow
// the shoulders. The back edge passes behind the hair and under the mantle.
export function gorget(g, id) {
  if (!profiles[id]) return;
  const [cz, w, d, top, h, leather, trim, tarnish, gem] = profiles[id];
  const spine = g.bones.findIndex((a) => a.name === "spine");
  const head = g.bones.findIndex((a) => a.name === "head");
  const crown = g.size;
  if (id === 4) {
    // At the throat the remnant of the first jaw occupies the same space
    // as the new chin. Push that narrow strip beneath the velvet.
    for (let j = 0; j < g.size; j++) {
      const k = 3 * j,
        x = g.p[k],
        y = g.p[k + 1],
        z = g.p[k + 2];
      if (Math.abs(x) > 5 || z < 1.5 || y < 139 || y > 142.7) continue;
      const t =
        smooth(5, 2.45, Math.abs(x)) *
        smooth(142.7, 142.35, y) *
        smooth(139, 141.6, y);
      g.p[k + 2] -= t * Math.max(0, z - 2.86);
      g.p[k + 1] -= t * 0.73;
    }
  }
  if (id === 3) {
    // Tuck the squared opening of the old collar under the hammered rim.
    for (let k = 0; k < 3 * crown; k += 3) {
      const x = g.p[k],
        y = g.p[k + 1],
        z = g.p[k + 2];
      if (y > 151.51 || y < 147.2 || z < -0.5 || Math.abs(x) > 7.9) continue;
      const ramp = smooth(147.2, 150.02, y) * smooth(7.87, 6.71, Math.abs(x));
      const channel =
        cz + (d - 0.68) * Math.sqrt(Math.max(0.01, 1 - (x / (w - 0.4)) ** 2));
      g.p[k + 2] -= Math.max(0, z - channel) * ramp;
    }
  }
  g.use(spine);
  function edge(a, t, bump = 0) {
    const s = sin(a),
      c = cos(a),
      lift = (1 - c) * 0.5;
    const dip = id === 4 ? 0.5 : id === 1 ? 0.37 : 0.28;
    const z = (d + t * 0.24 + bump) * c + cz;
    const x = (w + t * 0.16 + bump) * s;
    const y =
      top +
      (0.64 + Math.min(1, lift * 3) * 0.31) * lift -
      dip * Math.exp(-s * s * 14) * Math.max(c, 0) -
      h * t;
    return [x, y, z];
  }
  const section = [
    [1, 0.01],
    [0.89, 0.105],
    [0.12, 0.09],
    [0.02, 0.05],
    [-0.03, -0.21],
    [0.11, -0.63],
    [0.18, -1.11],
    [0.44, -2.95],
    [1, -2.97],
    [1, 0.01],
  ];
  g.grid(72, section.length - 1, (u, t, j, i) => {
    const [s, b] = section[i];
    g.point(
      ...edge(TAU * u, s, b),
      leather,
      0,
      u,
      t,
      [0.48, 0.71, 1, 0.65, 0.51, 0.77, 0.66, 0.38, 0.34, 0.49][i],
    );
  });
  g.grid(72, 2, (u, t) =>
    g.point(
      ...edge(TAU * u, 0.88 + 0.89 * t, -0.1 - 1.16 * t),
      leather,
      0,
      u,
      t,
      0.73 - 0.27 * t,
    ),
  );
  if (id === 3) {
    // A dark folded liner fills the space between beard and rigid rim.
    for (let j = 0; j < 2; j++) {
      const row = Array.from({ length: 69 }, (_, i) => {
        const a = (i - 34) * 0.055;
        const [x, y, z] = edge(a, 0.13 + 0.09 * j, -0.63 - j * 0.83);
        return [x, y + 0.11 + 0.052 * sin(a * 23), z, 0.395, 0.272];
      });
      g.path(row, j ? 0x3e251d : 0x624332, 0, 6);
    }
  }
  for (const s of [0.077, 0.905]) {
    const trimLine = Array.from({ length: 85 }, (_, i) =>
      edge((i * TAU) / 84, s, 0.106),
    );
    g.line(trimLine, id === 3 ? 0.133 : 0.093, trim, 1, 6);
  }
  if (id === 1) {
    // Icy silver cords weave over and under one another.
    for (const sign of [-1, 1]) {
      const line = Array.from({ length: 135 }, (_, i) => {
        const a = (i - 67) * 0.021;
        return edge(
          a,
          0.48 + 0.263 * sign * sin(a * 18),
          0.129 + 0.034 * sign * cos(a * 18),
        );
      });
      g.line(line, 0.044, sign < 0 ? tarnish : trim, 1, 4);
    }
  } else if (id === 3) {
    for (let k = -10; k <= 10; k++) {
      const a = 0.154 * k;
      g.grid(3, 4, (u, t, j, i) => {
        const cy = [0.84, 0.74, 0.46, 0.23, 0.15][i];
        const r = Math.min(1, Math.sin(t * Math.PI) * 1.5);
        const b = 0.07 + 0.122 * r + 0.018 * u;
        const q = a + (u - 0.5) * (0.105 + 0.04 * r) + 0.034 * t;
        g.point(
          ...edge(q, cy, b),
          tone(j % 2 ? trim : tarnish, 0.82 + 0.12 * r),
          1,
          u,
          t,
        );
      });
      g.oval(
        ...edge(a + 0.021, 0.5, 0.195),
        0.097,
        0.097,
        0.107,
        trim,
        1,
        6,
        4,
      );
    }
  } else {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const a = (i + 0.48) * 0.226 * side;
        g.line(
          [
            edge(a - 0.11, 0.5, 0.12),
            edge(a, 0.137, 0.122),
            edge(a + 0.11, 0.5, 0.132),
            edge(a, 0.86, 0.124),
            edge(a - 0.11, 0.5, 0.12),
          ],
          0.049,
          trim,
          1,
          4,
        );
        g.oval(...edge(a, 0.5, 0.176), 0.106, 0.235, 0.097, tarnish, 1, 6, 4);
      }
    }
    // The velvet gusset tapers into the open V in the mantle.
    g.grid(12, 6, (u, t) => {
      const q = 2 * u - 1;
      g.point(
        q * (1.06 + 2.3 * t),
        top - 6.5 + t * 5.53,
        4.45 - 2.1 * t - q * q * 0.22,
        leather,
        0,
        u,
        t,
        0.64 + 0.24 * t,
      );
    });
  }
  const [x, y, z] = edge(0, 0.64, 0.21);
  const stone = id === 3 ? 0.94 : id === 1 ? 0.69 : 0.79;
  g.at(
    x,
    y - (id === 4 ? 0.7 : id === 3 ? 0.34 : 0.26),
    z + 0.112,
    0,
    stone,
    () => {
      const span = id === 4 ? 1.43 : id === 1 ? 1.37 : 1;
      const profile = (a, r, depth) => {
        const f =
          id === 3
            ? 1
            : id === 4
              ? 1 - 0.21 * Math.abs(cos(a))
              : 1 - 0.19 * Math.abs(sin(2 * a));
        return [r * f * sin(a), span * r * cos(a), depth];
      };
      g.oval(0, 0, -0.24, 1.03, span * 1.07, 0.52, tarnish, 1, 13, 6);
      for (let i = 0; i < 2; i++) {
        g.line(
          Array.from({ length: 29 }, (_, j) =>
            profile((TAU * j) / 28, i ? 0.747 : 1.01, 0.19 + i * 0.081),
          ),
          i ? 0.105 : 0.081,
          i ? trim : tarnish,
          1,
          5,
        );
      }
      const n = id === 3 ? 16 : id === 4 ? 8 : 6;
      for (let j = 0; j < n; j++) {
        const a = (TAU * j) / n;
        const r =
          id === 3
            ? 1.33 + 0.46 * (j % 2)
            : id === 4
              ? j % 2
                ? 1.12
                : 1.41
              : 1.58;
        g.rod(
          profile(a, 0.89, 0.14),
          profile(a, r, 0.079),
          0.111,
          0.018,
          trim,
          1,
          5,
        );
        if (j % 2 === 0 || id === 1)
          g.oval(
            ...profile(a, 0.824, 0.32),
            0.105,
            0.105,
            0.105,
            trim,
            1,
            6,
            4,
          );
      }
      if (id === 3) {
        g.oval(0, 0, 0.26, 0.658, 0.658, 0.32, gem, 1, 12, 6);
        g.ring(0, 0, 0.49, 0.357, 0.057, tarnish, 1, 12, true);
      } else {
        // Cabochon with a closed bezel and narrow claws.
        g.grid(12, 4, (u, t, j, i) => {
          const r = [0.66, 0.641, 0.568, 0.33, 0][i];
          const height = [0.11, 0.23, 0.414, 0.645, 0.73][i];
          const tint = (j + i) % 3 ? 0.83 : 1.28;
          g.point(...profile(u * TAU, r, height), tone(gem, tint), 0, u, t);
        });
        g.oval(-0.16, 0.403, 0.62, 0.045, 0.085, 0.024, 0xc5d4d8, 1, 7, 4);
        const len = id === 4 ? 3.99 : 2.75;
        g.rod([0, -1.28, 0.076], [0, -len, 0.12], 0.21, 0.025, tarnish, 1, 6);
        g.oval(0, -1.71, 0.31, 0.135, 0.195, 0.139, trim, 1, 7, 4);
        if (id === 4) {
          g.oval(0, -2.73, 0.215, 0.28, 0.61, 0.22, gem, 0, 8, 5);
          for (const k of [-1, 1]) {
            g.path(
              [
                [k * 1.1, 0.18, 0.067, 0.12],
                [k * 1.77, 0.01, 0.01, 0.081],
                [k * 2.46, 0.39, -0.38, 0.085],
                [k * 3.14, 1.09, -0.71, 0.024],
              ],
              trim,
              1,
              6,
            );
          }
        }
      }
    },
  );
  // Match the weight profile used for the textile at the base of the neck.
  for (let i = crown; i < g.size; i++) {
    const unit = (id === 1 ? 163 : id === 3 ? 173 : 166) / 1516;
    const t = smooth(-45 * unit, 18 * unit, g.p[i * 3 + 1] - g.bones[head].y);
    g.ink[i * 4 + 3] = g.ink[i * 4 + 3] === 1 ? 2 : 0.25;
    g.j[i * 4 + 1] = head;
    g.w[i * 4] = 1 - t;
    g.w[i * 4 + 1] = t;
  }
}
