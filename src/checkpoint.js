import { pt } from "./geometry.js";

// Only persist simulation state. Timed callbacks, particles and graphics must
// never leak into storage, and boss/optional rooms must not replace the last
// overworld location.
export function recordField(b) {
  if (b.room) return;
  const { stage: s, p } = b;
  if (b.dying || p.hp <= 0) {
    delete s.vitals;
    s.position = s.respawn || null;
  } else {
    s.position = pt(p.x, p.y);
    s.vitals = {
      hp: p.hp,
      max: p.max,
      charge: p.charge,
      pots: p.pots,
      cd: p.cd.slice(),
      shield: p.shield,
    };
  }
  s.defeated = [...b.defeated];
  s.drops = b.drops.filter((d) => !d.taken).map((d) => ({ ...d }));
  s.orbs = b.loot.filter((x) => x.t > 0).map((x) => ({ ...x }));
  s.tasks = b.goals.map(({ active, count }) => ({ active: !!active, count }));
  s.sequence = b.sequence;
  s.wounds = b.en
    .filter(
      (e) => e.hp > 0 && (e.active || e.temporary || e.age > 0 || e.hp < e.max),
    )
    .map((e) => ({
      id: e.id,
      k: e.k,
      hp: e.hp,
      x: e.x,
      y: e.y,
      temporary: e.temporary,
      elite: e.elite,
      affix: e.affix,
      guard: e.guard,
      active: e.active,
      step: e.step,
      cd: e.cd,
      freeze: e.freeze,
      burn: e.burn,
      bleed: e.bleed,
      slow: e.slow,
      age: e.age,
      affixCD: e.affixCD,
      control: e.control,
    }));
}
export function restoreField(b) {
  const { stage: s, p } = b,
    v = s.vitals;
  b.drops = (s.drops || []).map((d) => ({ ...d }));
  b.loot = (s.orbs || []).map((d) => ({ ...d }));
  if (v) {
    p.hp = Math.max(1, Math.min(v.hp * (p.max / (v.max || p.max)), p.max));
    p.charge = Math.min(v.charge, b.stat.energy);
    p.pots = v.pots;
    p.cd = v.cd.slice();
    p.shield = v.shield || 0;
  }
  for (const n of b.goals) {
    const t = s.tasks?.[n.i];
    if (t && !n.done) {
      n.active = t.active;
      n.count = t.count || 0;
    }
  }
  let byId = new Map(b.en.map((e) => [e.id, e]));
  for (let w of s.wounds || []) {
    if (w.hp <= 0) continue;
    const e = w.temporary
      ? b.spawn(w.k, w, {
          id: w.id,
          temporary: true,
          active: w.active,
          elite: w.elite,
          guard: w.guard,
        })
      : byId.get(w.id);
    if (!e) continue;
    const saved = b.nav.snap(w);
    Object.assign(e, saved, {
      hp: Math.min(e.max, w.hp),
      active: w.active,
      step: w.step,
      cd: Math.max(0.35, w.cd),
      freeze: w.freeze,
      slow: w.slow,
      burn: w.burn,
      bleed: w.bleed,
      age: w.age,
      control: w.control,
      affixCD: w.affixCD,
    });
    if (e.elite && w.affix != null) b.affix(e, w.affix);
  }
  b.sequence = Math.max(b.sequence, s.sequence || 0);
}
