import { save, slot, native, time } from "./profile.js";
import { btn, panel } from "./ui.js";
import { heroes } from "./classes.js";
import { lands } from "./lands.js";
import {
  profileSlot,
  packCharacter,
  unpackCharacter,
  fileLimit,
} from "./records.js";
const kind = (r) => (r.hard ? "炼狱" : "普通");
const place = (r) =>
  r.cleared
    ? "本轮已通关"
    : lands[r.l].name +
      (r.choices
        ? " · 待选誓印"
        : r.arena
          ? " · 首领"
          : r.vault
            ? " · 试炼"
            : "");
const label = (r) => heroes[r.h].title + "　·　" + kind(r);
export function libraryView() {
  const rows = heroes
    .map((h, i) => {
      const hero =
        '<div class="record-face"><span style="--cameo:' +
        (i * 100) / 6 +
        '%"></span>' +
        h.title +
        "</div>";
      return (
        hero +
        [0, 1]
          .map((k) => {
            const id = i + "-" + k,
              r = save.runs[id],
              old = save.legacyBest?.[id];
            const summary = r
              ? "<strong>等级 " +
                r.level +
                "　·　" +
                place(r) +
                "</strong><small>第 " +
                (r.cycle + 1) +
                " 轮　/　" +
                time(r.time) +
                "　/　" +
                r.kills +
                " 击杀</small>"
              : "<span>" +
                (old ? "旧版通关　" + time(old) : "尚未开始") +
                "</span>";
            return (
              '<div class="record ' +
              (slot() === id ? "active" : "") +
              '">' +
              btn("chooseSlot:" + id, summary, "load-record") +
              (r ? btn("export:" + id, "导出", "link") : "") +
              "</div>"
            );
          })
          .join("")
      );
    })
    .join("");
  return panel(
    "存档管理",
    '<div class="records"><h3>英雄</h3><h3>普通</h3><h3>炼狱</h3>' +
      rows +
      "</div>" +
      "<p>点击格子选择英雄和难度。导出可备份单个角色，在 Mac 版和离线网页版之间转移进度。</p>" +
      '<div class="tabs">' +
      btn("import", "导入角色", "btn") +
      btn("menu", "返回营地", "btn") +
      '<input hidden id="upload" type="file" accept=".json,application/json"></div>',
    "英 雄　/　十个独立存档",
    "record-panel",
    "menu",
  );
}
export function backup(id) {
  const r = save.runs[id];
  if (!r) return;
  const data = packCharacter(r, save.best[id]);
  if (new TextEncoder().encode(data).length > fileLimit)
    throw new Error("Large file");
  const name =
    "烬誓-" + heroes[r.h].title + "-" + kind(r) + "-Lv" + r.level + ".json";
  if (native) {
    native.postMessage({ action: "saveHero", data, name });
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 7000);
}
export function filePicker(receive) {
  if (native) {
    native.postMessage("loadHero");
    return;
  }
  const file = document.querySelector("#upload");
  file.onchange = async () => {
    const chosen = file.files[0];
    if (!chosen) return;
    file.value = "";
    try {
      receive(chosen.size <= fileLimit ? await chosen.text() : null);
    } catch {
      receive(null);
    }
  };
  file.click();
}
export function reviewCharacter(text) {
  const { run: r, best } = unpackCharacter(text);
  const old = save.runs[profileSlot(r)];
  const summary = (x) =>
    "<b>" +
    place(x) +
    "　/　等级 " +
    x.level +
    "</b><br>" +
    time(x.time) +
    "　·　" +
    x.kills +
    " 击杀　·　" +
    x.found +
    " 件装备";
  const info =
    '<div class="preview-face" style="background-image:linear-gradient(0deg,#0d0907ac,transparent),var(--splash' +
    r.h +
    ')"></div>' +
    "<p>导入的进度<br>" +
    summary(r) +
    "</p>" +
    (old
      ? '<p class="overwrite">将替换此角色在该难度的存档<br>' +
        summary(old) +
        "</p>"
      : "<p>此角色在该难度尚无存档。</p>") +
    '<div class="actions">' +
    btn("records", "取消") +
    btn("restore", "确认导入", "primary") +
    "</div>";
  return {
    run: r,
    best,
    html: panel(label(r), info, "核 对 存 档", "import-panel", "records"),
  };
}
