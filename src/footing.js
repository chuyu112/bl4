import { clamp } from "./geometry.js";
import { elevation } from "./space.js";
const { abs, max, min, sin, cos, floor } = Math;
const cell = 64;
const hash = (x, z) => z * 512 + x;

// Keep a small index of the actual walking triangles, including the crown
// and bevel of each individual stone. Walls and inlaid decorative rails
// contribute no contacts. A sole test visits only one bin, in world units.
export class WalkSurface {
  constructor(geometry, b) {
    const p = (this.positions = geometry.attributes.position.array);
    const order = (this.order = geometry.index.array);
    const ink = geometry.attributes.ink.array;
    const cells = (this.cells = new Map());
    this.room = b.room;
    this.chapter = b.l;
    for (let j = 0; j < order.length; j += 3) {
      const a = 3 * order[j],
        b = 3 * order[j + 1],
        c = 3 * order[j + 2],
        k = ink[order[j] * 4 + 3];
      if (k !== 6 && k !== 11 && k !== 13 && k !== 15 && k !== 16 && k !== 17)
        continue;
      const x = p[a],
        z = p[a + 2],
        u = p[b],
        v = p[b + 2],
        q = p[c],
        r = p[c + 2];
      const area = (u - x) * (r - z) - (q - x) * (v - z);
      if (abs(area) < 0.002) continue;
      const x1 = floor(min(x, u, q) / cell),
        x2 = floor(max(x, u, q) / cell);
      const z1 = floor(min(z, v, r) / cell),
        z2 = floor(max(z, v, r) / cell);
      for (let x = x1; x <= x2; x++)
        for (let z = z1; z <= z2; z++) {
          const key = hash(x, z);
          let list = cells.get(key);
          if (!list) cells.set(key, (list = []));
          list.push(j);
        }
    }
  }
  height(x, z) {
    const points = this.positions,
      f = this.order;
    const list = this.cells.get(hash(floor(x / cell), floor(z / cell)));
    let top = -Infinity;
    if (list)
      for (let n = list.length - 1; n >= 0; n--) {
        const j = list[n],
          a = f[j] * 3,
          b = f[j + 1] * 3,
          c = f[j + 2] * 3;
        const u = points[a],
          v = points[a + 2],
          dx = x - u,
          dz = z - v;
        const ax = points[b] - u,
          az = points[b + 2] - v,
          bx = points[c] - u,
          bz = points[c + 2] - v;
        const area = ax * bz - az * bx;
        const s = (dx * bz - dz * bx) / area;
        if (s < -0.00001 || s > 1.00001) continue;
        const t = (ax * dz - az * dx) / area;
        if (t < -0.00001 || s + t > 1.00001) continue;
        top = max(
          top,
          points[a + 1] * (1 - s - t) + points[b + 1] * s + points[c + 1] * t,
        );
      }
    return top > -Infinity
      ? top
      : this.room
        ? 0
        : elevation(this.chapter, x, z);
  }
}

// The game logic still uses the continuous ground. Only the drawn body
// follows the cobbles. Trace heel, ball and sides separately so a toe
// crossing a narrow joint does not drop an entire boot into it.
export class Stance {
  constructor(deck, actor) {
    this.deck = deck;
    this.actor = actor;
    this.count = 0;
    this.samples = Array.from({ length: 8 }, () => new Float32Array(8));
    this.lift = null;
    this.pitch = this.roll = 0;
  }
  setRoot(dt) {
    const { position: p, scale } = this.actor;
    const d = this.deck;
    const h = d.room ? 0 : elevation(d.chapter, p.x, p.z);
    const r = scale.x * 14;
    const rise =
      0.25 *
        (d.height(p.x - r, p.z) +
          d.height(p.x + r, p.z) +
          d.height(p.x, p.z - r) +
          d.height(p.x, p.z + r)) -
      h;
    this.lift =
      this.lift == null
        ? rise
        : this.lift + (rise - this.lift) * (1 - Math.exp(-dt * 31));
    p.y += this.lift;
    this.count = 0;
  }
  place(ankle, lift, spin = 0, paw = false) {
    const m = this.actor,
      p = m.position,
      scale = m.scale.x;
    const a = m.rotation.y + spin,
      co = cos(a),
      sn = sin(a),
      d = this.deck;
    const x = p.x + scale * (co * ankle.x + sn * ankle.z);
    const z = p.z + scale * (co * ankle.z - sn * ankle.x);
    const w = 4.6 * scale,
      F = (paw ? 3 : 12) * scale,
      B = (paw ? 3 : 6) * scale;
    const toe = d.height(x + sn * F, z + co * F),
      heel = d.height(x - sn * B, z - co * B);
    const left = d.height(x - co * w, z + sn * w),
      right = d.height(x + co * w, z - sn * w);
    const mid = d.height(x, z);
    const centre = (mid * 2 + left + right + heel + toe) / 6;
    const floor = centre + 0.24 * (max(mid, left, right, toe, heel) - centre);
    this.pitch = clamp((heel - toe) / (F + B), -0.265, 0.265);
    this.roll = clamp((right - left) / (2 * w), -0.179, 0.179);
    const dy = clamp((floor - p.y) / scale, -16, 16);
    ankle.y += dy;
    const sample = this.samples[this.count++];
    sample[0] = x;
    sample[1] = floor;
    sample[2] = z;
    sample[3] = sn;
    sample[4] = co;
    sample[5] = this.pitch;
    sample[6] = this.roll;
    sample[7] = max(0, lift);
  }
}
