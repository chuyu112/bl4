// Projected world. One unit across the floor appears as 0.78 units on the depth axis.
export const K = 0.78,
  TAU = Math.PI * 2,
  S = 6,
  W = 1200 * S,
  H = 800 * S;
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x)),
  lerp = (a, b, f) => a + (b - a) * f;
export const pt = (x, y) => ({ x, y }),
  from = ([x, y]) => pt(x * S, y * S);
export const dist2 = (a, b) => (b.x - a.x) ** 2 + ((b.y - a.y) / K) ** 2,
  dist = (a, b) => Math.sqrt(dist2(a, b));
export const ang = (a, b) => Math.atan2((b.y - a.y) / K, b.x - a.x);
export const at = (p, r, t) =>
  pt(p.x + Math.cos(t) * r, p.y + Math.sin(t) * r * K);
export const chance = (min, max) => min + Math.random() * (max - min);
export function random(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
export function copyPos(o, a) {
  o.x = a.x;
  o.y = a.y;
  return o;
}
export function tick(o, dt, ...keys) {
  for (const k of keys) if (o[k] > 0) o[k] = Math.max(0, o[k] - dt);
}
export function inside(x, y, path) {
  let flag = false;
  for (let i = 0, j = path.length - 2; i < path.length; j = i, i += 2) {
    const ax = path[i],
      ay = path[i + 1],
      bx = path[j],
      by = path[j + 1];
    if (ay > y != by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      flag = !flag;
  }
  return flag;
}
export function segment(x, y, X, Y, U, V) {
  const a = U - X,
    b = V - Y,
    t = clamp(((x - X) * a + (y - Y) * b) / (a * a + b * b || 1), 0, 1);
  return (x - X - a * t) ** 2 + (y - Y - b * t) ** 2;
}
export function along(x, y, road) {
  for (let i = 3; i < road.length; i += 2)
    if (
      segment(x, y, road[i - 2], road[i - 1], road[i], road[i + 1]) <=
      road[0] ** 2
    )
      return true;
  return false;
}
const N = 240,
  M = 160;
export class Terrain {
  constructor(cfg, arena = false) {
    this.arena = arena;
    const pitch = arena ? 3.4 : S;
    this.cell = 5 * pitch;
    this.w = arena ? 1800 : W;
    this.h = arena ? 1125 : H;
    const mask = (this.mask = new Uint8Array(N * M));
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) {
        let x = i * 5 + 2.5,
          y = j * 5 + 2.5;
        if (arena) {
          mask[j * N + i] = +(
            x * pitch > 146 &&
            x * pitch < 1654 &&
            y * pitch >= 214 &&
            y * pitch <= 932
          );
          continue;
        }
        if (
          (cfg.floors.some((p) => inside(x, y, p)) ||
            cfg.road.some((p) => along(x, y, p))) &&
          !cfg.holes?.some((p) => inside(x, y, p))
        )
          mask[j * N + i] = 1;
      }
    this.field = new Int32Array(N * M);
    this.q = new Int32Array(N * M);
  }
  idx({ x, y }) {
    return Math.floor(y / this.cell) * N + Math.floor(x / this.cell);
  }
  center(k) {
    return pt(
      ((k % N) + 0.5) * this.cell,
      (Math.floor(k / N) + 0.5) * this.cell,
    );
  }
  ok(x, y) {
    return (
      x >= 0 &&
      x < this.w &&
      y >= 0 &&
      y < this.h &&
      this.mask[Math.floor(y / this.cell) * N + Math.floor(x / this.cell)] === 1
    );
  }
  snap(a) {
    if (this.ok(a.x, a.y)) return pt(a.x, a.y);
    let x = clamp(Math.floor(a.x / this.cell), 0, N - 1),
      y = clamp(Math.floor(a.y / this.cell), 0, M - 1),
      best,
      dd = Infinity;
    for (let r = 0; r <= N; r++) {
      for (let j = Math.max(0, y - r); j <= Math.min(M - 1, y + r); j++)
        for (let i = Math.max(0, x - r); i <= Math.min(N - 1, x + r); i++) {
          if (r && Math.abs(j - y) !== r && Math.abs(i - x) !== r) continue;
          if (!this.mask[j * N + i]) continue;
          let d = (i - x) ** 2 + (j - y) ** 2;
          if (d < dd) {
            dd = d;
            best = this.center(j * N + i);
          }
        }
      if (best && dd <= (r + 1) ** 2) return best;
    }
    throw new Error("Map has no reachable floor");
  }
  clear(a, b) {
    if (this.arena) return true;
    let dx = b.x - a.x,
      dy = b.y - a.y,
      n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (this.cell * 0.56));
    for (let i = 1; i < n; i++)
      if (!this.ok(a.x + (dx * i) / n, a.y + (dy * i) / n)) return false;
    return true;
  }
  // Traverse every touched cell on a planned path. A regularly spaced ray
  // can miss the small wedge where a diagonal clips a blocked corner.
  walkable(a, b) {
    if (!this.ok(a.x, a.y) || !this.ok(b.x, b.y)) return false;
    if (this.arena) return true;
    let i = Math.floor(a.x / this.cell),
      j = Math.floor(a.y / this.cell);
    const endI = Math.floor(b.x / this.cell),
      endJ = Math.floor(b.y / this.cell);
    const dx = b.x - a.x,
      dy = b.y - a.y,
      sx = Math.sign(dx),
      sy = Math.sign(dy);
    const stepX = dx ? this.cell / Math.abs(dx) : Infinity,
      stepY = dy ? this.cell / Math.abs(dy) : Infinity;
    let nextX = dx ? ((i + (sx > 0 ? 1 : 0)) * this.cell - a.x) / dx : Infinity;
    let nextY = dy ? ((j + (sy > 0 ? 1 : 0)) * this.cell - a.y) / dy : Infinity;
    while (i !== endI || j !== endJ) {
      if (i === endI || (j !== endJ && nextY < nextX - 1e-10)) {
        j += sy;
        nextY += stepY;
      } else if (j === endJ || nextX < nextY - 1e-10) {
        i += sx;
        nextX += stepX;
      } else {
        if (!this.mask[j * N + i + sx] || !this.mask[(j + sy) * N + i])
          return false;
        i += sx;
        j += sy;
        nextX += stepX;
        nextY += stepY;
      }
      if (!this.mask[j * N + i]) return false;
    }
    return true;
  }
  // Spend the entire step, including its remainder past a bend. Heading for
  // the next segment before reaching the corner can leave the actor trapped.
  followRoute(u, route, budget) {
    while (route.length && budget > 1e-7) {
      const target = route[0],
        length = dist(u, target);
      if (length <= budget) {
        copyPos(u, target);
        budget -= length;
        route.shift();
      } else {
        const t = budget / length;
        u.x += (target.x - u.x) * t;
        u.y += (target.y - u.y) * t;
        return;
      }
    }
  }
  move(u, r, t, slide = true) {
    const n = Math.max(1, Math.ceil(Math.abs(r) / (this.cell * 0.6))),
      dx = (r * Math.cos(t)) / n,
      dy = (K * r * Math.sin(t)) / n;
    for (let i = 0; i < n; i++) {
      let x = u.x + dx,
        y = u.y + dy;
      if (this.ok(x, y)) {
        u.x = x;
        u.y = y;
      } else if (slide && this.ok(x, u.y) && Math.abs(dx) > 0.01) u.x = x;
      else if (slide && this.ok(u.x, y) && Math.abs(dy) > 0.01) u.y = y;
      else return false;
    }
    return true;
  }
  // Shared reverse flood map. The lead target changes once per grid cell, not once per pursuer.
  flow(target) {
    const origin = this.idx(target);
    if (origin === this.cached) return;
    this.cached = origin;
    let q = this.q,
      f = this.field,
      m = this.mask;
    f.fill(-1);
    f[origin] = 0;
    q[0] = origin;
    let end = 1;
    for (let k = 0; k < end; k++) {
      const u = q[k],
        d = f[u] + 1;
      for (let v of [u + N, u - N, u + 1, u - 1])
        if (m[v] && f[v] < 0) {
          f[v] = d;
          q[end++] = v;
        }
    }
  }
  waypoint(a, b, route = false) {
    if (this.arena || (route ? this.walkable(a, b) : this.clear(a, b)))
      return b;
    this.flow(b);
    let u = this.idx(a),
      f = this.field,
      last = a;
    for (let k = 0; k < 28 && f[u] > 0; k++) {
      let next = u,
        goal = Infinity;
      for (let v of [u + 1, u - 1, u + N, u - N])
        if (f[v] === f[u] - 1) {
          const value = dist2(this.center(v), b);
          if (value < goal) {
            next = v;
            goal = value;
          }
        }
      if (next === u) break;
      const pos = this.center(next);
      if (!(route ? this.walkable(a, pos) : this.clear(a, pos))) break;
      last = pos;
      u = next;
    }
    return last;
  }
  path(start, target) {
    let b = this.snap(target),
      a = this.snap(start);
    if (this.walkable(a, b)) return [b];
    this.flow(b);
    if (this.field[this.idx(a)] < 0) return [];
    const path = [];
    for (let k = 0; k < 220; k++) {
      const next = this.waypoint(a, b, true);
      if (next === a) break;
      path.push(next);
      if (next === b) return path;
      a = next;
    }
    return [];
  }
}

export function rescaleStage(s) {
  if (!s || s.pitch === S) return s;
  const mul = S / 3.4;
  // A stage can be imported while the hero is fighting in a separate boss room.
  // Only the saved overworld coordinates use this scale.
  for (const a of new Set([
    s.position,
    s.respawn,
    ...(s.drops || []),
    ...(s.orbs || []),
    ...(s.wounds || []),
  ])) {
    if (a) {
      a.x = clamp(a.x * mul, 0, W);
      a.y = clamp(a.y * mul, 0, H);
    }
  }
  s.pitch = S;
  return s;
}
