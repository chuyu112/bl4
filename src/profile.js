import { newRun, randomItem, acquire } from "./items.js";
import { rescaleStage } from "./geometry.js";
const key = "ember-oath-v2";
export const native = window.webkit?.messageHandlers?.game;
export const defaults = {
  music: 53,
  sfx: 72,
  muted: false,
  zoom: 1.05,
  numbers: true,
  weather: true,
  warnings: true,
  shake: true,
  guide: true,
  fps: false,
  detail: false,
  layout: null,
};
export const save = {
  schema: 2,
  h: 0,
  hard: false,
  options: { ...defaults },
  runs: {},
  best: {},
  book: [],
  achievements: {},
  victories: 0,
  totalKills: 0,
  record: 0,
};
export const slot = () => save.h + "-" + Number(save.hard);
let failed = false;
function read() {
  let stored = window.localGameSave;
  if (!stored) {
    try {
      stored = JSON.parse(localStorage.getItem(key) || "null");
    } catch {}
  }
  // A file:// renderer may lose access to its localStorage during a reload
  // in a private Chrome window. Prefer the disk save, then the same tab, then v1.
  if (!stored && !native && location.protocol === "file:") {
    try {
      stored = JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {}
  }
  if (stored?.schema === 2) {
    Object.assign(save, stored);
    for (let run of Object.values(save.runs)) rescaleStage(run.stage);
    save.options = { ...defaults, ...stored.options };
  } else {
    // Keep the old slot read-only. Pending v1 rewards are stored against the next chapter.
    try {
      let legacy =
        window.legacyGameSave ||
        JSON.parse(localStorage.getItem("ember-oath-v1"));
      if (!legacy) return;
      save.h = legacy.h ?? 0;
      save.hard = !!legacy.hard;
      save.options.muted = !!legacy.muted;
      save.legacyBest = { ...legacy.best };
      for (let [id, r] of Object.entries(legacy.runs || {})) {
        if (
          !/^[0-4]-[01]$/.test(id) ||
          !Number.isInteger(r.l) ||
          r.l < 0 ||
          r.l > 4
        )
          continue;
        const n = newRun(+id[0], id[2] === "1");
        n.l = r.l;
        n.perks = [...(r.perks || [])];
        n.kills = r.kills || 0;
        n.time = r.time || 0;
        n.level = 1 + 4 * r.l;
        n.gold = r.l * 410;
        n.parts = r.l * 7;
        n.legacy = true;
        if (r.l > 0) {
          n.l = r.l - 1;
          for (let i = 0; i < 6; i++) acquire(n, randomItem(n, 2, i));
          if (r.choices?.length === 3) {
            n.choices = r.choices.slice();
            n.prize = "旧版传承套装";
          } else n.l = r.l;
        }
        save.runs[id] = n;
      }
    } catch {}
  }
}
read();
export function persist() {
  let str = JSON.stringify(save);
  failed = false;
  try {
    if (native) {
      if (new TextEncoder().encode(str).length >= 4 * 1024 * 1024) return false;
      native.postMessage(str);
    } else {
      localStorage.setItem(key, str);
      if (location.protocol === "file:")
        try {
          sessionStorage.setItem(key, str);
        } catch {}
    }
  } catch {
    failed = true;
  }
  return !failed;
}
export function markRun(run) {
  save.runs[slot()] = run;
  for (let i of run.lore) if (!save.book.includes(i)) save.book.push(i);
  save.record = Math.max(save.record, run.streak);
  const a = save.achievements;
  if (run.found >= 1) a.loot = true;
  if (run.streak >= 20) a.streak = true;
  if (run.stage.trial) a.trial = true;
  if (run.equipped.filter((it) => it?.q === 3).length >= 3) a.legend = true;
  if (run.equipped.some((it) => it?.rank === 3)) a.forge = true;
  if (run.level >= 20) a.level = true;
  if (run.cleared) {
    a.win = true;
    save.victories = Math.max(1, save.victories);
  }
  if (run.cleared && run.hard) a.hard = true;
  if (run.cleared && !run.deaths) a.perfect = true;
  if (save.book.length === 5) a.book = true;
}
export function time(s) {
  return [Math.floor(s / 60), Math.floor(s % 60)]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export const achievements = [
  ["loot", "拾荒者", "获得首件装备"],
  ["streak", "斩浪", "连续击杀 20 个敌人"],
  ["trial", "饮血者", "完成一次血契试炼"],
  ["legend", "流火", "穿戴三件传奇装备"],
  ["forge", "匠心", "一件装备强化至 +3"],
  ["level", "守夜人", "达到 20 级"],
  ["book", "无声之书", "收集五篇残卷"],
  ["win", "长夜破晓", "击败渊王"],
  ["hard", "炼狱归来", "炼狱难度通关"],
  ["perfect", "不朽", "没有阵亡记录地通关"],
];
