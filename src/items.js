import { heroes } from "./classes.js";
import { clamp, random, S } from "./geometry.js";
export const slots = ["武器", "头盔", "胸甲", "战靴", "戒指", "护符"];
export const quality = ["普通", "魔法", "稀有", "传奇"],
  colors = ["#d2c2ae", "#7abfff", "#f4d364", "#ff903b"];
export const traits = {
  damage: ["伤害", "%", 5],
  health: ["生命", "", 15],
  armor: ["护甲", "", 6],
  speed: ["移速", "%", 3],
  crit: ["暴击", "%", 3],
  haste: ["冷却缩减", "%", 3],
  force: ["暴击伤害", "%", 10],
  grace: ["誓能获取", "%", 9],
};
const names = ["焚誓", "凛冬", "绯影", "狮心", "夜幕", "失落"];
const weapons = ["赤焰大剑", "冰晶法杖", "鸦翎双刃", "裁决战锤", "引魂骨杖"];
const slotKey = ["damage", "health", "armor", "speed", "crit", "haste"];
export const legends = [
  ["彗星之痕", "暴击落下一枚陨星，每 3 秒触发一次。"],
  ["夺命", "每次击杀额外回复 6 点生命。"],
  ["逆火", "被击中时迸发震荡波，冷却 4 秒。"],
  ["不熄", "受到致命伤害时回复 35% 生命，每场景一次。"],
  ["霜行", "闪避时冻住身边敌人。"],
  ["追光", "闪避结束时释放八道电弧。"],
  ["逆鳞", "对精英和首领的伤害提升 25%。"],
  ["破晓", "誓能满时所有攻击额外造成 20% 伤害。"],
  ["空鸣", "使用终极技后重置三个职业技能的冷却。"],
  ["蚀月", "终极技只需 75 点誓能。"],
  ["焦灼", "普攻点燃目标。"],
  ["共鸣", "每隔 6 秒，下一次命中触发连锁雷霆。"],
];
export function newRun(
  h,
  hard = false,
  seed = (Math.random() * 4294967296) >>> 0,
) {
  return {
    version: 2,
    seed,
    h,
    hard,
    l: 0,
    cycle: 0,
    level: 1,
    xp: 0,
    gold: 0,
    parts: 0,
    equipped: Array(6).fill(null),
    bag: [],
    nextId: 1,
    perks: [],
    runes: [0, 0, 0, 0, 0],
    mastery: [0, 0, 0],
    passives: [0, 0, 0, 0, 0],
    lore: [],
    kills: 0,
    elites: 0,
    time: 0,
    deaths: 0,
    streak: 0,
    found: 0,
    stage: freshStage(),
    arena: false,
    vault: false,
    crests: [],
    known: [],
  };
}
export function freshStage() {
  return {
    pitch: S,
    defeated: [],
    taken: [],
    done: [],
    revealed: [],
    lit: false,
    trial: false,
    grace: false,
  };
}
export function levelCost(lv) {
  return lv >= 30 ? 0 : 90 + lv * 27;
}
export function points(r) {
  return Math.max(
    0,
    r.level -
      1 -
      r.runes.filter(Boolean).length -
      r.passives.reduce((a, b) => a + b, 0) -
      (r.mastery || []).reduce((a, b) => a + b, 0),
  );
}
export function itemName(slot, style, legend) {
  const base = slot === 0 ? weapons[style] : names[style] + slots[slot];
  return legend < 0 ? base : legends[legend][0] + " · " + base;
}
export function randomItem(run, q, slot) {
  const id = run.nextId++,
    rng = random(run.seed + id * 47591),
    n = (m) => Math.floor(rng() * m);
  slot = slot ?? n(6);
  let ilvl = run.l * 3 + run.cycle * 7 + 1 + n(3) + (run.hard ? 1 : 0),
    legend = q === 3 ? (slot * 2 + n(2) + 10) % 12 : -1;
  const style = slot === 0 ? run.h : n(6);
  let title = itemName(slot, style, legend);
  const keys = [slotKey[slot]],
    pool = Object.keys(traits);
  for (let i = 0; i < Math.min(2, q); i++) {
    let extra = pool.filter((k) => !keys.includes(k));
    keys.push(extra[n(extra.length)]);
  }
  const mods = keys.map((key, i) => [
    key,
    Math.max(
      1,
      Math.round(
        traits[key][2] *
          (1 + Math.min(ilvl, 30) * 0.055 + 0.27 * q) *
          (0.95 + rng() * 0.24) *
          (i ? 0.59 : 1),
      ),
    ),
  ]);
  return { id, slot, style, name: title, q, ilvl, legend, mods, rank: 0 };
}
export const amount = (it, val) => Math.ceil(val * (1 + it.rank * 0.18));
export const score = (it) =>
  it
    ? Math.round(
        it.mods.reduce(
          (s, [k, v]) => s + (amount(it, v) / traits[k][2]) * 10,
          0,
        ) + (it.legend >= 0 ? 12 : 0),
      )
    : 0;
export const worth = (it) => [1, 2, 4, 9][it.q] + it.rank;
export const cost = (it) => [
  35 * (it.rank + 1) * (it.q + 1),
  1 + it.q + it.rank,
];
export function acquire(run, item) {
  run.found++;
  if (!run.equipped[item.slot]) {
    run.equipped[item.slot] = item;
    return "装备";
  }
  // A full page creates another page. Recycling is always a player's choice.
  run.bag.unshift(item);
  return "拾取";
}
export function equip(run, id) {
  let k = run.bag.findIndex((i) => i.id === id);
  if (k < 0) return false;
  let it = run.bag[k],
    old = run.equipped[it.slot];
  run.equipped[it.slot] = it;
  if (old) run.bag[k] = old;
  else run.bag.splice(k, 1);
  return true;
}
export function salvage(run, id) {
  let k = run.bag.findIndex((i) => i.id === id && !i.lock);
  if (k < 0) return false;
  let it = run.bag.splice(k, 1)[0];
  run.parts += worth(it);
  if (it.legend >= 0) {
    run.known ??= [];
    if (!run.known.includes(it.legend)) run.known.push(it.legend);
  }
  return true;
}
export function improve(run, it) {
  if (!it || it.rank >= 3) return false;
  let [gold, parts] = cost(it);
  if (run.gold < gold || run.parts < parts) return false;
  run.gold -= gold;
  run.parts -= parts;
  it.rank++;
  return true;
}
export function stats(run) {
  const hero = heroes[run.h],
    p = run.passives,
    n = (i) => run.perks.filter((a) => a === i).length;
  const a = {
      damage: 0,
      health: 0,
      armor: 0,
      speed: 0,
      crit: 0,
      haste: 0,
      force: 0,
      grace: 0,
    },
    leg = new Set();
  for (let it of run.equipped)
    if (it) {
      for (let [key, v] of it.mods) a[key] += amount(it, v);
      if (it.legend >= 0) leg.add(it.legend);
    }
  let cooldown = (1 - clamp((a.haste + 4 * p[3]) / 100, 0, 0.4)) * 0.87 ** n(2);
  return {
    leg,
    max: Math.round(
      hero.hp +
        (run.crests?.includes(0) ? 28 : 0) +
        9 * (run.level - 1) +
        a.health +
        55 * n(1) +
        p[1] * 22,
    ),
    power:
      (1 + 0.039 * (run.level - 1)) *
      (1 + (a.damage + 7 * p[0]) / 100) *
      (1 + 0.18 * n(0)),
    mitigation: a.armor / (a.armor + 69),
    crit: Math.min(0.88, 0.12 + (a.crit + p[4] * 4) / 100 + n(5) * 0.14),
    force: 1.8 + a.force / 100 + (run.crests?.includes(3) ? 0.22 : 0),
    speed:
      hero.speed *
      (1 + Math.min(0.68, a.speed / 100 + 0.05 * p[2] + 0.14 * n(4))),
    siphon: 4 * n(3) + (leg.has(1) ? 6 : 0),
    times: hero.skills
      .map(([, t], i) => t * (i ? cooldown : 1))
      .concat([1.55 * (n(4) ? 0.5 : 1), 5]),
    grace: 1 + a.grace / 100,
    energy: leg.has(9) ? 75 : 100,
    cooldown,
  };
}

// Once a legendary has been dismantled its effect can be engraved on the
// corresponding type of rare gear, even several chapters later.
export function imprints(r, it) {
  if (!it || it.q !== 2) return [];
  return (r.known || []).filter(
    (k) => Math.floor(((k + 2) % 12) / 2) === it.slot,
  );
}
export function engrave(r, it, k) {
  if (!imprints(r, it).includes(k) || r.gold < 145 || r.parts < 6) return false;
  r.gold -= 145;
  r.parts -= 6;
  it.legend = k;
  it.q = 3;
  it.name = legends[k][0] + " · " + it.name;
  return true;
}
export function stock(r) {
  if (r.stage.stock) return r.stage.stock;
  let roll = r.stage.refresh || 0;
  const legendSlot = (r.l + roll * 5 + r.cycle * 3 + 2) % 6;
  const normalSlot = (legendSlot + 3) % 6;
  return (r.stage.stock = [0, normalSlot || 1, legendSlot].map((slot, k) => ({
    item: randomItem(r, k === 2 ? 3 : 2, slot),
    price: (k === 2 ? 425 : k === 1 ? 165 : 209) + r.l * (k === 2 ? 45 : 22),
  })));
}
export function purchase(r, k) {
  const shelf = stock(r),
    entry = shelf[k];
  if (!entry || entry.sold || entry.price > r.gold) return false;
  r.gold -= entry.price;
  acquire(r, entry.item);
  entry.sold = true;
  return true;
}
export function restock(r) {
  if (r.gold < 75) return false;
  r.gold -= 75;
  delete r.stage.stock;
  r.stage.refresh = (r.stage.refresh || 0) + 1;
  stock(r);
  return true;
}
