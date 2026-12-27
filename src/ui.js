import { canChallenge, foeName } from "./encounter.js";
import { order } from "./approach.js";
import { creatures } from "./menagerie.js";
import { actions, keyName, movement, skillCodes } from "./bindings.js";
import { masteries, tiers } from "./mastery.js";
import { vaults } from "./vaults.js";
import { svg, divider, ornament } from "./icons.js";
import { save, slot, time, achievements } from "./profile.js";
import { heroes, extras, sigils, talents } from "./classes.js";
import { lands, roman } from "./lands.js";
import {
  imprints,
  levelCost,
  points,
  stats,
  traits,
  slots,
  quality,
  colors,
  amount,
  score,
  cost,
  worth,
  legends,
} from "./items.js";
const keyLabel = (i) =>
  i === 0 ? "左键" : keyName(save.options, skillCodes[i]);
export const $ = (s) => document.querySelector(s);
export const btn = (a, text, k = "btn") =>
  '<button class="' + k + '" data-act="' + a + '">' + text + "</button>";
export const icon = (a, t, i, k = "tool") =>
  '<button class="' +
  k +
  '" aria-label="' +
  t +
  '" data-act="' +
  a +
  '" title="' +
  t +
  '">' +
  svg(i, 21) +
  "</button>";
export const corners = () => ornament.repeat(4);
export const glyph = (i, size = 40) =>
  '<span class="sigil">' + svg(i, size) + "</span>";
const arr = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
export const stars = () =>
  '<div class="embers">' +
  arr(
    38,
    () =>
      '<i style="left:' +
      Math.random() * 100 +
      "%;top:" +
      Math.random() * 120 +
      "%;animation-duration:" +
      (4 + Math.random() * 8) +
      "s;animation-delay:-" +
      Math.random() * 12 +
      's"></i>',
  ) +
  "</div>";
export const difficulty = () => (save.hard ? "炼狱" : "普通");
export function imageIcon(h, i) {
  return (
    '<span class="skill-art" style="--x:' +
    25 * i +
    "%;--y:" +
    25 * h +
    '%"></span>'
  );
}
export function skill(h, i, live = false) {
  const hero = heroes[h];
  return (
    '<button data-skill="' +
    i +
    '" class="skill s' +
    i +
    '">' +
    (i >= 5 ? svg(i + 11, 31) : imageIcon(h, i)) +
    (live
      ? '<span class="cd"></span><b></b><kbd>' +
        keyLabel(i) +
        "</kbd>" +
        (i === 6 ? "<u>3</u>" : "")
      : "") +
    "</button>"
  );
}
export function skills(h, live = false) {
  return '<div class="skills">' + arr(5, (i) => skill(h, i, live)) + "</div>";
}
export function skillTip(h, i, b) {
  let hero = heroes[h],
    s = hero.skills[i] || extras[i - 5],
    v = b?.p.times[i] ?? s[1],
    ru = b?.run.runes[i];
  return (
    "<header><b>" +
    s[0] +
    "</b><kbd>" +
    (i === 0 ? "左键 / " + keyName(save.options, "KeyJ") : keyLabel(i)) +
    "</kbd></header><small>冷却 " +
    Number(v.toFixed(2)) +
    " 秒" +
    (i === 4 ? "　·　消耗 " + (b?.stat.energy || 100) + " 誓能" : "") +
    "</small><p>" +
    s[2] +
    "</p>" +
    (ru
      ? '<p class="accent">' + s[1 + ru * 2] + "　" + s[2 + ru * 2] + "</p>"
      : "")
  );
}
export function toolset(mode) {
  const s = save.options;
  $("#tools").innerHTML =
    icon("mute", s.muted ? "开启声音" : "静音", s.muted ? 12 : 11) +
    (mode === "fight"
      ? icon("pause", "暂停 Esc", 15)
      : icon("help", "操作说明", 13)) +
    icon("settings", "设置", 19) +
    icon("full", "全屏", 14);
  $("#tools").className = mode;
}
export function menuView() {
  const h = save.h,
    current = heroes[h],
    run = save.runs[slot()],
    best = save.best[slot()];
  let portraits = order
    .map(
      (i, n) =>
        '<button class="pick ' +
        (i === h ? "chosen" : "") +
        '" data-act="pick:' +
        i +
        '" title="' +
        heroes[i].title +
        '" aria-label="' +
        heroes[i].title +
        '"><span style="--face:' +
        25 * i +
        "%;--cameo:" +
        (i * 100) / 6 +
        '%"></span><i></i><kbd>' +
        (n + 1) +
        "</kbd></button>",
    )
    .join("");
  return (
    '<div class="painting" style="background-image:var(--splash' +
    h +
    ')"></div><div class="menu-shade"></div>' +
    stars() +
    '<div class="brand"><i class="insignia"></i><div><b>烬 誓</b><small>EMBER OATH</small></div></div>' +
    '<div class="select"><div class="chapterline"><i></i> 选择英雄 <i></i></div><div class="picks">' +
    portraits +
    "</div>" +
    '<div class="namebar">' +
    svg(h, 37) +
    "<h1>" +
    current.title +
    '</h1></div><div class="hero-meta">' +
    current.name +
    "　 /　 " +
    current.role +
    "　 /　 " +
    (run ? "等级 " + run.level : "生命 " + current.hp) +
    "</div>" +
    '<p class="quote">' +
    current.quote +
    "</p>" +
    '<div class="signature">' +
    skills(h) +
    '</div><div class="passive"><b>' +
    current.passive[0] +
    "</b><span>" +
    current.passive[1] +
    "</span></div>" +
    '<div class="select-actions">' +
    btn(
      "new",
      run
        ? run.cleared
          ? "再入深渊"
          : run.choices
            ? "领取誓印"
            : canChallenge(run)
              ? "迎战" + foeName(run.l)
              : "继续征途"
        : "开始征途",
      "primary",
    ) +
    '<button class="difficulty" data-act="mode">' +
    svg(27, 16) +
    "<span>" +
    difficulty() +
    "</span>" +
    svg(26, 16) +
    '</button></div><div class="subaction">' +
    (run
      ? "<span>" +
        (run.cleared
          ? "本轮已通关"
          : roman[run.l] +
            " · " +
            lands[run.l].name +
            (run.arena ? " · 首领战" : run.vault ? " · 血契试炼" : "")) +
        "</span>" +
        btn("restart", "重新开始", "link")
      : "<span>五章战役　·　离线单人</span>") +
    "</div></div>" +
    '<div class="menu-foot">' +
    btn("challenges", svg(0, 21) + " 首领挑战", "text-btn") +
    btn("book", svg(25, 20) + " 残卷与战绩", "text-btn") +
    btn("records", svg(22, 20) + " 存档管理", "text-btn") +
    btn("help", svg(13, 20) + " 操作指南", "text-btn") +
    "</div>" +
    btn("inspect3d", "角色图鉴　·　试演招式　↗", "inspect-open") +
    '<div class="edition">' +
    (best ? "最佳战绩　" + time(best) + "　·　" : "") +
    "永 夜 之 门　　" +
    __GAME_VERSION__ +
    "</div>"
  );
}
export function panel(
  title,
  body,
  eyebrow = "烬 誓",
  klass = "",
  back = "back",
) {
  return (
    '<article class="panel ' +
    klass +
    '">' +
    corners() +
    icon(back, "返回", 20, "close") +
    '<div class="panel-heading"><small>' +
    eyebrow +
    "</small><h2>" +
    title +
    "</h2>" +
    divider +
    "</div>" +
    body +
    "</article>"
  );
}
export function pauseView(b) {
  const r = b.run;
  return panel(
    "暂停",
    '<div class="pauseinfo">' +
      b.cfg.name +
      "　 /　 " +
      difficulty() +
      "　 /　 " +
      time(r.time) +
      '</div><div class="pausegrid">' +
      btn("resume", "继续战斗", "primary") +
      btn("bag", "装备与锻造　B") +
      btn("talents", "技能与天赋　K") +
      btn(
        "map",
        b.vault ? "试炼规则　M" : b.arena ? "战术地图　M" : "章节地图　M",
      ) +
      btn("settings", "游戏设置") +
      btn("help", "操作指南") +
      (r.challenge
        ? b.drill
          ? btn("toDrill", "返回魔物图鉴", "link")
          : btn("challenges", "退出本次挑战", "link")
        : b.vault
          ? btn("leaveVault", "退出试炼", "link")
          : b.arena
            ? btn("retreat", "退出战斗 · 退回门前", "link")
            : "") +
      btn("menu", r.challenge ? "结束挑战并回营" : "保存并回营", "link") +
      "</div>",
    "第 " + roman[r.l] + " 章",
    "small-panel",
  );
}
export function helpView() {
  const o = save.options,
    key = (k) => keyName(o, k);
  return panel(
    "操作指南",
    '<div class="guide">' +
      [
        [
          movement(o),
          "移动。点击地面寻路，按住左键拖动可连续移动。点击敌人自动追击。",
        ],
        [
          "左键 ／ " + key("KeyJ"),
          "按住 " +
            key("KeyJ") +
            " 攻击近处敌人。按住 Shift 和左键可原地攻击。",
        ],
        [
          skillCodes
            .slice(1, 4)
            .map((c) => key(c))
            .join("　"),
          "鼠标指向目标施法。拖动技能图标或按住 Shift 和技能键瞄准，松开施放，右键取消。",
        ],
        [key("KeyF"), "誓能满后施放终极技。命中、击杀和精准闪避能积蓄誓能。"],
        [
          key("Space") + " ／ 右键",
          "向移动方向闪避。脚下出现红弧时，尽快离开即将命中的区域。",
        ],
        [
          key("Digit1") + "　／　" + key("KeyG"),
          "饮用药剂或与附近物品互动。也可以直接点击地上的物品。",
        ],
        ["B　／　K", "B 打开背包，穿戴或强化装备。K 分配技能点，随时洗点。"],
        ["M　／　Tab", "查看全图。点击可通行的地点自动寻路，按移动键取消。"],
        ["滚轮 ／ 中键", "滚轮缩放。按中键或 Alt 加左键拖动旋转，反斜杠复位。"],
        ["Esc", "暂停与设置。野外自动保存，首领战从进门时重新开始。"],
      ]
        .map(([a, b]) => "<b>" + a + "</b><span>" + b + "</span>")
        .join("") +
      "</div>" +
      btn("back", "返回"),
    "战 斗 手 册",
    "help-panel",
  );
}
export function settingsView() {
  let o = save.options;
  return panel(
    "设置",
    '<div class="prefs">' +
      [
        ["music", "音乐"],
        ["sfx", "音效"],
        ["zoom", "镜头缩放"],
      ]
        .map(([k, label]) => {
          let v = k === "zoom" ? Math.round(o[k] * 100) : o[k];
          return (
            "<label>" +
            label +
            '<input type="range" data-option="' +
            k +
            '" min="' +
            (k === "zoom" ? 90 : 0) +
            '" max="' +
            (k === "zoom" ? 135 : 100) +
            '" value="' +
            v +
            '"><output>' +
            v +
            "%</output></label>"
          );
        })
        .join("") +
      [
        ["shake", "屏幕震动"],
        ["numbers", "伤害数字"],
        ["weather", "天气粒子"],
        ["guide", "寻路指引"],
        ["warnings", "落点预警"],
        ["detail", "高清渲染"],
        ["fps", "帧率显示"],
        ["muted", "静音"],
      ]
        .map(([key, label]) =>
          btn(
            "toggle:" + key,
            label + "<span>" + (o[key] ? "开启" : "关闭") + "</span>",
            "pref " + (o[key] ? "check" : ""),
          ),
        )
        .join("") +
      "</div>" +
      '<div class="tabs">' +
      btn("controls", "战斗键位", "smallbtn") +
      btn("back", "完成", "primary") +
      "</div>",
    "声 音  /  画 面",
    "settings-panel",
  );
}
export function bookView() {
  return panel(
    "残卷与战绩",
    '<div class="journal"><div><h3>誓约战绩　' +
      Object.keys(save.achievements).length +
      " / 10</h3>" +
      achievements
        .map(
          ([key, name, desc]) =>
            '<div class="accolade ' +
            (save.achievements[key] ? "done" : "") +
            '">' +
            svg(save.achievements[key] ? 30 : 29, 18) +
            "<b>" +
            name +
            "</b><span>" +
            desc +
            "</span></div>",
        )
        .join("") +
      "</div><div><h3>失落残卷　" +
      save.book.length +
      " / 5</h3>" +
      lands
        .map(
          (m, i) =>
            '<div class="entry"><b>' +
            roman[i] +
            "　" +
            (save.book.includes(i) ? m.legend : m.name) +
            "</b><p>" +
            (save.book.includes(i) ? m.entry : "尚未寻获，留意地图上的卷轴。") +
            "</p></div>",
        )
        .join("") +
      '</div></div><p class="footnote">最高连杀 ' +
      save.record +
      "　·　通关 " +
      save.victories +
      " 次</p>",
    "永 夜 之 门",
    "journal-panel",
  );
}
export function rewardView(r) {
  return panel(
    "选择誓印",
    '<p class="center">选一枚誓印，进入下一章「' +
      (lands[r.l + 1]?.name || "永夜之门") +
      '」。强化持续至本轮结束。</p><div class="perks">' +
      r.choices
        .map((i, k) =>
          btn(
            "perk:" + i,
            '<i class="seal-token" style="--x:' +
              (i % 3) * 50 +
              "%;--y:" +
              (i > 2 ? 100 : 0) +
              '%"></i>' +
              "<b>" +
              sigils[i][0] +
              "</b><p>" +
              sigils[i][1] +
              "</p><kbd>" +
              (k + 1) +
              "</kbd>",
            "choice",
          ),
        )
        .join("") +
      '</div><div class="rewardloot">战利品　' +
      r.prize +
      "　·　已收取</div>" +
      btn("menu", "保存并回营", "link"),
    lands[r.l].name + "　·　首领已击败",
    "reward-panel",
    "menu",
  );
}
export function inventoryIcon(it) {
  const x = it.style * 20,
    y = it.slot * 20;
  return (
    '<span class="equipment" style="--x:' + x + "%;--y:" + y + '%"></span>'
  );
}
const itemCard = (it, a, selected = false, slot = 0) => {
  if (!it)
    return (
      '<span class="gear empty">' +
      (a === "wear" ? slots[slot] : "") +
      "</span>"
    );
  return (
    '<button data-act="' +
    a +
    ":" +
    it.id +
    '" class="gear q' +
    it.q +
    (selected ? " active" : "") +
    '" style="--rarity:' +
    colors[it.q] +
    '" aria-label="' +
    it.name +
    '">' +
    inventoryIcon(it) +
    (it.rank ? "<u>+" + it.rank + "</u>" : "") +
    (it.lock ? "<i>" + svg(29, 15) + "</i>" : "") +
    "</button>"
  );
};
export function itemText(it, other) {
  return (
    '<div class="item-title" style="color:' +
    colors[it.q] +
    '">' +
    it.name +
    (it.rank ? " +" + it.rank : "") +
    "</div><small>" +
    quality[it.q] +
    "　" +
    slots[it.slot] +
    "　·　装等 " +
    it.ilvl +
    '</small><div class="score">评分 ' +
    score(it) +
    (other
      ? '<span style="color:' +
        (score(it) > score(other) ? "#a7e996" : "#ef9880") +
        '">' +
        (score(it) > score(other) ? "　↑ +" : "　") +
        (score(it) - score(other)) +
        "</span>"
      : "") +
    '</div><div class="mods">' +
    it.mods
      .map(
        ([k, v]) =>
          "<span>" +
          traits[k][0] +
          "　+" +
          amount(it, v) +
          traits[k][1] +
          "</span>",
      )
      .join("") +
    "</div>" +
    (it.legend >= 0
      ? '<div class="legend">' + legends[it.legend][1] + "</div>"
      : "")
  );
}
export function bagView(b, focus) {
  let r = b.run,
    s = stats(r),
    gear = r.equipped,
    chosen =
      gear.find((it) => it?.id === focus) ||
      r.bag.find((it) => it.id === focus) ||
      r.bag[0] ||
      gear.find(Boolean);
  const page = Math.max(0, Math.floor(r.bag.indexOf(chosen) / 36)),
    pages = Math.max(1, Math.ceil(r.bag.length / 36));
  const pager =
    pages > 1
      ? '<div class="pager">' +
        btn(
          "inspect:" + r.bag[((page + pages - 1) % pages) * 36].id,
          svg(27, 19),
          "pagekey",
        ) +
        "<b>" +
        (page + 1) +
        " / " +
        pages +
        "</b>" +
        btn(
          "inspect:" + r.bag[((page + 1) % pages) * 36].id,
          svg(26, 19),
          "pagekey",
        ) +
        "</div>"
      : "";
  let equipped = chosen && gear.includes(chosen),
    old = chosen && !equipped ? gear[chosen.slot] : null;
  let item = chosen
    ? '<div class="iteminfo"><div><h4>' +
      (equipped ? "已穿戴" : "已选物品") +
      "</h4>" +
      itemText(chosen, old) +
      "</div>" +
      (old
        ? '<div class="old"><h4>当前穿戴</h4>' + itemText(old) + "</div>"
        : "") +
      "</div>"
    : '<p class="center">击败敌人或打开宝箱收集装备。<br>空部位会自动穿戴第一件掉落物。</p>';
  let id = chosen?.id,
    [g, f] = chosen ? cost(chosen) : [0, 0];
  return panel(
    "装备与锻造",
    '<div class="bagwrap"><div class="paper"><div class="likeness" style="background-image:linear-gradient(0deg,#100d0a,transparent 40%),var(--splash' +
      r.h +
      ')"></div><h3>' +
      b.hero.title +
      "<em>等级 " +
      r.level +
      '</em></h3><div class="worn">' +
      gear.map((it, i) => itemCard(it, "wear", it?.id === id, i)).join("") +
      "</div>" +
      '<div class="attributes">' +
      [
        ["生命", s.max],
        ["伤害", Math.round(s.power * 100) + "%"],
        ["暴击", Math.round(s.crit * 100) + "%"],
        ["暴伤", Math.round(s.force * 100) + "%"],
        ["减伤", Math.floor(s.mitigation * 100) + "%"],
        ["冷却缩减", Math.round((1 - s.cooldown) * 100) + "%"],
      ]
        .map(([k, v]) => "<div>" + k + " <strong>" + v + "</strong></div>")
        .join("") +
      "</div></div>" +
      '<div class="inventory"><div class="baghead"><h3>背包 <small>' +
      r.bag.length +
      " 件</small></h3>" +
      pager +
      "<span>金币 " +
      r.gold +
      "　锻材 " +
      r.parts +
      '</span></div><div class="slots">' +
      arr(36, (i) =>
        itemCard(
          r.bag[page * 36 + i],
          "inspect",
          r.bag[page * 36 + i]?.id === id,
        ),
      ) +
      '</div><div class="bagactions">' +
      btn("best", "穿戴高分装备", "smallbtn") +
      btn("sort", "整理", "smallbtn") +
      btn("recycle", "分解普通与魔法", "smallbtn") +
      "</div></div>" +
      '<div class="inspector">' +
      item +
      (chosen
        ? '<div class="equipactions">' +
          (!equipped ? btn("equip:" + id, "穿戴", "smallbtn bright") : "") +
          (chosen.rank < 3
            ? btn(
                "forge:" + id,
                "强化　" + g + " 金币 · " + f + " 锻材",
                "smallbtn",
              )
            : "<span>已强化至满级</span>") +
          (imprints(r, chosen).length
            ? btn("scribe:" + id, "铭刻威能", "smallbtn bright")
            : "") +
          btn("lock:" + id, chosen.lock ? "取消锁定" : "锁定物品", "smallbtn") +
          (!equipped && !chosen.lock
            ? btn(
                "salvage:" + id,
                "分解　+" + worth(chosen) + " 锻材",
                "smallbtn red",
              )
            : "") +
          "</div>"
        : "") +
      '</div></div><div class="tabs">' +
      (r.stage.lit && !b.room ? btn("shop", "守夜铁匠", "link") : "") +
      btn("talents", "技能与天赋　K", "link") +
      btn("resume", "返回战斗　B", "smallbtn bright") +
      "</div>",
    "行 囊  /  " + b.cfg.name,
    "bag-panel",
  );
}
export function talentView(b, advanced = false) {
  if (advanced) return masteryView(b);
  let r = b.run,
    h = b.hero,
    n = points(r);
  return panel(
    "技能与天赋",
    '<div class="talentbar"><span>' +
      h.title +
      "　·　等级 " +
      r.level +
      "</span><b>可用点数　" +
      n +
      "</b>" +
      btn("reset", "免费重置", "link") +
      '</div><div class="tree">' +
      h.skills
        .map(
          (s, i) =>
            '<div class="skillrow"><div class="root-skill" data-skill="' +
            i +
            '">' +
            imageIcon(r.h, i) +
            "<div><b>" +
            s[0] +
            "</b><span>" +
            keyLabel(i) +
            "　·　" +
            Number(b.p.times[i].toFixed(2)) +
            " 秒</span></div></div><em></em>" +
            [1, 2]
              .map((k) =>
                btn(
                  "rune:" + i + ":" + k,
                  "<i></i><b>" +
                    s[k * 2 + 1] +
                    "</b><span>" +
                    s[k * 2 + 2] +
                    "</span>",
                  "rune " + (r.runes[i] === k ? "active" : ""),
                ),
              )
              .join("") +
            "</div>",
        )
        .join("") +
      '</div><div class="passives">' +
      talents
        .map(([name, desc], i) =>
          btn(
            "passive:" + i,
            "<b>" +
              name +
              "　" +
              r.passives[i] +
              "/3</b><span>" +
              desc +
              "</span>",
            "rune " + (r.passives[i] ? "active" : ""),
          ),
        )
        .join("") +
      '</div><div class="tabs"><span>每级获得 1 点，同行强化可免费改选。</span>' +
      btn("swapstudy", "职业专精与秘印", "smallbtn") +
      btn("bag", "背包　B", "link") +
      btn("resume", "返回战斗　K", "smallbtn bright") +
      "</div>",
    "职 业 强 化",
    "talent-panel",
  );
}
function masteryView(b) {
  const r = b.run,
    h = b.hero,
    n = points(r);
  const choices = masteries[r.h]
    .map(([title, msg, skill], i) => {
      const level = r.mastery[i],
        locked = r.level < tiers[i];
      return btn(
        "mastery:" + i,
        imageIcon(r.h, skill) +
          "<div><b>" +
          title +
          "</b><p>" +
          msg +
          "</p></div>" +
          '<div class="rank">' +
          (locked
            ? tiers[i] + " 级开启"
            : arr(
                3,
                (j) => '<i class="' + (j < level ? "filled" : "") + '"></i>',
              ) +
              "<small>" +
              level +
              " / 3</small>") +
          "</div>",
        "specialize" + (locked ? " locked" : ""),
      );
    })
    .join("");
  const crests = vaults
    .map((t, i) => {
      const found = r.crests.includes(i);
      return (
        '<div class="crest ' +
        (found ? "taken" : "") +
        '" title="' +
        t.name +
        '"><i>' +
        svg(found ? i : 29, 25) +
        "</i><b>" +
        t.seal +
        "</b><span>" +
        t.reward +
        "</span></div>"
      );
    })
    .join("");
  return panel(
    "职业专精与秘印",
    '<div class="talentbar"><span>' +
      h.title +
      "　·　等级 " +
      r.level +
      "</span><b>可用点数　" +
      n +
      "</b>" +
      btn("reset", "全部天赋免费重置", "link") +
      "</div>" +
      '<div class="studies"><div class="mentor" style="background-image:linear-gradient(0deg,#100c09 0%,#100c09a6 25%,transparent 64%),var(--splash' +
      r.h +
      ')"><div><h3>' +
      h.passive[0] +
      "</h3><p>" +
      h.passive[1] +
      "</p></div></div><div>" +
      choices +
      "</div></div>" +
      '<h3 class="crest-title">血契秘印　' +
      r.crests.length +
      " / 5　<small>通过对应章节试炼获得，本轮生效。</small></h3>" +
      '<div class="crests">' +
      crests +
      "</div>" +
      '<div class="tabs"><span>专精说明为每阶效果。每阶消耗 1 技能点。</span>' +
      btn("swapstudy", "技能与天赋", "smallbtn") +
      btn("bag", "背包　B", "link") +
      btn("resume", "返回战斗　K", "smallbtn bright") +
      "</div>",
    h.name + "　/　" + h.role,
    "talent-panel",
  );
}
export function controlsView(listening) {
  const o = save.options;
  return panel(
    "战斗键位",
    '<div class="assignments">' +
      actions
        .map(([k, v]) =>
          btn(
            "bind:" + k,
            "<span>" +
              v +
              "</span><kbd>" +
              (k === listening ? "请按键" : keyName(o, k)) +
              "</kbd>",
            "mapping " + (k === listening ? "binding" : ""),
          ),
        )
        .join("") +
      "</div>" +
      "<p>点击要修改的动作，再按字母、数字、方向键或空格。重复键位会互换。<br>背包 B、技能 K、地图 M、备用背包键 I 和 Esc 保留。</p>" +
      '<div class="tabs">' +
      btn("clearbind", "恢复默认键位", "link") +
      btn("prefs", "完成", "primary") +
      "</div>",
    listening ? "按 Esc 取消本次改键" : "键盘　/　快捷操作",
    "control-panel",
    "prefs",
  );
}
const bossCraft = [
  "听见铁链响，向侧面翻滚。等他把斧头从地上拔出来再追上去。",
  "巨锤落下之前，先找冰墙上的缺口。靠近他可以躲过第二圈寒气。",
  "别在藤蔓之间停步。她举起头骨时，留意脚下长出的毒刺。",
  "光翼会在地上投下放射状的金线。站到两条线中间，等长枪落下。",
  "熔岩从旧裂缝中涌出。留一次闪避，躲过渊王最后的追击。",
];
const weapons = [
  "赤焰大剑",
  "冰晶法杖",
  "鸦翎双刃",
  "裁决战锤",
  "引魂骨杖",
  "断誓巨斧",
  "冰川重锤",
  "枯鹿杖",
  "光翼长枪",
  "裂渊魔剑",
];
export function inspectView(id, player = id < 5 ? id : save.h) {
  const mob = id >= 10,
    boss = id >= 5,
    page = id < 0 ? 3 : mob ? 2 : boss ? 1 : 0,
    index = id - 5 * page;
  const nav = arr(4, (i) =>
    btn(
      i === 3 ? "formation" : "exhibit:" + i,
      ["英雄", "首领", "魔物", "列阵"][i],
      page === i ? "selected" : "",
    ),
  );
  const chrome =
    '<div class="motion-dial" role="group" aria-label="动作速度">' +
    '<button data-act="playback:normal" aria-pressed="true" title="以正常速度播放"><i>1×</i>原速</button>' +
    '<button data-act="playback:slow" aria-pressed="false" title="I　四分之一速度"><i>¼×</i>慢放</button>' +
    '<button data-act="playback:pause" aria-pressed="false" title="K　暂停或继续"><kbd>K</kbd>定格</button>' +
    '<button data-act="playback:next" title=".　推进 1/30 秒"><kbd>.</kbd>逐帧</button></div>' +
    '<button class="bare-view" data-act="portraitMode" title="单击画面或按 Esc 恢复界面">隐藏界面</button>' +
    btn("menu", "×", "inspect-close");
  if (id === -1) {
    const names = order
      .map((i, j) =>
        btn(
          "look:" + i,
          "<small>0" + (j + 1) + "</small> " + heroes[i].title,
          "company-name",
        ),
      )
      .join("");
    return (
      '<div class="display-back formation"></div><nav class="exhibit-nav company-nav">' +
      nav +
      '</nav><div class="company-names">' +
      names +
      '</div><div class="company-help">数字 1 – 5 查看角色　·　拖动旋转　·　Shift 拖动平移　·　滚轮缩放　·　<button class="lens-home" data-act="homeCamera">镜头复位</button>　·　Esc 返回</div>' +
      chrome
    );
  }
  const [title, name] = lands[id % 5].boss.split(" · ");
  const [foe, land, role, strike, note] = creatures[index];
  const h = mob
    ? { title: foe, name: lands[land].name, role, quote: note }
    : boss
      ? { title, name, role: lands[index].name, quote: bossCraft[index] }
      : heroes[id];
  const picks = arr(mob ? 11 : 5, (i) => {
    const ix = i + page * 5;
    const style =
      "background:var(--cameos,var(--portraits)) " +
      ((ix % 7) * 100) / 6 +
      "% " +
      Math.floor(ix / 7) * 50 +
      "% / 700% 300%";
    const name = mob ? creatures[i][0] : boss ? lands[i].boss : heroes[i].title;
    return (
      '<button class="pick ' +
      (ix === id ? "chosen" : "") +
      '" data-act="look:' +
      ix +
      '" aria-label="' +
      name +
      '" title="' +
      name +
      '" aria-pressed="' +
      (ix === id) +
      '"><span style="' +
      style +
      '"></span><i></i></button>'
    );
  });
  const moves = boss
    ? ""
    : '<div class="exhibit-moves">' +
      arr(5, (i) => {
        const label = h.skills[i][0];
        const key = keyName(save.options, skillCodes[i]);
        return (
          '<button data-act="move:' +
          i +
          '" aria-label="' +
          label +
          '" title="' +
          key +
          "　" +
          label +
          '">' +
          imageIcon(id, i) +
          "<kbd>" +
          key +
          "</kbd></button>"
        );
      }) +
      "</div>";
  return (
    '<div class="display-back"></div><div class="display-info"><nav class="exhibit-nav">' +
    nav +
    "</nav><small>" +
    (mob ? "魔 物 图 鉴" : boss ? "首 领 图 鉴" : "英 雄 图 鉴") +
    "　/　" +
    String(index + 1).padStart(2, "0") +
    "</small><h2>" +
    h.title +
    "</h2><h3>" +
    h.name +
    "　·　" +
    h.role +
    "</h3><p>" +
    h.quote +
    '</p><div class="picks' +
    (mob ? " beasts" : "") +
    '">' +
    picks +
    '</div><div class="display-weapon"><span>' +
    (mob ? strike : weapons[id]) +
    "</span>" +
    btn("demoRun", "跑动", "demo-run") +
    "</div>" +
    moves +
    btn("demoSwing", "试演招式", "btn") +
    " " +
    (boss
      ? btn("exhibit:0", "更换英雄", "btn")
      : btn("confirmLook", "选择该英雄", "primary")) +
    '<div class="field-test">' +
    btn(
      "fieldTest",
      mob
        ? "三波演练　·　" + heroes[player].title + "　↗"
        : boss
          ? "用" + heroes[player].title + "挑战" + name + "　↗"
          : "首领试战　·　满誓能入场　↗",
      boss ? "primary" : "btn",
    ) +
    "</div></div>" +
    '<div class="display-hint">拖动旋转　·　Shift 拖动平移　·　滚轮缩放　·　<button class="lens-home" data-act="homeCamera">镜头复位</button>　·　Esc 返回</div>' +
    chrome
  );
}

export function drillResult(b) {
  const r = b.run,
    c = r.challenge;
  const win = b.result === "won";
  return panel(
    win ? "狩猎完成" : "演练结束",
    "<p>第 " +
      b.drill.wave +
      " 波　·　击杀 " +
      r.kills +
      "　·　用时 " +
      (c.finish ?? r.time).toFixed(1) +
      " 秒</p><p>承受伤害 " +
      Math.round(c.damage) +
      "　·　完美闪避 " +
      c.dodges +
      '</p><p class="subtle">本次演练未改变冒险进度或挑战纪录。</p>' +
      btn("toDrill", "魔物图鉴", "btn") +
      " " +
      btn("fieldTest", "再次演练", "primary"),
    heroes[r.h].title + "　/　" + creatures[b.drill.foe][0],
    "lore-panel",
    "toDrill",
  );
}
