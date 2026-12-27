import { floorAtmosphere, foreground } from "./atmosphere.js";
import { threatMarker } from "./tactics.js";
import { apparition } from "./avatar.js";
import { drawTargeting } from "./targeting.js";
import { Painter } from "./draw.js";
import {
  from,
  pt,
  at,
  TAU,
  K,
  S,
  clamp,
  random,
  ang,
  dist,
} from "./geometry.js";
import { drawDrop, drawCaptions } from "./captions.js";
import { camera } from "./camera.js";
import { soulRadius, lampRadius, shouldReturn } from "./vaults.js";
export { camera } from "./camera.js";
const weather = {
  gold: "#ffdf94",
  ash: "#ff6935",
  embers: "#ff952f",
  snow: "#daf6ff",
  mist: "#8dffcd",
};
export class Renderer extends Painter {
  constructor(ctx, art) {
    super(ctx, art);
    this.grain = document.createElement("canvas");
    this.grain.width = this.grain.height = 192;
    let c = this.grain.getContext("2d"),
      img = c.createImageData(192, 192),
      rng = random(633);
    for (let i = 0; i < img.data.length; i += 4) {
      let v = (rng() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    this.noise = ctx.createPattern(this.grain, "repeat");
    this.specks = Array.from({ length: 145 }, () => [
      rng() * 1540,
      rng() * 1020,
      rng(),
      rng() * 7,
    ]);
  }
  actor(b, u, ghost = false) {
    let player = u.hero,
      h = b.h,
      boss = u.boss,
      t = b.t,
      g = this.g,
      face = u.face || 1;
    let size = player
      ? 157
      : boss
        ? [253, 266, 274, 277, 284][b.l]
        : u.elite
          ? 165
          : u.k === 3
            ? 135
            : u.ally
              ? 99
              : [5, 6, 7, 8, 9, 10].includes(u.k)
                ? 131
                : 108;
    let c =
      player || u.ally ? b.c : boss ? b.lc : u.elite ? "#fbbf64" : "#bc2525";
    let x = u.x,
      y = u.y,
      frame = 0,
      key,
      cols;
    let rise = u.moving
      ? Math.abs(Math.sin(u.walk / 27)) * 4
      : Math.sin(t * 3 + 0.01 * x) * 1.8;
    if (u.crystal) {
      this.tile("totems", 2, x, y - 80, 176, 176, 4, 3);
      this.glow(x, y - 62, 108, "#80dbff", 0.3);
      if (!ghost) this.health(u, 170, b);
      return;
    }
    if (u.ob) {
      this.prop(u.prop, x, y, 132, b);
      if (!ghost) this.health(u, 133, b);
      return;
    }
    if (player) {
      key = "hero" + h;
      cols = 4;
      let back = Math.sin(u.a) < -0.38 ? 4 : 0;
      const actions = "action" + h;
      const progress = clamp(1 - u.attack / (u.swingDuration || 0.32), 0, 1);
      frame = back + (u.moving ? [1, 2, 3, 2][Math.floor(u.walk / 23) % 4] : 0);
      if (u.attack > 0) {
        if (u.cast) {
          frame = 11;
          if (back && this.art[actions]) key = actions;
        } else if (back && this.art[actions]) {
          key = actions;
          frame =
            progress < 0.13 ? 0 : progress < 0.24 ? 1 : progress < 0.68 ? 2 : 3;
        } else frame = progress < 0.21 ? 8 : progress < 0.66 ? 9 : 10;
        if (u.hidden > 0) frame = key === actions ? 2 : 9;
      }
      if (u.dash > 0) {
        frame = 3 + back;
        rise = 5;
        if (this.art[actions]) {
          key = actions;
          frame = 4 + clamp(Math.floor((1 - u.dash / u.length) * 4), 0, 3);
        }
      }
      if (u.recoil > 0 && !u.dash && !u.attack && this.art[actions]) {
        key = actions;
        frame = 8;
      }
      if ((b.dying || b.result === "dead") && this.art[actions]) {
        key = actions;
        frame = b.dying > 0.69 ? 8 : b.dying > 0.4 ? 9 : 10;
        rise = 0;
      }
    } else {
      key = boss ? "boss" : u.k >= 5 ? "monsters" : "mob";
      cols = key === "monsters" ? 6 : 5;
      frame =
        (key === "monsters" ? u.k - 5 : u.k) +
        (u.attack > 0
          ? cols * 2
          : u.moving && Math.floor(u.walk / 21) % 2
            ? cols
            : 0);
      if (!boss) {
        const extra = u.k >= 5 ? "fallen" : "horde";
        const stride = Math.floor(u.walk / 21) % 4;
        if (this.art[extra]) {
          if (u.impact > 0 || u.rush > 0) {
            key = extra;
            frame = (u.k >= 5 ? u.k - 5 : u.k) + cols;
          } else if (!u.attack && u.moving && stride === 2) {
            key = extra;
            frame = u.k >= 5 ? u.k - 5 : u.k;
          }
        }
      }
      if (boss && this.art.windup) {
        const smashed = u.impact > 0 || u.rush > 0;
        if (u.stagger > 0 || u.hp <= 0) {
          key = "windup";
          frame = u.k + 10;
          rise -= 7;
        } else if (smashed) {
          key = "windup";
          frame = u.k + 5;
        } else if (u.attack > 0.84) {
          key = "windup";
          frame = u.k;
        }
      }
      if (key === "monsters")
        rise -= size * ([1, 2, 4].includes(u.k - 5) ? 0.145 : 0.066);
    }
    if (
      !player &&
      !boss &&
      !u.ob &&
      !u.ally &&
      u.flash > 0 &&
      u.reaction != null
    ) {
      const impulse = 6 * Math.sin((Math.PI * u.flash) / 0.088);
      x += Math.cos(u.reaction) * impulse;
      y += Math.sin(u.reaction) * impulse * K;
    }
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (!ghost) {
      this.glow(0, -6, size * 0.66, "#0b0307", 0.9, 0.34);
      this.ellipse(0, -1, size * 0.29, "", 0, "#0d050876", 0.34);
      this.shadow(key, frame, cols, 3, face, size, size);
      if (player || boss || u.ally || u.elite) {
        this.glow(0, -4, size * 0.58, c, 0.36, 0.53);
        this.ellipse(
          0,
          -3,
          size * 0.31,
          c + "db",
          player ? 1.7 : 1.15,
          c + "14",
          0.49,
        );
        if (u.elite) this.seal(0, -5, 0, 59, -t * 0.42, 0.5);
      }
      if (u === b.attackTarget || u === b.hover) {
        this.ellipse(0, 0, size * 0.35, "#ffedb5", 2.5, "#ffba661c", 0.5);
      }
    }
    g.save();
    g.scale(face, 1);
    if (player && u.inv > 0 && !b.dying)
      g.globalAlpha *= 0.84 + Math.sin(t * 47) * 0.14;
    if (u.ally) g.globalAlpha *= Math.min(1, u.t) * 0.84;
    const a = [key, frame, 0, -size * 0.5 - rise, size, size, cols, 3];
    this.tile(...a);
    if (!ghost) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha *= u.flash
        ? 0.62
        : u.freeze || u.ally
          ? 0.38
          : player
            ? 0.15
            : 0.085;
      this.tile(...a);
    }
    g.restore();
    if (!ghost) {
      if (u.freeze > 0 && !u.boss && u.control && u.control !== "freeze") {
        for (let j = 0; j < 3; j++) {
          const a = t * 5 + (j * TAU) / 3;
          const sx = Math.cos(a) * 19,
            sy = Math.sin(a) * 7 - size * 0.87;
          this.glow(sx, sy, 12, "#ffe591", 0.84);
          this.ellipse(sx, sy, 3, "", 0, "#ffed9a", 1);
        }
      } else if (u.freeze > 0 && !u.boss) {
        this.tile("props", 9, 0, -21, size * 0.68, size * 0.61, 4, 4, 0.86);
        this.glow(0, -38, 72, "#76e5ff", 0.76);
      }
      if (u.stagger > 0) {
        this.seal(0, 0, 2, 129, t, 0.7);
      }
      if (u.burn > 0 || u.bleed > 0) {
        g.save();
        g.globalCompositeOperation = "lighter";
        this.tile(
          u.burn ? "wisps" : "fx",
          u.burn ? Math.floor(t * 12) % 4 : 18 + (Math.floor(t * 6) % 3),
          0,
          -26,
          72,
          80,
          u.burn ? 4 : 8,
          4,
          0.78,
        );
        g.restore();
      }
      if (u.shield > 0 || (boss && u.inv > 0)) {
        let R = size * 0.52;
        const grad = g.createRadialGradient(
          0,
          -size * 0.42,
          17,
          0,
          -size * 0.42,
          R,
        );
        grad.addColorStop(0, c + "00");
        grad.addColorStop(0.72, c + "15");
        grad.addColorStop(1, c + "99");
        this.ellipse(0, -size * 0.42, R, c, 1.6, grad, 1);
        this.seal(0, 0, [0, 1, 0, 2, 3][h], R, -t * 0.7, 0.85);
      }
      if (player && !b.dying) {
        if (b.stat.leg.size) {
          g.save();
          g.globalCompositeOperation = "lighter";
          for (let j = 0; j < b.stat.leg.size + 1; j++) {
            let phase = (t * 0.5 + j * 0.151) % 1;
            this.glow(
              Math.sin(j * 7.34 + t) * 36,
              -phase * 100,
              4 + phase * 3,
              c,
              0.84,
            );
          }
          g.restore();
        }
      }
    }
    g.restore();
    if (
      !player &&
      !boss &&
      !u.ally &&
      !ghost &&
      (u.active || u.hp < u.max || u.elite || b.hover === u)
    )
      this.health(u, size - 5, b);
  }
  health(u, h, b) {
    const g = this.g,
      w = u.elite ? 94 : u.ob ? 87 : 58,
      Y = u.y - h + 4,
      X = u.x - w / 2,
      fill = clamp(u.hp / u.max, 0, 1);
    g.fillStyle = "#100608";
    g.fillRect(X - 2, Y - 2, w + 4, 9);
    g.fillStyle = "#49141c";
    g.fillRect(X, Y, w, 5);
    g.fillStyle = u.ob ? b.lc : u.elite ? "#e9a432" : "#dc3626";
    g.fillRect(X, Y, w * fill, 5);
    g.fillStyle = "#ffa698";
    g.fillRect(X, Y, w * fill, 1);
    if (u.elite || b.hover === u)
      this.label(u.name, u.x, Y - 9, u.elite ? "#ffdc83" : "#fff2db", 16);
  }
  prop(i, x, y, height, b) {
    let g = this.g;
    this.glow(x, y - 6, height * 0.66, "#060508", 0.93, 0.28);
    this.tile("props", i, x, y - height * 0.45, height, height);
    if ([4, 6, 7, 12, 13, 15].includes(i)) {
      g.save();
      g.globalCompositeOperation = "lighter";
      this.glow(
        x,
        y - height * 0.5,
        height * (1 + Math.sin(b.t * 5) * 0.09),
        i === 13 || i === 4 ? "#79bbff" : "#ff832b",
        0.49,
      );
      if (i === 15 || i === 6)
        this.tile(
          "wisps",
          Math.floor(11 * b.t) % 4,
          x,
          y - height * 0.7,
          height * 0.49,
          height * 0.86,
          4,
          4,
          0.64,
        );
      g.restore();
    }
  }
  vaultFloor(b) {
    let t = b.trial,
      g = this.g,
      col = b.lc,
      p = b.p;
    g.save();
    if (b.l === 0) {
      this.ellipse(t.mid.x, t.mid.y, 122, "#d8ad68", 2.1, "#d7b46614");
      this.seal(t.mid.x, t.mid.y, 2, 126, b.t * 0.22, 0.74);
      this.label(
        "古钟　" + Math.max(0, Math.ceil(t.bell)) + "%",
        900,
        393,
        "#ffda9b",
        20,
      );
    } else if (b.l === 1) {
      for (let e of b.en)
        if (e.crystal) this.seal(e.x, e.y, 1, 111, b.t * 0.29, 0.64);
    } else if (b.l === 2) {
      const back = shouldReturn(t),
        mid = t.mid;
      this.seal(mid.x, mid.y, back ? 2 : 3, lampRadius, -b.t * 0.27, 0.74);
      this.ellipse(
        mid.x,
        mid.y,
        lampRadius,
        back ? "#ffe79a" : "#93ebcb",
        back ? 3.6 : 2,
      );
      this.label(
        back ? "送回魂火" : "归魂灯",
        mid.x,
        mid.y - 172,
        back ? "#ffe5a4" : "#abffe6",
        21,
      );
      if (back) {
        const d = dist(p, mid),
          a = ang(p, mid);
        this.glow(mid.x, mid.y - 96, 152, "#ffde78", 0.62);
        for (let i = 0; i < 3; ++i) {
          const r = -b.t * 1.8 + (i * TAU) / 3;
          this.ellipse(
            mid.x,
            mid.y,
            lampRadius - 8,
            "#fff7b7",
            3,
            "",
            K,
            r,
            r + 0.82,
          );
        }
        // Carry a ribbon of gold sparks towards the destination, under danger zones.
        for (let j = 0; j < 14; j++) {
          const u = (j / 14 + b.t * 0.63) % 1;
          const f = at(p, d * u, a),
            q = at(f, Math.sin(u * TAU * 1.5) * 21, a + TAU / 4);
          const alpha = Math.sin(u * Math.PI);
          this.glow(q.x, q.y - 13, 23, "#ffb84e", alpha);
          this.glow(q.x, q.y - 13, 8, "#fff9bc", alpha);
        }
      }
      for (let e of b.en)
        if (e.lantern) {
          this.ellipse(e.x, e.y, 66, "#f598ff", 3, "#a92eff3d");
          this.seal(e.x, e.y, 3, 81, -b.t, 0.86);
        }
      const mote = (x, y, size) => {
        this.glow(x, y, size, "#64eaff", 0.7);
        this.tile("totems", 5, x, y, size, size, 4, 3);
      };
      for (const a of t.motes) {
        const angle = b.t * 1.73 + a.x;
        if (!back) {
          this.ellipse(a.x, a.y, soulRadius, "#76ffe2a3", 1.7, "#5ffbfa0d");
          for (let j = 0; j < 3; ++j) {
            const r = angle + (j * TAU) / 3,
              edge = at(a, soulRadius, r + 0.64);
            this.ellipse(
              a.x,
              a.y,
              soulRadius,
              "#affff1",
              3,
              "",
              K,
              r,
              r + 0.64,
            );
            this.glow(edge.x, edge.y, 19, "#45ffd8", 0.76);
            this.glow(edge.x, edge.y, 6, "#eeffff", 1);
          }
        }
        mote(a.x, a.y - 39 + Math.sin(b.t * 3 + a.x) * 8, back ? 74 : 103);
      }
      for (let i = 0; i < t.carry; i++)
        mote(
          p.x + Math.cos(b.t * 2 + (i * TAU) / 3) * 93,
          p.y - 54 + Math.sin(b.t * 2 + (i * TAU) / 3) * 65,
          55,
        );
    } else if (b.l === 3) {
      for (let [j, i] of t.order.entries()) {
        let a = t.marks[i],
          active = j === t.total;
        this.seal(a.x, a.y, 2, 132, b.t * 0.57, active ? 1 : 0.23);
        this.ellipse(
          a.x,
          a.y,
          132,
          active ? "#ffcc72" : "#b7ae8f99",
          2,
          active ? "#eaa0204a" : "#08060433",
        );
        if (active) {
          this.ellipse(
            a.x,
            a.y,
            132,
            "#fff4bd",
            8,
            "",
            K,
            -TAU / 4,
            TAU * (t.hold / 2.5 - 0.25),
          );
          this.glow(a.x, a.y, 146, "#ffc651", 0.58, K);
          this.label("守住日轮", a.x, a.y - 127, "#ffe59a", 21);
        } else if (j < t.total)
          this.label("已点亮", a.x, a.y - 7, "#ffe585", 18);
      }
    } else if (b.l === 4) {
      const [e, o] = t.pair;
      if (!t.revive) {
        const n = Math.ceil(dist(e, o) / 25);
        for (let i = 0; i < n; i++) {
          const x = e.x + ((o.x - e.x) * i) / n,
            y = e.y + ((o.y - e.y) * i) / n - 22;
          this.ellipse(x, y, 13, "#1b0a04", 8, "", i % 2 ? 0.36 : 0.6);
          this.ellipse(x, y, 13, "#f98939", 3, "", i % 2 ? 0.36 : 0.6);
        }
      } else {
        const a = t.pair[t.fallen];
        this.seal(a.x, a.y, 0, 101, b.t, 0.65);
        this.label(
          "复生　" + t.revive.toFixed(1),
          a.x,
          a.y - 49,
          "#ff8954",
          20,
        );
      }
    }
    g.restore();
  }
  ground(b) {
    let g = this.g,
      t = b.t,
      p = b.p;
    for (const foot of b.tracks) {
      const elapsed = b.t - foot.time,
        duration = b.l === 1 ? 4.2 : 2.1;
      if (elapsed >= duration) continue;
      g.save();
      g.translate(foot.x, foot.y);
      g.scale(1, K);
      g.rotate(foot.dir + 0.14 * foot.side);
      g.globalAlpha = (1 - elapsed / duration) * 0.66;
      const shade = ["#281711", "#152642", "#0e1615", "#4a3024", "#100603"][
        b.l
      ];
      g.fillStyle = shade;
      g.beginPath();
      g.ellipse(-6, 0, 3.6, 4.2, 0, 0, TAU);
      g.ellipse(5, 0, 6, 4.7, 0, 0, TAU);
      g.fill();
      if (b.l === 1) {
        g.strokeStyle = "#dfedff";
        g.lineWidth = 1.4;
        g.stroke();
      }
      if (elapsed < 0.38)
        this.glow(
          3,
          0,
          18 + elapsed * 46,
          b.l === 1 ? "#e1f5ff" : b.l === 4 ? "#ff8429" : "#dfc5a0",
          (0.38 - elapsed) * 1.4,
        );
      g.restore();
    }
    for (let d of b.decals) {
      g.save();
      g.globalAlpha *= Math.min(1, d.t / 6);
      let rng = random(d.seed);
      for (let i = 0; i < 13; i++)
        this.ellipse(
          d.x + (rng() - 0.5) * 63,
          d.y + (rng() - 0.5) * 32,
          2 + 10 * rng(),
          "#000",
          0,
          "#49071170",
          0.56,
        );
      if (!this.realm && !d.boss && d.t > 14) {
        const age = 21 - d.t;
        const count = d.kind >= 5 ? 6 : 5,
          idx = d.kind >= 5 ? d.kind - 5 : d.kind;
        const opacity =
          Math.min(
            1,
            Math.max(0, (age - 0.085) * 7),
            Math.max(0, (7 - age) * 0.4),
          ) * 0.73;
        const size = d.elite
          ? 155
          : [3, 5, 6, 8, 9, 10].includes(d.kind)
            ? 136
            : 109;
        g.translate(d.x, d.y + 14);
        g.rotate((rng() - 0.5) * 0.68);
        g.scale(d.face || 1, 1);
        this.glow(0, -6, size * 0.74, "#13060a", opacity, 0.34);
        this.tile(
          d.kind >= 5 ? "fallen" : "horde",
          count * 2 + idx,
          0,
          -size * 0.5,
          size,
          size,
          count,
          3,
          opacity,
        );
      }
      g.restore();
    }
    for (let z of b.zones) {
      let { x, y, r, c, kind } = z;
      g.save();
      g.globalAlpha *= Math.min(1, z.t * 2);
      if (kind === "stars") {
        g.globalCompositeOperation = "lighter";
        for (let i = 0; i < 8; i++) {
          let a = (i * TAU) / 8 + t * 3.6,
            X = x + Math.cos(a) * r,
            Y = y + K * Math.sin(a) * r - 34;
          this.tile("wisps", 7, X, Y, 107, 81, 4, 4, 0.96, a + Math.PI / 2);
          if (b.run.runes[4] === 2)
            this.glow(
              x + Math.sin(a) * 91,
              y + K * Math.cos(a) * 91 - 35,
              33,
              c,
            );
        }
        this.seal(x, y, 3, r, -t * 0.44, 0.48);
      } else if (kind === "poison") {
        this.ellipse(x, y, r, "#bce057", 1.7, "#5d831dc5");
        for (let i = 0; i < 28; i++) {
          const a = i * 2.42,
            rad = ((i * 37) % 31) / 31,
            phase = (t * 0.79 + i * 0.761) % 1;
          this.glow(
            x + r * Math.cos(a) * rad,
            y + K * r * Math.sin(a) * rad - phase * 52,
            19,
            "#a5e536",
            0.68,
          );
        }
      } else if (kind === "flames" || kind === "firepool" || kind === "blood") {
        this.ellipse(x, y, r, z.bad ? "#f85031" : "#ffcd79", 1.5, "#b51f1e5b");
        g.globalCompositeOperation = "lighter";
        this.tile("wisps", 12, x, y, r * 2, r * 1.5, 4, 4, 0.74, t * 0.22);
        for (let i = 0; i < 9; i++) {
          let a = i * 2.41,
            R = (((i * 27) % 11) / 11) * r;
          if (kind === "blood")
            this.atlas(
              x + Math.cos(a) * R,
              y + Math.sin(a) * R * K,
              2,
              r * 0.45,
              (t + i * 0.38) % 1,
              0.67,
              a,
            );
          else
            this.tile(
              "wisps",
              Math.floor(t * 9 + i) % 4,
              x + Math.cos(a) * R,
              y + Math.sin(a) * R * K - 24,
              62,
              82,
              4,
              4,
              0.69,
            );
        }
      } else {
        this.ellipse(x, y, r, c + "af", 1.6, c + "2d");
        if (kind === "void") {
          this.glow(x, y, r, "#13021a", 1, K);
          this.seal(x, y, 3, r, t * 0.43, 0.77);
          g.globalCompositeOperation = "lighter";
          this.tile("fx", 28, x, y, r * 1.77, r * 1.5, 8, 4, 0.81, -t * 2);
        } else {
          this.seal(x, y, 1, r, t * 0.33, 0.63);
          g.globalCompositeOperation = "lighter";
          for (let i = 0; i < 56; i++) {
            let a = i * 2.4 + t * 1.8,
              q = ((i * 37) % 59) / 59,
              X = x + r * Math.cos(a) * q,
              Y = y + r * K * Math.sin(a) * q,
              h = 204 * ((t * 1.47 + i * 0.37) % 1);
            this.path(
              [X - h * 0.38, Y - h, X - h * 0.38 + 12, Y - h + 34],
              "#bcf5ffad",
              1.6,
            );
          }
        }
      }
      g.restore();
    }
    for (let n of b.nodes) {
      if (n.kind === "goal") {
        if (n.done) this.seal(n.x, n.y, 2, 72, -t * 0.15, 0.36);
        else {
          const r = b.l === 2 ? 147 : 94;
          this.seal(n.x, n.y, n.active ? 0 : 2, r, t * 0.38, 0.79);
          if (b.l === 2)
            this.ellipse(
              n.x,
              n.y,
              r,
              "#fff2c0",
              5,
              "",
              K,
              -TAU / 4,
              TAU * (n.count / 6 - 0.25),
            );
        }
      }
    }
    if (b.trail.length) {
      let last = p;
      for (let dest of b.trail) {
        let d = dist(last, dest);
        for (let i = (b.t * 49) % 30; i < d; i += 30) {
          let v = at(last, i, ang(last, dest));
          this.glow(v.x, v.y, 6, "#fdd691", 0.85);
        }
        last = dest;
      }
      this.ellipse(last.x, last.y, 17, "#ffdf9a", 1.3);
    }

    for (let o of b.loot) {
      this.glow(o.x, o.y - 10, 38, "#e30918");
      this.ellipse(o.x, o.y - 10, 8, "#ffd79a", 1.6, "#9e0617", 1);
      this.glow(o.x - 3, o.y - 14, 5, "#fffaaa");
      this.path([o.x, o.y - 19, o.x, o.y - 62], "#ff796554", 1.6);
    }
  }
  node(n, b) {
    const x = n.x,
      y = n.y,
      t = b.t,
      g = this.g,
      p = b.p;
    if (n.kind === "smith") {
      this.prop(15, x + 53, y + 4, 88, b);
      this.tile("totems", 9, x - 16, y - 70, 154, 154, 4, 3);
      this.tile("totems", 8, x - 75, y + 8, 75, 75, 4, 3);
      this.label("守夜铁匠", x, y - 154, "#ffdd98", 19);
      return;
    }
    if (n.kind === "gate") {
      let open = b.bossReady;
      if (open) {
        this.tile("totems", 11, x, y - 96, 207, 224, 4, 3);
        this.glow(x, y - 106, 116, "#8767ff", 0.43);
        this.seal(x, y, 2, 116, t * 0.56, 0.76);
        g.save();
        g.globalCompositeOperation = "lighter";
        this.glow(x, y - 57, 135, "#ffc66a", 0.58);
        for (let i = 0; i < 4; i++)
          this.tile(
            "wisps",
            Math.floor(t * 8 + i) % 4,
            x + 42 * Math.cos(i * 1.8),
            y - 48,
            74,
            116,
            4,
            4,
            0.59,
          );
        g.restore();
      }
      if (dist(n, p) < 483 || open)
        this.label(
          open ? "首领之门" : "封印未解除",
          x,
          y - (open ? 224 : 129),
          open ? "#ffe998" : "#dbccc0",
          19,
        );
      return;
    }
    if (n.kind === "goal" && n.owner) return;
    const h = [
      80, 82, 74, 74, 154, 109, 107, 113, 121, 107, 106, 127, 150, 150, 146, 96,
    ][n.prop];
    if (n.done && n.kind === "goal") g.globalAlpha = 0.6;
    this.prop(n.kind === "box" && n.used ? 1 : n.prop, x, y, h, b);
    g.globalAlpha = 1;
    if (n.used || n.done) return;
    if (n.kind === "goal" && n.active) {
      g.save();
      g.globalCompositeOperation = "lighter";
      this.tile("wisps", Math.floor(t * 11) % 4, x, y - 95, 85, 108);
      g.restore();
    }
    if (dist(n, p) < 327 || n.kind === "goal" || n.kind === "box") {
      const s =
        n.kind === "goal" && b.l === 2 && n.count > 0
          ? (dist(n, p) < 147 ? "守护中 · " : "返回金环 · 还需 ") +
            (6 - n.count).toFixed(1) +
            " 秒"
          : n.title;
      this.label(
        s,
        x,
        y - h - 11,
        n.kind === "trial" ? "#ff845e" : "#ffe1a8",
        17,
      );
      this.glow(x, y - h - 40, 15, "#ffb855");
      this.path(
        [x, y - h - 47, x + 5, y - h - 40, x, y - h - 33, x - 5, y - h - 40],
        "#fff1b8",
        1,
        true,
      );
    }
  }
  weather(b, cam) {
    const g = this.g,
      t = b.t,
      k = b.cfg.weather,
      c = weather[k];
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < (k === "snow" ? 143 : 75); i++) {
      const [xx, yy, tone, r] = this.specks[i];
      const x =
        ((((xx +
          Math.sin(t * 1.1 + r) * 26 +
          t * (k === "snow" ? 29 : 8) -
          cam.x * 0.33) %
          1540) +
          1540) %
          1540) -
        43;
      const y =
        ((((yy +
          t * (k === "snow" ? 127 : k === "gold" ? 34 : -51) * (0.4 + tone) -
          cam.y * 0.27) %
          1020) +
          1020) %
          1020) -
        54;
      g.globalAlpha =
        (0.36 + 0.26 * Math.sin(t + r)) * (k === "snow" ? 1 : 0.81);
      if (k === "snow")
        this.path([x, y, x + 2 * tone, y + 4 * tone], c, 1 + tone * 1.8);
      else this.glow(x, y, 1.4 + tone * 4.9, c);
    }
    g.restore();
  }
  light(b, visible) {
    const g = this.g;
    g.save();
    g.globalCompositeOperation = "lighter";
    if (!b.room) {
      for (let [x, y] of b.cfg.lights) {
        x *= S;
        y *= S;
        if (!visible({ x, y })) continue;
        const flicker =
          0.84 + 0.1 * Math.sin(b.t * 11 + x) + 0.06 * Math.cos(b.t * 19 + y);
        this.glow(x, y, 153 * flicker, "#ff7829", 0.53);
        this.tile(
          "wisps",
          (Math.floor(b.t * 8 + x) % 4) | 0,
          x,
          y - 13,
          43,
          64,
          4,
          4,
          0.74,
        );
      }
      for (let loc of b.cfg.wisps || []) {
        let a = from(loc);
        if (!visible(a)) continue;
        this.glow(
          a.x,
          a.y,
          103,
          "#80ffcc",
          0.57 + 0.16 * Math.sin(b.t * 3 + a.x),
        );
      }
    }
    this.glow(b.p.x, b.p.y - 28, 231, b.c, 0.113, K);
    for (let s of b.shots) this.glow(s.x, s.y, 76, s.c, 0.27, 0.53);
    g.restore();
  }
  draw(b, config) {
    const g = this.g,
      cam = camera(b, config.zoom || 1),
      pic = this.art[(b.vault ? "vault" : b.arena ? "map" : "world") + b.l],
      shake = config.shake === false ? 0 : b.shake;
    const visible = (a) =>
      a.x > cam.x - 232 &&
      a.x < cam.x + cam.w + 232 &&
      a.y > cam.y - 158 &&
      a.y < cam.y + cam.h + 320;
    g.save();
    g.fillStyle = "#080606";
    g.fillRect(0, 0, 1440, 900);
    g.scale(cam.zoom, cam.zoom);
    g.translate(
      -Math.round(cam.x) + (Math.random() - 0.5) * shake,
      -Math.round(cam.y) + (Math.random() - 0.5) * shake,
    );
    if (b.arena) {
      // Extend the painting under the vignette instead of exposing a black gap
      // when a long boss charge pulls the camera past the edge of the room.
      const W = b.nav.w,
        H = b.nav.h;
      if (!this.apron || this.apron.pic !== pic) {
        const band = document.createElement("canvas"),
          pad = 356;
        band.width = W + pad * 2;
        band.height = H + pad * 2;
        const k = band.getContext("2d");
        for (let a = -1; a <= 1; a++)
          for (let j = -1; j <= 1; j++) {
            k.save();
            k.translate(
              pad + (a === 1 ? 2 * W : 0),
              pad + (j === 1 ? 2 * H : 0),
            );
            k.scale(a ? -1 : 1, j ? -1 : 1);
            k.drawImage(pic, 0, 0, W, H);
            k.restore();
          }
        for (let i = 0; i < 4; i++) {
          let x = i === 1 ? W + pad : pad,
            y = i === 3 ? H + pad : pad;
          let g = k.createLinearGradient(
            x,
            y,
            x + (i === 0 ? -pad : i === 1 ? pad : 0),
            y + (i === 2 ? -pad : i === 3 ? pad : 0),
          );
          g.addColorStop(0, "#05040500");
          g.addColorStop(0.45, "#050405de");
          g.addColorStop(1, "#050405ff");
          k.fillStyle = g;
          k.fillRect(0, 0, band.width, band.height);
        }
        this.apron = { pic, band, pad };
      }
      g.drawImage(this.apron.band, -this.apron.pad, -this.apron.pad);
    } else {
      this.apron = null;
      g.drawImage(pic, 0, 0, b.nav.w, b.nav.h);
    }
    g.globalCompositeOperation = "overlay";
    g.globalAlpha = 0.087;
    g.fillStyle = this.noise;
    g.fillRect(cam.x, cam.y, cam.w, cam.h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = [
      "#100c102f",
      "#080e1f38",
      "#07110e2f",
      "#160d1c50",
      "#08050b30",
    ][b.l];
    g.fillRect(cam.x - 30, cam.y - 30, cam.w + 60, cam.h + 60);
    this.light(b, visible);
    if (config.weather !== false) floorAtmosphere(this, b, visible);
    this.ground(b);
    if (b.vault) this.vaultFloor(b);
    for (let f of b.fx)
      if (
        f.type === "death" ||
        f.type === "trail" ||
        f.type === "scar" ||
        f.type === "chant" ||
        f.type === "atlas"
      )
        this.effect(f, b);
    for (const f of b.fx) if (f.type === "avatar") apparition(this, b, f);
    drawTargeting(this, b);
    for (const w of b.warn) this.drawWarning(w, b.t);
    const units = [
      ...(b.trial?.decor || []),
      ...b.nodes,
      ...b.en,
      ...b.allies,
      ...b.objects,
      b.p,
    ]
      .filter(visible)
      .sort((a, c) => a.y - c.y);
    for (let u of units) {
      if (u.totem != null) {
        this.glow(u.x, u.y - 9, u.h * 0.59, "#08060a", 0.89, 0.35);
        this.tile(
          "totems",
          u.totem,
          u.x,
          u.y - u.h * 0.45,
          u.h,
          u.h,
          4,
          3,
          dist(u, b.p) < 98 ? 0.57 : 1,
        );
      } else if (u.kind) this.node(u, b);
      else if (u.id?.startsWith("crate")) this.prop(u.prop, u.x, u.y, 69, b);
      else {
        g.save();
        if (
          !u.hero &&
          u.y > b.p.y &&
          Math.abs(u.x - b.p.x) < 82 &&
          u.y - b.p.y < (u.boss ? 190 : 87)
        )
          g.globalAlpha = 0.47;
        this.actor(b, u);
        g.restore();
      }
    }
    g.globalCompositeOperation = "lighter";
    for (let s of b.shots) this.drawShot(s, b);
    for (let f of b.fx)
      if (
        ![
          "avatar",
          "death",
          "trail",
          "label",
          "chant",
          "scar",
          "spikes",
          "atlas",
        ].includes(f.type)
      )
        this.effect(f, b);
    g.globalCompositeOperation = "source-over";
    for (let f of b.fx) if (f.type === "spikes") this.effect(f, b);
    for (let d of b.drops) if (visible(d)) drawDrop(this, b, d);
    if (!b.dying) {
      // Keep the silhouette and location readable under a stack of additive casts.
      const p = b.p;
      if (
        b.fx.length >= 38 ||
        p.dash ||
        b.zones.some((z) => dist(z, p) < z.r + 50)
      ) {
        g.save();
        g.globalAlpha = p.hidden ? 0.18 : 0.49;
        this.actor(b, p, true);
        g.restore();
      }
      if (config.warnings !== false) threatMarker(this, b);
      const X = p.x,
        Y = p.y - 152 + Math.sin(b.t * 4) * 3;
      const mark = [
        X - 10,
        Y - 6,
        X,
        Y - 3,
        X + 10,
        Y - 6,
        X,
        Y + 7,
        X - 10,
        Y - 6,
      ];
      this.path(mark, "#1d0c04", 3.6);
      this.path(mark, "#fff0b4", 1, true);
    }
    g.restore();
    const grad = g.createRadialGradient(720, 430, 240, 720, 430, 845);
    grad.addColorStop(0, "#04030500");
    grad.addColorStop(0.72, "#0503053d");
    grad.addColorStop(1, "#070505da");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1440, 900);
    if (config.weather !== false) {
      foreground(this, b, cam);
      this.weather(b, cam);
    }
    if (b.red > 0 || b.p.hp < b.p.max * 0.23) {
      let a = g.createRadialGradient(720, 430, 320, 720, 430, 815);
      a.addColorStop(0, "#61040700");
      a.addColorStop(1, "#df160de3");
      g.globalAlpha =
        clamp(b.red * 2.55, 0, 1) || 0.36 + 0.08 * Math.sin(b.t * 3);
      g.fillStyle = a;
      g.fillRect(0, 0, 1440, 900);
      g.globalAlpha = 1;
    }
    drawCaptions(this, b, cam, config.numbers !== false);
  }
}
