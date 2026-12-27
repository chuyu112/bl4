import { heroes } from "./classes.js";
import { lands, roman } from "./lands.js";
import { raceTime } from "./rush.js";
import { btn, panel, difficulty } from "./ui.js";
import { slot, save } from "./profile.js";
import { encounters } from "./stories.js";
import { svg } from "./icons.js";

export function challengeView() {
  const records = save.races?.[slot()] || {};
  const pictures = lands
    .map((m, i) => {
      const [title, name] = m.boss.split(" · ");
      const crop = [85, 79, 82, 85, 81][i];
      return (
        '<button class="duel" data-act="duel:' +
        i +
        '" style="--crop:' +
        crop +
        "%;--portrait:var(--tyrant" +
        i +
        ");--glow:" +
        m.color +
        '">' +
        "<i></i><em>" +
        roman[i] +
        "</em><span><small>" +
        title +
        "</small><strong>" +
        name +
        "</strong><b>" +
        raceTime(records[i]) +
        "</b><u>单独挑战</u></span></button>"
      );
    })
    .join("");
  return panel(
    "首领挑战",
    '<div class="opponents">' +
      pictures +
      "</div>" +
      "<p>点击肖像挑战一位首领。连战须连续击败五位首领，每战重新补给，阵亡后从头挑战。</p>" +
      '<div class="league"><div>' +
      svg(save.h, 38) +
      "<span>等级 20　·　固定装备<br>按 K 自由调整技能</span></div>" +
      "<div><small>五王连战最佳</small><b>" +
      raceTime(records.all) +
      "</b></div>" +
      btn("rush", "五王连战", "primary") +
      "</div>" +
      "<small>计时与战役进度独立　·　仅记录当前英雄在此难度的最佳成绩</small>",
    heroes[save.h].title + "　/　" + difficulty(),
    "challenge-panel",
    "menu",
  );
}
export function challengeResult(b, rec) {
  const r = b.run,
    c = r.challenge,
    won = b.result === "won",
    next = won && c.chain && r.l < 4;
  const title = !won
    ? "挑战未成"
    : next
      ? "首领已败"
      : c.chain
        ? "五王尽陨"
        : "挑战完成";
  const rows = [
    ["本战用时", raceTime(rec.runTime)],
    ["累计承伤", Math.round(c.damage)],
    ["精准闪避", c.dodges + " 次"],
  ];
  const totals = c.chain
    ? '<div class="splits">' +
      lands
        .map(
          (m, i) =>
            '<div class="' +
            (i === r.l ? "here" : "") +
            '"><small>' +
            m.boss.split(" · ")[1] +
            "</small><b>" +
            (c.results[i] ? raceTime(c.results[i]) : "—") +
            "</b></div>",
        )
        .join("") +
      "</div>"
    : "";
  const note = won
    ? (c.chain
        ? "连战总用时　" + raceTime(rec.total)
        : "个人最佳　" + raceTime(save.races[slot()][r.l])) +
      (rec.improved.length ? "　·　新纪录" : "")
    : encounters[r.l][2];
  const action = next
    ? btn(
        "nextOpponent",
        "迎战" + lands[r.l + 1].boss.split(" · ")[1],
        "primary",
      )
    : c.chain
      ? btn("rush", "重开连战", "primary")
      : btn("duel:" + r.l, "再次挑战", "primary");
  return panel(
    title,
    '<div class="award" style="background-image:linear-gradient(90deg,#0a0606d9,transparent 80%),var(--tyrant' +
      b.l +
      ')"><div><small>' +
      heroes[r.h].title +
      "  /  " +
      difficulty() +
      "</small><h3>" +
      b.cfg.boss +
      "</h3></div></div>" +
      '<div class="duel-stats">' +
      rows
        .map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>")
        .join("") +
      "</div>" +
      totals +
      "<p>" +
      note +
      '</p><div class="actions">' +
      btn("challenges", "返回挑战") +
      action +
      "</div>",
    c.chain ? "五 王 连 战　" + (r.l + 1) + " / 5" : "首 领 挑 战",
    "duel-panel",
    "challenges",
  );
}
