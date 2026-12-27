import { raid } from "./vaults.js";
import { Skills } from "./skills.js";
import { dist, dist2, ang, at, pt, TAU, K, clamp, tick } from "./geometry.js";
import {
  projectileDelay,
  archeryDuration,
  phaseAt,
  inWarning,
  interrupted,
  phaseWard,
} from "./tactics.js";
export { inWarning } from "./tactics.js";
export class Enemies extends Skills {
  danger(a, r, delay, d, kind = "impact", source = null, options = {}) {
    this.warn.push({
      x: a.x,
      y: a.y,
      r,
      t: delay,
      delay,
      d,
      kind,
      source,
      spell: source?.boss ? source.casting : null,
      shape: "circle",
      a: 0,
      ...options,
    });
  }
  lineAttack(e, a, r, w, dt, d, kind = "line", caster = e) {
    this.danger(e, r, dt, d, kind, caster, { shape: "line", a, width: w });
  }
  fanAttack(e, a, r, arc, delay, d, kind = "fan") {
    this.danger(e, r, delay, d, kind, e, { shape: "fan", a, arc });
  }
  hostZone(x, r, t, kind, c, damage) {
    this.zone(x, r, c, t, kind);
    Object.assign(this.zones.at(-1), { bad: true, damage });
  }
  volley(e, a, n, arc, kind = "orb", d = 11, speed = 310, c = "#ff4b30") {
    for (let i = 0; i < n; i++)
      this.fire(
        e,
        a + ((i - (n - 1) / 2) * arc) / n,
        d,
        c,
        kind,
        true,
        speed,
        kind === "arrow" ? { elite: !!e.elite } : {},
      );
  }
  resolveWarnings(dt) {
    for (const w of this.warn) {
      const u = w.source;
      if (interrupted(w)) {
        w.t = 0;
        continue;
      }
      w.t -= dt;
      if (w.t > 0) continue;
      if (inWarning(w, this.p)) this.hurt(w.d);
      const c = ["ice", "icewall"].includes(w.kind)
        ? "#73d3ff"
        : w.kind === "poison"
          ? "#83cb44"
          : w.kind === "lightning"
            ? "#ffe884"
            : "#f64522";
      if (w.kind === "poison" || w.kind === "firepool")
        this.hostZone(w, w.r, 4.5, w.kind, c, 8);
      if (w.kind === "lightning") this.strike(w);
      if (w.kind === "ice") this.effect("spikes", w, c, 0.7, { r: w.r * 0.65 });
      if (u?.k != null) u.impact = u.boss ? 0.205 : 0.176;
      if (w.kind === "charge" && u) {
        u.rush = 0.28;
        u.ra = w.a;
        u.rs = w.r / 0.28;
      }
      const imprint =
        w.shape === "circle"
          ? null
          : {
              x: w.x,
              y: w.y,
              r: w.r,
              a: w.a,
              shape: w.shape,
              arc: w.arc,
              width: w.width,
              kind: w.kind,
            };
      if (w.shape === "line") {
        this.effect("cleave", w, c, 0.38, {
          a: w.a,
          r: w.r,
          width: w.width,
          imprint,
        });
        for (let i = 0; i < 6; i++) this.burst(at(w, (w.r * i) / 6, w.a), c, 7);
      } else if (w.shape === "fan") {
        this.effect("slash", w, c, 0.29, {
          ang: w.a,
          r: w.r,
          span: w.arc,
          blade: 5,
          imprint,
        });
      } else {
        this.ring(w, c, w.r, 0.37);
        if (w.kind !== "melee")
          this.flare(w, w.kind === "ice" ? 1 : 0, w.r * 0.9, 0.45);
      }
      if (!["melee", "bite"].includes(w.kind)) {
        this.sound("thud");
        this.shake = Math.max(3, this.shake);
      }
    }
    this.warn = this.warn.filter((w) => w.t > 0);
  }
  attack(e, a, r) {
    const p = this.p,
      k = e.k;
    e.attack = [
      0.5,
      0.43,
      0.51,
      0.9,
      archeryDuration,
      0.74,
      0.63,
      0.9,
      0.86,
      0.61,
      0.89,
    ][k];
    e.step++;
    e.cd = 1.83;
    const shot = (n = 1, speed = 350, kind = "orb", spread = 0.65) => {
      this.later(projectileDelay, () => {
        if (e.hp > 0 && !e.freeze && !e.stagger) {
          e.impact = 0.19;
          this.volley(e, a, n, spread, kind, 11, speed);
        }
      });
    };
    switch (k) {
      case 0:
        this.fanAttack(e, a, 101, 2.5, 0.44, 10, "bite");
        break;
      case 1:
        this.danger(at(e, 50, a), 55, 0.34, 9, "melee", e);
        e.cd = 1.27;
        break;
      case 2:
        shot(3, 273);
        e.cd = 2.9;
        break;
      case 3:
        this.danger(e, 141, 0.85, 23, "slam", e);
        e.cd = 2.48;
        e.attack = 0.9;
        break;
      case 4:
        e.volleyAngle = a;
        shot(1, 468, "arrow");
        e.cd = 1.95;
        break;
      case 5:
        if (e.step % 2 === 1) {
          this.lineAttack(
            e,
            a,
            clamp(r + 95, 156, 376),
            47,
            0.71,
            18,
            "charge",
          );
          e.attack = 0.7;
        } else this.fanAttack(e, a, 143, 3.85, 0.69, 17);
        e.cd = 2.08;
        break;
      case 6:
        this.lineAttack(e, a, Math.min(306, r + 92), 40, 0.58, 14, "charge");
        e.cd = 1.87;
        break;
      case 7:
        this.danger(p, 78, 0.83, 10, "poison", e);
        e.cd = 3.4;
        break;
      case 8:
        this.lineAttack(e, a, 610, 43, 0.82, 20);
        e.cd = 2.42;
        e.attack = 0.86;
        break;
      case 9:
        this.fanAttack(e, a, 142, 2.4, 0.56, 14);
        e.cd = 1.44;
        break;
      case 10:
        if (
          e.step % 3 === 1 &&
          this.en.filter((v) => v.active && v.hp > 0).length < 15
        ) {
          this.spawn(0, at(e, 83, a + 0.75), { active: true, temporary: true });
          this.flare(e, 3, 90);
        } else this.danger(p, 112, 0.84, 16, "impact", e);
        e.cd = 2.8;
        break;
    }
  }
  enemies(dt) {
    let p = this.p,
      active = [];
    for (let e of this.en) {
      if (e.hp <= 0) continue;
      let r = dist(p, e);
      if (!e.active && r < 490 && this.nav.clear(e, p)) e.active = true;
      if (!e.active) continue;
      if (r > 1130 && !e.boss && !e.trial && !e.guard && e.guard !== 0) {
        e.active = false;
        e.moving = false;
        continue;
      }
      active.push(e);
      tick(
        e,
        dt,
        "slow",
        "freeze",
        "flash",
        "burn",
        "bleed",
        "tick",
        "attack",
        "stagger",
        "guardCD",
        "affixCD",
        "vulnerable",
        "controlCD",
        "poiseGuard",
        "impact",
      );
      if ((e.burn || e.bleed) && !e.tick) {
        this.hit(
          e,
          e.bleed
            ? 8 + (this.h === 2 ? 4 * this.mastery[0] : 0)
            : 7 + (this.h === 0 ? 3 * this.mastery[0] : 0),
          "dot",
          0,
          p,
          true,
        );
        e.tick = 0.48;
      }
      if (e.hp <= 0) continue;
      if (e.freeze || e.stagger) {
        e.moving = false;
        e.rush = 0;
        continue;
      }
      e.age += dt;
      e.cd = Math.max(0, e.cd - dt);
      if (e.rush > 0) {
        this.nav.move(e, e.rs * Math.min(dt, e.rush), e.ra);
        e.rush -= dt;
        this.effect("trail", e, this.lc, 0.155, { unit: { ...e } });
        continue;
      }
      let a = ang(e, p);
      if (e.crystal || (e.besieger && raid(this, e, dt))) continue;
      if (e.ob) {
        if (!e.cd && r < 673) {
          if (this.l === 1)
            this.volley(e, a, 10, TAU, "shard", 10, 184, "#80d9ff");
          else if (active.length < 13)
            this.spawn(9, at(e, 80, a), { active: true, temporary: true });
          e.cd = 4.7;
        }
        continue;
      }
      if (e.elite && !e.affixCD && r < 496) {
        e.affixCD = 5.8;
        if (e.affix === 0) this.danger(p, 84, 1.12, 11, "firepool", e);
        if (e.affix === 1)
          this.volley(e, a, 8, TAU, "shard", 10, 210, "#7bdaff");
        if (e.affix === 2) this.danger(p, 99, 1.13, 19, "lightning", e);
      }
      const reach = e.boss
        ? 128
        : [
            67,
            52,
            387,
            103,
            438,
            e.step % 2 ? 92 : 275,
            239,
            337,
            415,
            105,
            425,
          ][e.k];
      if (!e.attack) e.face = Math.cos(a) < 0 ? -1 : 1;
      e.moving = false;
      const clear = this.nav.clear(e, p);
      if (!e.cd && clear && (e.boss || r < reach + 15)) {
        if (e.boss) this.bossAction(e);
        else this.attack(e, a, r);
      } else if ((r > reach || !clear) && !e.attack) {
        let destination = clear ? p : this.nav.waypoint(e, p);
        let d = dt * e.speed * (e.slow ? 0.42 : 1) * (e.phase >= 2 ? 1.13 : 1);
        const dir = ang(e, destination);
        this.nav.move(e, d, dir);
        e.walk += d;
        e.moving = true;
        e.face = Math.cos(dir) >= 0 ? 1 : -1;
      }
    }
    for (let i = 0; i < active.length; i++) {
      let e = active[i];
      if (e.ob || e.boss) continue;
      for (let j = 0; j < active.length; j++) {
        let o = active[j];
        if (e === o) continue;
        let r = e.r + o.r;
        if (dist2(e, o) < r * r)
          this.nav.move(
            e,
            (r - dist(e, o)) * 0.127,
            ang(o, e) + (dist2(e, o) < 0.1 ? i * 0.981 : 0),
          );
      }
      if (dist(p, e) < 31) this.nav.move(e, 1.6, ang(p, e));
    }
    this.inCombat = active.some((e) => e.hp > 0 && dist2(e, p) < 680 ** 2);
    if (!this.inCombat) {
      this.idle += dt;
      if (this.idle > 5 && p.hp < p.max * 0.6)
        p.hp = Math.min(p.hp + dt * 6, p.max * 0.6);
    } else this.idle = 0;
    for (let a of this.allies) {
      tick(a, dt, "t", "cd", "attack");
      const e = this.near(a, 642, true)[0] || p,
        dir = ang(a, e);
      a.face = Math.cos(dir) < 0 ? -1 : 1;
      a.moving = dist(a, e) > 64;
      if (a.moving) {
        const step = dt * 366;
        this.nav.move(
          a,
          step,
          ang(a, this.nav.clear(a, e) ? e : this.nav.waypoint(a, e)),
        );
        a.walk += step;
      } else if (e !== p && !a.cd) {
        a.cd = 0.68;
        a.attack = 0.24;
        this.hit(e, a.damage * (1 + 0.18 * this.mastery[0]));
        this.effect("slash", a, this.c, 0.23, { ang: dir, r: 88, span: 2.5 });
      }
    }
    this.allies = this.allies.filter((a) => a.t > 0);
  }
  bossStep(dt) {
    let e = this.boss,
      frac = e.hp / e.max;
    if (e.hp <= 0) return;
    if (e.stagger > 0 || e.inv > 0) {
      if (e.inv > 0) e.inv = Math.max(0, e.inv - dt);
      return;
    }
    const phase = phaseAt(this.l, frac);
    if (phase > e.phase) {
      e.phase = phase;
      e.cd = 1.4;
      e.step = 0;
      e.inv = phaseWard;
      e.attack = 1;
      e.rush = 0;
      this.shots = this.shots.filter((s) => !s.enemy);
      this.warn = [];
      this.ring(e, this.lc, 318, 0.95);
      this.sound("ult");
      this.announce(
        phase === 3
          ? "深渊终焉"
          : ["处刑时刻", "凛冬已至", "亡者归根", "日蚀降临", "怒焰沸腾"][
              this.l
            ],
        phase === 3 ? "第三阶段" : "第二阶段",
        1.55,
      );
      this.shake = 11;
      this.later(0.93, () => {
        if (e.hp <= 0) return;
        if (this.l === 0 || this.l === 2 || this.l === 4) {
          for (let i = 0; i < 3; i++)
            this.spawn(this.cfg.roster[i], at(e, 207, (TAU * i) / 3), {
              active: true,
              temporary: true,
            });
        } else
          this.volley(
            e,
            0,
            16,
            TAU,
            this.l === 1 ? "shard" : "orb",
            13,
            238,
            this.lc,
          );
      });
    }
  }
  bossAction(e) {
    const p = this.p,
      l = this.l,
      a = ang(e, p),
      rage = e.phase >= 2;
    e.step++;
    e.cd = rage ? 1.77 : 2.19;
    e.attack = 1.15;
    let step = (e.step - 1) % 4;
    const spread = (n, delay = 0.88, offset = 0, speed = 215) => {
      this.later(delay, () => {
        if (e.hp <= 0 || e.stagger) return;
        this.volley(
          e,
          a + offset,
          n,
          TAU,
          l === 1 ? "shard" : "orb",
          15,
          speed,
          this.lc,
        );
        this.sound("thud");
      });
    };
    const announce = (s) => {
      e.casting = s;
      e.castEnd = this.t + 0.92;
    };
    const strikeRing = (n, r, delay = 1.34) => {
      for (let i = 0; i < n; i++)
        this.danger(at(p, r, (TAU * i) / n), 86, delay, 23, "lightning", e);
    };
    const wall = () => {
      let gap = clamp(
        Math.round((p.x - 240) / 175) + (p.x < 900 ? 1 : -1),
        0,
        8,
      );
      for (let i = 0; i <= 8; i++)
        if (i !== gap)
          this.lineAttack(
            pt(210 + i * 175, 214),
            Math.PI / 2,
            940,
            79,
            1.5,
            28,
            "icewall",
            e,
          );
    };
    switch (l) {
      case 0:
        if (step === 0 || step === 3) {
          announce("断头冲锋");
          this.lineAttack(
            e,
            a,
            Math.min(670, dist(e, p) + 105),
            87,
            0.93,
            28,
            "charge",
          );
        } else if (step === 1) {
          announce("横扫");
          this.fanAttack(e, a, 330, 4.1, 0.94, 26);
          if (rage) this.danger(e, 397, 1.47, 24, "slam", e, { inside: 226 });
        } else {
          announce("碎地");
          for (let j = 0; j < 5; j++)
            this.danger(
              at(e, 95 + 115 * j, a),
              98,
              0.73 + j * 0.135,
              25,
              "impact",
              e,
            );
          if (rage) spread(10);
        }
        break;
      case 1:
        if (!step) {
          announce("冰墙裂谷");
          wall();
        }
        if (step === 1 || step === 3) {
          announce("冰锥风暴");
          this.danger(e, 209, 0.82, 23, "ice", e);
          spread(15);
          if (rage) spread(15, 1.41, 0.21);
        }
        if (step === 2) {
          announce("永冻脉冲");
          this.danger(p, 268, 1.2, 30, "ice", e, { inside: rage ? 72 : 111 });
          this.danger(p, 101, 1.85, 24, "ice", e);
        }
        break;
      case 2:
        if (step === 0 || step === 2) {
          announce("毒荆蔓延");
          const anchor = pt(p.x, p.y);
          for (let j = 0; j < 4; j++)
            this.danger(
              at(anchor, j * 104, a + j * 2),
              94,
              1.1 + j * 0.21,
              16,
              "poison",
              e,
            );
          if (rage) spread(9);
        } else if (step === 1) {
          announce("吞噬亡骨");
          this.danger(e, 272, 0.91, 21, "impact", e);
          let count = 0;
          for (let o of this.en)
            if (o !== e && o.hp > 0 && o.temporary) {
              count++;
              this.bolt(o, e, this.lc);
              o.hp = 0;
            }
          e.hp = Math.min(e.max, e.hp + Math.min(2, count) * e.max * 0.026);
        } else {
          announce("复生");
          for (let i = 0; i < 4; i++)
            this.spawn(i % 2 ? 7 : 0, at(e, 180, i * 1.57), {
              active: true,
              temporary: true,
            });
          spread(10);
        }
        break;
      case 3:
        if (step % 2 === 0) {
          announce("光翼斩");
          for (let j = 0; j < (rage ? 8 : 6); j++)
            this.lineAttack(
              e,
              a + (j * TAU) / (rage ? 8 : 6),
              955,
              46,
              1.04,
              27,
            );
        } else if (step === 1) {
          announce("神罚");
          this.danger(p, 140, 0.91, 26, "lightning", e);
          strikeRing(7, 235, 1.67);
        } else {
          announce("天幕崩落");
          this.danger(e, 567, 1.24, 31, "lightning", e, { inside: 246 });
          spread(13, 1.8);
        }
        break;
      case 4:
        if (step === 0) {
          announce("狱火冲锋");
          this.lineAttack(e, a, 700, 111, 0.91, 31, "charge");
          this.danger(p, 147, 1.33, 25, "firepool", e);
        } else if (step === 1) {
          announce("灰烬潮汐");
          this.danger(e, 231, 0.9, 24, "impact", e);
          spread(15);
          if (rage) spread(15, 1.49, 0.21);
          if (e.phase === 3) spread(15, 1.97, 0.37);
        } else if (step === 2) {
          announce("深渊裂变");
          for (let j = 0; j < 6; j++)
            this.danger(
              at(p, j * 98, j * 2.42),
              104,
              1.2 + j * 0.13,
              25,
              "impact",
              e,
            );
          if (rage) this.fanAttack(e, a, 430, 2.55, 0.76, 25);
        } else {
          announce("末日之轮");
          this.danger(e, 496, 1.29, 35, "impact", e, { inside: 201 });
          if (rage) strikeRing(6, 288, 1.72);
        }
        if (e.phase === 3) {
          e.cd = 1.65;
          this.danger(p, 91, 1.15, 18, "lightning", e);
        }
    }
  }
}
