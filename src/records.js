// Character files contain no settings, account-wide counters or native code.
// Reconstruct the run from known fields only. Never render labels from a file.
import { newRun, freshStage, traits, itemName } from "./items.js";
import { lands } from "./lands.js";
import { rescaleStage, S, W, H } from "./geometry.js";
const format = "ember-oath-hero";
export const fileLimit = 3 * 1024 * 1024;
export const profileSlot = (r) => r.h + "-" + Number(r.hard);
export function packCharacter(run, best) {
  return JSON.stringify({ format, version: 2, run, best: best || null });
}
function check(ok) {
  if (!ok) throw new Error("Invalid Ember Oath character data");
}
const num = (n, min = 0, max = 1e12) => {
  check(Number.isFinite(n) && n >= min && n <= max);
  return n;
};
const int = (value, max, min = 0) => {
  check(Number.isSafeInteger(value));
  return num(value, min, max);
};
const flag = (f) => {
  check(f === undefined || typeof f === "boolean");
  return !!f;
};
const list = (a, n, f, min = 0) => {
  check(Array.isArray(a) && a.length >= min && a.length <= n);
  return a.map(f);
};
const ints = (a, n, max, min = 0) => list(a, n, (v) => int(v, max), min);
const loc = (o) => ({ x: num(o.x, 0, W + 20), y: num(o.y, 0, H + 30) });
function safeID(id) {
  check(typeof id === "string" && /^[A-Za-z][a-zA-Z0-9-]{0,47}$/.test(id));
  return id;
}
function safeItem(o) {
  const id = int(o.id, 1e9, 1),
    slot = int(o.slot, 5),
    style = int(o.style, slot === 0 ? 4 : 5);
  const q = int(o.q, 3),
    ilvl = int(o.ilvl, 1e7, 1),
    rank = int(o.rank, 3);
  const legend = int(o.legend, 11, -1);
  check((q === 3) === legend >= 0);
  check(legend < 0 || Math.floor(((legend + 2) % 12) / 2) === slot);
  const mods = list(
    o.mods,
    3,
    (m) => {
      check(
        Array.isArray(m) &&
          m.length === 2 &&
          typeof m[0] === "string" &&
          Object.hasOwn(traits, m[0]),
      );
      return [m[0], int(m[1], 10000, 1)];
    },
    1,
  );
  const item = {
    id,
    slot,
    style,
    name: itemName(slot, style, legend),
    q,
    ilvl,
    legend,
    mods,
    rank,
  };
  if (o.lock != null) item.lock = flag(o.lock);
  return item;
}
function restoreStage(o, l) {
  let s = freshStage(),
    n = lands[l].goals.length;
  s.defeated = list(o.defeated, 512, safeID);
  s.taken = list(o.taken, 48, safeID);
  s.done = ints(o.done, n, n - 1);
  check(new Set(s.done).size === s.done.length);
  for (const k of [
    "lit",
    "trial",
    "grace",
    "saveBoss",
    "saveWild",
    "saveTrial",
  ])
    if (k in o) s[k] = flag(o[k]);
  for (const k of ["respawn", "position"]) if (o[k]) s[k] = loc(o[k]);
  if (o.vitals) {
    const v = o.vitals;
    s.vitals = {
      hp: num(v.hp),
      max: num(v.max, 1),
      charge: num(v.charge),
      pots: int(v.pots, 4),
      cd: list(v.cd, 7, (n) => num(n), 7),
      shield: num(v.shield || 0),
    };
  }
  if (o.refresh != null) s.refresh = int(o.refresh, 1e7);
  if (o.stock)
    s.stock = list(
      o.stock,
      3,
      (e) => ({
        item: safeItem(e.item),
        price: int(e.price, 99999),
        sold: flag(e.sold),
      }),
      3,
    );
  if (o.sequence != null) s.sequence = int(o.sequence, 1e9);
  if (o.drops)
    s.drops = list(o.drops, 400, (d) => ({
      ...loc(d),
      item: safeItem(d.item),
      t: num(d.t),
    }));
  if (o.orbs) s.orbs = list(o.orbs, 400, (d) => ({ ...loc(d), t: num(d.t) }));
  if (o.tasks)
    s.tasks = list(o.tasks, n, (t) => ({
      active: flag(t.active),
      count: num(t.count),
    }));
  if (o.wounds)
    s.wounds = list(o.wounds, 450, (w) => {
      const e = {
        ...loc(w),
        id: safeID(w.id),
        k: int(w.k, 10),
        hp: num(w.hp),
        temporary: flag(w.temporary),
        elite: flag(w.elite),
        active: flag(w.active),
      };
      if (w.affix != null) e.affix = int(w.affix, 3);
      if (w.guard != null) e.guard = int(w.guard, n - 1);
      for (let k of [
        "step",
        "cd",
        "freeze",
        "burn",
        "bleed",
        "slow",
        "age",
        "affixCD",
      ])
        if (w[k] != null) e[k] = num(w[k]);
      if (w.control != null) {
        check(["stun", "daze", "freeze"].includes(w.control));
        e.control = w.control;
      }
      return e;
    });
  check(o.pitch == null || o.pitch === S);
  s.pitch = o.pitch;
  return rescaleStage(s);
}
export function rebuildRun(input) {
  check(input.version === 2);
  const r = newRun(
    int(input.h, 4),
    flag(input.hard),
    int(input.seed, 4294967295),
  );
  r.l = int(input.l, 4);
  r.time = num(input.time);
  r.level = int(input.level, 30, 1);
  for (let k of [
    "xp",
    "gold",
    "parts",
    "kills",
    "elites",
    "deaths",
    "streak",
    "found",
    "cycle",
    "nextId",
  ])
    r[k] = int(input[k], 1e12);
  if (input.luck != null) r.luck = int(input.luck, 4294967295);
  r.runes = ints(input.runes, 5, 2, 5);
  r.mastery = ints(input.mastery || [0, 0, 0], 3, 3, 3);
  r.passives = ints(input.passives, 5, 3, 5);
  r.perks = ints(input.perks, 5, 5);
  r.lore = ints(input.lore, 5, 4);
  r.crests = ints(input.crests || [], 5, 4);
  r.known = ints(input.known || [], 12, 11);
  r.arena = flag(input.arena);
  r.vault = flag(input.vault);
  check(!(r.arena && r.vault));
  if (input.cleared) {
    r.cleared = flag(input.cleared);
    check(r.l === 4);
  }
  if (input.choices) {
    check(r.l < 4 && !r.vault);
    r.choices = ints(input.choices, 3, 5, 3);
    check(new Set(r.choices).size === 3);
  }
  if (input.prize) {
    check(
      typeof input.prize === "string" &&
        /^[\u3400-\u9fff ·]{1,36}$/.test(input.prize),
    );
    r.prize = input.prize;
  }
  if (input.legacy) r.legacy = flag(input.legacy);
  r.equipped = list(
    input.equipped,
    6,
    (m, i) => {
      if (m === null) return null;
      const it = safeItem(m);
      check(it.slot === i);
      return it;
    },
    6,
  );
  r.bag = list(input.bag, 12000, safeItem);
  const gear = [...r.equipped, ...r.bag].filter(Boolean);
  check(
    new Set(gear.map((it) => it.id)).size === gear.length &&
      gear.every((it) => it.id < r.nextId),
  );
  r.stage = restoreStage(input.stage, r.l);
  return r;
}
export function unpackCharacter(text) {
  check(
    typeof text === "string" &&
      text.length > 0 &&
      new TextEncoder().encode(text).byteLength <= fileLimit,
  );
  const o = JSON.parse(text);
  check(o.format === format && o.version === 2);
  return { run: rebuildRun(o.run), best: o.best == null ? null : num(o.best) };
}
