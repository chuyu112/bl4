import { clamp, TAU } from "./geometry.js";
import { colors } from "./items.js";

// Project from the floor into logical screen pixels before choosing type sizes.
// A zoomed-out boss or a crowded fight must not collapse the readable area.
export const overlaps = (a, b) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w + 5 &&
  Math.abs(a.y - b.y) * 2 < a.h + b.h + 3;
const sides = [0, 1, -1, 2, -2];
export function place(entries, reserved, history) {
  const occupied = reserved.slice(),
    placed = [];
  for (const e of entries) {
    const step = e.item ? 30 : Math.max(23, e.h + 4);
    const stride = e.item ? Math.min(110, e.w * 0.84 + 8) : e.w + 6;
    const anchorX = e.x,
      anchorY = e.y;
    const put = (dx, dy) => {
      e.x = clamp(anchorX + dx, e.w / 2 + 7, 1433 - e.w / 2);
      e.y = clamp(anchorY + dy, e.h / 2 + 8, 887 - e.h / 2);
      if (occupied.some((box) => overlaps(box, e))) return false;
      e.moved = Math.abs(anchorX - e.x) > 8 || Math.abs(anchorY - e.y) > 9;
      history.set(e.owner, { dx, dy });
      occupied.push(e);
      placed.push(e);
      return true;
    };
    const prior = history.get(e.owner);
    if (prior && put(prior.dx, prior.dy)) continue;
    const rows = e.item
      ? [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]
      : [0, -1, 1, -2, 2, -3, 3];
    find: for (const row of rows) {
      for (const col of sides) {
        if (e.item && !row && Math.abs(col) === 2) continue;
        if (put(col * stride, row * step)) break find;
      }
    }
  }
  return placed;
}
export function dropPose(b, d) {
  const boss = b.ending > 0 && d.spoil;
  const x =
    d.x + (boss ? d.spoil * 101 * (1 - Math.max(0, 1 - d.t / 0.54) ** 3) : 0);
  const y = d.y + (boss ? 33 * Math.min(1, d.t / 0.54) : 0);
  const bounce = Math.max(0, 1 - d.t * 1.4) * Math.abs(Math.sin(d.t * 8));
  return { x, y, height: 19 + bounce * 89 };
}
// Keep the icon and its beacon in world space so a pickup still travels
// to the player's feet. Only the name is moved to an unoccupied line.
export function drawDrop(painter, b, d) {
  const { x, y, height } = dropPose(b, d),
    c = colors[d.item.q],
    g = painter.g,
    q = d.item.q,
    rare = q >= 2,
    legend = q === 3;
  const lift = 60 + q * q * 17 + Math.sin(b.t * 3 + d.item.id) * 6;
  g.save();
  painter.glow(x, y, legend ? 89 : 55, c, 0.63, 0.44);
  if (rare) {
    painter.ellipse(x, y, legend ? 34 : 21, c + "c9", 1.65, "", 0.46);
    if (legend) painter.seal(x, y, 2, 58, b.t * 0.67, 0.93);
  }
  g.globalCompositeOperation = "lighter";
  const beam = g.createLinearGradient(0, y, 0, y - lift);
  beam.addColorStop(0, c + "df");
  beam.addColorStop(0.38, c + "67");
  beam.addColorStop(1, c + "00");
  g.fillStyle = beam;
  g.fillRect(x - 1.6, y - lift, 3.2, lift);
  if (rare) {
    g.globalAlpha = legend ? 0.34 : 0.17;
    g.beginPath();
    g.moveTo(x - 9, y);
    g.lineTo(x - 24, y - lift);
    g.lineTo(x + 24, y - lift);
    g.lineTo(x + 9, y);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    for (let j = 0; j < (legend ? 14 : 6); j++) {
      const t = (b.t * 0.57 + j * 0.618 + d.item.id * 0.27) % 1;
      painter.glow(
        x + Math.sin(j * 21 + t * 3.3) * (6 + 10 * t),
        y - t * lift,
        3.9,
        c,
        Math.sin(t * TAU * 0.5),
      );
    }
  }
  g.globalCompositeOperation = "source-over";
  painter.glow(x, y - height, 31, "#100709", 0.96);
  g.globalCompositeOperation = "screen";
  const size = legend ? 50 : rare ? 42 : 35;
  painter.tile(
    "equipment",
    d.item.slot * 6 + d.item.style,
    x,
    y - height,
    size,
    size,
    6,
    6,
  );
  g.restore();
}
function lootStrip(painter, entry) {
  const { x, y, w, h, c, text, tip, legend, moved, size } = entry;
  const g = painter.g;
  if (moved) {
    const start = clamp(tip.x, x - w * 0.41, x + w * 0.41);
    painter.path([start, y, tip.x, tip.y], "#0b0504b8", 3.2);
    painter.path([start, y, tip.x, tip.y], c + "9a", 1.15);
  }
  const L = x - w / 2,
    R = x + w / 2,
    T = y - h / 2,
    D = y + h / 2;
  const bg = g.createLinearGradient(L, 0, R, 0);
  bg.addColorStop(0, "#08040300");
  bg.addColorStop(0.13, legend ? "#421906ee" : "#090706dd");
  bg.addColorStop(0.87, "#090706ea");
  bg.addColorStop(1, "#08040300");
  g.fillStyle = bg;
  g.fillRect(L, T, w, h);
  if (legend) {
    painter.path([L + 14, T, x + 1, T, R - 14, T], c + "8b", 1);
  }
  painter.path([L + 14, D, x, D, R - 14, D], c + "93", 1);
  const X = L + 12;
  painter.path([X - 3.5, y, X, y - 4.5, X + 3.5, y, X, y + 4.5], c, 1, true);
  painter.label(text, x + 4, y + size * 0.35, legend ? "#ffb36b" : c, size);
}
export function drawCaptions(painter, b, cam, showValues = true) {
  const g = painter.g,
    z = cam.zoom,
    px = (x) => (x - cam.x) * z,
    py = (y) => (y - cam.y) * z;
  const items = [],
    hits = [];
  const history = (painter.captionOffsets ??= new WeakMap());
  for (const d of b.drops) {
    if (d.t < 0.08) continue;
    const { x, y, height } = dropPose(b, d);
    const spot = cam.project?.(x, y),
      tx = spot?.x ?? px(x),
      ty = spot ? spot.y - height * z : py(y - height);
    if (tx < 0 || tx > 1440 || ty < 0 || ty > 900) continue;
    const { q, name } = d.item,
      legend = q === 3,
      size = legend ? 18 : 16;
    items.push({
      item: true,
      owner: d,
      x: tx,
      y: ty - 33,
      tip: { x: tx, y: ty - 9 },
      w: size * name.length + 30,
      h: 26,
      size,
      c: colors[q],
      text: name,
      legend,
      opacity: clamp((d.t - 0.08) * 7, 0, 1),
    });
  }
  for (const f of b.fx) {
    if (f.type !== "label") continue;
    if (!showValues && (typeof f.str === "number" || /^[+−]\d/.test(f.str)))
      continue;
    const k = clamp(f.t / f.d, 0, 1),
      u = 1 - k,
      q = cam.project?.(f.x, f.groundY ?? f.y, f.lift || 0),
      x = q?.x ?? px(f.x),
      y = (q?.y ?? py(f.y)) - 44 * u;
    if (x < 0 || x > 1440 || y < -30 || y > 900) continue;
    const size = clamp(
      f.size * (0.98 + 0.13 * Math.sin(Math.min(1, 4 * u) * Math.PI)),
      14,
      30,
    );
    const text = String(f.str);
    const width = [...text].reduce(
      (w, s) => w + (s.charCodeAt(0) > 127 ? 1 : 0.65) * f.size,
      0,
    );
    hits.push({
      owner: f,
      x,
      y,
      w: width * 1.15 + 4,
      h: f.size + 3,
      size,
      text,
      c: f.c,
      opacity: Math.min(1, 3 * k),
    });
  }
  if (!items.length && !hits.length) return;
  const a = cam.project?.(b.p.x, b.p.y);
  const player = {
    x: a?.x ?? px(b.p.x),
    y: (a?.y ?? py(b.p.y)) - 73 * z,
    w: 83 * z,
    h: 135 * z,
  };
  const reserved = [
    player,
    { x: 720, y: 839, w: 830, h: 157 },
    { x: 183, y: 64, w: 366, h: 128 },
  ];
  if (b.room) reserved.push({ x: 720, y: 56, w: 655, h: 113 });
  else reserved.push({ x: 1312, y: 152, w: 254, h: 303 });
  if (!b.room && b.banner > 0 && b.subtitle !== "终 极 技 能")
    reserved.push({ x: 720, y: 199, w: 355, h: 95 });
  const group = place([...items, ...hits], reserved, history);
  g.save();
  for (const entry of group) {
    const { item, text, x, y, c, size, opacity } = entry;
    g.globalAlpha = opacity;
    if (item) lootStrip(painter, entry);
    else painter.label(text, x, y + size * 0.32, c, size);
  }
  g.restore();
}
