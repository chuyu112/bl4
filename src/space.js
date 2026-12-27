import { K, clamp, pt } from "./geometry.js";
// The combat simulation stores depth in 0.78 units. All scene vertices use true distance.
export function elevation(l, x, z) {
  const w = 0.0025 * x,
    q = 0.0021 * z;
  return (
    Math.sin(w + q * 0.8) * 25 +
    Math.sin(q * 2.35) * 16 +
    Math.cos(w * 1.75 - q) * 11 +
    [54, 89, 39, 59, 83][l] * Math.cos(q * 0.8 + w * 0.4)
  );
}
export const levelAt = (b, x, y) => (b.room ? 0 : elevation(b.l, x, y / K));
export function lens(b, values = {}, spin = 0, tilt = 0, magnify = 1) {
  let pitch = clamp(
    (b.vault ? Math.asin(K) : b.arena ? 0.8 : 0.81) + tilt,
    0.38,
    1.31,
  );
  let sn = Math.sin(spin),
    co = Math.cos(spin),
    rise = Math.sin(pitch),
    flat = Math.cos(pitch);
  // Widen the default field of view, retaining the full inspection range.
  const close = clamp((magnify - 1.12) / 1.37, 0, 1);
  const broaden =
    (b.arena ? 0.825 : 0.8) +
    (b.arena ? 0.175 : 0.2) * close * close * (3 - 2 * close);
  let zoom =
    (values.zoom || 1.05) *
    magnify *
    broaden *
    (b.arena ? 0.92 : b.vault ? 1 : 0.81);
  let x = b.view.x,
    z = b.view.y / K,
    shift = 39;
  if (b.vault) {
    x = 900;
    z = 562.5 / K;
    zoom = 0.8 * magnify * broaden;
    shift = 0;
    if (magnify > 1) {
      let f = clamp((magnify - 1) * 1.5, 0, 1);
      x += (b.p.x - x) * f;
      z += (b.p.y / K - z) * f;
    }
  } else if (b.arena && b.boss) {
    const a = b.p,
      e = b.boss;
    const dx = a.x - e.x,
      dz = (a.y - e.y) / K;
    let spanX = Math.abs(dx * co - dz * sn) + 245,
      spanY = Math.abs(dx * sn + dz * co) * rise + 214 * flat + 120;
    zoom = Math.min(
      zoom,
      Math.max(0.55, Math.min(1320 / spanX, 663 / spanY)) *
        Math.max(1, magnify * 0.65),
    );
    x = (a.x + e.x) * 0.5;
    z = ((a.y + e.y) * 0.5) / K;
    // Keep the boss's brow below the health plate at sword distance.
    // The camera still converges on the player for deliberate close-ups.
    const reserve = [119, 130, 125, 143, 151][b.l] ?? 123;
    const level = clamp((magnify - 1) / 0.58, 0, 1);
    shift = Math.min(217, (76 + level * (reserve - 76)) * flat * zoom);
  }
  // At high magnification the eye line should follow the hero. At the normal
  // combat distance keep the arena centred between both combatants.
  const followHero =
    b.arena && b.boss
      ? clamp((magnify - 1.92) / 0.73, 0, 1)
      : clamp((magnify - 1.48) / 0.85, 0, 1);
  if (followHero > 0) {
    x += (b.p.x - x) * followHero;
    z += (b.p.y / K - z) * followHero;
    zoom = Math.min(zoom, 3.05 / flat);
    const framed = clamp(zoom * flat * 188 - 373, 60, 209);
    shift += (framed - shift) * followHero;
  }
  const h = levelAt(b, x, z * K);
  const shake = values.shake === false ? 0 : b.shake || 0;
  // Keep impacts below the alternating-frame frequency of a 60 Hz
  // display. Motion stays bounded even when several hits coincide.
  const X =
      720 + (0.62 * Math.sin(b.t * 63) + 0.18 * Math.cos(b.t * 42)) * shake,
    Y =
      450 +
      shift +
      (0.6 * Math.cos(b.t * 79) + 0.13 * Math.sin(b.t * 33)) * shake;
  const cenX = x + ((720 - X) / zoom) * co + ((450 - Y) / zoom / rise) * sn,
    cenZ = z - ((720 - X) / zoom) * sn + ((450 - Y) / zoom / rise) * co;
  const ax = zoom * co,
    bx = zoom * rise * sn,
    ay = (-zoom * sn) / K,
    by = (zoom * rise * co) / K;
  const project = (x, y, height = 0) => {
    const dx = x - cenX,
      dy = y - cenZ * K;
    return pt(
      720 + dx * ax + dy * ay,
      450 + dx * bx + dy * by + (h - levelAt(b, x, y) - height) * zoom * flat,
    );
  };
  const unproject = (sx, sy, height = 0) => {
    let a = (sx - 720) / zoom,
      c = (sy - 450) / zoom,
      x,
      y;
    // Bisect the viewing ray against the same displaced surface as the bridge mesh.
    let lo = b.room ? 0 : -170,
      hi = b.room ? 0 : 170;
    for (let i = 0; i < (b.room ? 1 : 21); i++) {
      const r = (lo + hi) * 0.5,
        d = (c + (r - h + height) * flat) / rise;
      x = cenX + a * co + d * sn;
      y = (cenZ - a * sn + d * co) * K;
      if (levelAt(b, x, y) > r) lo = r;
      else hi = r;
    }
    return pt(x, y);
  };
  function apply(ctx, obj, offset = 0) {
    const dx = 720 - ax * cenX - ay * cenZ * K,
      dy = 450 - bx * cenX - by * cenZ * K;
    ctx.transform(
      ax,
      bx,
      ay,
      by,
      dx,
      dy + (h - levelAt(b, obj.x, obj.y) - offset) * zoom * flat,
    );
  }
  return {
    b,
    project,
    unproject,
    apply,
    spin,
    zoom,
    flat,
    rise,
    co,
    sn,
    h,
    cenX,
    cenZ,
    pitch,
  };
}
