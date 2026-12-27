import { at, ang, dist, pt, TAU, clamp } from "./geometry.js";
export const vaults = [
  {
    name: "残钟地窖",
    seal: "守夜",
    reward: "生命上限 +28",
    time: 52,
    move: "守住古钟，击败三波守卫",
    tale: "铁链断了，但钟声还困在铜里。",
    rule: "三波敌人会冲向古钟。靠近敲钟者就能吸引它们，清完一波可修复 15% 的钟身。",
  },
  {
    name: "寒狱囚室",
    seal: "净雪",
    reward: "药剂携带上限 +1",
    time: 46,
    move: "击破四座冰牢，救出守夜人",
    tale: "雾气还在冰面上，一下，又一下。",
    rule: "摧毁四角的冰牢。冰墙扫过时寻找缺口，闪避能穿过冰面上的冲击。",
  },
  {
    name: "幽灯墓室",
    seal: "归魂",
    reward: "每击杀 6 名敌人回复 5% 生命",
    time: 57,
    move: "击杀提灯人，将六缕魂火送回灯台",
    tale: "他们忘了来路，却还记得灯光。",
    rule: "击败紫环标记的提灯人，走进青色光环拾起魂火。每次最多携带三缕，沿着流光送回中央灯台。",
  },
  {
    name: "逆转星盘",
    seal: "日轮",
    reward: "暴击伤害 +22%",
    time: 46,
    move: "依次点亮四枚太阳印记",
    tale: "太阳在向后走，跟上它的影子。",
    rule: "在闪亮的金环内累计停留 2.5 秒。小心转动的光束。每点亮一个印记，下一处便会显现。",
  },
  {
    name: "双生熔炉",
    seal: "焚锁",
    reward: "对精英和首领伤害 +12%",
    time: 63,
    move: "在八秒内先后击败双生守卫",
    tale: "一条链，两个心脏。它们替彼此承受死亡。",
    rule: "先把两名守卫都打至残血。第一名倒下八秒后会复生，必须在此之前击败第二名。",
  },
];
export const soulRadius = 112,
  lampRadius = 152;
export const shouldReturn = (t) =>
  t.carry > 0 && (t.carry === 3 || t.total + t.carry >= 6);
const middle = pt(900, 564);
const corners = [
  [407, 350],
  [1385, 350],
  [1385, 844],
  [407, 844],
].map(([x, y]) => pt(x, y));
function foe(b, type, a, opts = {}) {
  const e = b.spawn(type, a, {
    active: true,
    trial: true,
    temporary: true,
    ...opts,
  });
  b.ring(e, b.lc, 49);
  b.burst(e, b.lc, 9);
  return e;
}
function regulars(b, n = 3) {
  let t = b.trial;
  for (let i = 0; i < n; i++) {
    const a = (t.wave * 0.74 + i / n) * TAU;
    let x = 900 + Math.cos(a) * 645,
      y = 559 + Math.sin(a) * 310;
    foe(b, b.cfg.roster[(t.cursor++ + i) % b.cfg.roster.length], pt(x, y));
  }
}
export function makeVault(b) {
  const data = vaults[b.l];
  b.goals = [];
  const t = (b.trial = {
    ...data,
    wave: 0,
    cursor: 0,
    mid: middle,
    marks: corners,
    spawn: 1.1,
    elapsed: 0,
    hazard: 3,
    total: 0,
  });
  const place = (id, a, h = 131) => t.decor.push({ ...a, totem: id, h });
  t.decor = [];
  if (b.l === 0) {
    t.bell = 100;
    place(0, middle, 153);
    b.sound("bell");
  }
  if (b.l === 1) {
    for (let i = 0; i < 4; i++) {
      const e = foe(b, 0, corners[i], {
        ob: true,
        crystal: true,
        name: "寒冰囚笼",
        prop: 2,
      });
      e.hp = e.max = Math.round(460 * b.scale);
    }
  }
  if (b.l === 2) {
    t.motes = [];
    t.carry = 0;
    place(4, middle, 146);
  }
  if (b.l === 3) {
    t.order = [0, 2, 1, 3];
    t.hold = 0;
    t.beam = 0;
    place(6, middle, 115);
  }
  if (b.l === 4) {
    t.pair = [0, 1].map((i) => {
      const e = foe(b, i ? 9 : 5, pt(i ? 1310 : 490, 385), {
        elite: true,
        twin: i,
      });
      e.name = i ? "熔链 · 灰烬" : "熔链 · 赤焰";
      e.hp = e.max = Math.round(2190 * b.scale);
      return e;
    });
    t.revive = 0;
  }
  b.announce(data.name, "血 契 试 炼", 1.8);
}
export function onVaultKill(b, e) {
  const t = b.trial;
  if (e.crystal) {
    t.total++;
    b.flare(e, 1, 150, 0.72);
    b.sound("freeze");
    b.heal(b.p.max * 0.095);
    b.energy(14);
    b.note("解救守夜人　" + t.total + " / 4");
  }
  if (e.lantern) {
    t.motes.push(pt(e.x, e.y));
    b.ring(e, "#7becff", 85);
    b.sound("loot");
  }
  if (e.twin != null && !t.revive) {
    t.revive = 8;
    t.fallen = e.twin;
    b.announce("锁链将断", "八秒内击败另一名守卫", 1.5);
  }
}
function complete(b) {
  const r = b.run,
    t = b.trial;
  if (b.result) return;
  b.stage.trial = true;
  if (!b.stage.taken.includes("trial")) b.stage.taken.push("trial");
  r.crests ??= [];
  if (!r.crests.includes(b.l)) r.crests.push(b.l);
  b.itemDrop(b.p, 3);
  t.loot = b.drops.at(-1).item;
  b.collectAll();
  b.grantXP(105 + b.l * 14);
  b.gold(95 + b.l * 25, b.p);
  r.parts += 4 + b.l;
  r.vault = false;
  b.result = "victory";
  b.sound("bell");
}
export function vaultStatus(b) {
  const t = b.trial;
  switch (b.l) {
    case 0:
      return (
        "钟身 " +
        Math.max(0, Math.ceil(t.bell)) +
        "%　·　波次 " +
        t.wave +
        " / 3"
      );
    case 1:
      return "解救 " + t.total + " / 4";
    case 2:
      return "安葬 " + t.total + " / 6　·　携带 " + t.carry + " / 3";
    case 3:
      return "日轮 " + t.total + " / 4";
    case 4:
      return t.revive
        ? "复生倒计时 " + t.revive.toFixed(1) + " 秒"
        : "双生守卫 2 / 2";
  }
}
export function vaultTarget(b) {
  let t = b.trial;
  if (b.l === 0) return middle;
  if (b.l === 1) return b.near(b.p).find((x) => x.crystal);
  if (b.l === 2) {
    if (shouldReturn(t)) return middle;
    return (
      [...t.motes, ...b.en.filter((x) => x.lantern && x.hp > 0)].sort(
        (a, z) => dist(b.p, a) - dist(b.p, z),
      )[0] || middle
    );
  }
  if (b.l === 3) return t.marks[t.order[t.total]];
  return t.pair.filter((e) => e.hp > 0).sort((a, z) => z.hp - a.hp)[0];
}
export function vaultStep(b, dt) {
  const t = b.trial,
    p = b.p;
  if (b.result || b.dying) return;
  t.time -= dt;
  t.elapsed += dt;
  t.hazard -= dt;
  t.spawn -= dt;
  const alive = b.en.filter((e) => e.hp > 0);
  switch (b.l) {
    case 0: {
      if (!alive.length && t.wave === 3) {
        complete(b);
        return;
      }
      if (!alive.length && t.spawn <= 0) {
        if (t.wave) {
          t.bell = Math.min(100, t.bell + 15);
          b.sound("bell");
        }
        t.wave++;
        t.spawn = 3.5;
        for (let j = 0; j < 5 + t.wave * 2; j++) {
          let a = TAU * (j / (5 + t.wave * 2) + t.wave * 0.19);
          foe(
            b,
            j === 0 ? 5 : j % 3 === 0 ? 1 : 0,
            pt(900 + 665 * Math.cos(a), 562 + 332 * Math.sin(a)),
            { besieger: true, elite: j === 0 },
          );
        }
        b.note("第 " + t.wave + " 波　·　守护古钟");
      }
      if (t.bell <= 0) {
        t.failure = "古钟破碎";
        b.result = "failed";
        return;
      }
      break;
    }
    case 1: {
      if (t.total === 4) {
        complete(b);
        return;
      }
      if (t.spawn <= 0 && alive.length < 8) {
        regulars(b, 4);
        t.wave++;
        t.spawn = 7;
      }
      if (t.hazard <= 0) {
        t.hazard = 4.4;
        const gap = Math.floor((t.elapsed / 4.4) * 2.5) % 7;
        for (let i = 0; i < 7; i++)
          if (i !== gap)
            b.lineAttack(
              pt(241 + i * 219, 215),
              Math.PI / 2,
              921,
              89,
              1.6,
              19,
              "icewall",
            );
      }
      break;
    }
    case 2: {
      if (t.spawn <= 0) {
        const pending =
          t.total +
          t.motes.length +
          t.carry +
          alive.filter((e) => e.lantern).length;
        if (pending < 6) {
          for (let i = 0; i < Math.min(3, 6 - pending); i++) {
            const a = corners[(t.wave * 2 + i) % 4],
              e = foe(b, 10, a, { lantern: true, elite: true });
            e.name = "提灯人";
            e.max = e.hp = Math.round(258 * b.scale);
          }
        }
        if (alive.length < 9) regulars(b, 3);
        t.spawn = 8;
        t.wave++;
      }
      for (let i = t.motes.length - 1; i >= 0 && t.carry < 3; i--)
        if (dist(t.motes[i], p) < soulRadius) {
          t.motes.splice(i, 1);
          t.carry++;
          b.sound("loot");
          b.text(p, "魂火 " + t.carry + " / 3", "#97ffec", 19);
        }
      if (t.carry && dist(p, middle) < lampRadius) {
        t.total += t.carry;
        t.carry = 0;
        b.sound("relic");
        b.heal(p.max * 0.17);
        b.flare(middle, 3, 128);
        if (t.total >= 6) {
          complete(b);
          return;
        }
      }
      if (t.hazard <= 0) {
        b.danger(p, 113, 1.44, 12, "poison");
        t.hazard = 4.15;
      }
      break;
    }
    case 3: {
      if (t.spawn <= 0 && alive.length < 8) {
        regulars(b, 3);
        t.wave++;
        t.spawn = 5;
      }
      const a = t.marks[t.order[t.total]];
      if (a && dist(a, p) < 132) {
        t.hold += dt;
        if (t.hold >= 2.5) {
          b.ring(a, "#ffe492", 149);
          t.total++;
          t.hold = 0;
          b.sound("relic");
          b.heal(p.max * 0.13);
          if (t.total === 4) {
            complete(b);
            return;
          }
        }
      }
      if (t.hazard <= 0) {
        t.hazard = 2.12;
        t.beam += 0.49;
        for (let i = 0; i < 4; i++)
          b.lineAttack(
            middle,
            t.beam + (i * TAU) / 4,
            935,
            62,
            1.32,
            19,
            "lightning",
          );
      }
      break;
    }
    case 4: {
      if (t.pair.every((e) => e.hp <= 0)) {
        complete(b);
        return;
      }
      if (t.revive > 0) {
        t.revive = Math.max(0, t.revive - dt);
        if (!t.revive) {
          const e = t.pair[t.fallen];
          e.hp = Math.ceil(e.max * 0.39);
          e.active = true;
          e.inv = 0;
          e.cd = 1.2;
          e.rush = 0;
          e.freeze = 0;
          e.bleed = 0;
          e.burn = 0;
          b.en.push(e);
          b.burst(e, "#ff733c", 27);
          b.note("守卫复生　·　尝试同时压低两者的生命");
        }
      }
      if (t.hazard <= 0) {
        t.hazard = 3.89;
        b.danger(p, 112, 1.45, 17, "firepool");
        for (let e of t.pair)
          if (e.hp > 0)
            b.volley(e, ang(e, p), 6, TAU, "orb", 13, 198, "#ff752a");
      }
      break;
    }
  }
  if (t.time <= 0) {
    t.failure = "试炼超时";
    b.result = "failed";
  }
}
// Bell raiders pursue the altar unless the player draws their attention.
export function raid(b, e, dt) {
  if (!e.besieger || dist(b.p, e) < 186) return false;
  const a = ang(e, middle),
    r = dist(e, middle);
  e.moving = r > 80;
  if (!e.attack) e.face = Math.cos(a) < 0 ? -1 : 1;
  if (e.moving) {
    const d = e.speed * dt * (e.slow ? 0.45 : 1);
    e.walk += d;
    b.nav.move(e, d, a);
  } else if (e.cd <= 0) {
    e.cd = 1.9;
    e.attack = 0.55;
    b.later(0.52, () => {
      if (e.hp > 0 && !e.freeze && dist(e, middle) < 112) {
        b.trial.bell -= e.elite ? 9 : 4.5;
        b.burst(middle, "#ff8651", 11);
        b.sound("thud");
        b.text(middle, "−" + (e.elite ? 9 : 4.5), "#ff845f");
      }
    });
  }
  return true;
}
