import { canChallenge, firstHunt } from "./encounter.js";
import { recordField, restoreField } from "./checkpoint.js";
import { makeVault, vaultStep, vaultTarget, shouldReturn } from "./vaults.js";
import { lands } from "./lands.js";
import {
  ang,
  at,
  copyPos,
  dist,
  dist2,
  from,
  pt,
  random,
  S,
  TAU,
  Terrain,
  rescaleStage,
} from "./geometry.js";
import { acquire, colors, levelCost, randomItem, stats } from "./items.js";
import { heroes } from "./classes.js";
import { enemyNames, wave, stepDrill } from "./menagerie.js";
export { enemyNames };
export const affix = ["熔爆", "霜甲", "雷狱", "亡语"];
export const labels = [
  "誓火祭坛",
  "寒冰之柱",
  "无名墓碑",
  "日轮执刑官",
  "召魔门",
];
const health = [72, 56, 65, 155, 67, 138, 76, 75, 119, 108, 128];
const speeds = [118, 183, 101, 95, 125, 134, 213, 149, 144, 205, 111];
// A legal interaction point just beside the raised brazier. The collision
// centre remains the same for map pins, guidance and click-to-interact.
function campReturn(nav, fire) {
  for (const angle of [2.82, -2.82, 2.1, 1.3, -1.7, 0.64]) {
    const place = at(fire, 118, angle);
    if (
      nav.walkable(fire, place) &&
      nav.clear(place, fire) &&
      nav.ok(place.x, place.y)
    )
      return place;
  }
  return nav.snap(fire);
}
export class World {
  constructor(run, sound = () => {}) {
    this.run = run;
    this.sound = sound;
    this.h = run.h;
    this.l = run.l;
    this.arena = run.arena;
    this.vault = !!run.vault;
    this.room = this.arena || this.vault;
    this.drill = run.challenge?.pack;
    run.crests ??= [];
    this.mastery = run.mastery ??= [0, 0, 0];
    this.hero = heroes[run.h];
    this.c = this.hero.color;
    this.cfg = lands[run.l];
    this.lc = this.cfg.color;
    this.stage = rescaleStage(run.stage);
    this.nav = new Terrain(this.cfg, this.room);
    this.t = 0;
    this.sequence = 0;
    this.en = [];
    this.fx = [];
    this.zones = [];
    this.shots = [];
    this.drops = [];
    this.loot = [];
    this.warn = [];
    this.tasks = [];
    this.allies = [];
    this.nodes = [];
    this.objects = [];
    this.notes = [];
    this.decals = [];
    this.defeated = new Set(this.stage.defeated);
    this.trail = [];
    this.interactTarget = null;
    this.attackTarget = null;
    this.scale =
      (1 + 0.61 * run.l + 0.099 * run.l ** 2) *
      (run.hard ? 1.41 : 1) *
      (1 + run.cycle * 0.7);
    this.difficulty =
      (1 + run.l * 0.27) * (run.hard ? 1.48 : 1) * (1 + 0.26 * run.cycle);
    if (run.challenge) {
      this.scale =
        [2.91, 3.42, 3.85, 4.34, 4.84][run.l] * (run.hard ? 1.36 : 1);
      this.difficulty = (1.52 + 0.15 * run.l) * (run.hard ? 1.44 : 1);
    }
    this.shake = 0;
    this.red = 0;
    this.stop = 0;
    this.reinforce = 8;
    this.chain = 0;
    this.slowmo = 0;
    this.idle = 0;
    let pos = this.room
      ? pt(900, 812)
      : this.nav.snap(this.stage.position || from(this.cfg.spawn));
    if (!this.room) {
      const camp = from(this.cfg.camp),
        st = this.stage;
      // Older checkpoints were at the centre of the fire. Leave all live
      // mid-combat positions untouched, even when crossing a camp.
      if (st.respawn && dist(st.respawn, camp) < 1)
        st.respawn = campReturn(this.nav, camp);
      if (!st.vitals && st.position && dist(pos, camp) < 1) {
        pos = campReturn(this.nav, camp);
        st.position = pt(pos.x, pos.y);
      }
    }
    this.p = {
      ...pos,
      hero: true,
      face: 1,
      a: -Math.PI / 2,
      speed: 0,
      walk: 0,
      combo: 0,
      cd: Array(7).fill(0),
      charge: this.room ? 100 : 68,
      pots: run.crests.includes(1) ? 4 : 3,
      inv: 1.35,
      shield: 0,
      attack: 0,
      dash: 0,
    };
    this.recalc(true);
    if (this.drill) wave(this);
    else if (this.vault) makeVault(this);
    else if (this.arena) {
      this.boss = this.spawn(this.l, pt(900, 383), { boss: true });
      this.boss.cd = 1.9;
      this.sound(this.l === 3 ? "bell" : "roar");
      this.announce(this.cfg.boss, "首领战", 2);
      this.burst(this.boss, this.lc, 40, 290);
    } else {
      this.populate();
      restoreField(this);
      // Give new arrivals time to read the chapter objective, move the
      // camera and choose their first cast. Mid-fight saves resume normally.
      const entry = this.stage.respawn || from(this.cfg.spawn);
      this.arriving =
        (!this.stage.position || dist(this.stage.position, entry) < 1) &&
        (!this.stage.vitals || !this.en.some((e) => e.active));
      this.bossAnnounced = this.bossReady;
      if (this.bossReady)
        this.announce(this.cfg.boss, "首领现身　·　按回车迎战", 3.4);
      else this.announce(this.cfg.zone, this.cfg.objective, 2.4);
    }
    this.lastSave = 0;
    this.view = { x: pos.x, y: pos.y };
  }
  announce(title, sub, d = 2.5) {
    this.title = title;
    this.subtitle = sub;
    this.banner = d;
  }
  note(msg, c = "#ffe3ac", item = null) {
    // Repeating a shortcut should never stack four identical hints over the fight.
    // Two real drops with the same display name must still get independent notices.
    const prior =
      !item && this.notes.find((n) => !n.item && n.msg === msg && n.c === c);
    if (prior) {
      prior.t = 3.2;
      return;
    }
    this.notes.push({ msg, c, t: 3.2, item });
    if (this.notes.length > 4) this.notes.shift();
  }
  recalc(full = false) {
    const p = this.p,
      prev = p.max || 0;
    this.stat = stats(this.run);
    Object.assign(p, {
      times: this.stat.times,
      max: this.stat.max,
      speed: this.stat.speed,
    });
    p.hp = full ? p.max : Math.min(p.max, Math.max(1, (p.hp * p.max) / prev));
    p.charge = Math.min(p.charge, this.stat.energy);
  }
  checkpoint() {
    recordField(this);
  }
  affix(e, index) {
    e.affix = index;
    e.name = affix[index] + " · " + enemyNames[e.k];
  }
  spawn(k, where, opts = {}) {
    const { boss, elite, ob } = opts;
    if (opts.id && this.defeated.has(opts.id)) {
      this.sequence++;
      return null;
    }
    const hp = Math.round(
      (boss
        ? [5450, 7200, 8850, 11100, 14300][this.l]
        : ob
          ? 670
          : health[k] * (elite ? 7.3 : 1.53)) * this.scale,
    );
    const e = {
      ...this.nav.snap(where),
      k,
      max: hp,
      hp,
      age: 0,
      cd: (this.sequence % 5) * 0.15 + 0.7,
      r: boss ? 58 : ob ? 36 : elite ? 37 : [3, 5, 10].includes(k) ? 28 : 21,
      speed: boss
        ? 130 + this.l * 7
        : ob
          ? 0
          : speeds[k] * ((this.sequence % 7) * 0.025 + 0.94),
      id: opts.id || "s" + this.sequence,
      name: boss ? this.cfg.boss : ob ? labels[this.l] : enemyNames[k],
      face: 1,
      walk: 0,
      step: 0,
      inv: 0,
      attack: 0,
      flash: 0,
      freeze: 0,
      slow: 0,
      burn: 0,
      bleed: 0,
      stagger: 0,
      phase: 1,
      active: !!(boss || opts.active),
      ...opts,
    };
    this.sequence++;
    if (elite) this.affix(e, (this.sequence + this.run.seed) % 4);
    this.en.push(e);
    return e;
  }
  populate() {
    const c = this.cfg,
      rng = random(this.run.seed + this.l * 931);
    const node = (kind, point, id, title, prop = -1, extra = {}) => {
      const n = {
        ...this.nav.snap(from(point)),
        kind,
        id,
        title,
        prop,
        used: this.stage.taken.includes(id),
        ...extra,
      };
      this.nodes.push(n);
      return n;
    };
    this.goals = c.goals.map((v, i) => {
      let o = node(
        "goal",
        v,
        "key" + i,
        labels[this.l],
        [5, 9, 10, 11, 12][this.l],
        { i, done: this.stage.done.includes(i), count: 0 },
      );
      if (!o.done) {
        if (this.l === 1 || this.l === 4)
          o.owner = this.spawn(0, o, {
            id: "object" + i,
            ob: true,
            goal: i,
            prop: o.prop,
            cd: 2,
          });
        if (this.l === 3)
          o.owner = this.spawn(8, o, {
            id: "commander" + i,
            elite: true,
            goal: i,
          });
      }
      return o;
    });
    this.gate = node("gate", c.gate, "gate", "首领之门");
    let camp = node("camp", c.camp, "camp", "守夜营火", 15);
    if (this.stage.lit)
      Object.assign(camp, { kind: "smith", used: false, title: "守夜铁匠" });
    node("shrine", c.shrine, "shrine", "祝福圣像", 4);
    node("lore", c.lore, "lore", c.legend, 7);
    node("trial", c.trial, "trial", "血契试炼", 8);
    c.chests.forEach((v, i) => node("box", v, "box" + i, "遗落宝箱", 0));
    c.packs.forEach(([x, y, num], pack) => {
      let center = from([x, y]);
      for (let j = 0; j < num; j++) {
        let v = at(center, 30 + rng() * 120, (j * TAU) / num + rng() * 0.5);
        let elite = pack > 1 && pack % 4 === 1 && j === 0;
        const type = elite
          ? c.guard
          : c.roster[Math.floor(rng() * c.roster.length)];
        this.spawn(type, v, { id: "p" + pack + "-" + j, elite, pack });
      }
      // Destructible supplies placed to the sides of travelled routes.
      if (pack % 2 === 0) {
        for (let j = 0; j < 2; j++) {
          let a = this.nav.snap(at(center, 135 + j * 40, rng() * TAU)),
            id = "crate" + pack + "-" + j;
          if (
            !this.defeated.has(id) &&
            !this.nodes.some((n) => dist(a, n) < 95)
          )
            this.objects.push({ ...a, id, prop: j ? 2 : 3, hp: 1 });
        }
      }
    });
  }
  closestNode(radius = 126) {
    const target = this.interactTarget;
    if (
      target &&
      !target.used &&
      !target.done &&
      dist(target, this.p) < radius &&
      this.nav.clear(this.p, target)
    )
      return target;
    return this.nodes
      .filter(
        (n) =>
          !(n.used || n.done) &&
          dist(n, this.p) < radius &&
          this.nav.clear(this.p, n),
      )
      .sort((a, b) => dist(a, this.p) - dist(b, this.p))[0];
  }
  get bossReady() {
    return !this.room && canChallenge(this.run);
  }
  followObjective() {
    if (this.room || this.dying || this.ending || this.result) return;
    if (this.bossReady) {
      this.cancelPath();
      this.event = "gate";
      return;
    }
    // Prioritise surviving guardians over an already lit altar. Their
    // positions may have changed if the hero left the encounter earlier.
    const target =
      this.l === 0 && this.en.find((e) => e.hp > 0 && e.guard != null);
    if (target) {
      this.cancelPath();
      this.attackTarget = target;
      this.note("已锁定祭坛守卫");
      return;
    }
    const goal = this.objective;
    if (!goal) return;
    this.interact(goal.goal != null ? this.goals[goal.goal] : goal);
  }
  get objective() {
    if (this.vault) return vaultTarget(this);
    if (this.drill) return this.en.find((e) => e.hp > 0);
    if (this.arena) return this.boss;
    if (this.stage.done.length === this.goals.length) return this.gate;
    return this.goals
      .filter((g) => !g.done)
      .map((g) => (g.owner?.hp > 0 ? g.owner : g))
      .sort((a, b) => dist2(this.p, a) - dist2(this.p, b))[0];
  }
  get command() {
    if (this.drill)
      return this.ending
        ? "演练完成"
        : this.drill.gap
          ? "迎接下一波"
          : "击败" +
            enemyNames[this.drill.foe] +
            "　·　" +
            this.drill.wave +
            " / 3";
    if (this.vault) {
      if (this.l === 2) {
        if (shouldReturn(this.trial)) return "沿着流光，返回中央归魂灯";
        if (this.trial.motes.length) return "走进青色光环拾起魂火";
      }
      return this.trial.move;
    }
    if (this.arena)
      return this.boss.phase === 1 ? "击败首领" : "狂暴阶段 · 观察预警";
    if (this.bossReady) return "首领现身　·　" + this.cfg.boss;
    if (this.l === 0)
      return this.goals.some((g) => g.active && !g.done)
        ? "消灭祭坛守卫"
        : "击杀 " + firstHunt + " 只魔物或按 G 点燃两座祭坛";
    if (this.l === 2) {
      const n = this.goals.find(
        (u) => !u.done && u.count > 0 && dist(u, this.p) < 508,
      );
      return n
        ? (dist(n, this.p) < 147 ? "守护墓碑　" : "离开了金环 · 还需 ") +
            (6 - n.count).toFixed(1) +
            " 秒"
        : "站入金环，守护墓碑 6 秒";
    }
    return this.cfg.objective;
  }
  objectiveDone(i) {
    let o = this.goals[i];
    if (!o || o.done) return;
    o.done = true;
    this.stage.done.push(i);
    this.ring(o, "#ffda7d", 165, 0.75);
    this.sound("relic");
    this.grantXP(32 + 4 * this.l);
    this.note(
      "誓印进度　" + this.stage.done.length + " / " + this.goals.length,
    );
    this.checkpoint();
    this.dirty = true;
    if (this.bossAnnounced && this.goals.every((g) => g.done))
      this.note("两座祭坛已点燃　·　回车迎战首领");
  }
  interact(n = this.closestNode()) {
    if (this.dying || this.ending || !n || n.used || n.done) return false;
    if (dist(n, this.p) > 141 || !this.nav.clear(this.p, n)) {
      this.travel(n);
      this.interactTarget = n;
      return false;
    }
    const r = this.run,
      p = this.p;
    this.arriving = false;
    this.cancelPath();
    if (n.kind === "gate") {
      if (this.trial) {
        this.note("试炼进行中，结束后再进入首领之门");
        return false;
      }
      if (!this.bossReady) {
        this.note(
          this.l === 0
            ? "再击杀 " + (firstHunt - this.run.kills) + " 只或点燃剩余祭坛"
            : "按回车追踪未完成的目标",
        );
        return false;
      }
      this.collectAll();
      this.event = "gate";
      return true;
    }
    if (n.kind === "goal") {
      if (this.l === 0 && !n.active) {
        n.active = true;
        for (let j = 0; j < 6; j++)
          this.spawn(
            j === 0 ? 5 : this.cfg.roster[j % 6],
            at(n, 170, (j * TAU) / 6),
            { elite: j === 0, active: true, guard: n.i, temporary: true },
          );
        this.ring(n, "#ff802d", 140);
        this.sound("crash");
        this.note("击败守卫，点燃祭坛");
      } else if (this.l === 2) this.note("留在光圈内，直至进度填满");
      else if (n.owner?.hp > 0) {
        this.attackTarget = n.owner;
        this.note("锁定目标 · 自动接近攻击");
      }
      return true;
    }
    if (n.kind === "trial") {
      if (this.stage.trial) return false;
      this.collectAll();
      this.event = "trial";
      return true;
    }
    if (n.kind === "smith") {
      this.event = "shop";
      return true;
    }
    if (n.kind === "camp") {
      this.stage.lit = true;
      this.stage.respawn = campReturn(this.nav, n);
      if (!n.used) {
        p.hp = p.max;
        p.pots = r.crests.includes(1) ? 4 : 3;
        p.charge = this.stat.energy;
        this.note("营火已点亮 · 补满药剂并记录重生点");
        this.sound("heal");
      }
    } else if (n.kind === "box") {
      this.itemDrop(n, 2 + (this.roll() < 0.25 ? 1 : 0));
      this.gold(64 + r.l * 15, n);
      this.sound("relic");
    } else if (n.kind === "shrine") {
      this.stage.grace = true;
      this.heal(p.max);
      this.note("圣像赐福 · 本章伤害提高 12%");
      this.sound("heal");
    } else if (n.kind === "lore") {
      if (!r.lore.includes(this.l)) r.lore.push(this.l);
      this.grantXP(65);
      this.gold(45, n);
      this.event = "lore";
    }
    this.ring(n, "#ffd080", 150);
    n.used = true;
    this.stage.taken.push(n.id);
    this.dirty = true;
    if (n.kind === "camp") {
      Object.assign(n, { kind: "smith", used: false, title: "守夜铁匠" });
      this.note("铁匠已抵达 · 再次互动可交易");
    }
    return true;
  }
  roll() {
    this.run.luck =
      ((this.run.luck ?? this.run.seed) * 1664525 + 1013904223) >>> 0;
    return this.run.luck / 4294967296;
  }
  gold(amount, spot) {
    this.run.gold += amount;
    if (amount > 15) this.text(spot, "+" + amount + " 金币", "#f5c36e", 17);
  }
  grantXP(amount) {
    let r = this.run;
    if (r.level >= 30) return;
    r.xp += amount;
    while (r.level < 30 && r.xp >= levelCost(r.level)) {
      r.xp -= levelCost(r.level);
      r.level++;
      this.recalc(true);
      this.sound("relic");
      this.ring(this.p, "#fce088", 201);
      this.note("提升至 " + r.level + " 级 · 按 K 选择强化", "#ffe391");
      this.effect("level", this.p, "#ffdc92", 1.6);
      this.dirty = true;
    }
  }
  itemDrop(a, q, slot) {
    const it = randomItem(this.run, q, slot);
    this.drops.push({ ...pt(a.x, a.y), item: it, t: 0 });
    this.burst(a, colors[it.q], 15);
    if (q === 3) this.sound("relic");
  }
  take(drop) {
    if (drop.taken) return;
    drop.taken = true;
    let it = drop.item,
      type = acquire(this.run, it);
    if (type === "装备") this.recalc();
    this.note(type + "　" + it.name, colors[it.q], it);
    this.dirty = true;
    this.sound("loot");
  }
  collectAll() {
    for (let d of this.drops) this.take(d);
    this.drops = [];
  }
  breakThings(a, r) {
    for (let o of this.objects)
      if (o.hp && dist2(a, o) < r * r) {
        o.hp = 0;
        this.defeated.add(o.id);
        this.gold(16 + this.l * 4, o);
        this.burst(o, "#fcb67b", 14);
        this.effect("wreck", o, "#b88b52", 0.5);
        if (this.roll() < 0.26) this.loot.push({ ...pt(o.x, o.y), t: 25 });
      }
  }
  cancelPath() {
    this.trail = [];
    this.interactTarget = null;
    this.attackTarget = null;
  }
  travel(a) {
    this.cancelPath();
    this.trail = this.nav.path(this.p, a);
    if (this.trail.length)
      this.effect("click", this.trail.at(-1), "#ffdf96", 0.65);
  }
  atCursor(a) {
    return this.en
      .filter(
        (e) =>
          e.hp > 0 &&
          Math.abs(a.x - e.x) < e.r + 31 &&
          a.y > e.y - (e.boss ? 205 : e.elite ? 134 : 110) &&
          a.y < e.y + 23,
      )
      .sort((u, v) => Math.abs(u.x - a.x) - Math.abs(v.x - a.x))[0];
  }
  click(a, force = false, pick = null) {
    const e = pick ? pick.enemy : this.atCursor(a);
    const node = pick
      ? pick.node
      : this.nodes.find(
          (n) =>
            !n.done &&
            !n.used &&
            Math.abs(a.x - n.x) < 65 &&
            a.y > n.y - 137 &&
            a.y < n.y + 36,
        );
    this.cancelPath();
    if (e || force) {
      this.attackTarget = e || null;
      return "attack";
    }
    if (node) {
      if (dist(node, this.p) < 133) this.interact(node);
      else {
        this.travel(node);
        this.interactTarget = node;
      }
      return "move";
    }
    this.travel(a);
    return "move";
  }
  direction(input) {
    let p = this.p;
    if (input.dir != null) {
      this.cancelPath();
      return input.dir;
    }
    let e = this.attackTarget;
    if (e?.hp > 0) {
      let range = [119, 579, 96, 585, 585][this.h];
      if (dist(e, p) > range + e.r || !this.nav.clear(p, e)) {
        const w = this.nav.waypoint(p, e, true);
        if (w !== p) return ang(p, w);
      }
      input.pointer = e;
      input.active.add(0);
      return null;
    } else this.attackTarget = null;
    let n = this.interactTarget;
    if (n && dist(n, p) < 106 && this.nav.clear(p, n)) {
      this.cancelPath();
      this.interact(n);
      return null;
    }
    while (this.trail.length && dist(p, this.trail[0]) < 0.0001)
      this.trail.shift();
    // A lunge or a knockback may have displaced us from the planned segment.
    if (this.trail.length && !this.nav.walkable(p, this.trail[0])) {
      this.trail = this.nav.path(p, this.trail.at(-1));
    }
    if (this.trail.length) return ang(p, this.trail[0]);
    return null;
  }
  worldStep(dt) {
    let p = this.p;
    if (this.vault) vaultStep(this, dt);
    else if (!this.arena) {
      if (this.bossReady && !this.bossAnnounced) {
        this.bossAnnounced = true;
        this.announce(this.cfg.boss, "首领现身　·　按回车迎战", 4.2);
        this.sound(this.l === 3 ? "bell" : "roar");
        this.dirty = true;
      }
      for (let n of this.goals)
        if (!n.done) {
          if (n.owner && !n.owner.ob && n.owner.hp > 0) copyPos(n, n.owner);
          if (
            this.l === 0 &&
            n.active &&
            !this.en.some((e) => e.guard === n.i && e.hp > 0)
          )
            this.objectiveDone(n.i);
          if (this.l === 2 && dist(n, p) < 147) {
            const was = n.count;
            n.count += dt;
            if (!was || (was < 3 && n.count >= 3))
              for (let i = 0; i < 4; i++)
                this.spawn(i === 0 ? 10 : 7, at(n, 248, (i * TAU) / 4 + 0.65), {
                  active: true,
                  temporary: true,
                });
            if (n.count >= 6) this.objectiveDone(n.i);
          }
        }
    } else if (this.drill) stepDrill(this, dt);
    else this.bossStep(dt);
    for (let d of this.drops) {
      d.t += dt;
      let r = dist(d, p);
      if (d.t > 0.52 && r < 232 && r > 42)
        this.nav.move(d, Math.min(r, dt * (420 + d.t * 70)), ang(d, p));
      if ((r < 62 && d.t > 0.32) || d.t > 8) this.take(d);
    }
    this.drops = this.drops.filter((d) => !d.taken);
    for (let o of this.loot) {
      o.t -= dt;
      if (dist(p, o) < 89 && p.hp < p.max) {
        this.heal(24 + this.l * 4);
        o.t = 0;
        this.sound("heal");
      }
    }
    this.loot = this.loot.filter((o) => o.t > 0);
    this.notes = this.notes.filter((n) => (n.t -= dt) > 0);
  }
}
