import { clamp } from "./geometry.js";

// Each spirit is a four-pose illustrated animation. Its trajectory, light,
// shock front and particles are evaluated live at the simulation time.
export function apparition(painter, b, f) {
  const g = painter.g,
    h = b.h;
  const u = clamp(1 - f.t / f.d, 0, 1);
  const beat = Math.sin(u * Math.PI);
  const alpha = Math.min(1, u * 6, (1 - u) * 3.7);
  const materialize = 1 - (1 - Math.min(1, u * 2.45)) ** 3;
  const fall = clamp((u - 0.26) * 4, 0, 1) ** 2;
  const p = b.p;
  const follow = h === 2 ? 0 : h === 4 ? 0.64 : 0.22;
  const x = f.x + (p.x - f.x) * follow,
    y = f.y + (p.y - f.y) * follow;
  const dir = f.facing;
  let X = x,
    Y = y - 88 - 98 * materialize;
  let size = [371, 338, 323, 328, 369][h];
  if (h === 0) {
    Y -= u * 62;
  }
  if (h === 1) {
    X -= dir * 39 * beat;
    Y -= beat * 19;
  }
  if (h === 2) {
    X += dir * 118 * u * u;
    Y -= 54 * beat - 53 * u * u;
  }
  if (h === 3) {
    Y += fall * 88 - 59 * materialize;
  }
  if (h === 4) {
    Y -= 46 * beat;
  }
  g.save();
  painter.glow(X, Y, 220, "#100c15", alpha * (h === 1 ? 0.78 : 0.43));
  g.globalCompositeOperation = "lighter";
  painter.glow(x, y - 41, 184, f.c, alpha * 0.19, 0.61);
  painter.glow(X, Y, 208, f.c, alpha * 0.19);
  g.save();
  g.translate(X, Y);
  g.scale(dir, 1);
  // Discrete poses play on the cast, with a short crossfade at each transition.
  const phase = clamp(u * 4.2 - 0.23, 0, 3),
    now = Math.floor(phase);
  const next = clamp((phase - now - 0.48) / 0.52, 0, 1);
  g.globalCompositeOperation = h === 2 ? "lighter" : "screen";

  for (let i = 0; i < 2; i++) {
    const a = (i ? next : 1 - next) * alpha;
    if (a <= 0) continue;
    painter.tile("avatars", h * 4 + now + i, 0, 0, size, size, 4, 5, a);
    if (h === 2)
      painter.tile(
        "avatars",
        h * 4 + now + i,
        0,
        0,
        size,
        size,
        4,
        5,
        a * 0.55,
      );
  }
  g.restore();
  const color = ["#ff862a", "#bcfaff", "#ff263e", "#fff0b0", "#da99ff"][h];
  // The wing and frost particles move separately from the drawings.
  for (let i = 0; i < 27; i++) {
    const turn = i * 2.399 + u * (h === 4 ? 3.8 : 1.35);
    const q = (i * 0.618033 + u) % 1;
    let r = size * (0.16 + 0.47 * q),
      dx = r * Math.cos(turn);
    let ay =
      Y + Math.sin(turn) * r * 0.62 + (-127 * q + 56) * (h === 1 ? -1 : 1);
    if (h === 3) ay += fall * 29;
    let t = alpha * Math.sin(q * Math.PI);
    painter.glow(X + dx, ay, i % 5 === 0 ? 11 : 5, color, t * 0.96);
    if (i % 3 === 0)
      painter.path(
        [X + dx, ay, X + dx - Math.cos(turn) * 9, ay + (h === 1 ? -12 : 12)],
        color +
          Math.round(t * 192)
            .toString(16)
            .padStart(2, "0"),
        1.6,
      );
  }
  if (h === 3 && fall > 0.6) {
    const k = clamp((u - 0.47) / 0.53, 0, 1);
    painter.ellipse(x, y - 2, 35 + 201 * k, "#ffe5b8", 1.5 * (1 - k));
  }
  g.restore();
}
