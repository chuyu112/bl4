import { pt, at, TAU, dist } from "./geometry.js";
import { newChallenge } from "./rush.js";
export const creatures = [
  [
    "枯骨卫",
    0,
    "盾卫",
    "裂骨横斩",
    "盾边抬起时，绕到他背后。盾前半圈都在刀锋之下。",
  ],
  [
    "血爪",
    0,
    "追猎者",
    "撕裂",
    "血爪扑到面前才会出手。后撤半步，等它的利爪落空。",
  ],
  [
    "堕火祭司",
    0,
    "咒术师",
    "三重火弹",
    "三枚火弹在远处散开。横移穿过缝隙，再贴近祭司。",
  ],
  [
    "碎铁巨兵",
    1,
    "重装卫士",
    "裂地重击",
    "铁锤高举时，沿最短路线跑出红圈。等尘土落下再回身追击。",
  ],
  [
    "白骨猎手",
    1,
    "射手",
    "穿骨箭",
    "弓弦拉满时别沿直线后退。向侧面走两步就能让箭矢落空。",
  ],
  [
    "断誓骑士",
    3,
    "重剑士",
    "突进与横扫",
    "他会先冲锋，再回身横扫。避开冲锋后，别立刻贴上去。",
  ],
  [
    "冰原狼",
    1,
    "追猎者",
    "疾扑",
    "看清雪地上的直线。让它扑空，再从侧面截住它。",
  ],
  [
    "食尸蛛",
    2,
    "伏击者",
    "腐毒",
    "毒液会落到你刚才站立的地方。保持移动，绕开留下的毒池。",
  ],
  [
    "执刑天使",
    3,
    "长枪兵",
    "贯日之枪",
    "长枪瞄准后，沿金线的垂直方向闪避，别和枪尖比速度。",
  ],
  ["熔岩猎犬", 4, "追猎者", "炽牙撕咬", "窜到猎犬两侧，避开它正面的扇形撕咬。"],
  [
    "招魂人",
    2,
    "咒术师",
    "唤骨与咒击",
    "先逼近举杖的人。给他太多时间，枯骨卫就会不断从地下爬出来。",
  ],
];
export const enemyNames = creatures.map((a) => a[0]);
export function drill(hero, hard, foe) {
  if (!Number.isInteger(foe) || !creatures[foe])
    throw RangeError("Invalid opponent");
  const run = newChallenge(hero, hard, creatures[foe][1]);
  run.challenge.pack = { foe, wave: 0, gap: 0 };
  return run;
}
// Use the ordinary AI and enemy encounter code. At the end of each round,
// the next pack enters from the other side of the arena.
export function wave(b) {
  const { foe } = b.drill;
  const n = ++b.drill.wave,
    count = 2 * n - 1;
  const center = pt(900, 582),
    turn = b.p.y >= center.y ? Math.PI * 0.5 : -Math.PI * 0.5;
  b.announce(enemyNames[foe], "狩猎演练　·　第 " + n + " 波", 1.45);
  for (let i = 0; i < count; i++) {
    let pos =
      n === 1
        ? pt(900, 403)
        : at(
            center,
            398,
            turn + Math.PI + ((i - (count - 1) / 2) * TAU) / (count + 3),
          );
    if (dist(b.p, pos) < 253)
      pos = at(
        center,
        335,
        Math.atan2(center.y - b.p.y, center.x - b.p.x) + 0.42 * i,
      );
    const target = b.spawn(foe, pos, {
      temporary: true,
      active: true,
      elite: n === 3 && i === 2,
    });
    target.hp = target.max = Math.round(
      target.max * (n === 1 ? 9.5 : n === 2 ? 4.05 : 2.86),
    );
    target.cd = 1 + 0.24 * i;
    b.burst(target, b.lc, 16, 135);
  }
}
export function stepDrill(b, dt) {
  const state = b.drill;
  if (b.ending || b.dying || b.en.some((e) => e.hp > 0)) return;
  if (state.wave === 3) {
    b.ending = 1.2;
    b.run.challenge.finish = b.run.time;
    b.warn = [];
    b.shots = [];
    b.zones = b.zones.filter((z) => !z.bad);
    b.p.inv = 2;
    b.sound("ult");
    b.ring(b.p, b.lc, 310, 0.77);
    return;
  }
  if (!state.gap) {
    state.gap = 1.63;
    b.p.inv = Math.max(b.p.inv, state.gap + 0.63);
    b.warn = [];
    b.shots = [];
    b.zones = b.zones.filter((z) => !z.bad);
    b.energy(23);
  }
  if ((state.gap -= dt) <= 0) {
    state.gap = 0;
    wave(b);
  }
}
