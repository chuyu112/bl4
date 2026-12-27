import { K, S, random } from "./geometry.js";
import { TAU, cos, sin, tone } from "./mesh.js";

const stone = [0x9a9290, 0x90bcd8, 0x8a9378, 0xb49d83, 0x96685b];
const bronze = [0xa47743, 0x8db9c5, 0x7f8152, 0xc29755, 0x965035];

// Set into the floor itself. Use the same coordinates for breaking the
// pavers, tracing the top surface and projecting the continuous pattern.
export function sanctuaries(b, field) {
  const l = b.l;
  if (b.room)
    return [
      {
        x: 900,
        z: 564 / K,
        r: b.vault ? 208 : 319,
        wear: b.vault ? 0.18 : 0.07,
      },
    ];
  const result = [];
  const add = (point, r, offset, wear) => {
    const x = point[0] * S,
      z = (point[1] * S) / K + offset;
    const radius = Math.min(r, -field.sample(x, z) * 0.87);
    if (
      radius > 82 &&
      !result.some((a) => Math.hypot(a.x - x, a.z - z) < radius + a.r + 35)
    )
      result.push({ x, z, r: radius, wear });
  };
  add(
    b.cfg.spawn,
    [251, 181, 132, 288, 198][l],
    [-62, -49, -30, -74, -61][l],
    [0.19, 0.54, 0.59, 0.095, 0.37][l],
  );
  for (const goal of b.cfg.goals)
    add(goal, [132, 115, 110, 168, 133][l], 0, 0.29);
  add(b.cfg.camp, 178, 0, 0.31);
  add(b.cfg.gate, 219, 0, 0.175);
  return result;
}

export function tessellate(g, b, field, height, areas) {
  const l = b.l,
    r = random(6119 + l * 871);
  for (const { x, z, r: R, wear } of areas) {
    const turn = r() * TAU;
    const top = b.room ? 1.15 : 2.48;
    const metal = bronze[l];
    // Offset each course by half a block. The two faces of a fractured
    // joint have different bevels and small independent vertical offsets.
    const radii = [0.001, 0.145, 0.302, 0.477, 0.649, 0.82, 0.935, 1];
    for (let ring = 0; ring < radii.length - 1; ring++) {
      const inner = R * radii[ring],
        outer = R * radii[ring + 1];
      const tiles = [8, 12, 16, 24, 32, 48, 48][ring];
      const start = ((ring % 2 === 1 ? 0.43 : 0) * TAU) / tiles + turn;
      const cut = ring === 0 ? 0.22 : 0.86;
      for (let j = 0; j < tiles; j++) {
        const a = start + (j * TAU) / tiles,
          mid = a + Math.PI / tiles;
        const distance = (inner + outer) * 0.5;
        const X = x + distance * sin(mid),
          Z = z + distance * cos(mid);
        if (field.sample(X, Z) > -22) continue;
        const loss = 0.43 + 0.3 * sin(a * 3.2 + turn) + 0.22 * cos(a * 7.8);
        if (!b.room && ring > 0 && r() < wear * loss * (ring > 3 ? 1.38 : 0.71))
          continue;
        const y = top + (r() - 0.5) * (b.room ? 0.56 : 1.64);
        const tint = tone(stone[l], 0.89 + r() * 0.17);
        const slope = 0.75 * (r() - 0.5);
        const arc0 = a + (cut * 0.59) / Math.max(14, distance);
        const arc1 = a + TAU / tiles - (cut * 0.59) / Math.max(14, distance);
        const n = ring < 4 ? 4 : 2;
        const at = (u, t, offset, ao) => {
          const radius = inner + cut * 0.51 + (outer - inner - cut) * t;
          const angle = arc0 * (1 - u) + arc1 * u;
          const xx = x + radius * sin(angle),
            zz = z + radius * cos(angle);
          const h = height(xx, zz) + y + slope * t + offset;
          g.point(
            xx,
            h,
            zz,
            tint,
            17,
            0.5 + (0.487 * (xx - x)) / R,
            0.5 - (0.487 * (zz - z)) / R,
            ao,
          );
        };
        g.grid(n, 2, (u, t) => at(u, t, 0, 0.95 + 0.043 * sin(t * Math.PI)));
        for (const edge of [0, 1]) {
          g.grid(1, 1, (u, t) => at(edge, t, -4.8 * u, 0.84 - 0.49 * u));
          g.grid(n, 1, (u, t) => at(u, edge, -4.8 * t, 0.84 - 0.5 * t));
        }
      }
    }
    if (!b.room) {
      for (const radius of [R + 1, R + 6]) {
        let segment = [];
        function emit() {
          if (segment.length > 1) g.line(segment, 1.29, metal, 1, 5);
          segment = [];
        }
        for (let k = 0; k <= 96; k++) {
          const angle = (TAU * k) / 96,
            xx = x + radius * sin(angle),
            zz = z + radius * cos(angle);
          if (field.sample(xx, zz) > -21 || (k % 7 === 0 && r() < wear)) {
            emit();
            continue;
          }
          segment.push([xx, height(xx, zz) + top + 0.38, zz]);
        }
        emit();
      }
    }
  }
}
