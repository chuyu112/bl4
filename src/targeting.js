import { ink } from "./sigil-ink.js";
import { ang, at, clamp, dist, TAU, K, pt } from "./geometry.js";

// The familiar quick casts and the optional manual targeting mode deliberately
// share exactly the same enemy acquisition, line-of-sight and range rules.
export function aimFor(b, pointer) {
  const p = b.p,
    nearest = b.near(p, 825, true)[0];
  const target = pointer ? b.near(pointer, 149)[0] : nearest;
  const aim = target || pointer || at(p, 340, p.a),
    a = ang(p, aim);
  let spot = b.nav.snap(at(p, Math.min(611, dist(p, aim)), a));
  if (!b.nav.clear(p, spot)) spot = b.nav.waypoint(p, spot);
  const focus =
    target && dist(target, p) < 815 && b.nav.clear(p, target)
      ? target
      : nearest;
  return { nearest, target, a, spot, focus };
}

// Return floor marks in world units so the preview works at every zoom level.
// Distances use the floor plane, which is foreshortened along the depth axis.
export function markers(b, i, pointer) {
  const p = b.p,
    { a, spot, focus } = aimFor(b, pointer);
  const rune = b.run.runes[i],
    A = rune === 1,
    B = rune === 2;
  const marks = [];
  const circle = (o, r, inside = 0) =>
    marks.push({ kind: "circle", x: o.x, y: o.y, r, inside });
  const fan = (arc, r = 550) =>
    marks.push({ kind: "fan", x: p.x, y: p.y, a, arc, r });
  const line = (r, w, d = a) => {
    let dest = pt(p.x, p.y);
    b.nav.move(dest, r, d, false);
    marks.push({
      kind: "line",
      x: p.x,
      y: p.y,
      a: d,
      r: dist(p, dest),
      w,
      to: dest,
    });
  };
  const lock = (o = focus || spot) =>
    marks.push({ kind: "target", x: o.x, y: o.y, r: o.r || 24 });
  if (i === 5) {
    line(178, 26);
    return marks;
  }
  if (i === 6) {
    circle(p, 94);
    return marks;
  }
  switch (b.h * 5 + i) {
    case 0:
      fan(A ? TAU : 3.65, A ? 182 : 140);
      break;
    case 1:
      circle(p, B ? 300 : 190);
      break;
    case 2:
      line(319, 83);
      break;
    case 3:
      circle(p, A ? 207 : 119);
      break;
    case 4:
      circle(spot, 151);
      lock(spot);
      break;
    case 5:
      if (A) fan(0.127);
      else line(760, 16);
      break;
    case 6:
      fan(1.22);
      break;
    case 7:
      circle(p, 261);
      if (A) circle(spot, 194);
      break;
    case 8:
      circle(p, 205);
      break;
    case 9:
      circle(spot, B ? 310 : 230);
      lock(spot);
      break;
    case 10:
      fan(3.12, 121);
      break;
    case 11:
      fan(1.14);
      break;
    case 12:
      line(clamp(dist(p, spot) + 71, 185, 423), 83);
      break;
    case 13:
      circle(p, 211);
      break;
    case 14:
      circle(p, 777);
      lock(b.near(p, 777, true)[0] || p);
      break;
    case 15:
    case 16:
      lock();
      if (i === 1) circle(focus || spot, 334);
      break;
    case 17:
      circle(p, b.mastery[1] ? 260 : A ? 242 : 119);
      break;
    case 18:
      circle(spot, B ? 268 : 179);
      lock(spot);
      break;
    case 19:
      lock(b.near(p, 892, true)[0] || spot);
      circle(p, 892);
      break;
    case 20:
      if (B) fan(0.49);
      else line(690, 24);
      break;
    case 21:
      circle(spot, 226);
      lock(spot);
      break;
    case 22:
      circle(p, 77);
      break;
    case 23:
      circle(p, A ? 602 : 376);
      break;
    case 24:
      circle(p, 234, B ? 0 : 95);
      break;
  }
  return marks;
}

export function canAim(b, i) {
  return (
    b.p.cd[i] < 0.26 &&
    (i !== 4 || b.p.charge >= b.stat.energy) &&
    (i !== 6 || !!(b.p.pots && b.p.hp < b.p.max))
  );
}
export function drawTargeting(painter, b, onlyLocks = false) {
  const plan = b.aim;
  if (!plan) return;
  const { i, pointer } = plan,
    g = painter.g;
  const available = canAim(b, i);
  const c = available ? "#91ffde" : "#d6b99e";
  g.save();
  for (let m of markers(b, i, pointer)) {
    if (m.kind !== "target") {
      if (!onlyLocks) ink(painter, m, b.t, b.h, available);
      continue;
    }
    g.save();
    g.translate(m.x, m.y);
    g.scale(1, K);
    g.rotate(b.t * -1.34);
    g.globalCompositeOperation = "lighter";
    const r = m.r + 10;
    for (let j = 0; j < 4; j++) {
      g.rotate(Math.PI / 2);
      painter.glow(r, 0, 18, c, 0.7);
      painter.path([r + 10, -6, r, 0, r + 11, 8], c, 2);
      for (let n = 1; n < 10; n++) {
        const a = n * 0.09;
        painter.glow(r * Math.cos(a), r * Math.sin(a), 5, c, 0.68 - 0.063 * n);
      }
    }
    g.restore();
  }
  g.restore();
}
