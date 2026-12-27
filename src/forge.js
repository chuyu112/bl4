import {
  stock,
  imprints,
  legends,
  slots,
  score,
  quality,
  colors,
  amount,
  traits,
} from "./items.js";
import { btn, panel, inventoryIcon, itemText } from "./ui.js";

const words = [
  "拿稳。剑身上有些火星，等它们自己灭。",
  "看这些冰纹。铁冷到了极点，也会开花。",
  "我来这里还一个人情。墓碑上那些名字，我都认得。",
  "有人用黄金铸笼子，有人用它来做钥匙。你想要哪种？",
  "最后一炉。把那扇门关上，我就能回家了。",
];
export function shopView(b) {
  const r = b.run,
    wares = stock(r);
  const cards = wares
    .map(({ item, price, sold }, i) => {
      const delta = score(item) - score(r.equipped[item.slot]);
      return (
        '<div class="ware ' +
        (sold ? "sold" : "") +
        '" style="--hue:' +
        colors[item.q] +
        '">' +
        '<div class="showcase">' +
        inventoryIcon(item) +
        "</div>" +
        "<small>" +
        quality[item.q] +
        "　" +
        slots[item.slot] +
        "　·　装等 " +
        item.ilvl +
        "</small>" +
        "<h3>" +
        item.name +
        '</h3><div class="gear-score">评分 ' +
        score(item) +
        '　<span style="color:' +
        (delta >= 0 ? "#a6df95" : "#e99a89") +
        '">' +
        (delta >= 0 ? "+" : "") +
        delta +
        "</span></div>" +
        '<div class="costmods">' +
        item.mods
          .map(
            ([key, v]) =>
              "<div>" +
              traits[key][0] +
              "　+" +
              amount(item, v) +
              traits[key][1] +
              "</div>",
          )
          .join("") +
        "</div>" +
        (item.legend !== -1
          ? '<div class="spell">' + legends[item.legend][1] + "</div>"
          : "") +
        (sold
          ? '<span class="soldtext">已购入</span>'
          : btn(
              "purchase:" + i,
              price + " 金币　购入",
              "smallbtn" + (price <= r.gold ? " bright" : ""),
            )) +
        "</div>"
      );
    })
    .join("");
  return panel(
    "守夜铁匠",
    '<div class="shopline"><span>金币　' +
      r.gold +
      "　　锻材　" +
      r.parts +
      "</span>" +
      btn("refresh", "更换一批　75 金币", "link") +
      "</div>" +
      '<div class="market"><div class="artificer"><div><b>铸钟人 · 卢恩</b><p>“' +
      words[r.l] +
      "”</p></div></div>" +
      cards +
      "</div>" +
      '<p class="merchant-note">商店随章节更新。分解传奇装备可收录威能，在背包中为同部位的稀有装备铭刻。</p>' +
      '<div class="tabs">' +
      btn("bag", "装备与锻造　B", "smallbtn") +
      btn("resume", "返回战斗", "smallbtn bright") +
      "</div>",
    b.cfg.name + "　/　营火已点亮",
    "shop-panel",
    "resume",
  );
}
export function imprintView(r, it) {
  const list = imprints(r, it);
  return panel(
    "铭刻威能",
    '<div class="imprint-header">' +
      inventoryIcon(it) +
      "<div>" +
      itemText(it, null) +
      "</div></div>" +
      '<div class="imprint-grid">' +
      list
        .map((k) =>
          btn(
            "imprint:" + it.id + ":" + k,
            "<strong>" +
              legends[k][0] +
              "</strong><span>" +
              legends[k][1] +
              "</span>",
            "enchant-choice",
          ),
        )
        .join("") +
      "</div>" +
      "<p>每次铭刻消耗 145 金币和 6 锻材，保留属性与强化等级。<br>现有　" +
      r.gold +
      " 金币　·　" +
      r.parts +
      " 锻材</p>" +
      btn("bag", "返回背包", "smallbtn"),
    "选择一项威能，将装备提升至传奇",
    "imprint-panel",
    "bag",
  );
}
