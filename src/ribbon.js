import { Vector3 } from "three";

const sample = () => [new Vector3(), new Vector3(), new Vector3()];
const limit = 240 ** 2;
// Interpolate in world space between actual poses. A fast cut crosses
// several blade widths per frame. Match the velocity on each side of a
// joint, using timestamps rather than assuming even display refresh.
export class Ribbon {
  constructor() {
    this.left = sample();
    this.right = sample();
    this.a = sample();
    this.b = sample();
  }
  draw(fx, frames, now) {
    for (let i = 1; i < frames.length; i++) {
      const old = frames[i - 1],
        next = frames[i],
        dt = next.t - old.t;
      if (dt <= 0 || dt > 0.142) continue;
      for (let hand = 0; hand < old.samples.length; hand++) {
        const start = old.samples[hand],
          end = next.samples[hand];
        const span = start[2].distanceToSquared(end[2]);
        if (span > limit) continue;
        const steps = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(span) / 22)));
        if (steps > 1) {
          const before = frames[i - 2],
            after = frames[i + 1];
          const l = before?.samples[hand],
            r = after?.samples[hand];
          const hasPrev = l && l[2].distanceToSquared(start[2]) <= limit;
          const hasNext = r && r[2].distanceToSquared(end[2]) <= limit;
          const dl = hasPrev ? dt / (next.t - before.t) : 1;
          const dr = hasNext ? dt / (after.t - old.t) : 1;
          for (let k = 0; k < 3; k++) {
            const maxLength = 1.72 * start[k].distanceTo(end[k]);
            this.left[k]
              .subVectors(end[k], hasPrev ? l[k] : start[k])
              .multiplyScalar(dl)
              .clampLength(0, maxLength);
            this.right[k]
              .subVectors(hasNext ? r[k] : end[k], start[k])
              .multiplyScalar(dr)
              .clampLength(0, maxLength);
          }
        }
        let edge = start,
          fade = (1 - (now - old.t) / 0.142) ** 2;
        for (let n = 1; n <= steps; n++) {
          const t = n / steps;
          const point = n === steps ? end : n % 2 ? this.a : this.b;
          if (point !== end)
            for (let k = 0; k < 3; k++)
              point[k]
                .lerpVectors(start[k], end[k], t * t * (3 - 2 * t))
                .addScaledVector(this.left[k], t * (1 - t) ** 2)
                .addScaledVector(this.right[k], -t * t * (1 - t));
          const shine = (1 - (now - old.t - dt * t) / 0.142) ** 2;
          const [p, q, r] = edge,
            [u, v, w] = point;
          fx.tri(p, q, u, 0, 0.36 * fade, 0);
          fx.tri(u, v, q, 0, 0.36 * shine, 0.36 * fade);
          fx.tri(q, r, v, 0.26 * fade, fade, 0.26 * shine);
          fx.tri(r, v, w, fade, 0.26 * shine, shine);
          fx.ray(r, w, 4, 0.31 * fade, 0.31 * shine);
          edge = point;
          fade = shine;
        }
      }
    }
  }
}
