import { reveal } from "./visibility.js";
import { Renderer } from "./render.js";
import { K, TAU, dist, clamp, pt, ang, at } from "./geometry.js";
import { apparition } from "./avatar.js";
import { drawDrop, drawCaptions } from "./captions.js";
import { drawTargeting } from "./targeting.js";
import { threatMarker } from "./tactics.js";
import { Realm } from "./realm.js";
import { modelScale, modelId } from "./armory.js";
import { levelAt } from "./space.js";
const tint = (n) => "#" + n.toString(16).padStart(6, "0");
const height = (u) =>
  u.ob ? 145 : 165 * modelScale(modelId(u)) * (u.elite ? 1.2 : 1);
const nodeH = {
  gate: 212,
  trial: 155,
  lore: 88,
  camp: 81,
  smith: 86,
  box: 62,
  shrine: 163,
};
export class Stage extends Renderer {
  constructor(ctx, art, canvas) {
    super(ctx, art);
    try {
      this.realm = new Realm(canvas, art);
    } catch (e) {
      console.warn("WebGL 2 unavailable", e.message);
      canvas.hidden = true;
    }
  }
  prepareLightTextures() {
    // Additive atlases used to be composited directly on an opaque ground image.
    // Convert emitted intensity to coverage once, before compositing over WebGL.
    for (const key of ["wisps", "fx", "avatars", "equipment"]) {
      const source = this.art[key],
        atlas = document.createElement("canvas");
      atlas.width = source.width;
      atlas.height = source.height;
      const ctx = atlas.getContext("2d");
      ctx.drawImage(source, 0, 0);
      const rgba = ctx.getImageData(0, 0, atlas.width, atlas.height),
        b = rgba.data;
      for (let i = 0; i < b.length; i += 4) {
        const peak = Math.max(b[i], b[i + 1], b[i + 2]);
        if (peak < 13) {
          b[i + 3] = 0;
          continue;
        }
        const a = Math.min(1, peak / 255),
          fade = clamp((peak - 12) / 25, 0, 1);
        b[i + 3] = b[i + 3] * a * fade;
        b[i] /= a;
        b[i + 1] /= a;
        b[i + 2] /= a;
      }
      ctx.putImageData(rgba, 0, 0);
      this.art[key] = atlas;
    }
  }
  label(s, x, y, ...args) {
    if (!this.flatLabels) return super.label(s, x, y, ...args);
    const g = this.g,
      p = g.getTransform().transformPoint({ x, y }),
      scale = g.canvas.height / 900;
    g.save();
    g.setTransform(scale, 0, 0, scale, 0, 0);
    super.label(s, p.x / scale, p.y / scale, ...args);
    g.restore();
  }
  select(b, s, unit = true) {
    if (!this.realm || this.realm.b !== b) return null;
    const lens = this.realm.view,
      { project, zoom } = lens;
    let best = null,
      cost = Infinity;
    for (let n of unit ? b.en : b.nodes) {
      if (n.done || n.used || n.hp <= 0) continue;
      const a = project(n.x, n.y),
        e = project(n.x, n.y, unit ? height(n) : nodeH[n.kind] || 118);
      let x = Math.abs(s.x - a.x) / zoom;
      if (
        x > (unit ? n.r + 16 : 51) ||
        s.y < e.y - 12 * zoom ||
        s.y > a.y + 18 * zoom
      )
        continue;
      let d = x + Math.abs(s.y - (e.y + a.y) * 0.5) * 0.38;
      if (d < cost) {
        cost = d;
        best = n;
      }
    }
    return best;
  }
  draw(b, config) {
    if (!this.realm) {
      return super.draw(b, config);
    }
    const r = this.realm,
      view = r.draw(b, config),
      { project, zoom, flat } = view,
      g = this.g,
      p = b.p;
    g.clearRect(-80, 0, 1600, 900);
    const onPlane = (a, callback, h = 0, alpha = 1) => {
      g.save();
      view.apply(g, a, h);
      g.globalAlpha = alpha;
      callback();
      g.restore();
    };
    const sprite = (a, callback, h = 0, scale = zoom) => {
      let pos = project(a.x, a.y, h);
      g.save();
      g.translate(pos.x, pos.y);
      g.scale(scale, scale);
      g.translate(-a.x, -a.y);
      callback();
      g.restore();
    };
    const visible = (q) => q.x > -113 && q.x < 1553 && q.y >= -40 && q.y < 1180;
    // A contact shadow at the feet anchors actors to sloped terrain even with a low sun.
    for (let [u, m] of r.models) {
      if (u.kind != null && u.t > 0) continue;
      const a = project(u.x, u.y);
      if (!visible(a)) continue;
      const s = m.scale.x,
        sz = zoom * s;
      this.glow(a.x, a.y, sz * 49, "#0e0608", 0.41, view.rise * 0.76);
      if (u.elite)
        onPlane(u, () => this.seal(u.x, u.y, 0, 44 * s, b.t * 0.73, 0.56));
    }
    const brow = project(p.x, p.y, 149),
      boot = project(p.x, p.y);
    let litPlayer = false;
    for (const [x, h, z, c, power, s] of r.lamps) {
      let a = project(x, z * K, h - levelAt(b, x, z * K));
      if (!visible(a)) continue;
      let u = zoom * s,
        w = 0.85 + 0.13 * sinTime(b.t * 12 + x),
        color = tint(c);
      if (
        Math.abs(a.x - brow.x) < 124 * u + 38 * zoom &&
        a.y + 102 * u > brow.y &&
        a.y - 162 * u < boot.y
      )
        litPlayer = true;
      g.save();
      g.globalCompositeOperation = "lighter";
      this.glow(a.x, a.y - u * 27, 128 * u * w, color, 0.65);
      this.glow(a.x, a.y - u * 14, 80 * u * w, color, 0.61, 0.88);
      this.tile(
        "wisps",
        Math.floor(((b.t * 13 + x) % 4) + 4) % 4,
        a.x,
        a.y - 36 * u,
        87 * u,
        125 * u,
        4,
        4,
        0.86,
      );
      for (let i = 0; i < 7; i++) {
        let f = (((b.t * 1.26 + i * 0.618 + x) % 1) + 1) % 1;
        this.glow(
          a.x + Math.sin(i * 3 + x + f * 4) * u * 23,
          a.y - u * (13 + 128 * f),
          u * (1 - f) * 5.2,
          color,
          0.9,
        );
      }
      g.restore();
    }
    // The illustration layer supplies magical decals, never the solid actors or map.
    const decal = Object.create(b);
    Object.assign(decal, {
      decals: [],
      zones: [],
      trail: [],
      loot: [],
      nodes: [],
      tracks: [],
    });
    for (let kind of ["zones", "tracks", "decals", "loot", "nodes"]) {
      for (let a of b[kind]) {
        if (kind === "nodes" && a.kind !== "goal") continue;
        decal[kind] = [a];
        onPlane(a, () => this.ground(decal), 0, 0.84);
      }
      decal[kind] = [];
    }
    if (b.trail.length) {
      let last = p;
      for (let dest of b.trail) {
        let d = dist(last, dest);
        for (let j = (b.t * 49) % 30; j < d; j += 30) {
          let q = at(last, j, ang(last, dest)),
            a = project(q.x, q.y, 3);
          this.glow(a.x, a.y, 6 * zoom, "#ffd483", 0.88);
        }
        last = dest;
      }
      onPlane(last, () => this.ellipse(last.x, last.y, 17, "#ffdf9a", 1.3));
    }
    if (b.vault) {
      this.flatLabels = true;
      onPlane(p, () => this.vaultFloor(b));
      this.flatLabels = false;
    }
    for (let n of b.nodes) {
      if (n.done || (n.owner && !n.owner.ob) || (n.used && n.kind !== "smith"))
        continue;
      if (
        n.kind !== "goal" &&
        n.kind !== "gate" &&
        n.kind !== "box" &&
        dist(n, p) > 416
      )
        continue;
      let h = nodeH[n.kind] || [132, 168, 126, 190, 212][b.l];
      const a = project(n.x, n.y, h + 5);
      if (!visible(a)) continue;
      let message =
        n.kind === "smith"
          ? "守夜铁匠"
          : n.kind === "gate" && !b.bossReady
            ? "封印未解除"
            : n.title;
      if (n.kind === "goal" && b.l === 2 && n.count > 0)
        message =
          (dist(n, p) < 147 ? "守护中 · " : "返回金环 · 还需 ") +
          (6 - n.count).toFixed(1) +
          " 秒";
      if (n.owner) continue;
      // Raise captions that would cover the adventurer when orbiting.
      if (
        Math.abs(a.x - brow.x) < message.length * 9 + 31 * zoom &&
        a.y < boot.y + 12 &&
        a.y > brow.y - 25
      )
        a.y = brow.y - 25;
      this.label(
        message,
        a.x,
        a.y - 15,
        n.kind === "trial" ? "#ff9577" : "#ffdfaa",
        17,
      );
      this.path(
        [a.x - 5, a.y - 10, a.x, a.y - 3, a.x + 5, a.y - 10],
        "#ffe69e",
        2,
        true,
      );
    }
    for (let w of b.warn) this.warning(w, b, view);
    if (b.aim) onPlane(p, () => drawTargeting(this, b));
    for (let f of b.fx) {
      if (f.type === "label" || f.type === "death") continue;
      if (f.type === "trail") {
        const a = project(f.x, f.y, 66);
        this.glow(a.x, a.y, 45 * zoom, f.c, (0.42 * f.t) / f.d, 1.75);
      } else if (f.type === "avatar") {
        const a = project(f.x, f.y),
          q = project(p.x, p.y);
        g.save();
        g.translate(a.x, a.y);
        g.scale(zoom, zoom);
        apparition(
          this,
          { h: b.h, p: { x: (q.x - a.x) / zoom, y: (q.y - a.y) / zoom } },
          { ...f, x: 0, y: 0 },
        );
        g.restore();
      } else if (
        f.type === "bolt" ||
        f.type === "spikes" ||
        f.type === "slash" ||
        f.type === "spark"
      ) {
        continue;
      } else if (f.type === "meteor") {
        onPlane(
          f,
          () => this.seal(f.x, f.y, 0, 94, f.t / f.d - 1, 0.87),
          2,
          0.93,
        );
      } else if (
        ["wave", "scar", "click", "chant", "cleave"].includes(f.type)
      ) {
        onPlane(f, () => this.effect(f, b), 1, f.type === "wave" ? 0.62 : 0.83);
      } else if (f.type === "atlas") {
        // Keep the centre of a close cast readable. This only fades a
        // cosmetic burst. The red attack telegraphs have a separate pass.
        const close = clamp(1 - dist(f, p) / Math.max(100, f.r || 100), 0, 1);
        sprite(f, () => {
          g.globalAlpha *= 0.85 - 0.64 * close;
          this.effect(f, b);
        });
      } else {
        sprite(f, () => this.effect(f, b));
      }
    }
    if (litPlayer || b.fx.length || b.warn.length || b.zones.length || b.aim) {
      if (b.boss && b.boss.hp > 0) reveal(g, r, view, b.boss, 0.52);
      reveal(g, r, view, p, 0.958);
    }
    for (let s of b.shots) {
      let q = project(s.x, s.y);
      if (!visible(q)) continue;
      if (s.enemy) {
        const arrow = s.kind === "arrow";
        const p = project(s.x, s.y, arrow ? 71 : 54);
        this.glow(p.x, p.y, (arrow ? 18 : 27) * zoom, s.c, 0.57);
        this.ellipse(q.x, q.y, 13 * zoom, "#ee46249f", 1.35, "#ed220829");
        continue;
      }
      const point = project(s.x, s.y, 49);
      this.glow(point.x, point.y, 37 * zoom, s.c, 0.77);
    }
    for (let d of b.drops) sprite(d, () => drawDrop(this, b, d));
    for (let e of b.en) {
      if (e.hp <= 0) continue;
      let a = project(e.x, e.y),
        lift = height(e);
      if (!visible(a)) continue;
      if (e.freeze || e.burn || e.lantern || e.control) {
        const c = e.freeze ? "#7fdaff" : e.lantern ? "#ec6bff" : "#ff7836";
        let q = project(e.x, e.y, 55);
        this.glow(q.x, q.y, 66 * zoom, c, 0.58);
      }
      if (!e.boss && (e.active || e.elite || e.hp < e.max || b.hover === e)) {
        const q = project(e.x, e.y, lift + 14);
        this.health({ ...e, x: q.x, y: q.y }, 4, b);
      }
    }
    const a = project(p.x, p.y, 163),
      ch = project(p.x, p.y, 78);
    if (!b.dying) {
      if (config.warnings !== false) onPlane(p, () => threatMarker(this, b));
      if (p.shield > 0) {
        this.ellipse(ch.x, ch.y, 73 * zoom, "#ffe394af", 2, "#ffbd3912", 1.1);
        this.glow(ch.x, ch.y, 83 * zoom, b.c, 0.24);
      }
      let y = a.y + Math.sin(b.t * 3) * 2 - 4;
      const m = [
        a.x - 7,
        y - 4,
        a.x,
        y - 2,
        a.x + 7,
        y - 4,
        a.x,
        y + 5,
        a.x - 7,
        y - 4,
      ];
      this.path(m, "#160d09", 3);
      this.path(m, "#ffedb5", 1, true);
    }
    let vignette = g.createRadialGradient(720, 423, 191, 720, 430, 843);
    vignette.addColorStop(0, "#08071700");
    vignette.addColorStop(0.64, "#03020834");
    vignette.addColorStop(1, "#020105c4");
    g.fillStyle = vignette;
    g.fillRect(-80, 0, 1600, 900);
    if (config.weather !== false)
      this.weather(b, { x: view.cenX, y: view.cenZ });
    if (b.red || p.hp < p.max * 0.23) {
      let a = g.createRadialGradient(720, 430, 311, 720, 430, 816);
      a.addColorStop(0, "#61040700");
      a.addColorStop(1, "#a3180fbb");
      g.globalAlpha =
        clamp(b.red * 2.55, 0, 1) || 0.36 + 0.08 * Math.sin(b.t * 3);
      g.fillStyle = a;
      g.fillRect(-80, 0, 1600, 900);
      g.globalAlpha = 1;
    }
    drawCaptions(this, b, view, config.numbers !== false);
  }
  warning(w, b, view) {
    // Project points along the real slope rather than projecting a flat plane at its origin.
    if (b.room || w.r < 105) {
      this.g.save();
      view.apply(this.g, w);
      this.drawWarning(w, b.t);
      this.g.restore();
      return;
    }
    const k = 1 - w.t / w.delay,
      g = this.g;
    const dot = (r, a, i) => {
      let p = at(w, r, a),
        q = view.project(p.x, p.y);
      if (!i) g.moveTo(q.x, q.y);
      else g.lineTo(q.x, q.y);
    };
    const shape = (q, stroke, fill) => {
      g.beginPath();
      if (w.shape === "line") {
        let n = Math.ceil(w.r / 42),
          a = w.a;
        for (let j = 0; j < 2; j++)
          for (let i = 0; i <= n; i++) {
            let p = at(
              at(w, q * w.r * (j === 0 ? i / n : 1 - i / n), a),
              w.width,
              a + (j === 0 ? 1 : -1) * Math.PI * 0.5,
            );
            let s = view.project(p.x, p.y);
            if (!i && !j) g.moveTo(s.x, s.y);
            else g.lineTo(s.x, s.y);
          }
      } else {
        let r = w.inside || 0,
          f = w.shape === "fan",
          span = f ? w.arc : TAU;
        if (f) dot(0, 0, 0);
        for (let i = 0; i <= 60; i++)
          dot(r + (w.r - r) * q, w.a + span * (i / 60 - 0.5), i || f);
        if (r)
          for (let i = 60; i >= 0; i--) dot(r, span * (i / 60 - 0.5), 60 - i);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill("evenodd");
      g.strokeStyle = stroke;
      g.lineWidth = 2.4;
      g.stroke();
    };
    g.save();
    shape(1, "#ff6136", "#a1111344");
    shape(clamp(k, 0, 1), k > 0.73 ? "#ffebac" : "#ffad70", "#ff391947");
    g.restore();
  }
}
const sinTime = Math.sin;
