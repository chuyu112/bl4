import { TAU, clamp, random, K } from "./geometry.js";
export class Painter {
  constructor(ctx, art) {
    this.g = ctx;
    this.art = art;
    this.dots = new Map();
    this.shadows = new Map();
  }
  glow(x, y, r, c, a = 1, k = 1) {
    const g = this.g;
    if (r <= 0 || a <= 0) return;
    if (!this.dots.has(c)) {
      let s = document.createElement("canvas");
      s.width = s.height = 144;
      let p = s.getContext("2d"),
        grad = p.createRadialGradient(72, 72, 0, 72, 72, 72);
      for (let [q, h] of [
        [0, "ff"],
        [0.15, "96"],
        [0.5, "31"],
        [1, "00"],
      ])
        grad.addColorStop(q, c + h);
      p.fillStyle = grad;
      p.fillRect(0, 0, 144, 144);
      this.dots.set(c, s);
    }
    const alpha = g.globalAlpha;
    g.globalAlpha *= clamp(a, 0, 1);
    g.drawImage(this.dots.get(c), x - r, y - r * k, 2 * r, 2 * r * k);
    g.globalAlpha = alpha;
  }
  tile(key, idx, x, y, w, h = w, n = 4, m = 4, alpha = 1, angle = 0) {
    const g = this.g,
      img = this.art[key];
    if (!img || alpha <= 0 || w <= 0 || h <= 0) return;
    const sx = img.width / n,
      sy = img.height / m,
      dx = (idx % n) * sx,
      dy = Math.floor(idx / n) * sy;
    g.save();
    g.globalAlpha *= Math.min(alpha, 1);
    if (angle) {
      g.translate(x, y);
      g.rotate(angle);
      x = y = 0;
    }
    g.drawImage(
      img,
      dx + 1,
      dy + 1,
      sx - 2,
      sy - 2,
      x - w * 0.5,
      y - h * 0.5,
      w,
      h,
    );
    g.restore();
  }
  path(points, color, w = 1, fill = false) {
    const g = this.g;
    g.beginPath();
    for (let i = 0; i < points.length; i += 2)
      g.lineTo(points[i], points[i + 1]);
    if (fill) {
      g.fillStyle = color;
      g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
    }
  }
  ellipse(x, y, r, c, w = 1, fill = "", k = K, start = 0, end = TAU) {
    const g = this.g;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, r), Math.max(0.01, r * k), 0, start, end);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (w) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
  }
  label(s, x, y, c, size = 17, weight = 700) {
    let g = this.g;
    g.save();
    g.font = weight + " " + size + 'px "Songti SC","STSong",serif';
    g.textAlign = "center";
    g.lineWidth = 3.4;
    g.lineJoin = "round";
    g.strokeStyle = "#100907dd";
    g.strokeText(s, x, y);
    g.fillStyle = c;
    g.fillText(s, x, y);
    g.restore();
  }
  atlas(x, y, i, r, u, alpha = 1, rot = 0) {
    const index = Math.floor(Math.min(7, Math.max(0, u * 8))),
      d = r * 2.05;
    this.tile("fx", i * 8 + index, x, y, d, d, 8, 4, alpha, rot);
  }
  seal(x, y, index, r, t, alpha = 1) {
    let g = this.g;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.translate(x, y);
    g.scale(1, K);
    this.tile("wisps", 8 + index, 0, 0, r * 2.2, r * 2.2, 4, 4, alpha, t);
    g.restore();
  }
  shadow(key, frame, cols, rows, face, w, h) {
    const g = this.g,
      keyID = key + "-" + frame;
    if (!this.shadows.has(keyID)) {
      let canvas = document.createElement("canvas");
      canvas.width = canvas.height = 100;
      let ctx = canvas.getContext("2d"),
        img = this.art[key],
        sw = img.width / cols,
        sh = img.height / rows;
      ctx.drawImage(
        img,
        (frame % cols) * sw,
        Math.floor(frame / cols) * sh,
        sw,
        sh,
        0,
        0,
        100,
        100,
      );
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = "#0b0607";
      ctx.fillRect(0, 0, 100, 100);
      this.shadows.set(keyID, canvas);
    }
    g.save();
    g.transform(face, 0, -0.53, 0.42, 0, 0);
    g.globalAlpha *= 0.49;
    g.drawImage(this.shadows.get(keyID), -w / 2, -h, w, h);
    g.restore();
  }
  drawWarning(w, t) {
    const g = this.g,
      k = 1 - w.t / w.delay;
    g.save();
    g.translate(w.x, w.y);
    g.scale(1, K);
    const big = w.kind !== "bite" && w.kind !== "melee";
    const rim = big ? "#ff7a4c" : "#ff6744",
      heat = big ? "#ff3e205e" : "#e62c1952";
    const shape = (progress, stroke, fill, width) => {
      g.beginPath();
      if (w.shape === "line") {
        g.save();
        g.rotate(w.a);
        g.rect(0, -w.width, w.r * progress, w.width * 2);
        g.restore();
      } else if (w.shape === "fan") {
        g.moveTo(0, 0);
        g.arc(0, 0, w.r * progress, w.a - w.arc / 2, w.a + w.arc / 2);
        g.closePath();
      } else {
        let inside = w.inside || 0;
        g.arc(0, 0, inside + (w.r - inside) * progress, 0, TAU);
        if (inside) {
          g.moveTo(inside, 0);
          g.arc(0, 0, inside, 0, TAU, true);
        }
      }
      if (fill) {
        g.fillStyle = fill;
        g.fill("evenodd");
      }
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke();
    };
    shape(1, "#260609b0", "#5e000768", big ? 6 : 3);
    shape(1, rim, "#ce14172d", big ? 2.7 : 1.6);
    shape(
      clamp(k, 0, 1),
      k > 0.73 ? "#ffe4b0" : "#ffac71",
      heat,
      k > 0.7 ? 3 : 1.2,
    );
    if (big && w.shape === "line") {
      g.rotate(w.a);
      for (let x = 12 + ((t * 115) % 65); x < w.r - 8; x += 65)
        this.path([x - 13, -12, x, 0, x - 13, 12], "#ffa772aa", 2.5);
    }
    if (big && w.shape === "circle") {
      g.rotate(-t * 0.65);
      let r = w.r;
      for (let i = 0; i < 16; i++) {
        g.rotate(TAU / 16);
        this.path(
          [-6, r + 2, 0, r - 11, 6, r + 2],
          i % 4 === 0 ? "#ffd59a" : "#ffa686a0",
          1.6,
        );
      }
    }
    g.restore();
  }
  lightning(x, y, toX, toY, c, seed) {
    let rng = random(seed),
      n = 18,
      a = [x, y],
      dx = toX - x,
      dy = toY - y,
      d = Math.hypot(dx, dy);
    for (let j = 1; j < n; j++) {
      const u = j / n,
        e = (rng() - 0.5) * Math.min(60, d / 6) * Math.sin(Math.PI * u);
      a.push(
        x + u * dx + (e * dy) / (d || 1) + (rng() - 0.5) * 9,
        y + u * dy - (e * dx) / (d || 1) + (rng() - 0.5) * 9,
      );
    }
    a.push(toX, toY);
    this.path(a, c + "26", 18);
    this.path(a, c + "54", 8);
    this.path(a, c, 3.3);
    this.path(a, "#fff7ef", 1.85);
    for (let i = 4; i < a.length - 4; i += 8) {
      let X = a[i],
        Y = a[i + 1],
        br = [X, Y];
      for (let j = 0; j < 6; j++) {
        X += (dx / n) * 0.48 + (dy / n) * 0.47 + (rng() - 0.5) * 27;
        Y += (dy / n) * 0.48 - (dx / n) * 0.47 + (rng() - 0.5) * 27;
        br.push(X, Y);
      }
      this.path(br, c + "b0", 1.36);
      this.glow(a[i], a[i + 1], 43, c, 0.35);
    }
    this.glow(toX, toY, 51, c);
  }
  slash(f, u) {
    const g = this.g,
      { x, y, r, c, ang, span } = f;
    g.translate(x, y - 44);
    g.scale(1, 0.7);
    g.rotate(ang);
    if (f.rev) g.scale(1, -1);
    const pts = [],
      out = [];
    for (let j = 0; j <= 38; j++) {
      let a = (j / 38 - 0.5) * span + (u - 0.5) * 1.78,
        R = r * (0.83 + 0.17 * Math.sin((j / 38) * Math.PI));
      out.push(Math.cos(a) * R, Math.sin(a) * R);
      R *= 1 - 0.24 * Math.sin((j / 38) * Math.PI);
      pts.unshift(Math.cos(a) * R, Math.sin(a) * R);
    }
    this.path(out.concat(pts), c + "80", 1, true);
    this.path(out, c + "87", 9);
    this.path(out, c, 3);
    this.path(out, "#fffcde", 1.65);
    if (f.blade === 2 || f.blade === 0)
      this.atlas(0, 0, 2, r * 1.07, u, 0.99, 0.27);
  }
  effect(f, b) {
    const g = this.g,
      { x, y, c, r, type } = f,
      k = clamp(f.t / f.d, 0, 1),
      u = 1 - k,
      t = u * f.d;
    g.save();
    g.globalAlpha *= Math.min(1, 3 * k);
    switch (type) {
      case "spark": {
        let X = x + f.vx * t,
          Y = y + t * (f.vy + 228 * t);
        this.glow(X, Y, f.size * 4, c, 0.73);
        this.path(
          [X, Y, X - f.vx * 0.022, Y - (f.vy + 405 * t) * 0.022],
          c,
          f.size,
        );
        break;
      }
      case "click":
        this.ellipse(x, y, 12 + 19 * k, c, 2);
        this.ellipse(x, y, 3, c, 1, c);
        break;
      case "death":
      case "trail":
        g.globalAlpha *= k * (type === "death" ? 0.73 : 0.37);
        this.actor(
          b,
          {
            ...f.unit,
            x: x + (type === "death" ? u * f.unit.face * -23 : 0),
            y: y + (type === "death" ? u * 14 : 0),
          },
          true,
        );
        break;
      case "wave": {
        let R = r * (1 - k ** 3);
        this.ellipse(x, y, R, c, k * 5 + 0.4, c + "0a");
        this.ellipse(x, y, R * 0.94, "#fff2cc99", k * 2);
        this.glow(x, y, r, c, k * 0.35, K);
        break;
      }
      case "bolt":
        this.lightning(x, y, f.tx, f.ty, c, f.seed + Math.floor(t * 41));
        break;
      case "meteor": {
        let X = x + 292 * k,
          Y = y - 665 * k;
        this.tile("wisps", 4, X + 50, Y - 112, 388, 260, 4, 4, 0.92, 1.986);
        this.glow(X, Y, 76, c, 0.68);
        this.seal(x, y, 0, 94, -u, 0.8);
        break;
      }
      case "spikes": {
        for (let i = 0; i < 12; i++) {
          let a = (i * TAU) / 12,
            X = x + Math.cos(a) * r,
            Y = y + Math.sin(a) * r * K;
          this.tile(
            "props",
            9,
            X,
            Y - 36,
            94,
            104 * Math.sin(u * Math.PI) ** 0.4,
            4,
            4,
            0.75,
            a * 0.08,
          );
        }
        break;
      }
      case "scar":
        g.globalCompositeOperation = "lighter";
        this.tile("wisps", 12 + f.index, x, y, r * 2, r * 1.46, 4, 4, k * 0.91);
        break;
      case "chant":
        this.seal(x, y, f.index, r * (0.7 + u * 0.64), u, 1);
        break;
      case "atlas":
        g.globalCompositeOperation = "screen";
        g.globalAlpha *= 0.79;
        this.atlas(x, y - 32, f.index, r, u, 1, f.index === 2 ? f.rot : 0);
        break;
      case "slash":
        this.slash(f, u);
        break;
      case "cleave":
        g.translate(x, y);
        g.scale(1, K);
        g.rotate(f.a);
        for (let v = 0; v < 1; v += 0.2)
          this.atlas(
            (v + 0.11) * r,
            0,
            b.l === 1 ? 1 : 0,
            f.width * 1.25,
            u,
            0.8,
          );
        this.path([0, 0, r, 0], c + "55", f.width * 1.2 * k);
        this.path([0, 0, r, 0], "#ffddb0", 3);
        break;
      case "level":
      case "ready": {
        const R = type === "level" ? 152 : 65;
        this.glow(x, y - 52, R, c, k * 0.47, 1.6);
        for (let i = 0; i < 16; i++) {
          const X = x + Math.sin(i * 4.38 + u) * R * 0.45,
            Y = y - u * R * (0.5 + (i % 5) * 0.5);
          this.path([X, Y, X, Y - 55 * k], c + "9f", 1.5);
        }
        this.seal(x, y, 2, R * 0.78, u * 2, 0.92);
        break;
      }
      case "wreck":
        for (let i = 0; i < 8; i++) {
          let X = x + Math.cos(i) * 105 * u,
            Y = y + 50 * u * Math.sin(i) - Math.sin(u * Math.PI) * 72;
          this.path([X, Y, X + 9, Y - 8, X + 13, Y + 2], "#a66638", 0, true);
        }
        break;
    }
    g.restore();
  }
  drawShot(s, b) {
    let g = this.g;
    let x = s.x,
      y = s.y - 39,
      a = Math.atan2(Math.sin(s.t) * K, Math.cos(s.t));
    let index = ["soul", "shard", "frost", "ice", "light", "arrow"].includes(
      s.kind,
    )
      ? { soul: 7, shard: 5, frost: 5, ice: 5, light: 6, arrow: 6 }[s.kind]
      : 4;
    this.glow(x, y, 35, s.c, 0.69);
    if (s.kind === "blade") {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      this.path([-50, -3, 14, 0, -50, 3, -23, 0], "#ffe3db", 0, true);
      this.path([-52, -4, 10, 0], "#ff5350", 1.5);
      g.restore();
      return;
    }
    let d = s.enemy ? 88 : s.kind === "soul" ? 143 : 118;
    this.tile(
      "wisps",
      index,
      x - Math.cos(a) * d * 0.34,
      y - Math.sin(a) * d * 0.34,
      d,
      d * 0.85,
      4,
      4,
      1,
      a,
    );
    if (s.enemy) this.ellipse(s.x, s.y, 16, "#ff4120ad", 1.4, "#ff001044");
  }
}
