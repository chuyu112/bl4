// Skills, the model gallery and the playable actors share these indices.
export { character as form } from "./character.js";
export { motion as animate } from "./motion.js";
const tints = [
  0xff6732, 0x4bb3ca, 0xda3928, 0xe6b969, 0xa97bbb, 0xff4b0d, 0x2df4ff,
  0x46ec94, 0xffec67, 0xff4c0b, 0xff9534, 0xff3a0c, 0xff561f, 0xff6b28,
  0x72f3a9, 0xff8c34, 0x67e8ff, 0x88ed4e, 0xffed94, 0xff4307, 0xb444ff,
];
export const artColor = (i) => tints[i];
export const modelScale = (i) =>
  rawScale(i) * (i < 5 ? 0.84 : i < 10 ? 0.97 : 0.88);
const rawScale = (i) =>
  i < 5
    ? 1
    : i < 10
      ? [1.54, 1.7, 1.46, 1.46, 1.62][i - 5]
      : [0.69, 0.63, 0.74, 0.91, 0.72, 0.88, 0.89, 0.78, 0.85, 0.93, 0.75][
          i - 10
        ];
export const modelId = (u) => (u.boss ? 5 + u.k : u.ally ? 10 : 10 + u.k);

// Reserve the rigs of characters this area can call into a fight. Bosses
// only draw from the first three entries on a phase change (see enemies.js).
export function encounterModels(b) {
  const ids = new Set([b.h]);
  for (const e of b.en) if (!e.ob && e.hp > 0) ids.add(modelId(e));
  if (!b.drill) {
    if (b.boss) {
      if (b.l === 0 || b.l === 2 || b.l === 4)
        for (const k of b.cfg.roster.slice(0, 3)) ids.add(10 + k);
    } else if (b.vault && b.l === 0) {
      for (const k of [0, 1, 5]) ids.add(10 + k);
    } else if (!b.vault || b.l !== 4) {
      for (const k of b.cfg.roster) ids.add(10 + k);
      if (!b.vault) ids.add(10 + b.cfg.guard);
    }
  }
  // A grave oracle, a summoner, or the third boss can raise skeletons.
  if (b.h === 4 || ids.has(20) || (b.boss && b.l === 2)) ids.add(10);
  return ids;
}
