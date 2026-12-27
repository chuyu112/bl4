import { random, from } from "./geometry.js";
const repeat = (v, n) => ((v % n) + n) % n;

// A soft, irregular texture for drifting mist. Build once, then let the
// camera pass through two layers travelling at different speeds.
function makeMist() {
  const tex = document.createElement("canvas");
  tex.width = 510;
  tex.height = 200;
  const g = tex.getContext("2d"),
    rng = random(542);
  for (let n = 0; n < 127; n++) {
    let x = 103 + rng() * 302,
      y = 66 + Math.sin(x * 0.031) * 20 + rng() * 63;
    const h = g.createRadialGradient(x, y, 0, x, y, 44 + rng() * 46);
    h.addColorStop(0, "#edf9ff24");
    h.addColorStop(0.49, "#c8dbef0f");
    h.addColorStop(1, "#cfe0e600");
    g.fillStyle = h;
    g.fillRect(0, 0, 510, 200);
  }
  return tex;
}
function beam(g, x, y, h, width, a) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = a;
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "#fff5cb00");
  shade.addColorStop(0.31, "#ffd497df");
  shade.addColorStop(0.56, "#ffdbb2be");
  shade.addColorStop(1, "#ffd8a600");
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(width * 0.39, 0);
  g.lineTo(width - h * 0.48, h);
  g.lineTo(-h * 0.48, h);
  g.closePath();
  g.fill();
  g.restore();
}
export function floorAtmosphere(p, b, visible) {
  const { g } = p,
    t = b.t;
  g.save();
  g.globalCompositeOperation = "lighter";
  if (!b.room && b.l === 0) {
    // Fine ash lifted off the braziers.
    for (let xy of b.cfg.lights) {
      const a = from(xy);
      if (!visible(a)) continue;
      for (let i = 0; i < 8; i++) {
        const v = repeat(t * (0.36 + 0.056 * i) + i * 0.618 + a.x, 1);
        const x =
          a.x + Math.sin(i * 9 + a.x + v * 6) * (5 + v * 15) + v * v * 47;
        p.glow(
          x,
          a.y - 12 - 122 * v,
          2.6 + i * 0.53,
          "#ff9d50",
          0.93 * Math.sin(v * Math.PI),
        );
      }
    }
  }
  if (!b.room && b.l === 2) {
    for (let xy of b.cfg.wisps) {
      const o = from(xy);
      if (!visible(o)) continue;
      for (let i = 0; i < 4; i++) {
        const u = t * 1.58 + o.x + i * 1.571;
        const x = o.x + Math.sin(u) * 43,
          y = o.y + Math.cos(u) * 18 - 36 + Math.sin(u * 2.1) * 11;
        p.glow(x, y, 14, "#44ffd6", 0.57);
        p.glow(x, y, 4, "#bcffd4", 0.85);
      }
    }
  }
  if (b.l === 3) {
    const shafts = b.room
      ? [
          [600, 0],
          [1420, 0],
        ]
      : [
          [245, 582],
          [1151, 441],
          [2198, 653],
          [2919, 732],
          [3678, 564],
          [1874, 1740],
          [2540, 1467],
        ];
    for (let [x, y] of shafts) {
      const L = b.room ? 810 : 1125;
      const alpha = 0.09 + 0.03 * Math.sin(t * 0.52 + x);
      for (const [off, w, k] of [
        [0, 165, 1],
        [87, 21, 1.33],
        [118, 36, 0.86],
        [-44, 73, 0.68],
      ]) {
        beam(g, x + off + 11 * Math.sin(t * 0.33 + x), y, L, w, alpha * k);
      }
    }
  }
  if (!b.room && b.l === 4) {
    // Light under the stone lips of the lava vents.
    for (let xy of [
      [318, 717],
      [882, 717],
      [487, 596],
      [716, 597],
      [387, 207],
      [798, 215],
      [598, 90],
      [1068, 545],
      [138, 557],
    ]) {
      const a = from(xy);
      if (!visible(a)) continue;
      p.glow(
        a.x,
        a.y,
        317,
        "#ff4d0a",
        0.23 + 0.067 * Math.sin(a.x + t * 2.46),
        0.76,
      );
      for (let i = 0; i < 11; i++) {
        let u = repeat(t * (0.45 + i * 0.02) + i * 0.618, 1);
        let X = a.x + 83 * Math.sin(i * 137 + a.y + u * 0.93),
          Y = a.y - u * 256;
        p.glow(X, Y, 5 + i, "#ff661d", Math.sin(u * Math.PI) * 0.74);
        p.glow(X, Y, 3, "#fff4a0", Math.sin(u * Math.PI));
      }
    }
  }
  g.restore();
}
export function foreground(p, b, cam) {
  const { g } = p,
    t = b.t;
  if (!p.mist) p.mist = makeMist();
  const a = [0.036, 0.076, 0.094, 0.023, 0.035][b.l] * (b.room ? 0.53 : 1);
  g.save();
  g.globalCompositeOperation = "screen";
  for (let i = 0; i < 8; i++) {
    const [x, y, k, r] = p.specks[i + 45],
      z = 0.24 + k * 0.54,
      w = 700 + 487 * k;
    g.globalAlpha = a * (0.77 + 0.31 * Math.sin(r + t * 0.43));
    let X = repeat(x * 2 - cam.x * z + t * (19 + z * 37), 2960) - w;
    let Y =
      repeat(y * 1.51 - cam.y * z * 0.67 + Math.cos(t * 0.48 + r) * 18, 1350) -
      332;
    g.drawImage(p.mist, X, Y, w, w * (0.26 + k * 0.074));
  }
  g.restore();
}
