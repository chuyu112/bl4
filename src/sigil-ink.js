// When hardware rendering is unavailable a fan of tapered light filaments
// still shows direction and time. Each strand has its own length and curl.
import { TAU, K, random, clamp } from "./geometry.js";
const { min, max, cos, sin } = Math;
export function ink(painter, w, time, hero = null, available = true) {
  const ally = hero !== null;
  const kind = ally ? w.kind : w.shape;
  const arc = kind === "line" ? 0 : kind === "fan" ? w.arc : TAU,
    g = painter.g;
  const ice = ally ? hero === 1 : w.kind === "icewall" || w.kind === "ice";
  const c = ally
    ? available
      ? ["#ffb137", "#65daff", "#ff619b", "#6aabff", "#bf72ff"][hero]
      : "#bba688"
    : ice
      ? "#aee9ff"
      : w.kind === "poison"
        ? "#ecac41"
        : "#ff561d";
  const low = ally ? c : "#c92215";
  const inner = w.inside || 0,
    half = w.width || w.w,
    len = w.r - inner;
  if (len <= 1) return;
  const k = ally ? (time * 0.624) % 1 : clamp(1 - w.t / w.delay, 0, 1);
  const head = k * len + inner;
  const rng = random((w.x * 73 + w.y * 59) | 0);
  const count = clamp(Math.ceil((arc ? arc * w.r : 2 * half) / 11), 14, 128);
  function loc(s, u) {
    if (arc) return [s * cos(arc * u * 0.5), s * sin(arc * u * 0.5)];
    return [s, u * half];
  }
  g.save();
  g.translate(w.x, w.y);
  g.scale(1, K);
  g.rotate(w.a || 0);
  if (!available) g.globalAlpha *= 0.5;
  const grad = arc
    ? g.createRadialGradient(0, 0, inner, 0, 0, w.r)
    : g.createLinearGradient(0, 0, w.r, 0);
  grad.addColorStop(0, low + "45");
  grad.addColorStop(0.73, low + "66");
  grad.addColorStop(1, low + "39");
  g.fillStyle = grad;
  g.beginPath();
  for (let i = 0; i <= count; i++) {
    const u = (2 * i) / count - 1;
    const xy = loc(w.r - rng() * 3, u);
    if (!i) g.moveTo(...xy);
    else g.lineTo(...xy);
  }
  for (let i = count; i >= 0; i--)
    g.lineTo(...loc(arc ? inner : ally ? 0 : -12, (2 * i) / count - 1));
  g.fill("evenodd");
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const u = (2 * (i + 0.5)) / count - 1;
    const a = rng(),
      b = rng(),
      freq = rng(),
      phase = rng();
    const v = (a + time * (0.55 + 0.6 * b)) % 1;
    const fade = sin(v * Math.PI);
    const s =
      i % 3 === 2
        ? inner + v * len
        : clamp(head + 17 * (a - 0.53) - u * u * (arc ? 2 : 13), inner, w.r);
    const [x, y] = loc(s, u);
    const [x2, y2] = loc(
      clamp(s - min(s * 0.4, 6 + freq * 57), inner, w.r),
      u + 0.036 * sin(b * 41 + time * 8),
    );
    const px = x + sin(time * 6 + phase * 32) * 3;
    const py = y - (ice ? 35 : 22) * freq * fade;
    painter.path([x2, y2, x, y, px, py], c + "63", 1 + 3 * fade);
    painter.glow(x, y, 17 + 15 * b, c, 0.46 * fade + 0.17);
    painter.glow(px, py, 4 + 6 * freq, "#ffedcf", 0.89 * fade);
    if (i % 2) {
      const [x3, y3] = loc(w.r - 9 * phase, u);
      painter.glow(x3, y3, 17 + 12 * freq, c, 0.24 + 0.18 * fade);
    }
    if (arc < TAU) {
      const [x4, y4] = loc(
        inner + len * phase,
        (i % 2 ? 1 : -1) * (0.85 + 0.13 * b),
      );
      painter.glow(x4, y4, 15 + 20 * freq, c, 0.24 + 0.33 * fade);
    }
  }
  g.restore();
}
