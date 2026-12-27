// Each rank costs one of the same skill points used by runes and passives.
// At level 30 a character can allocate all 29 available points.
export const tiers = [5, 10, 15];
export const masteries = [
  [
    ["薪火", "燃烧每次额外造成 3 点基础伤害。", 0],
    ["余温", "使用熔心时额外回复 6% 生命。", 3],
    ["坠星斩", "第三剑再召唤一枚陨星，每阶 28 点基础伤害。", 4],
  ],
  [
    ["寒髓", "命中冻结中的目标时，冰葬的增伤提高 10 个百分点。", 0],
    ["晶爆", "冻结中的敌人阵亡时碎裂，对周围造成 27 点基础伤害。", 2],
    ["雪迹", "闪避后原地降下暴雪，持续 0.9 秒。每 5 秒可触发一次。", 4],
  ],
  [
    ["深切", "流血每次额外造成 4 点基础伤害。", 0],
    ["藏锋", "闪避后 2 秒内暴击率提高 11 个百分点。", 2],
    ["终幕", "千影杀期间每次击杀，让千影杀的冷却减少 0.5 秒。", 4],
  ],
  [
    ["导流", "引雷、连锁闪电的电弧每阶多造成 8% 伤害。", 1],
    ["圣泉", "进入圣佑时向附近敌人释放一次 31 点基础伤害的圣光。", 2],
    ["聚雷", "命中时引落 1 道额外天雷，可叠至 3 道。每 6 秒可触发一次。", 4],
  ],
  [
    ["灵契", "骸骨守卫的伤害提高 18%。", 2],
    ["汲能", "击杀时额外获得 2 点誓能。", 3],
    ["冥军", "施放死神之翼时额外召唤 1 名骸骨守卫。", 4],
  ],
];
export function spendMastery(r, i, points) {
  if (!Number.isInteger(i) || i < 0 || i > 2) return false;
  if (r.level < tiers[i] || points <= 0 || r.mastery[i] >= 3) return false;
  r.mastery[i]++;
  return true;
}
