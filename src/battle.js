import { staggerTime } from "./tactics.js";
import { onVaultKill } from "./vaults.js";
import { Enemies, inWarning } from "./enemies.js";
import { K, pt, dist, ang, clamp, at, tick, lerp } from "./geometry.js";
import { follow } from "./camera.js";
export class Battle extends Enemies {
  constructor(run, sound) {
    super(run, sound);
    this.queued = new Map();
    this.tracks = [];
    follow(this, 1);
  }
  hit(e, d, tag = "", push = 0, from = this.p, secondary = false) {
    if (!e || e.hp <= 0 || e.inv > 0 || this.result || this.dying) return;
    this.arriving = false;
    let p = this.p,
      st = this.stat,
      crit =
        this.roll() < st.crit + (p.ambush > 0 ? 0.11 * this.mastery[1] : 0) &&
        d > 10;
    let mult = st.power * (crit ? st.force : 1) * (this.stage.grace ? 1.12 : 1);
    if (this.run.crests.includes(4) && (e.elite || e.boss)) mult *= 1.12;
    if (st.leg.has(6) && (e.elite || e.boss)) mult *= 1.25;
    if (st.leg.has(7) && p.charge >= st.energy) mult *= 1.2;
    if (this.h === 2 && e.hp < e.max * (this.run.runes[0] === 2 ? 0.7 : 0.5))
      mult *= 1.4;
    if (this.h === 1 && e.freeze) mult *= 1.4 + this.mastery[0] * 0.1;
    if (e.stagger) mult *= 1.35;
    const v = Math.max(1, Math.round(d * mult));
    e.hp -= v;
    e.active = true;
    e.flash = 0.087;
    if (!secondary) e.reaction = ang(from, e);
    if (e.boss && !e.stagger && !e.poiseGuard) {
      const disruption =
        ["freeze", "stun", "daze"].includes(tag) && !e.controlCD;
      e.poise = Math.min(
        100,
        (e.poise || 0) +
          (v / e.max) * 93 +
          (disruption ? (tag === "freeze" ? 12 : 19) : 0),
      );
      if (disruption) {
        e.controlCD = 0.45;
        e.freeze = 0.17;
        e.slow = 1.25;
      }
      if (e.poise >= 100 && e.hp > 0) {
        e.stagger = staggerTime;
        e.poise = 0;
        e.poiseGuard = 5.4;
        e.attack = 0;
        e.rush = 0;
        e.cd = Math.max(e.cd, 1.15);
        this.text(e, "失衡", "#ffecae", 25);
        this.burst(e, "#f4d79c", 30, 200);
        this.sound("crash");
      }
    }
    if (tag === "ice") e.slow = 1.8;
    if (["freeze", "stun", "daze"].includes(tag) && !e.ob && !e.boss) {
      e.control = tag;
      e.freeze =
        (e.elite ? 0.66 : 1) *
        (tag === "freeze" ? 2.05 : tag === "daze" ? 2.3 : 1.11);
      e.slow = 2.2;
    }
    if (tag === "burn" || (st.leg.has(10) && !p.cast && !secondary)) e.burn = 3;
    if (tag === "bleed") e.bleed = 3;
    if (push && !e.ob)
      this.nav.move(e, push * (e.boss ? 0.14 : 1), ang(from, e));
    if (!secondary && !p.gainCD) {
      this.energy(5);
      p.gainCD = 0.19;
    }
    if (!secondary && !p.hitCD) {
      p.hitCD = 0.092;
      this.sound(crit ? "crit" : "hit");
      if (crit || (this.h === 0 && p.combo % 3 === 0)) this.stop = 0.036;
    }
    if (v > 6) {
      e.textLane = ((e.textLane || 0) + 1) % 3;
      this.text(
        { ...e, x: e.x + 23 * (e.textLane - 1), y: e.y - 12 * e.textLane },
        v,
        crit ? "#ffcf5b" : tag === "dot" ? "#ffa674" : "#fff2d9",
        crit ? 26 : tag === "dot" ? 14 : 18,
      );
    }
    this.burst({ x: e.x, y: e.y - 37 }, this.c, crit ? 10 : 4);
    if (e.hp <= 0) this.die(e);
    if (secondary) return;
    if (this.h === 3 && this.mastery[2] && !p.skyCD) {
      p.skyCD = 6;
      this.repeat(this.mastery[2], 0.23, () => {
        const a = e.hp > 0 ? e : this.near(p, 690, true)[0];
        if (!a) return;
        this.strike(a);
        this.aoe(a, 126, 43, "", 0, true);
        this.sound("zap");
      });
    }
    if (crit && st.leg.has(0) && !p.starCD) {
      p.starCD = 3;
      this.meteor(e, 98, false, true);
    }
    if (st.leg.has(11) && !p.echoCD) {
      p.echoCD = 6;
      this.chainBolt(this.near(e, 350, true)[0], 5, 67, false, true);
    }
  }
  die(e) {
    const r = this.run;
    this.burst(e, e.ob ? this.lc : "#d43725", e.ob || e.elite ? 37 : 14, 215);
    this.effect("death", e, "", 0.48, { unit: { ...e } });
    if (this.vault) onVaultKill(this, e);
    if (e.crystal) return;
    if (!this.room && !e.temporary) this.defeated.add(e.id);
    if (e.goal != null) this.objectiveDone(e.goal);
    if (e.ob) {
      this.flare(e, this.l === 1 ? 1 : 0, 192);
      this.sound("crash");
      this.shake = 6;
      this.itemDrop(e, 1);
      return;
    }
    this.decals.push({
      x: e.x,
      y: e.y,
      seed: (this.t * 800) | 0,
      t: 21,
      kind: e.k,
      face: e.face,
      elite: e.elite,
      boss: e.boss,
    });
    if (this.decals.length > 32) this.decals.shift();
    this.energy(e.elite ? 20 : 4);
    if (this.h === 0 && e.burn) this.heal(4);
    if (this.h === 1 && e.freeze && this.mastery[1]) {
      const d = this.mastery[1] * 27;
      this.later(0.067, () => {
        this.flare(e, 1, 139);
        this.aoe(e, 151, d, "ice", 0, true);
      });
    }
    if (this.h === 2 && this.p.hidden > 0)
      this.p.cd[4] = Math.max(0, this.p.cd[4] - 0.5 * this.mastery[2]);
    if (this.h === 4 && this.mastery[1]) this.energy(this.mastery[1] * 2);
    if (this.stat.siphon) this.heal(this.stat.siphon);
    if (e.boss) {
      this.ending = 1.55;
      this.warn = [];
      this.shots = [];
      this.zones = this.zones.filter((z) => !z.bad);
      this.p.inv = 4;
      this.sound("ult");
      this.shake = 15;
      this.ring(e, this.lc, 401, 1);
      this.flare(e, this.l === 1 ? 1 : this.l === 2 ? 3 : 0, 331, 1.18);
      if (r.challenge) {
        r.kills++;
        r.challenge.finish = r.time;
        return;
      }
      this.itemDrop(e, 3);
      this.run.prize = this.drops.at(-1).item.name;
      this.drops.at(-1).spoil = -1;
      this.itemDrop(e, 2);
      this.drops.at(-1).spoil = 1;
      this.grantXP(131 + this.l * 19);
      this.gold(175 + 39 * this.l, e);
      r.kills++;
      return;
    }
    if (e.elite && e.affix === 3) this.danger(e, 125, 1.1, 20, "impact");
    this.chainTime = 3.5;
    this.chain++;
    r.streak = Math.max(r.streak, this.chain);
    r.kills++;
    if (r.crests.includes(2) && r.kills % 6 === 0) this.heal(this.p.max * 0.05);
    if (this.h === 4 && r.kills % 6 === 0) this.summon(1, true);
    if (!e.temporary) {
      this.gold(Math.round(4 + this.l + this.roll() * 5), e);
      this.grantXP((e.elite ? 36 : 10) + this.l * 2);
      if (e.elite) {
        r.elites++;
        this.itemDrop(e, this.roll() < 0.215 ? 3 : 2);
        this.sound("relic");
        this.shake = 6;
      } else if (r.kills === 2 || this.roll() < 0.137) {
        const q = this.roll();
        this.itemDrop(
          e,
          q > 0.976 ? 3 : q > 0.7 ? 2 : q > 0.25 ? 1 : 0,
          r.found === 0 ? 0 : undefined,
        );
      }
    }
    if ((r.kills % 7 === 0 || e.elite) && !e.trial)
      this.loot.push({ ...pt(e.x, e.y), t: 21 });
  }
  hurt(d) {
    let p = this.p;
    if (p.inv > 0 || this.ending || this.result || this.dying) {
      if (
        p.dash > 0 &&
        !p.dashType &&
        !p.perfect &&
        p.length - p.dash <= 0.19
      ) {
        if (this.run.challenge) this.run.challenge.dodges++;
        this.energy(24);
        this.text(p, "精准闪避", "#ffdc84", 21);
        p.cd[5] *= 0.52;
        p.perfect = 0.5;
        this.sound("ready");
        this.slowmo = 0.135;
      }
      return;
    }
    if (p.shield > 0) {
      this.ring(p, this.c, 68);
      p.inv = 0.17;
      return;
    }
    let amount = Math.max(
      1,
      Math.round(
        d *
          this.difficulty *
          (this.arena ? 1.87 : 1.1) *
          (1 - this.stat.mitigation),
      ),
    );
    if (this.run.challenge) this.run.challenge.damage += Math.min(p.hp, amount);
    p.hp -= amount;
    p.inv = 0.48;
    p.recoil = 0.13;
    this.burst({ x: p.x, y: p.y - 46 }, "#dc3936", 12, 160);
    this.red = 0.34;
    this.shake = 6;
    this.text(p, "−" + amount, "#ff6b58", 23);
    this.sound("hurt");
    if (this.stat.leg.has(2) && !p.reflect) {
      p.reflect = 4;
      this.aoe(p, 212, 99, "burn", 32, true);
      this.flare(p, 0, 225);
    }
    if (p.hp <= 0) {
      if (
        this.stat.leg.has(3) &&
        !this.stage[
          this.vault ? "saveTrial" : this.arena ? "saveBoss" : "saveWild"
        ]
      ) {
        this.stage[
          this.vault ? "saveTrial" : this.arena ? "saveBoss" : "saveWild"
        ] = true;
        p.hp = Math.round(p.max * 0.35);
        p.inv = 1.8;
        this.ring(p, "#ffba59", 168);
        this.text(p, "不熄", "#ffd47d", 22);
      } else if (!this.ending) {
        this.collectAll();
        p.hp = 0;
        this.dying = 0.87;
        p.inv = 2;
        this.run.deaths++;
        this.cancelPath();
        this.checkpoint();
      }
    }
  }
  update(dt, input = { dir: null, active: new Set() }) {
    if (this.result || this.event) return;
    if (this.dying > 0) {
      this.dying = Math.max(0, this.dying - dt);
      this.t += dt;
      this.fx = this.fx.filter((f) => (f.t -= dt) > 0);
      this.shake = Math.max(0, this.shake - dt * 20);
      if (!this.dying) this.result = "dead";
      return;
    }
    if (this.stop > 0) {
      this.stop -= dt;
      for (let i of input.active)
        this.queued.set(i, {
          until: this.t + 0.26,
          pointer: input.aimed?.get(i) ?? input.pointer,
          dir: i === 5 && input.aimed?.has(i) ? null : input.dir,
        });
      return;
    }
    if (this.slowmo > 0) {
      this.slowmo -= dt;
      dt *= 0.57;
    }
    this.t += dt;
    this.run.time += dt;
    let p = this.p;
    tick(this, dt, "banner", "red", "chainTime");
    this.shake = Math.max(0, this.shake - dt * 30);
    if (!this.chainTime) this.chain = 0;
    tick(
      p,
      dt,
      "inv",
      "ambush",
      "skyCD",
      "snowCD",
      "recoil",
      "attack",
      "whirl",
      "lock",
      "hidden",
      "flame",
      "starCD",
      "echoCD",
      "gainCD",
      "hitCD",
      "reflect",
      "perfect",
      "notified",
    );
    p.shield = Math.max(0, p.shield - dt);
    for (let i = 0; i < 7; i++) p.cd[i] = Math.max(0, p.cd[i] - dt);
    this.fx = this.fx.filter((f) => (f.t -= dt) > 0);
    this.decals = this.decals.filter((f) => (f.t -= dt) > 0);
    if (this.ending) {
      for (const d of this.drops) d.t += dt;
      if ((this.ending -= dt) <= 0) {
        this.collectAll();
        this.result = "won";
      }
      return;
    }
    if (!(input.active instanceof Set)) input.active = new Set(input.active);
    let dir = this.direction(input);
    p.moving = dir != null;
    if (this.arriving) {
      p.inv = Math.max(p.inv, 1.35);
      if (p.moving) this.arriving = false;
    }
    if (p.dash > 0) this.updateDash(dt);
    else if (p.moving) {
      let d = p.speed * dt * (this.idle > 2 ? (this.room ? 1.22 : 1.52) : 1);
      const px = p.x,
        py = p.y;
      if (this.trail.length) this.nav.followRoute(p, this.trail, d);
      else this.nav.move(p, d, dir);
      p.walk += Math.hypot(p.x - px, (p.y - py) / K);
      if (p.walk > (p.nextFoot || 34)) {
        p.stride = -(p.stride || 1);
        p.nextFoot = p.walk + 68;
        this.tracks.push({
          ...at(p, p.stride * 10, dir + Math.PI / 2),
          dir,
          time: this.t,
          side: p.stride,
        });
        if (this.tracks.length > 48) this.tracks.shift();
      }
      if (!p.attack) {
        p.a = dir;
        p.face = Math.cos(dir) < 0 ? -1 : 1;
      }
    }
    for (let i of input.active)
      this.queued.set(i, {
        until: this.t + (i === 0 ? 0.08 : 0.295),
        pointer: input.aimed?.get(i) ?? input.pointer,
        dir: i === 5 && input.aimed?.has(i) ? null : dir,
      });
    for (let i of [5, 6, 4, 3, 2, 1, 0]) {
      let q = this.queued.get(i);
      if (q && (q.until < this.t || this.cast(i, q.pointer, q.dir)))
        this.queued.delete(i);
    }
    let tasks = this.tasks;
    this.tasks = [];
    for (let j of tasks) {
      j.t -= dt;
      if (j.t <= 0) j.fn();
      else this.tasks.push(j);
    }
    this.zonesStep(dt);
    this.projectiles(dt);
    this.resolveWarnings(dt);
    if (this.result || this.dying) return;
    if (!this.arriving) this.enemies(dt);
    this.worldStep(dt);
    this.en = this.en.filter((e) => e.hp > 0);
    this.objects = this.objects.filter((o) => o.hp > 0);
    if (this.fx.length > 645) this.fx.splice(0, this.fx.length - 645);
    follow(this, dt);
  }
}
