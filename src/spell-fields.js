import * as T from "three";
import { K, TAU, clamp, random } from "./geometry.js";
import { markers, canAim } from "./targeting.js";
import { SpellSurface } from "./spell-surface.js";
import { interrupted } from "./tactics.js";
const { sin, cos, floor, min, max, abs } = Math;
// Display-space palettes. The red underglow always denotes a hostile spell,
// even when the element on top is a different temperature.
const inferno = [
  [0.59, 0.012, 0.008],
  [1, 0.246, 0.037],
  [1, 0.74, 0.32],
];
const winter = [
  [0.34, 0.057, 0.138],
  [0.36, 0.68, 0.98],
  [0.94, 0.95, 1],
];
const sun = [
  [0.59, 0.049, 0.006],
  [0.99, 0.46, 0.085],
  [1, 0.84, 0.42],
];
const venom = [
  [0.55, 0.016, 0.016],
  [0.68, 0.46, 0.055],
  [0.75, 0.94, 0.34],
];
const summon = [
  [
    [0.38, 0.186, 0.014],
    [1, 0.65, 0.143],
    [1, 0.92, 0.56],
  ],
  [
    [0.014, 0.23, 0.54],
    [0.25, 0.78, 1],
    [0.82, 0.97, 1],
  ],
  [
    [0.22, 0.023, 0.305],
    [0.95, 0.43, 0.73],
    [1, 0.85, 0.9],
  ],
  [
    [0.074, 0.12, 0.57],
    [0.31, 0.57, 1],
    [0.91, 0.92, 1],
  ],
  [
    [0.15, 0.02, 0.467],
    [0.61, 0.38, 1],
    [0.94, 0.76, 1],
  ],
];
const dormant = [
  [0.078, 0.06, 0.04],
  [0.42, 0.325, 0.217],
  [0.92, 0.69, 0.45],
];
const spark = new T.Vector3(),
  trail = new T.Vector3(),
  front = new T.Vector3();
const rand = random(41612);
const grain = Float32Array.from({ length: 2048 }, rand);
const unit = (n) => grain[n & 2047];
const cycle = (t) => t - floor(t);
export function imprint(b, w, phase) {
  const friendly = phase === 1,
    strike = phase === 2;
  const shape = friendly ? w.kind : w.shape;
  const arc = shape === "line" ? 0 : shape === "fan" ? w.arc : TAU;
  const r = max(1, w.r);
  const a = w.a || 0;
  const frost = friendly ? b.h === 1 : w.kind === "icewall" || w.kind === "ice";
  const solar =
    !friendly && (w.kind === "lightning" || (b.l === 3 && shape === "line"));
  const poison =
    !friendly && (w.kind === "poison" || (w.kind === "firepool" && b.l === 2));
  const muted = friendly && !canAim(b, b.aim.i);
  const inks = friendly
    ? muted
      ? dormant
      : summon[b.h]
    : frost
      ? winter
      : solar
        ? sun
        : poison
          ? venom
          : inferno;
  const reach = arc ? max(10, r - (w.inside || 0)) : w.width || w.w;
  const seed = cycle((w.x * 19.7 + w.y * 169.2 + a * 207) / 121);
  const time = b.t;
  const progress = strike
    ? 1
    : friendly
      ? cycle(time * 0.624 + seed * 0.035)
      : clamp(1 - w.t / w.delay, 0, 1);
  const alpha = muted ? 0.57 : friendly ? 0.91 : 1;
  return {
    x: w.x,
    y: w.y,
    r,
    a,
    t: time,
    progress,
    arc,
    back: !arc && !friendly ? 12 : 0,
    width: arc ? 0 : reach,
    hole: w.inside || 0,
    friendly,
    frost,
    solar,
    poison,
    muted,
    inks,
    seed,
    alpha,
    unit: clamp(reach / 52, 0.54, 1.17),
    strike: strike ? max(0.001, 1 - w.timeLeft / w.duration) : 0,
  };
}
function point(p, s, distance, cross, height, surface) {
  let x, z;
  if (s.arc) {
    const theta = s.a + cross * s.arc * 0.5;
    x = s.x + distance * cos(theta);
    z = s.y / K + distance * sin(theta);
  } else {
    x = s.x + cos(s.a) * distance - sin(s.a) * cross * s.width;
    z = s.y / K + sin(s.a) * distance + cos(s.a) * cross * s.width;
  }
  return p.set(x, surface.height(x, z) + height, z);
}
// Ballistic embers, billowing tongues of flame and shards all occupy real
// world positions. They age from the same clock as the damaging wave.
function lift(s, fx, surface, crowd) {
  const { r, progress: k, frost, solar, t, unit: size, arc, hole } = s;
  const factor = s.strike ? 1 - s.strike : s.friendly ? 0.68 : 0.58 + 0.39 * k;
  const frontAt = s.strike ? min(1, s.strike * 1.35) : k;
  const travel = r - hole;
  const d = hole + travel * frontAt;
  const intensity = factor * s.alpha;
  const seed = floor(s.seed * 892);
  const count = clamp(
    Math.round((arc ? r * arc * 0.092 : r * 0.124) / crowd),
    10,
    134,
  );
  const hue = s.inks[1];
  const flame =
    !frost && !solar && !s.poison && (!s.friendly || s.inks === summon[0]);
  for (let i = 0; i < count; i++) {
    const j = seed + i * 17;
    const a = unit(j),
      b = unit(j + 1),
      c = unit(j + 2),
      e = unit(j + 3);
    const life = cycle(t * (1.31 + c * 1.96) + a);
    const power = sin(life * Math.PI) * intensity;
    const side = i % 2 === 0 ? -1 : 1;
    // Most motes are born on the moving front. Old embers drift behind it.
    const ahead = i % 3 !== 1;
    const distance = ahead
      ? clamp(
          d - (life - 0.21) * min(70, travel * 0.3) + 13 * (c - 0.5),
          hole,
          r,
        )
      : hole + travel * cycle(e + t * 0.24);
    const cross = ahead
      ? (b * 2 - 1) * 0.97
      : arc >= TAU
        ? 2 * b - 1
        : side * (0.857 + 0.148 * c);
    const height =
      3.6 +
      (s.strike ? 74 : 42) * life * (1.4 - life) * (0.5 + e * 1.4) +
      life * 9 * c;
    if (power > 0.028) {
      point(spark, s, distance, cross, height, surface);
      const bearing = s.a + s.arc * cross * 0.5;
      const len = (1.5 + e * 7) * size;
      trail.set(
        spark.x - cos(bearing) * len,
        spark.y - life * 4.5 * size,
        spark.z - sin(bearing) * len,
      );
      fx.aether.arcs.push(
        spark,
        trail,
        (0.34 + c * 0.67) * size,
        hue[0],
        hue[1],
        hue[2],
        power * (0.44 + e),
      );
    }
    if (
      s.muted ||
      (!frost && !flame && i % 3) ||
      ((flame || frost) && arc >= TAU && i % 2)
    )
      continue;
    const frontEdge = i % 3 === 0 || arc >= TAU;
    const u = frontEdge ? b * 2 - 1 : side * (0.61 + 0.34 * c);
    const bend = arc
      ? sin(4 * t + u * arc * 5) * 4
      : -u * u * min(23, 0.2 * travel);
    const along = frontEdge
      ? clamp(d + (a - 0.58) * 31 + bend, hole, r)
      : hole + travel * (0.023 + 0.954 * e);
    const lit = frontEdge ? 0.83 + 0.17 * k : along < d ? 0.8 : 0.43;
    const force = frontEdge
      ? 1.07
      : 0.46 + 0.41 * b + 0.11 * sin(t * 8 + e * 37);
    point(spark, s, along, u, 3.1, surface);
    if (flame) {
      const h = (s.strike ? 99 : 69) * (0.57 + a * 0.72) * size * force;
      fx.cinders.light(
        spark,
        (19 + b * 26) * size,
        h,
        lit * intensity * (0.69 + 0.53 * e),
        -0.34 + 0.7 * b,
        j * 0.12,
      );
    } else if (frost) {
      const k = cycle(0.77 * t + b),
        h =
          (0.51 + a) *
            (0.3 + 0.7 * sin(k * Math.PI)) *
            (s.strike ? 79 : 46) *
            size *
            force +
          2;
      trail.set(
        spark.x + h * 0.66 * cos(s.a + u),
        spark.y + h,
        spark.z + h * 0.66 * sin(s.a + u),
      );
      fx.ice.crystal(
        spark,
        trail,
        h * 0.19 + 0.73,
        0.47 + lit * 0.41,
        t * 0.48 + j,
      );
    }
    if (i % 8 === 0) {
      const sweep = s.a + u * arc * 0.5;
      const length = (19 + 24 * a) * size;
      trail.set(
        spark.x - length * cos(sweep),
        spark.y + 9 + e * 11,
        spark.z - length * sin(sweep),
      );
      const mist = 0.37 * intensity;
      fx.aether.mist.push(
        spark,
        trail,
        8.5 + size * 10,
        hue[0] * mist,
        hue[1] * mist,
        hue[2] * mist,
        j * 0.58,
      );
    }
  }
  // A single searing vein runs in the path of a charge. The broad sweep
  // turns the same curve around the attacker. Short missing segments keep
  // it a moving fracture rather than a drawn outline.
  if (!s.muted && r > 73) {
    const n = clamp(Math.round(((arc ? arc * d : r) * 0.061) / crowd), 9, 96);
    const energy = intensity * (s.solar ? 1.09 : s.friendly ? 0.7 : 0.72);
    for (let i = 0; i <= n; i++) {
      const l = i / n,
        j = seed + i * 19;
      const zig = sin(l * 18.7 - t * 5.74) + 0.63 * sin(37.2 * l + t * 3.1);
      const a = unit(j) - 0.5;
      const dist = arc ? clamp(d + size * (zig * 2 + 7 * a), hole, r) : r * l;
      const cross = arc ? l * 1.97 - 0.985 : zig * 0.133 + 0.24 * a;
      point(spark, s, dist, cross, 5.8 + abs(zig) * 3.3, surface);
      if (i && unit(j + 1) > 0.17) {
        const amp = arc ? 1 : l <= k ? 1 : 0.27;
        const bright = energy * amp * (0.62 + 0.38 * sin(i * 0.34 + t * 5.2));
        fx.aether.arcs.push(
          spark,
          trail,
          0.648 * size,
          hue[0],
          hue[1],
          hue[2],
          bright,
        );
      }
      trail.copy(spark);
    }
  }
}
export class SpellFields {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
  }
  draw(b, surface, magic) {
    this.flare = null;
    let count = 0;
    if (!b || !surface) {
      for (const layer of this.pool) layer.mesh.visible = false;
      return;
    }
    const crowd = max(1, Math.sqrt((b.warn.length + (b.aim ? 1 : 0)) * 0.71));
    const apply = (s) => {
      if (s.r <= 2) return;
      const layer = (this.pool[count] ??= new SpellSurface(this.scene));
      count++;
      layer.paint(s, surface);
      if (s.strike < 0.79) lift(s, magic, surface, crowd);
      if (!this.flare && !s.muted && s.r > 110 && s.strike < 0.66) {
        const offset =
          s.hole +
          (s.r - s.hole) * (s.strike ? 0.71 : s.friendly ? 0.55 : s.progress);
        point(front, s, offset, 0, 36, surface);
        const rgb = s.inks[1];
        const color =
          (floor(255 * rgb[0]) << 16) +
          (floor(255 * rgb[1]) << 8) +
          floor(255 * rgb[2]);
        this.flare = [
          front.x,
          front.y,
          front.z,
          color,
          (s.strike ? 8800 : 4200 + 2800 * s.progress) * s.unit,
        ];
      }
    };
    // Draw the cooled ground first. An old hit must not hide the next one.
    for (const f of b.fx)
      if (f.imprint)
        apply(imprint(b, { ...f.imprint, timeLeft: f.t, duration: f.d }, 2));
    for (const w of b.warn)
      if (w.t > 0 && !interrupted(w)) apply(imprint(b, w, 0));
    if (b.aim) {
      for (const m of markers(b, b.aim.i, b.aim.pointer))
        if (m.kind !== "target") apply(imprint(b, m, 1));
    }
    for (let i = count; i < this.pool.length; i++)
      this.pool[i].mesh.visible = false;
    if (!this.pool.length) {
      const warm = new SpellSurface(this.scene);
      this.pool.push(warm);
      warm.warm();
    }
  }
}
