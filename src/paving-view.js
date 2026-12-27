import * as T from "three";

// Cull paving in world space, before any vertices reach the GPU. Keep an
// independent, immutable triangle list for WalkSurface, so turning the camera
// never changes the physical ground. Rebuild one draw only at tile crossings.
export class PavingView {
  constructor(geo) {
    const p = geo.attributes.position.array,
      src = geo.index.array,
      regions = new Map();
    const size = 384;
    for (let j = 0; j < src.length; j += 3) {
      const a = 3 * src[j],
        b = 3 * src[j + 1],
        c = 3 * src[j + 2];
      const key =
        Math.floor((p[a] + p[b] + p[c]) / (3 * size)) +
        1024 * Math.floor((p[a + 2] + p[b + 2] + p[c + 2]) / (3 * size));
      let box = regions.get(key);
      if (!box)
        regions.set(
          key,
          (box = {
            ids: [],
            x0: Infinity,
            y0: Infinity,
            z0: Infinity,
            x1: -Infinity,
            y1: -Infinity,
            z1: -Infinity,
          }),
        );
      for (let i = 0; i < 3; i++) {
        const u = src[j + i],
          k = u * 3;
        box.ids.push(u);
        box.x0 = Math.min(box.x0, p[k]);
        box.x1 = Math.max(box.x1, p[k]);
        box.y0 = Math.min(box.y0, p[k + 1]);
        box.y1 = Math.max(box.y1, p[k + 1]);
        box.z0 = Math.min(box.z0, p[k + 2]);
        box.z1 = Math.max(box.z1, p[k + 2]);
      }
    }
    this.cells = Array.from(regions.values(), (r) => ({
      x: (r.x1 + r.x0) * 0.5,
      y: (r.y1 + r.y0) * 0.5,
      z: (r.z1 + r.z0) * 0.5,
      w: (r.x1 - r.x0) * 0.5,
      h: (r.y1 - r.y0) * 0.5,
      d: (r.z1 - r.z0) * 0.5,
      indices: new src.constructor(r.ids),
      visible: null,
    }));
    this.geo = geo;
    geo.setIndex(
      new T.BufferAttribute(src.slice(), 1).setUsage(T.DynamicDrawUsage),
    );
  }
  update({ cenX, cenZ, h, flat, sn, co, rise, zoom }, pad = 0) {
    const W = (724 + pad) / zoom + 10,
      H = 454 / zoom + 10,
      ac = Math.abs(co),
      as = Math.abs(sn);
    let dirty = false;
    for (const c of this.cells) {
      const x = c.x - cenX,
        z = c.z - cenZ,
        y = c.y - h;
      const active =
        Math.abs(x * co - z * sn) <= W + c.w * ac + c.d * as &&
        Math.abs((x * sn + z * co) * rise - y * flat) <=
          H + (c.w * as + c.d * ac) * rise + c.h * flat;
      if (c.visible !== active) {
        dirty = true;
        c.visible = active;
      }
    }
    if (!dirty) return;
    const out = this.geo.index;
    let count = 0;
    for (const c of this.cells)
      if (c.visible) {
        out.array.set(c.indices, count);
        count += c.indices.length;
      }
    this.geo.setDrawRange(0, count);
    out.clearUpdateRanges();
    if (count) out.addUpdateRange(0, count);
    out.needsUpdate = true;
  }
}
