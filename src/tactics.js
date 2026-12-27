import { dist, ang, clamp } from "./geometry.js";
// Shared by the combat timer and the archer's string release.
export const projectileDelay = 0.39;
export const archeryDuration = 0.51;
export function inWarning(w, p) {
  const d = dist(w, p),
    theta = ang(w, p) - w.a;
  if (w.shape === "line")
    return (
      d * Math.cos(theta) >= -12 &&
      d * Math.cos(theta) <= w.r &&
      Math.abs(d * Math.sin(theta)) <= w.width
    );
  if (w.shape === "fan")
    return d < w.r && Math.cos(theta) >= Math.cos(w.arc / 2);
  return d < w.r && d >= (w.inside || 0);
}
// Keep the HUD in sync with damage geometry, phase gates and control effects.
const phases = [0.55],
  finalPhases = [0.55, 0.24];
export const phaseWard = 1.16,
  staggerTime = 2.4;
export const thresholds = (chapter) => (chapter === 4 ? finalPhases : phases);
export const phaseAt = (chapter, fraction) =>
  thresholds(chapter).reduce((i, gate) => i + Number(fraction < gate), 1);
export function interrupted(w) {
  const u = w.source;
  return !!(u && (u.hp <= 0 || u.stagger || (u.freeze && !u.boss)));
}
export function immediateThreat(b) {
  if (b.ending || b.dying || b.result || !b.warn.length) return null;
  const p = b.p,
    protectedFor = Math.max(p.shield || 0, p.inv || 0);
  let first = null;
  for (const w of b.warn) {
    if (
      w.t <= 0 ||
      w.t > 1.5 ||
      w.t + 1 / 60 < protectedFor ||
      (first && first.t <= w.t) ||
      interrupted(w)
    )
      continue;
    if (inWarning(w, p)) first = w;
  }
  return first;
}
// A pair of enclosing arcs at the feet tracks the *earliest* dangerous impact,
// even if the ground art is obscured by the player's own spell.
export function threatMarker(painter, b) {
  const w = immediateThreat(b);
  if (!w) return;
  const g = painter.g,
    player = b.p,
    progress = clamp(1 - w.t / Math.min(w.delay, 1.5), 0, 1);
  const small = w.kind === "bite" || w.kind === "melee";
  const r = (small ? 49 : 57) + 9 * (1 - progress);
  const color = w.t <= 0.24 ? "#fff5bb" : "#ff8656";
  g.save();
  g.translate(player.x, player.y - 2);
  g.scale(1, 0.6);
  for (let i = 0; i < 2; i++) {
    if (i) g.rotate(Math.PI);
    const length = 0.28 + 1.12 * progress;
    for (const [ink, width] of [
      ["#260304dc", 9],
      ["#ff2515", 5.8],
      [color, 2.35],
    ]) {
      g.beginPath();
      g.arc(0, 0, r, -length, length);
      g.lineWidth = width;
      g.strokeStyle = ink;
      g.stroke();
    }
    const x = r + 6;
    const mark = [x + 10, -9, x, 0, x + 10, 9];
    painter.path(mark, "#260304e0", 7);
    painter.path(mark, color, 3);
  }
  g.restore();
}
// Delay only the trailing strip. The red foreground is always exact.
export function bossMeters(b) {
  const e = b.boss,
    life = clamp(e.hp / e.max, 0, 1);
  const meter = (b.bossMeter ??= { life, trail: life, last: b.t, hold: 0 });
  if (life > meter.life) meter.trail = Math.max(meter.trail, life);
  if (life < meter.life && meter.trail === meter.life) meter.hold = b.t + 0.31;
  if (b.t > meter.hold)
    meter.trail = Math.max(
      life,
      meter.trail - 0.31 * Math.max(0, b.t - Math.max(meter.last, meter.hold)),
    );
  meter.life = life;
  meter.last = b.t;
  const timely =
    e.stagger > 0
      ? e.stagger / staggerTime
      : e.inv > 0
        ? e.inv / phaseWard
        : (e.poise || 0) / 100;
  return { life, trail: meter.trail, progress: clamp(timely, 0, 1) };
}
