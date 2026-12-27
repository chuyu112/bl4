import { btn, panel, stars, icon, corners, difficulty } from "./ui.js";
import { time } from "./profile.js";
import { divider } from "./icons.js";
import { roman } from "./lands.js";

export const encounters = [
  [
    "没有了钟声，他们就听不见你。",
    "断头冲锋",
    "裂火向前蔓延时，向两侧闪避。戈尔举斧横扫时，绕到他背后。",
  ],
  [
    "嘘。冰下的人刚刚睡着。",
    "冰墙裂谷",
    "找到冰墙之间的空隙。环形脉冲爆发后，马上离开圆心。",
  ],
  [
    "每一根新枝，都记得一个名字。",
    "吞噬亡骨",
    "尽快消灭复生的亡骨，阻止奈薇吞噬它们回复生命。",
  ],
  [
    "日轮停下时，谁来替我看天？",
    "光翼斩",
    "远离光翼交点，穿过两道光束间的空隙。天幕崩落时靠近奥列。",
  ],
  [
    "你曾许下的每一句誓言，都在喂养我。",
    "末日之轮",
    "避开冲锋留下的火池。末日之轮的中心安全，第三阶段还会落雷。",
  ],
];
const epilogues = [
  "赫焰在熄灭的炉膛里找到了最后一点火。\n天亮前，他为镇上每一户人家点亮了灯。",
  "伊瑟在桥头唱完了母亲没唱完的歌。\n河水解冻，载着那封家书一路向南。",
  "鸦刃把双匕留在了钟楼上。\n门开时，那个等他回家的人终于笑了。",
  "索兰拆下日轮上的最后一枚齿轮，铸成钟舌。\n这一次，他听见了整座城的声音。",
  "薇迦把守墓人的名单念到最后。\n晨雾里，亡者们第一次向她道了别。",
];
export function gateView(b) {
  const m = b.cfg,
    [quote, move, hint] = encounters[b.l];
  const boxes = b.nodes.filter((n) => n.kind === "box"),
    found = boxes.filter((n) => n.used).length;
  const report = [
    ["宝箱", found + " / " + boxes.length],
    ["残卷", b.stage.taken.includes("lore") ? "已收录" : "未找到"],
    ["血契试炼", b.stage.trial ? "已完成" : "未完成"],
  ];
  return (
    '<article class="panel gate-panel" style="--foe:var(--tyrant' +
    b.l +
    ");--ink:" +
    m.color +
    '">' +
    corners() +
    '<div class="villain"><div><small>' +
    roman[b.l] +
    "　" +
    m.name +
    "　 /　" +
    difficulty() +
    "</small><h2>" +
    m.boss +
    "</h2>" +
    divider +
    "<p>“" +
    quote +
    "”</p></div></div>" +
    icon("resume", "继续探索", 20, "close") +
    '<div class="gate-content"><div class="tactic"><b>' +
    move +
    "</b><span>" +
    hint +
    "</span></div>" +
    '<div class="report">' +
    report
      .map(([k, v]) => "<span>" + k + "　<b>" + v + "</b></span>")
      .join("") +
    "</div>" +
    "<small>进门后生命、誓能与药剂回满。击败首领后无法返回本章。</small>" +
    '<div class="actions">' +
    btn("resume", "继续探索") +
    btn("boss", "迎战" + m.boss.split(" · ").at(-1) + "　↵", "primary") +
    "</div></div></article>"
  );
}
export function epilogueView(b) {
  const r = b.run;
  const data = [
    ["通关用时", time(r.time)],
    ["击杀", r.kills],
    ["精英", r.elites],
    ["最高连斩", r.streak],
    ["阵亡", r.deaths],
  ];
  return (
    '<div class="morning"></div>' +
    stars() +
    '<article class="sunrise">' +
    "<small>" +
    b.hero.title +
    "　/　" +
    difficulty() +
    "　/　第 " +
    (r.cycle + 1) +
    " 轮</small><h1>永夜已尽</h1>" +
    divider +
    "<p>" +
    epilogues[r.h].replace("\n", "<br>") +
    "</p>" +
    '<div class="finalstats">' +
    data
      .map(([k, v]) => "<div><b>" + v + "</b><span>" + k + "</span></div>")
      .join("") +
    "</div>" +
    "<div>" +
    (r.crests?.length === 5
      ? "五道秘印齐鸣，古钟从此不再沉默。"
      : "本轮秘印　" + (r.crests?.length || 0) + " / 5") +
    "　·　已保留等级与装备。</div>" +
    '<div class="actions">' +
    btn("menu", "回到营地") +
    btn("new", "深渊轮回", "primary") +
    "</div></article>"
  );
}
export function defeatText(b) {
  if (!b.arena) return "装备、经验与已完成的目标均保留。";
  return encounters[b.l][2];
}

import { vaults } from "./vaults.js";
import { inventoryIcon } from "./ui.js";
export function vaultPrompt(b, during = false) {
  const t = vaults[b.l];
  return panel(
    t.name,
    '<div class="trialpicture" style="background-image:linear-gradient(0deg,#0e0806e6,#160d0a00 62%),var(--vault' +
      b.l +
      ')"><p>“' +
      t.tale +
      "”</p></div>" +
      '<div class="timegoal"><b>限时 ' +
      t.time +
      " 秒</b>　·　" +
      t.move +
      '</div><p class="instruction">' +
      t.rule +
      "</p>" +
      '<div class="treasures">传奇装备　·　' +
      t.seal +
      "秘印　<b>" +
      t.reward +
      "</b></div>" +
      "<small>挑战时生命与药剂回满。退出后回到石碑前，保留原关卡状态。</small>" +
      '<div class="actions">' +
      (during
        ? btn("leaveVault", "退出试炼") + btn("resume", "继续试炼", "primary")
        : btn("resume", "继续探索") + btn("accept", "接受血契", "primary")) +
      "</div>",
    "可选试炼　 /　" + b.cfg.name,
    "vault-panel",
    "resume",
  );
}
export function vaultResult(b) {
  const success = b.result === "victory",
    t = b.trial;
  const claim = success
    ? '<div class="vault-prize">' +
      inventoryIcon(t.loot) +
      "<div><small>传奇装备　·　已收取</small><h3>" +
      t.loot.name +
      "</h3></div></div>" +
      '<div class="treasures">' +
      t.seal +
      "秘印　<b>" +
      t.reward +
      "</b></div><p>本轮秘印　" +
      b.run.crests.length +
      " / 5　　锻材 +" +
      (4 + b.l) +
      "　　金币 +" +
      (95 + b.l * 25) +
      "</p>"
    : "<p>" +
      (t.failure || "英雄阵亡") +
      "　·　可重新挑战</p><p>" +
      t.rule +
      "</p>";
  const actions = success
    ? btn("leaveVault", "返回" + b.cfg.zone, "primary")
    : btn("leaveVault", "返回原地") + btn("retry", "再次挑战", "primary");
  return panel(
    success ? "血契达成" : "试炼未成",
    claim + '<div class="actions">' + actions + "</div>",
    t.name,
    "vault-end",
    "leaveVault",
  );
}
