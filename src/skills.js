import { ang, at, clamp, dist, pt, TAU, copyPos } from "./geometry.js";
import { aimFor } from "./targeting.js";
import { World } from "./world.js";
export class Skills extends World {
  near(a, r = Infinity, clear = false) {
    return this.en
      .filter(
        (e) =>
          e.hp > 0 && dist(a, e) <= r + e.r && (!clear || this.nav.clear(a, e)),
      )
      .sort((x, y) => dist(a, x) - dist(a, y));
  }
  later(t, fn) {
    this.tasks.push({ t, fn });
  }
  repeat(n, delay, fn) {
    for (let i = 0; i < n; i++) this.later(i * delay, () => fn(i));
  }
  effect(type, a, c, d, params = {}) {
    this.fx.push({ type, x: a.x, y: a.y, c, d, t: d, ...params });
  }
  burst(a, c, n = 10, v = 150) {
    for (let i = 0; i < n; i++) {
      const t = Math.random() * TAU,
        s = (0.25 + Math.random() * 0.75) * v;
      this.effect(
        "spark",
        a,
        i % 5 ? c : "#ffebce",
        0.18 + Math.random() * 0.41,
        {
          vx: Math.cos(t) * s,
          vy: Math.sin(t) * s * 0.73 - 70,
          size: Math.random() * 1.8 + 1,
        },
      );
    }
  }
  ring(a, c, r, d = 0.43) {
    this.effect("wave", a, c, d, { r });
    this.burst(a, c, 14);
  }
  flare(a, index, r, d = 0.55) {
    this.effect("atlas", a, this.c, d, { r, index, rot: Math.random() * TAU });
  }
  bolt(a, b, c = this.c) {
    this.effect("bolt", { x: a.x, y: a.y - 51 }, c, 0.26, {
      tx: b.x,
      ty: b.y - 40,
      seed: (Math.random() * 98555) | 0,
    });
  }
  strike(e, c = "#ffda79") {
    this.bolt({ x: e.x + Math.sin(this.t * 45) * 83, y: e.y - 740 }, e, c);
    this.effect("scar", e, c, 0.64, { r: 109, index: 2 });
  }
  text(a, str, c, size = 19) {
    this.effect(
      "label",
      {
        x: a.x + (Math.random() - 0.5) * 25,
        y: a.y - (a.boss ? 188 : a.elite ? 135 : 97),
      },
      c,
      0.72,
      { str, size, groundY: a.y, lift: a.boss ? 205 : a.elite ? 151 : 117 },
    );
  }
  heal(n) {
    let p = this.p,
      qty = Math.min(p.max - p.hp, n);
    if (qty <= 0 || p.hp <= 0) return;
    p.hp += qty;
    if (qty >= 5) this.text(p, "+" + Math.ceil(qty), "#7effae", 18);
  }
  energy(n) {
    let p = this.p,
      was = p.charge;
    p.charge = Math.min(this.stat.energy, p.charge + n * this.stat.grace);
    if (was < this.stat.energy && p.charge >= this.stat.energy) {
      this.sound("ready");
      this.effect("ready", p, this.c, 0.65);
    }
  }
  chainBolt(first, n, d, same = false, secondary = false) {
    if (this.h === 3 && !secondary) d *= 1 + 0.08 * this.mastery[0];
    let last = this.p,
      e = first,
      seen = new Set();
    while (e && n--) {
      seen.add(e);
      this.bolt(last, e, "#ffe284");
      this.hit(e, d, "", 0, last, secondary);
      last = e;
      e = this.near(last, 334, true).find((v) => !seen.has(v));
      if (!same) d *= 0.875;
    }
  }
  aoe(a, r, d, tag = "", push = 0, secondary = false) {
    let victims = this.near(a, r, true);
    for (let e of victims) this.hit(e, d, tag, push, a, secondary);
    this.breakThings(a, r);
    return victims.length;
  }
  fire(a, t, d, c, kind, enemy = false, speed = 780, params = {}) {
    this.shots.push({
      x: a.x,
      y: a.y,
      t,
      d,
      c,
      kind,
      enemy,
      speed,
      life: enemy ? 4 : 1.24,
      hits: new Set(),
      ...params,
    });
  }
  zone(a, r, c, d, kind) {
    this.zones.push({ x: a.x, y: a.y, r, c, d, t: d, kind, tick: 0 });
    this.ring(a, c, r);
  }
  meteor(target, d, trail = false, secondary = false) {
    let f = pt(target.x, target.y);
    this.effect("meteor", f, "#ff7824", 0.43);
    this.later(0.43, () => {
      this.aoe(f, 151, d, "burn", 0, secondary);
      this.flare(f, 0, 205, 0.68);
      this.effect("scar", f, "#ff5522", 1.65, { r: 153, index: 0 });
      if (trail) this.zone(f, 116, "#ff6424", 2.4, "flames");
      this.shake = Math.max(this.shake, 6);
      this.sound("crash");
    });
  }
  summon(count, permanent = false) {
    let pro = this.run.runes[2] === 2;
    for (let i = 0; i < count; i++) {
      if (this.allies.length >= 8) this.allies.shift();
      let a = {
        ...this.nav.snap(at(this.p, 77, i * 2.6 + this.t * 2)),
        t: permanent ? 9 : pro ? 22 : 14,
        cd: 0.33,
        k: 0,
        walk: 0,
        face: 1,
        ally: true,
        damage: pro ? 28 : 22,
      };
      this.allies.push(a);
      this.flare(a, 3, 80);
    }
  }
  slash(r, a, span, d, tag = "", push = 0) {
    let p = this.p,
      c = this.c;
    this.effect("slash", p, c, 0.255, {
      r,
      ang: a,
      span,
      rev: p.combo % 2,
      blade: this.h,
    });
    for (let e of this.near(p, r, true))
      if (Math.cos(ang(p, e) - a) >= Math.cos(span / 2) || dist(p, e) < 56)
        this.hit(e, d, tag, push);
    this.breakThings(p, r);
  }
  dash(r, t, d, type) {
    const p = this.p;
    p.dash = p.length = t;
    p.da = d;
    p.ds = r / t;
    p.inv = Math.max(p.inv, t + 0.2);
    p.dashType = type;
    p.touched = new Set();
    p.flame = 0;
    p.face = Math.cos(d) >= 0 ? 1 : -1;
    p.a = d;
    this.sound("dash");
  }
  freeze(a, r = 261, d = 62) {
    this.ring(a, "#8eefff", r, 0.61);
    this.aoe(a, r, d, "freeze");
    this.effect("spikes", a, "#8eefff", 0.77, { r: r * 0.77 });
    this.flare(a, 1, r, 0.63);
  }
  cast(i, pointer, dir) {
    const p = this.p,
      h = this.h,
      c = this.c,
      ru = this.run.runes[i],
      A = ru === 1,
      B = ru === 2;
    if (
      p.cd[i] > 0.001 ||
      p.dash > 0 ||
      this.ending ||
      (i < 5 && (p.lock > 0 || p.hidden > 0))
    )
      return false;
    const { a, spot, focus } = aimFor(this, pointer);
    if (i === 4 && p.charge < this.stat.energy) {
      if (!p.notified) {
        this.note("命中、击杀与精准闪避可积攒誓能", this.hero.accent);
        p.notified = 2;
      }
      return false;
    }
    if (i === 6) {
      if (!p.pots || p.hp >= p.max) return false;
      p.pots--;
      this.heal(Math.round(p.max * 0.45));
      this.ring(p, "#ef3948", 94);
      this.sound("heal");
    }
    if (i <= 5) this.arriving = false;
    p.cd[i] = p.times[i];
    if (i === 5) {
      if (h === 1 && this.mastery[2] && !p.snowCD) {
        this.zone(p, 143, c, 0.9 * this.mastery[2], "storm");
        p.snowCD = 5;
      }
      if (h === 2 && this.mastery[1]) p.ambush = 2;
      this.dash(178, 0.2, dir ?? (pointer ? ang(p, pointer) : p.a), 0);
      if (this.stat.leg.has(4)) this.freeze(p, 174, 37);
      return true;
    }
    if (i > 4) return true;
    if (i === 4) {
      p.charge = 0;
      p.inv = Math.max(0.4, p.inv);
      if (this.stat.leg.has(8)) p.cd[1] = p.cd[2] = p.cd[3] = 0;
    }
    p.a = a;
    p.face = Math.cos(a) < 0 ? -1 : 1;
    p.attack = p.swingDuration = i ? 0.42 : Math.min(0.33, p.times[0]);
    p.cast = i;
    if (h === 0) {
      // Visual duration only. Input lock, cooldowns and the six or nine
      // contact callbacks retain their authored timing.
      p.whirl = 0;
      if (i === 1) {
        p.turns = B ? 9 : 6;
        p.whirl = p.whirlTotal = p.turns * 0.185 + 0.136;
      }
    }
    p.lock = i === 0 ? 0.085 : i === 4 ? 0.29 : 0.165;
    this.sound(
      i === 4
        ? "ult"
        : i
          ? ["inferno", "freeze", "cut", "thunder", "void"][h]
          : ["slash", "ice", "slash", "zap", "magic"][h],
    );
    if (i) {
      this.effect("chant", p, c, 0.52, {
        index: [0, 1, 0, 2, 3][h],
        r: i === 4 ? 151 : 85,
      });
      this.shake = Math.max(this.shake, i === 4 ? 7 : 2);
      if (i === 4) {
        this.sound(["inferno", "freeze", "cut", "thunder", "void"][h]);
        this.announce(this.hero.skills[4][0], "终 极 技 能", 0.98);
        this.slowmo = 0.16;
      }
    }
    if (i === 4) this.effect("avatar", p, c, 1.21, { facing: p.face });
    const guard = (t) => {
      p.shield = t;
      this.ring(p, c, 119);
    };
    const fan = (n, da, d, type, dir = a) => {
      for (let j = 0; j < n; j++)
        this.fire(p, dir + (j - (n - 1) / 2) * da, d, c, type);
    };
    if (!i) {
      if (p.lastSwing === undefined || this.t - p.lastSwing > 1.3) p.combo = 0;
      p.combo++;
      p.lastSwing = this.t;
      // A short forward step closes the last few pixels without teleporting through walls.
      if (
        (h === 0 || h === 2) &&
        focus &&
        dist(p, focus) > 91 &&
        dist(p, focus) < 188
      )
        this.nav.move(p, 19, a);
    }
    // Anticipation is short enough for queued inputs to stay responsive.
    const contact = () => {
      switch (h * 5 + i) {
        case 0: {
          const heavy = p.combo % 3 === 0;
          this.slash(
            A ? 182 : 140,
            a,
            A ? TAU : 3.65,
            heavy ? 60 : 38,
            heavy || B ? "burn" : "",
            heavy ? 26 : 0,
          );
          if (heavy) {
            this.flare(at(p, 93, a), 0, 116);
            this.shake = 5;
            if (this.mastery[2])
              this.meteor(at(p, 120, a), 28 * this.mastery[2], false, true);
          }
          break;
        }
        case 1:
          this.repeat(B ? 9 : 6, 0.185, (j) => {
            if (B)
              for (let e of this.near(p, 300, true))
                if (!e.boss && !e.ob) this.nav.move(e, 39, ang(e, p));
            this.slash(190, a + j * 2.13, TAU, 25, "burn");
            if (A && j === 5) {
              this.aoe(p, 251, 85, "burn", 40);
              this.flare(p, 0, 242);
            }
          });
          break;
        case 2:
          this.dash(319, 0.27, a, 1);
          break;
        case 3:
          guard(B ? 4.8 : 3);
          this.heal(Math.round(p.max * (0.24 + 0.06 * this.mastery[1])));
          if (A)
            this.repeat(3, 1, () => {
              this.aoe(p, 207, 44, "burn");
              this.flare(p, 0, 185);
            });
          break;
        case 4:
          this.repeat(A ? 9 : 6, 0.275, (j) =>
            this.meteor(
              j ? this.near(spot, 430, true)[0] || spot : spot,
              85,
              B,
            ),
          );
          break;
        case 5:
          fan(A ? 2 : 1, 0.085, A ? 19 : 27, "ice");
          break;
        case 6:
          fan(9, 0.139, 28, "frost");
          if (B) this.later(0.24, () => fan(9, 0.135, 18, "frost"));
          break;
        case 7:
          this.freeze(p);
          if (A) this.freeze(spot, 194, 52);
          if (B) fan(12, TAU / 12, 35, "ice");
          break;
        case 8:
          guard(3.5);
          this.aoe(p, 205, 42, "ice", 88);
          if (A) this.heal(p.max * 0.25);
          if (B) this.later(3.5, () => this.freeze(p));
          break;
        case 9:
          this.zone(spot, B ? 310 : 230, c, A ? 8 : 5, "storm");
          break;
        case 10:
          this.slash(121, a, 3.12, 24, A ? "bleed" : "");
          break;
        case 11:
          fan(7, 0.175, 30, "blade");
          if (B) this.later(0.23, () => fan(7, 0.15, 30, "blade"));
          break;
        case 12:
          this.dash(clamp(dist(p, spot) + 71, 185, 423), 0.235, a, 2);
          break;
        case 13: {
          let es = this.near(p, 211, true);
          for (let e of es) this.hit(e, A && e.bleed ? 152 : 76);
          this.heal(16 + Math.min(5, es.length) * 12);
          this.effect("slash", p, c, 0.4, {
            r: 216,
            ang: a,
            span: TAU,
            blade: 2,
          });
          if (B) p.inv = 2;
          break;
        }
        case 14: {
          const n = A ? 18 : 12;
          p.inv = p.hidden = 0.14 * n + 0.2;
          this.repeat(n, 0.14, (j) => {
            let e = this.near(p, 777, true)[0];
            if (e) {
              this.effect("trail", p, c, 0.27, { unit: { ...p } });
              this.bolt(p, e, c);
              this.nav.move(p, Math.max(0, dist(p, e) - 55), ang(p, e));
              this.slash(152, a + j * 1.7, TAU, 42);
              p.face = e.x > p.x ? 1 : -1;
              p.attack = p.swingDuration = 0.16;
              p.cast = 0;
              if (B) {
                this.heal(4);
                if (j === n - 1) {
                  this.aoe(p, 243, 132);
                  this.flare(p, 2, 237);
                }
              }
            }
          });
          break;
        }
        case 15:
          if (focus) {
            this.chainBolt(focus, A ? 4 : 2, 34);
            if (p.combo % (B ? 3 : 4) === 0) {
              this.strike(focus);
              this.aoe(focus, 104, 28, "stun");
            }
          } else {
            this.bolt(p, spot);
            this.breakThings(spot, 108);
          }
          break;
        case 16:
          if (focus) {
            this.chainBolt(focus, 8, 112, A);
            if (B)
              this.later(0.42, () => {
                this.strike(focus);
                this.aoe(focus, 166, 85);
              });
          } else this.bolt(p, spot);
          break;
        case 17:
          guard(2.8);
          if (this.mastery[1]) {
            this.aoe(p, 260, 31 * this.mastery[1]);
            this.ring(p, c, 260);
          }
          this.heal(Math.round(p.max * (B ? 0.42 : 0.24)));
          if (A) {
            this.aoe(p, 242, 77, "stun", 80);
            this.ring(p, c, 248);
          }
          break;
        case 18:
          this.repeat(A ? 2 : 1, 1, () => {
            this.strike(spot);
            this.aoe(spot, B ? 268 : 179, 115, B ? "daze" : "stun", 48);
            this.ring(spot, c, B ? 268 : 179);
          });
          break;
        case 19:
          this.repeat(A ? 18 : 12, 0.243, () => {
            let e = this.near(p, 892, true)[0] || spot;
            this.strike(e);
            this.ring(e, c, B ? 198 : 99);
            this.aoe(e, B ? 198 : 99, 46, B ? "stun" : "");
            this.sound("zap");
          });
          break;
        case 20:
          fan(B ? 2 : 1, 0.43, B ? 22 : 32, "soul");
          break;
        case 21:
          this.zone(spot, 226, c, B ? 6.8 : 3.8, "void");
          break;
        case 22:
          this.summon(A ? 3 : 2);
          break;
        case 23: {
          let es = this.near(p, B ? 376 : A ? 602 : 376, true);
          for (let e of es) {
            this.bolt(e, p, c);
            this.hit(e, 67);
          }
          this.heal(Math.min(p.max * 0.4, es.length * 18));
          this.ring(p, c, A ? 602 : 376);
          if (B) guard(2.5);
          break;
        }
        case 24:
          this.zone(p, 192, c, 7, "stars");
          this.summon(this.mastery[2]);
          break;
      }
    };
    if (i === 0) this.later(h === 2 ? 0.045 : h === 0 ? 0.081 : 0.065, contact);
    else contact();
    return true;
  }
  updateDash(dt) {
    let p = this.p;
    this.effect("trail", p, this.c, 0.21, { unit: { ...p } });
    this.nav.move(p, p.ds * Math.min(p.dash, dt), p.da);
    p.dash -= dt;
    let A = this.run.runes[2] === 1,
      B = this.run.runes[2] === 2;
    if (p.dashType === 1 && A && !p.flame) {
      this.zone(p, 88, this.c, 2.2, "flames");
      p.flame = 0.067;
    }
    if (p.dashType)
      for (let e of this.near(p, 83, true))
        if (!p.touched.has(e)) {
          p.touched.add(e);
          if (p.dashType === 1 && e.burn) {
            this.flare(e, 0, 119);
            this.aoe(e, 149, 57);
          }
          this.hit(
            e,
            p.dashType === 1 ? 79 : B && e.bleed ? 224 : 112,
            p.dashType === 1 ? "burn" : "bleed",
            20,
          );
          if (p.dashType === 2 && e.hp <= 0) p.cd[2] = 0;
        }
    if (p.dash <= 0) {
      if (p.dashType === 1) {
        this.aoe(p, 128, 50, "burn");
        this.flare(p, 0, 139);
        this.shake = 6;
        if (B) p.cd[1] = 0;
      } else if (p.dashType === 2 && A) this.zone(p, 132, this.c, 3.4, "blood");
      else if (!p.dashType && this.stat.leg.has(5))
        for (let i = 0; i < 8; i++)
          this.fire(p, (i * TAU) / 8, 58, "#ffde79", "light");
    }
  }
  projectiles(dt) {
    let p = this.p;
    for (let s of this.shots) {
      s.life -= dt;
      if (s.kind === "soul") {
        let e = this.near(s, 755, true)[0];
        if (e)
          s.t += clamp(
            Math.atan2(Math.sin(ang(s, e) - s.t), Math.cos(ang(s, e) - s.t)),
            -0.18,
            0.18,
          );
      }
      if (!this.nav.move(s, s.speed * dt, s.t, false)) {
        s.life = 0;
        this.burst(s, s.c, 4);
        continue;
      }
      if (s.enemy) {
        if (dist(s, p) < 29) {
          this.hurt(s.d);
          s.life = 0;
          this.burst(p, s.c);
        }
      } else {
        this.breakThings(s, 43);
        for (let e of this.near(s, 16)) {
          if (s.hits.has(e)) continue;
          s.hits.add(e);
          if (s.kind === "soul") {
            const r = this.run.runes[0] === 1 ? 150 : 86;
            this.aoe(s, r, s.d);
            this.flare(s, 3, r, 0.44);
            s.life = 0;
            break;
          }
          if (s.kind === "frost" && e.freeze && this.run.runes[1] === 1) {
            this.aoe(e, 89, 14, "", 0, true);
            this.flare(e, 1, 86);
          }
          if (s.kind === "ice") {
            e.chill = (e.chill || 0) + 1;
            if (e.chill >= (this.run.runes[0] === 2 ? 2 : 3)) {
              e.chill = 0;
              this.hit(e, s.d, "freeze");
              this.flare(e, 1, 74);
              continue;
            }
          }
          this.hit(
            e,
            s.d,
            s.kind === "blade" ? "bleed" : s.kind === "light" ? "stun" : "ice",
          );
          if (s.kind === "blade" && this.run.runes[1] !== 1) {
            s.life = 0;
            break;
          }
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }
  zonesStep(dt) {
    let p = this.p;
    for (let z of this.zones) {
      z.t -= dt;
      z.tick -= dt;
      const kind = z.kind;
      if (kind === "stars") copyPos(z, p);
      if (kind === "void" || (kind === "storm" && this.run.runes[4] === 2))
        for (let e of this.near(z, z.r, true))
          if (!e.ob && !e.boss)
            this.nav.move(e, Math.min(dist(e, z), dt * 219), ang(e, z));
      if (z.tick <= 0) {
        z.tick = 0.36;
        if (z.bad) {
          if (dist(p, z) < z.r) this.hurt(z.damage || 8);
        } else if (kind === "stars") {
          for (let e of this.near(z, 234, true))
            if (this.run.runes[4] === 2 || dist(z, e) > 95 - e.r)
              this.hit(e, 36);
          if (this.run.runes[4] === 1) this.fire(p, p.a, 29, this.c, "soul");
        } else
          this.aoe(
            z,
            z.r,
            kind === "storm" ? 28 : kind === "void" ? 16 : 11,
            kind === "storm" ? "freeze" : "",
          );
        this.burst(at(z, Math.random() * z.r, Math.random() * TAU), z.c, 8);
      }
      if (z.t <= 0 && kind === "void" && this.run.runes[1] === 1) {
        this.flare(z, 3, z.r);
        this.aoe(z, z.r, 104);
      }
    }
    this.zones = this.zones.filter((z) => z.t > 0);
  }
}
