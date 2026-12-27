import { clamp, lerp } from "./geometry.js";

// An arena needs to frame two moving bodies, including the top of the taller
// character and room below the hero for the shortcut bar. Back off quickly
// after a charge, ease in slowly once the two fighters close the distance.
export function follow(b, dt) {
  const v = b.view,
    p = b.p,
    e = b.boss;
  if (!b.arena || !e) {
    const f = 1 - Math.exp(-dt * 13.5);
    v.x = lerp(v.x, p.x, f);
    v.y = lerp(v.y, p.y, f);
    return;
  }
  const minX = Math.min(p.x - 78, e.x - 130),
    maxX = Math.max(p.x + 78, e.x + 130);
  const minY = Math.min(p.y - 134, e.y - 237),
    maxY = Math.max(p.y + 25, e.y + 24);
  const limit = Math.min(1.23, 1324 / (maxX - minX), 653 / (maxY - minY));
  const f = 1 - Math.exp(-dt * 7);
  if (!v.cap) {
    v.x = (minX + maxX) / 2;
    v.y = (minY + maxY) / 2;
    v.cap = limit;
  }
  v.x = lerp(v.x, (minX + maxX) / 2, f);
  v.y = lerp(v.y, (minY + maxY) / 2, f);
  v.cap = Math.min(
    limit + 0.035,
    lerp(v.cap, limit, 1 - Math.exp(-dt * (limit < v.cap ? 13 : 1.65))),
  );
  v.bounds = { minX, maxX, minY, maxY };
}

export function camera(b, zoom = 1) {
  const v = b.view;
  if (b.vault) return { x: 0, y: 0, zoom: 0.8, w: b.nav.w, h: b.nav.h };
  if (b.arena) zoom = Math.min(zoom, v.cap || 1);
  const w = 1440 / zoom,
    h = 900 / zoom;
  if (b.arena && v.bounds) {
    const { minX, maxX, minY, maxY } = v.bounds;
    const aimX = clamp(
      v.x - w / 2,
      b.nav.w < w ? (b.nav.w - w) / 2 : 0,
      Math.max(0, b.nav.w - w),
    );
    const aimY = clamp(
      v.y - h * 0.48,
      b.nav.h < h ? (b.nav.h - h) / 2 : 0,
      Math.max(0, b.nav.h - h),
    );
    const x = clamp(aimX, maxX - 1400 / zoom, minX - 40 / zoom);
    const y = clamp(aimY, maxY - 764 / zoom, minY - 105 / zoom);
    return { x, y, zoom, w, h };
  }
  return {
    x: clamp(v.x - w * 0.5, 0, b.nav.w - w),
    y: clamp(v.y - h * 0.514, 0, b.nav.h - h),
    zoom,
    w,
    h,
  };
}
