// All coordinates are right-handed. A person faces +Z at rest. One model is a
// single indexed mesh. Separate bone palettes let crowds share its geometry.
import * as T from "three";
export const { sin, cos, PI, abs, max, min, sqrt } = Math,
  TAU = PI * 2;
export const v = (...a) => new T.Vector3(...a);
export function tone(c, k) {
  return (
    (Math.min(255, (c >> 16) * k) << 16) |
    (Math.min(255, ((c >> 8) & 255) * k) << 8) |
    Math.min(255, (c & 255) * k)
  );
}
export class Foundry {
  constructor(lod = 1) {
    this.p = [];
    this.uv = [];
    this.ink = [];
    this.f = [];
    this.j = [];
    this.w = [];
    this.bones = [];
    this.which = 0;
    this.lod = lod;
    this.m = [1, 0, 0, 0, 0, 1];
  }
  get size() {
    return this.p.length / 3;
  }
  bone(name, x, y, z, parent) {
    let i = this.bones.length;
    this.bones.push({ name, x, y, z, parent });
    this.which = i;
    return i;
  }
  use(i) {
    this.which = i;
  }
  at(x, y, z, angle, s, fn) {
    const old = this.m,
      [a, b, c, d, e, f] = old,
      A = cos(angle) * s,
      B = sin(angle) * s;
    this.m = [
      a * A - b * B,
      a * B + b * A,
      c + a * x + b * z,
      d + f * y,
      e - b * x + a * z,
      f * s,
    ];
    fn();
    this.m = old;
  }
  point(x, y, z, color, surf, u = 0, v = 0, ao = 1) {
    const [a, b, c, d, e, f] = this.m;
    this.p.push(c + a * x + b * z, d + y * f, e - b * x + a * z);
    this.ink.push(
      (((color >> 16) & 255) * ao) / 255,
      (((color >> 8) & 255) * ao) / 255,
      ((color & 255) * ao) / 255,
      surf,
    );
    this.uv.push(u, v);
    if (this.bones.length) {
      this.j.push(this.which, 0, 0, 0);
      this.w.push(1, 0, 0, 0);
    }
  }
  blend(j, t) {
    const i = this.w.length - 4;
    this.w[i] = 1 - t;
    this.w[i + 1] = t;
    this.j[i + 1] = j;
  }
  // Quads use U cross V as the outward normal.
  quad(a, b, c, d, color, mat = 0, u = 1, w = 1) {
    let i = this.size;
    this.point(...a, color, mat, 0, 0);
    this.point(...b, color, mat, u, 0);
    this.point(...c, color, mat, u, w);
    this.point(...d, color, mat, 0, w);
    this.f.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  grid(nx, ny, fn) {
    let i = this.size;
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) {
        const a = i + y * (nx + 1) + x;
        fn(x / nx, y / ny, x, y);
        if (x < nx && y < ny)
          this.f.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
      }
  }
  // Sweep the cross-section through elliptical stations [height,xRadius,zRadius,xOffset,zOffset].
  shell(x, z, rows, c, m = 0, n = 12, ripple = 0) {
    n = max(4, Math.round(n * this.lod));
    this.grid(n, rows.length - 1, (u, t, j, i) => {
      const [y, w, d = w, a = 0, b = 0, ao = 1] = rows[i],
        ang = u * TAU,
        h = 1 + ripple * cos(8 * ang);
      this.point(
        x + a + w * h * sin(ang),
        y,
        z + b + d * h * cos(ang),
        c,
        m,
        u,
        t,
        ao,
      );
    });
  }
  oval(x, y, z, w, h, d, c, m = 0, n = 12, l = 8) {
    n = max(5, Math.round(n * this.lod));
    l = max(4, Math.round(l * this.lod));
    this.grid(n, l, (u, t) => {
      let a = u * TAU,
        b = (t - 0.5) * PI,
        r = cos(b);
      this.point(
        x + w * sin(a) * r,
        y + h * sin(b),
        z + d * cos(a) * r,
        c,
        m,
        u,
        t,
        0.84 + 0.16 * t,
      );
    });
  }
  // Section normal is parallel transported to avoid rotations along a horn or arch.
  path(nodes, c, m = 0, n = 8) {
    n = max(3, Math.round(this.lod * n));
    let prev = null;
    const axes = nodes.map((a, i) => {
      const p = nodes[max(0, i - 1)],
        q = nodes[min(i + 1, nodes.length - 1)];
      const y = v(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
      const x = y
        .clone()
        .cross(prev || (abs(y.z) < 0.88 ? v(0, 0, 1) : v(1, 0, 0)));
      if (x.lengthSq() < 0.001)
        x.crossVectors(y, abs(y.y) < 0.9 ? v(0, 1, 0) : v(1, 0, 0));
      x.normalize();
      prev = x.clone().cross(y).normalize();
      return [x, prev];
    });
    this.grid(n, nodes.length - 1, (u, t, j, i) => {
      let [x, y, z, r, d = r] = nodes[i],
        [X, Z] = axes[i],
        a = sin(u * TAU) * r,
        b = cos(u * TAU) * d;
      this.point(
        x + X.x * a + Z.x * b,
        y + X.y * a + Z.y * b,
        z + X.z * a + Z.z * b,
        c,
        m,
        u,
        t,
        0.85 + 0.15 * t,
      );
    });
  }
  rod(a, b, r, q, c, m = 0, n = 8, cap = true) {
    const pts = [
      [...a, r],
      [...b, q],
    ];
    if (cap && r) pts.unshift([...a, 0]);
    if (cap && q) pts.push([...b, 0]);
    this.path(pts, c, m, n);
  }
  line(nodes, r, c, m = 1, n = 6) {
    this.path(
      nodes.map((a) => [...a, r]),
      c,
      m,
      n,
    );
  }
  ring(x, y, z, r, t, c, m = 1, n = 28, vertical = false) {
    let p = [];
    for (let i = 0; i <= n; i++) {
      let s = (TAU * i) / n;
      p.push([
        x + r * sin(s),
        y + (vertical ? r * cos(s) : 0),
        z + (vertical ? 0 : r * cos(s)),
        t,
      ]);
    }
    this.path(p, c, m, 6);
  }
  box(x, y, z, w, h, d, c, m = 0, bev = 0) {
    const W = w / 2,
      H = h / 2,
      D = d / 2,
      s = min(bev, W * 0.8, H * 0.8, D * 0.8);
    const X = x - W,
      Y = y - H,
      Z = z - D,
      R = x + W,
      T = y + H,
      F = z + D;
    if (!s) {
      this.quad([X, Y, F], [R, Y, F], [R, T, F], [X, T, F], c, m);
      this.quad([R, Y, Z], [X, Y, Z], [X, T, Z], [R, T, Z], c, m);
      this.quad([X, Y, Z], [X, Y, F], [X, T, F], [X, T, Z], c, m);
      this.quad([R, Y, F], [R, Y, Z], [R, T, Z], [R, T, F], c, m);
    } else {
      const near = [
        [X + s, Y, F - s],
        [R - s, Y, F - s],
        [R - s, Y, Z + s],
        [X + s, Y, Z + s],
      ];
      const far = [
        [X, Y + s, F],
        [R, Y + s, F],
        [R, Y + s, Z],
        [X, Y + s, Z],
      ];
      for (let i = 0; i < 4; i++) {
        let j = (i + 1) % 4,
          top = ([x, y, z]) => [x, T - (y - Y), z];
        this.quad(near[i], near[j], far[j], far[i], tone(c, 0.75), m);
        this.quad(far[i], far[j], top(far[j]), top(far[i]), c, m);
        this.quad(
          top(far[i]),
          top(far[j]),
          top(near[j]),
          top(near[i]),
          tone(c, 1.16),
          m,
        );
      }
    }
    this.quad(
      [X + s, T, F - s],
      [R - s, T, F - s],
      [R - s, T, Z + s],
      [X + s, T, Z + s],
      c,
      m,
    );
    this.quad(
      [X + s, Y, Z + s],
      [R - s, Y, Z + s],
      [R - s, Y, F - s],
      [X + s, Y, F - s],
      c,
      m,
    );
  }
  finish() {
    const g = new T.BufferGeometry();
    const add = (k, a, n, Type = T.Float32BufferAttribute) =>
      g.setAttribute(k, new Type(a, n));
    add("position", this.p, 3);
    add("uv", this.uv, 2);
    add("ink", this.ink, 4);
    if (this.bones.length) {
      add("skinIndex", this.j, 4, T.Uint16BufferAttribute);
      add("skinWeight", this.w, 4);
    }
    g.setIndex(this.f);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.userData.rig = this.bones;
    return g;
  }
}
export function puppet(geometry, material) {
  const obj = new T.SkinnedMesh(geometry, material),
    joints = {},
    bones = [],
    list = geometry.userData.rig;
  list.forEach(({ name, x, y, z, parent }) => {
    const b = new T.Bone();
    b.name = name;
    const a = list[parent];
    b.position.set(x - (a?.x || 0), y - (a?.y || 0), z - (a?.z || 0));
    b.userData.rest = b.position.clone();
    (bones[parent] || obj).add(b);
    bones.push(b);
    joints[name] = b;
  });
  obj.bind(new T.Skeleton(bones));
  obj.frustumCulled = false;
  obj.userData.pose = joints;
  return obj;
}
