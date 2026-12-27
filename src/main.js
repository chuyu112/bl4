import { order } from "./approach.js";
import { drill } from "./menagerie.js";
import { drillResult } from "./ui.js";
import { bytesFromBase64 } from "./packing.js";
import {
  libraryView,
  backup,
  filePicker,
  reviewCharacter,
} from "./archives.js";
import { resolve, remap, keyName, skillCodes } from "./bindings.js";
import { shopView, imprintView } from "./forge.js";
import { engrave, purchase, restock, imprints } from "./items.js";
import { spendMastery, tiers } from "./mastery.js";
import {
  gateView,
  epilogueView,
  defeatText,
  vaultPrompt,
  vaultResult,
} from "./stories.js";
import { newChallenge, nextOpponent, finishChallenge } from "./rush.js";
import { challengeView, challengeResult } from "./challenge-view.js";
import { Battle } from "./battle.js";
import { Presentation } from "./presentation.js";
import { camera } from "./camera.js";
import { Stage } from "./composite.js";
import { save, slot, markRun, native, time, persist } from "./profile.js";
import { settings, music, startAudio, sound, focusSound } from "./sound.js";
import {
  equip,
  salvage,
  score,
  improve,
  points,
  newRun,
  freshStage,
} from "./items.js";
import { lands, roman } from "./lands.js";
import { heroes } from "./classes.js";
import { inspectView } from "./ui.js";
import { setupOrbit } from "./orbit.js";
import { clamp, pt, dist } from "./geometry.js";
import {
  $,
  btn,
  icon,
  toolset,
  controlsView,
  menuView,
  skillTip,
  bagView,
  talentView,
  settingsView,
  pauseView,
  helpView,
  bookView,
  rewardView,
  panel,
} from "./ui.js";
import { buildHUD, updateHUD, mapPanel, paintMap, mapClick } from "./hud.js";

const main = $("main"),
  page = $("#page"),
  hud = $("#hud"),
  canvas = $("#stage"),
  tip = $("aside"),
  images = {};
const config = save.options,
  renderer = new Stage(
    canvas.getContext("2d", { alpha: true }),
    images,
    $("#realm"),
  );
const world = renderer.realm;
main.dataset.engine = world ? "3d" : "compat";
let b = null,
  r = null,
  mode,
  prev = "menu",
  focus = null,
  scale = 1,
  ready = false,
  held = new Set(),
  pending = new Set(),
  aimMouse = null,
  left = false,
  notifyTimer,
  acc = 0,
  then;
const display = setupOrbit(world, canvas, () => ({ mode, scale }));
const stepSound = () => sound("step");
let advanced = false,
  listening = null,
  drag = null,
  precision = null;
const aimOrders = new Map();
function detail() {
  const factor = config.detail ? 1.5 : 1;
  // Respect the physical pixel density of the Mac, independently from the UI and FX layers.
  const pad = world
    ? clamp(Math.round((innerWidth / scale - 1440) / 2), 0, 80)
    : 0;
  const width = 1440 + pad * 2;
  const ratio = clamp(scale * (devicePixelRatio || 1), 1, 2.4);
  if (world) {
    world.pad = pad;
    for (const el of [canvas, $("#realm")]) {
      el.style.left = -pad + "px";
      el.style.width = width + "px";
    }
  }
  const k = Math.round(Math.max(ratio, factor) * 90);
  const uhd =
    pad === 80 &&
    (ratio >= 2.37 ||
      (window.webkit?.messageHandlers?.game &&
        screen.width * devicePixelRatio >= 3800 &&
        innerWidth >= 1500));
  world?.setSize(
    uhd ? 3840 : Math.round((width * k) / 90),
    uhd ? 2160 : k * 10,
  );
  if (canvas.width === width * factor && canvas.height === 900 * factor) return;
  canvas.width = width * factor;
  canvas.height = 900 * factor;
  canvas.getContext("2d").setTransform(factor, 0, 0, factor, pad * factor, 0);
}
detail();
settings(config);
for (let [name, source] of Object.entries(files)) {
  if (!source.startsWith("data:image")) continue;
  // Avoid putting megabyte-long data URLs in the inherited CSS property map.
  const data = bytesFromBase64(source.slice(source.indexOf(",") + 1));
  const url = (files[name] = URL.createObjectURL(
    new Blob([data], { type: "image/webp" }),
  ));
  const image = (images[name] = new Image());
  image.src = url;
  if (
    /^(cameos|map|world|icons|portraits|splash|equipment|boss|tyrant|dawn|seals|vault|forge|brand|jewels)/.test(
      name,
    )
  )
    main.style.setProperty("--" + name, "url(" + url + ")");
}
function fit() {
  scale = Math.min(innerWidth / 1440, innerHeight / 900);
  detail();
  main.style.transform = "translate(-50%,-50%) scale(" + scale + ")";
}
fit();
window.onresize = fit;
function notice(s) {
  let el = $("#notice");
  el.textContent = s;
  el.hidden = false;
  clearTimeout(notifyTimer);
  notifyTimer = setTimeout(() => (el.hidden = true), 2400);
}
function saveNow() {
  if (r?.challenge) {
    if (b) {
      b.dirty = false;
      b.lastSave = b.t;
    }
    return;
  }
  if (b?.ending > 0 && !b.result) return;
  if (r) {
    if (b && !b.result) b.checkpoint();
    markRun(r);
  }
  if (!persist()) notice("存档写入失败，请检查本地存储空间。");
  if (b) {
    b.dirty = false;
    b.lastSave = b.t;
  }
}
const presentation = new Presentation();
const tickSeconds = 1 / 60;
function resetInput() {
  presentation.clear();
  held.clear();
  pending.clear();
  left = false;
  aimMouse = null;
  drag = null;
  tip.hidden = true;
  acc = 0;
  if (precision) $("#hud .s" + precision.i)?.classList.remove("aiming");
  precision = null;
  aimOrders.clear();
  if (b) {
    b.aim = null;
    b.queued.clear();
  }
}
function show(next, html = "") {
  if (mode === "fight" && next !== "fight" && b && !b.result) saveNow();
  if (mode !== next && mode !== "load" && mode !== "fight")
    $("#notice").hidden = true;
  resetInput();
  mode = next;
  main.dataset.screen = next;
  main.style.setProperty("--class", heroes[save.h].color);
  main.style.setProperty("--accent", heroes[save.h].accent);
  page.className = next === "menu" ? "menu" : next === "fight" ? "" : "overlay";
  page.innerHTML = html;
  hud.classList.toggle("live", next === "fight");
  toolset(next);
  const tune = b?.room
    ? "overlord"
    : b && (b.inCombat || b.idle < 4)
      ? "theme"
      : "wilds";
  music(tune, !["menu", "fight"].includes(next));
  worldMusic = tune;
}
function menu() {
  b = null;
  r = null;
  focus = null;
  show("menu", menuView());
  persist();
}
function enter() {
  if (!ready) {
    show("load", '<div class="loader">开启秘境</div>');
    return;
  }
  advanced = false;
  b = new Battle(r, sound);
  buildHUD(b);
  show("fight");
  renderer.draw(b, config);
  updateHUD(b);
  saveNow();
  if (r.legacy) {
    b.note("已继承旧版章节与誓印");
    delete r.legacy;
    saveNow();
  }
}
function resume() {
  if (!b || b.result) return;
  show("fight");
  for (let i = 1; i < 7; i++)
    $(".s" + i + " kbd").textContent = keyName(config, skillCodes[i]);
  renderer.draw(b, config);
  updateHUD(b);
  saveNow();
}
function start(fresh = false) {
  const old = save.runs[slot()];
  if (fresh || !old) r = newRun(save.h, save.hard);
  else if (old.cleared) {
    show(
      "cycle",
      panel(
        "深渊轮回",
        '<p>保留等级、装备与背包，重启五章旅程。敌人更强，掉落装等更高，誓印重新选择。</p><div class="actions">' +
          btn("menu", "返回") +
          btn("nextCycle", "进入第 " + (old.cycle + 2) + " 轮", "primary") +
          "</div>",
        "渊王已陨",
        "small-panel",
        "menu",
      ),
    );
    return;
  } else r = old;
  if (r.choices) {
    show("reward", rewardView(r));
    return;
  }
  enter();
  if (ready && b?.bossReady) gate();
}
function nextChapter() {
  const l = r.l;
  b = null;
  show(
    "chapter",
    panel(
      lands[l].name,
      '<div class="chapter-art" style="background-image:linear-gradient(0deg,#0b0807cc,#0b080720),var(--world' +
        l +
        ')"></div><p class="tale">“' +
        lands[l].story +
        "”</p><p>" +
        lands[l].hint +
        '</p><div class="actions">' +
        btn("menu", "回营") +
        btn("play", "前往" + lands[l].zone, "primary") +
        "</div>",
      "第 " + roman[l] + " 章",
      "chapter-panel",
      "menu",
    ),
  );
}
function gate() {
  show("gate", gateView(b));
}
function handleEvent() {
  if (!b?.event) return;
  let event = b.event;
  b.event = null;
  saveNow();
  if (event === "shop") shop();
  if (event === "gate") gate();
  if (event === "trial") show("trial", vaultPrompt(b));
  if (event === "lore")
    show(
      "lore",
      panel(
        b.cfg.legend,
        "<blockquote>“" +
          b.cfg.entry +
          "”</blockquote><p>获得 65 经验与 45 金币，残卷已收录。</p>" +
          btn("resume", "收起残卷", "primary"),
        b.cfg.zone + "　/　失落残卷",
        "lore-panel",
        "resume",
      ),
    );
}
function result() {
  if (b.drill) {
    show("drillEnd", drillResult(b));
    return;
  }
  if (r.challenge) {
    save.races ??= {};
    const rec = finishChallenge(
      r,
      b.result === "won",
      (save.races[slot()] ??= {}),
    );
    if (!persist()) notice("战绩保存失败，请检查本地存储空间。");
    show("duelEnd", challengeResult(b, rec));
    return;
  }
  if (b.vault) {
    if (b.result === "victory") {
      if (b.l === 1 && r.stage.vitals)
        r.stage.vitals.pots = Math.min(4, r.stage.vitals.pots + 1);
      save.achievements.trial = true;
    }
    saveNow();
    show("trophy", vaultResult(b));
    return;
  }
  if (b.result === "dead") {
    if (!b.arena) {
      let st = r.stage;
      delete st.vitals;
      st.position = st.respawn || null;
    }
    saveNow();
    show(
      "dead",
      panel(
        "誓火熄灭",
        "<p>" +
          defeatText(b) +
          "<br>按 " +
          keyName(config, "Space") +
          " 闪避，按 " +
          keyName(config, "Digit1") +
          ' 使用药剂。</p><div class="actions">' +
          (b.arena ? btn("retreat", "退回门前") : btn("menu", "回到营地")) +
          btn(
            "retry",
            b.arena ? "再战首领" : r.stage.lit ? "营火重生" : "重新出发",
            "primary",
          ) +
          "</div>",
        "阵 亡　·　" + b.cfg.name,
        "small-panel",
        "menu",
      ),
    );
    return;
  }
  r.prize = r.prize || "传奇装备";
  if (r.l === 4) {
    r.cleared = true;
    save.victories++;
    if (!save.best[slot()] || save.best[slot()] > r.time)
      save.best[slot()] = r.time;
    saveNow();
    sound("bell");
    show("end", epilogueView(b));
  } else {
    let pool = [0, 1, 2, 3, 4, 5].filter(
      (i) => i !== 4 || !r.perks.includes(4),
    );
    r.choices = [];
    while (r.choices.length < 3)
      r.choices.push(pool.splice(Math.floor(pool.length * b.roll()), 1)[0]);
    saveNow();
    show("reward", rewardView(r));
  }
}
function pause() {
  if (mode !== "fight") return;
  if (b.ending > 0) {
    window.flushGame();
    return;
  }
  saveNow();
  show("pause", pauseView(b));
}
function bag() {
  show("bag", bagView(b, focus));
}
function talents() {
  show("talents", talentView(b, advanced));
}
function shop() {
  if (!r.stage.lit || b.room) return;
  show("shop", shopView(b));
  saveNow();
}
function itemAction(a, id, k) {
  let item = [...r.bag, ...r.equipped].find((it) => it?.id === id);
  focus = id;
  if (a === "scribe" && imprints(r, item).length) {
    show("scribe", imprintView(r, item));
    return;
  }
  if (a === "imprint") {
    if (!engrave(r, item, k)) {
      notice("金币或锻材不足");
      return;
    }
    sound("relic");
    b.note("铭刻成功　" + item.name, "#ffb166");
  }
  if (a === "equip") equip(r, id);
  if (a === "lock" && item) item.lock = !item.lock;
  if (a === "salvage" && item && !item.lock && (item.q >= 2 || item.rank > 0)) {
    show(
      "salvage",
      panel(
        "分解装备",
        "<p>分解「" +
          item.name +
          "」" +
          (item.rank ? " +" + item.rank : "") +
          " ？<br>分解后将获得锻材，装备无法取回。" +
          (item.q === 3
            ? "<br>此威能将被收录，可以铭刻到同部位稀有装备。"
            : "") +
          '</p><div class="actions">' +
          btn("bag", "保留装备") +
          btn("scrap:" + id, "确认分解", "primary") +
          "</div>",
        "锻 造",
        "small-panel",
        "bag",
      ),
    );
    return;
  }
  if (a === "salvage" || a === "scrap") salvage(r, id);
  if (a === "forge" && !improve(r, item)) notice("金币或锻材不足");
  if (a === "sort") {
    r.bag.sort(
      (x, y) =>
        Number(!!y.lock) - Number(!!x.lock) ||
        y.q - x.q ||
        x.slot - y.slot ||
        score(y) - score(x),
    );
    focus = r.bag[0]?.id;
  }
  if (a === "best") {
    let count = 0;
    for (let it of [...r.bag].sort((x, y) => score(y) - score(x)))
      if (
        !r.equipped[it.slot]?.lock &&
        score(it) > score(r.equipped[it.slot])
      ) {
        equip(r, it.id);
        count++;
      }
    notice(count ? "已更换 " + count + " 件装备" : "没有更高评分的可替换装备");
  }
  if (a === "recycle") {
    let list = r.bag.filter((it) => it.q < 2 && !it.lock);
    if (!list.length) {
      notice("没有可分解的普通或魔法装备");
      return;
    }
    show(
      "salvage",
      panel(
        "批量分解",
        "<p>分解 " +
          list.length +
          ' 件背包中的普通和魔法装备。<br>锁定物品和身上穿戴的装备将保留。</p><div class="actions">' +
          btn("bag", "返回") +
          btn("confirmSalvage", "确认分解", "primary") +
          "</div>",
        "锻 造",
        "small-panel",
        "bag",
      ),
    );
    return;
  }
  if (a === "confirmSalvage")
    for (let it of [...r.bag]) if (it.q < 2 && !it.lock) salvage(r, it.id);
  b.recalc();
  saveNow();
  bag();
}
function talentsAction(a, i, k) {
  if (a === "reset") {
    r.runes.fill(0);
    r.passives.fill(0);
    r.mastery.fill(0);
  }
  if (a === "mastery" && !spendMastery(r, i, points(r))) {
    notice(
      r.level < tiers[i]
        ? tiers[i] + " 级开启此专精"
        : r.mastery[i] >= 3
          ? "已达上限"
          : "升级后可获得技能点",
    );
    return;
  }
  if (a === "rune") {
    if (!r.runes[i] && !points(r)) {
      notice("升级后可获得技能点");
      return;
    }
    r.runes[i] = r.runes[i] === k ? 0 : k;
  }
  if (a === "passive") {
    if (r.passives[i] === 3) {
      notice("已达上限");
      return;
    }
    if (!points(r)) {
      notice("升级后可获得技能点");
      return;
    }
    r.passives[i]++;
  }
  b.recalc();
  saveNow();
  talents();
}
function back() {
  if (["map", "bag", "talents", "pause"].includes(mode)) {
    resume();
    return;
  }
  if (prev === "pause") {
    show("pause", pauseView(b));
    return;
  }
  if (prev === "fight") {
    resume();
    return;
  }
  menu();
}
let incoming = null;
function receiveHero(data) {
  if (mode !== "records") return;
  try {
    incoming = reviewCharacter(data);
    show("importing", incoming.html);
  } catch {
    incoming = null;
    notice("无法导入。请选择完整的烬誓角色存档。");
  }
}
if (native) {
  window.loadHeroFile = receiveHero;
  window.fileStatus = (ok) =>
    notice(ok ? "角色已导出" : "写入失败，请选择其他位置。");
}
function restoreHero() {
  if (!incoming || mode !== "importing") return;
  const prior = JSON.parse(JSON.stringify(save));
  const { run, best } = incoming;
  save.h = run.h;
  save.hard = run.hard;
  markRun(run);
  if (best && (!save.best[slot()] || best < save.best[slot()]))
    save.best[slot()] = best;
  if (!persist()) {
    Object.assign(save, prior, { options: config });
    notice("存储空间不足，已保留原存档。");
    return;
  }
  incoming = null;
  menu();
  notice("角色存档已导入");
}
function action(text) {
  if (
    !text ||
    (mode === "fight" &&
      (b.dying || b.ending > 0) &&
      !["mute", "full", "pause"].includes(text))
  )
    return;
  let [a, param, k] = text.split(":"),
    i = +param;
  sound("ui");
  switch (a) {
    case "inspect3d":
      if (!ready || !world) return;
      display.init(save.h);
      show("inspect", inspectView(display.id));
      break;
    case "toDrill":
      if (!b?.drill) return;
      b = null;
      r = null;
      focus = null;
      action("look:" + display.creature);
      break;
    case "formation":
      if (mode !== "inspect") return;
      display.init(-1);
      show("inspect", inspectView(-1, display.hero));
      break;
    case "portraitMode":
      if (mode === "inspect") page.classList.toggle("unframed");
      break;
    case "exhibit":
    case "look":
      if (a === "exhibit")
        i = [display.hero, display.boss, display.creature][i];
      if (!Number.isInteger(i) || i < 0 || i > 20) return;
      const walkIn =
        mode === "inspect" && display.id === -1 && i < 5 && display.close < 1.32
          ? {
              age: 0,
              spin: display.turn,
              tilt: display.pitch,
              zoom: display.close,
              footstep: stepSound,
            }
          : null;
      display.init(i);
      display.walkIn = walkIn;
      show("inspect", inspectView(i, display.hero));
      if (walkIn) page.classList.add("entering-hero");
      break;
    case "playback":
      if (mode === "inspect") display.controls(param);
      break;
    case "homeCamera":
      if (mode === "inspect") display.reset();
      break;
    case "demoRun": {
      display.finishEntry();
      if (display.paused) display.controls("pause");
      display.running = !display.running;
      const button = document.querySelector('[data-act="demoRun"]');
      if (button) {
        button.textContent = display.running ? "停下" : "跑动";
        button.setAttribute("aria-pressed", String(display.running));
      }
      break;
    }
    case "demoSwing":
    case "move": {
      display.finishEntry();
      if (mode !== "inspect" || display.id < 0) return;
      const hero = display.id < 5;
      display.slot = hero ? (a === "move" ? i : (display.slot + 1) % 5) : 4;
      if (
        !Number.isInteger(display.slot) ||
        display.slot < 0 ||
        display.slot > 4
      )
        display.slot = 0;
      if (display.paused) display.controls("pause");
      display.combo =
        display.slot === 0
          ? (display.combo % (display.id === 0 ? 3 : 2)) + 1
          : 0;
      display.swing = 0.83;
      if (hero) {
        const name = heroes[display.id].skills[display.slot][0];
        $(".display-weapon span").textContent = name;
        for (const [ix, button] of document
          .querySelectorAll(".exhibit-moves button")
          .entries())
          button.classList.toggle("lit", ix === display.slot);
      }
      sound(["inferno", "freeze", "cut", "thunder", "void"][display.id % 5]);
      break;
    }
    case "fieldTest":
      save.h = display.hero;
      if (display.id >= 10) {
        r = drill(display.hero, save.hard, display.id - 10);
        focus = null;
        enter();
        break;
      }
      action("duel:" + (display.id >= 5 ? display.id - 5 : 0));
      break;
    case "confirmLook":
      save.h = display.hero;
      menu();
      break;
    case "resetView":
      world?.reset();
      break;
    case "menu":
      if (r && b && !b.result) {
        b.collectAll();
        saveNow();
      }
      menu();
      break;
    case "pick":
      save.h = i;
      menu();
      break;
    case "mode":
      save.hard = !save.hard;
      menu();
      break;
    case "new":
      start();
      break;
    case "restart":
      show(
        "confirm",
        panel(
          "开启新征途",
          '<p>将替换当前英雄在该难度的进度和装备。<br>其他英雄与战绩不受影响。</p><div class="actions">' +
            btn("menu", "取消") +
            btn("fresh", "确认重开", "primary") +
            "</div>",
          "重新开始",
          "small-panel",
          "menu",
        ),
      );
      break;
    case "fresh":
      start(true);
      break;
    case "play":
    case "retry":
      enter();
      break;
    case "nextCycle":
      r = save.runs[slot()];
      delete r.prize;
      Object.assign(r, {
        l: 0,
        perks: [],
        stage: freshStage(),
        cleared: false,
        arena: false,
        crests: [],
        vault: false,
        cycle: r.cycle + 1,
        time: 0,
        deaths: 0,
        kills: 0,
        elites: 0,
        streak: 0,
      });
      enter();
      break;
    case "retreat":
      if (b.arena && !r.cleared && !r.choices) {
        r.arena = false;
        enter();
        b.note("已退回门前 · 首领生命将重置");
      }
      break;
    case "boss":
      if (mode !== "gate" || !b?.bossReady) return;
      b.collectAll();
      b.checkpoint();
      r.arena = true;
      enter();
      break;
    case "accept":
      if (!b.room && !r.stage.trial) {
        b.collectAll();
        b.checkpoint();
        r.vault = true;
        enter();
      }
      break;
    case "leaveVault":
      if (b.vault) {
        r.vault = false;
        enter();
      }
      break;
    case "perk":
      if (r.choices.includes(i)) {
        r.perks.push(i);
        r.l++;
        delete r.choices;
        delete r.prize;
        r.arena = false;
        r.stage = freshStage();
        saveNow();
        nextChapter();
      }
      break;
    case "pause":
      pause();
      break;
    case "resume":
      resume();
      break;
    case "back":
      back();
      break;
    case "settings":
      prev = mode;
      show("settings", settingsView());
      break;
    case "prefs":
      listening = null;
      show("settings", settingsView());
      break;
    case "controls":
      listening = null;
      show("controls", controlsView());
      break;
    case "bind":
      listening = param;
      show("controls", controlsView(listening));
      break;
    case "clearbind":
      config.layout = null;
      listening = null;
      persist();
      show("controls", controlsView());
      break;
    case "help":
      prev = mode;
      show("help", helpView());
      break;
    case "challenges":
      b = null;
      r = null;
      focus = null;
      show("challenges", challengeView());
      break;
    case "duel":
    case "rush":
      r = newChallenge(save.h, save.hard, i, a === "rush");
      focus = null;
      enter();
      break;
    case "nextOpponent":
      if (r?.challenge && b?.result === "won" && nextOpponent(r)) enter();
      break;
    case "records":
      incoming = null;
      show("records", libraryView());
      break;
    case "chooseSlot":
      save.h = +param[0];
      save.hard = param[2] === "1";
      menu();
      break;
    case "export":
      try {
        backup(param);
      } catch {
        notice("角色导出失败，请检查文件大小与存储空间。");
      }
      break;
    case "import":
      filePicker(receiveHero);
      break;
    case "restore":
      restoreHero();
      break;
    case "book":
      prev = mode;
      show("book", bookView());
      break;
    case "mute":
      config.muted = !config.muted;
      settings(config);
      if (!config.muted) startAudio();
      persist();
      toolset(mode);
      break;
    case "toggle":
      config[param] = !config[param];
      detail();
      settings(config);
      if (!config.muted) startAudio();
      persist();
      show("settings", settingsView());
      break;
    case "full":
      if (native) native.postMessage("fullscreen");
      else if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen)
        document.documentElement
          .requestFullscreen()
          .catch(() => notice("当前窗口不支持全屏"));
      else document.documentElement.webkitRequestFullscreen?.();
      break;
    case "pursue":
      if (!b || b.room || !["map", "fight"].includes(mode)) return;
      if (mode === "map") resume();
      drag = null;
      if (precision) finishAim(false);
      b.followObjective();
      handleEvent();
      break;
    case "interact":
      b.interact();
      handleEvent();
      break;
    case "map":
      if (b.vault) show("map", vaultPrompt(b, true));
      else {
        show("map", mapPanel(b));
        paintMap(b);
      }
      break;
    case "bag":
      bag();
      break;
    case "talents":
      talents();
      break;
    case "shop":
      shop();
      break;
    case "purchase":
      if (!purchase(r, i)) {
        notice("金币不足或装备已售出");
        break;
      }
      sound("loot");
      b.recalc();
      shop();
      break;
    case "refresh":
      if (!restock(r)) {
        notice("更换商品需要 75 金币");
        break;
      }
      shop();
      break;
    case "scribe":
    case "imprint":
    case "equip":
    case "wear":
    case "inspect":
    case "forge":
    case "lock":
    case "salvage":
    case "scrap":
    case "sort":
    case "best":
    case "recycle":
    case "confirmSalvage":
      itemAction(a, i, +k);
      break;
    case "swapstudy":
      advanced = !advanced;
      talents();
      break;
    case "mastery":
    case "reset":
    case "passive":
    case "rune":
      talentsAction(a, i, +k);
      break;
  }
}
function point(e) {
  let box = main.getBoundingClientRect();
  return pt((e.clientX - box.left) / scale, (e.clientY - box.top) / scale);
}
function worldPoint(s) {
  if (b.lens) return b.lens.unproject(s.x, s.y);
  const cameraPos = camera(b, config.zoom);
  return pt(
    s.x / cameraPos.zoom + cameraPos.x,
    s.y / cameraPos.zoom + cameraPos.y,
  );
}
function startAim(i, code) {
  if (mode !== "fight" || b.dying || b.ending || i === 6) return;
  finishAim(false);
  precision = { i, code };
  drag = null;
  left = false;
  tip.hidden = true;
  $("#hud .s" + i).classList.add("aiming");
  updateAim();
}
function aimPointer() {
  if (!aimMouse) return null;
  const point = worldPoint(aimMouse);
  if (b.lens) return renderer.select(b, aimMouse) || point;
  point.y += 37;
  return point;
}
function updateAim() {
  if (!precision) return;
  b.aim = { i: precision.i, pointer: aimPointer(), keyboard: !!precision.code };
}
function finishAim(fire) {
  if (!precision) return;
  const { i } = precision;
  if (fire && mode === "fight" && !b.dying && !b.ending) {
    const target = aimPointer();
    if (target) aimOrders.set(i, target);
    pending.add(i);
  }
  $("#hud .s" + i)?.classList.remove("aiming");
  b.aim = null;
  precision = null;
}
function refreshHover() {
  if (!aimMouse) {
    b.hover = null;
    return;
  }
  const pos = worldPoint(aimMouse);
  b.hover = world ? renderer.select(b, aimMouse) : b.atCursor(pos);
  const cursor = b.hover
    ? "crosshair"
    : b.nodes.some(
          (n) =>
            !n.used &&
            !n.done &&
            Math.abs(n.x - pos.x) < 57 &&
            pos.y >= n.y - 108 &&
            pos.y <= n.y + 14,
        )
      ? "pointer"
      : "default";
  if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
}
document.addEventListener("pointermove", (e) => {
  let el = e.target.closest("[data-skill]"),
    loc = point(e);
  if (mode === "fight") {
    aimMouse = e.target === canvas ? loc : null;
    if (aimMouse) {
      if (drag && Math.hypot(drag.loc.x - loc.x, drag.loc.y - loc.y) > 8)
        drag.moving = true;
    }
  }
  if (precision || !el) {
    tip.hidden = true;
    return;
  }
  tip.innerHTML = skillTip(save.h, +el.dataset.skill, b);
  tip.hidden = false;
  tip.style.left = clamp(loc.x - 139, 10, 1100) + "px";
  tip.style.top =
    clamp(loc.y - tip.offsetHeight - 24, 12, 886 - tip.offsetHeight) + "px";
});
document.addEventListener("pointerdown", (e) => {
  startAudio();
  if (mode !== "fight") return;
  if (e.button === 2 && precision) {
    finishAim(false);
    return;
  }
  const btn = e.target.closest("#hud [data-skill]");
  if (btn && e.button === 0 && +btn.dataset.skill !== 6) {
    aimMouse = null;
    startAim(+btn.dataset.skill, null);
    return;
  }
  if (e.target !== canvas || precision) return;
  aimMouse = point(e);
  if (e.button === 2) {
    pending.add(5);
    b.cancelPath();
    return;
  }
  if (e.button !== 0) return;
  const a = worldPoint(aimMouse);
  if (
    e.shiftKey ||
    held.has("KeyJ") ||
    held.has("KeyW") ||
    held.has("KeyS") ||
    held.has("KeyD") ||
    held.has("KeyA")
  ) {
    b.cancelPath();
    left = true;
    pending.add(0);
  } else {
    const kind = b.click(
      a,
      false,
      world
        ? {
            enemy: renderer.select(b, aimMouse),
            node: renderer.select(b, aimMouse, false),
          }
        : null,
    );
    if (kind === "move" && b.trail.length && !b.interactTarget)
      drag = { loc: aimMouse, moving: false, next: 0 };
    if (kind === "attack" && !b.attackTarget) {
      pending.add(0);
      left = true;
    }
    handleEvent();
  }
});
document.addEventListener("pointerup", (e) => {
  if (e.button === 0) {
    if (precision && !precision.code) {
      aimMouse = e.target === canvas ? point(e) : null;
      const same =
        e.target.closest("#hud [data-skill]")?.dataset.skill ===
        String(precision.i);
      finishAim(!!aimMouse || same);
    }
    left = false;
    drag = null;
  }
});
document.addEventListener("pointercancel", () => {
  drag = null;
  left = false;
  finishAim(false);
});
document.addEventListener("click", (e) => {
  if (mode === "map" && e.target.id === "chart") {
    mapClick(b, e);
    resume();
    return;
  }
  let el = e.target.closest("button");
  if (!el && mode === "menu" && world && ready) {
    const id = world.heroAt(point(e));
    if (id >= 0) action("pick:" + id);
  }
  if (!el) return;
  if (el.dataset.act) action(el.dataset.act);
  else if (
    mode === "fight" &&
    el.dataset.skill !== undefined &&
    (e.detail === 0 || +el.dataset.skill === 6)
  )
    pending.add(+el.dataset.skill);
});
document.addEventListener("input", (e) => {
  let key = e.target.dataset.option;
  if (!key) return;
  config[key] = +e.target.value / (key === "zoom" ? 100 : 1);
  e.target.nextElementSibling.textContent = e.target.value + "%";
  settings(config);
  persist();
});
window.oncontextmenu = (e) => e.preventDefault();
const binds = skillCodes;
window.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  let k = e.code;
  if (mode === "controls" && listening) {
    e.preventDefault();
    if (e.repeat) return;
    if (k === "Escape") listening = null;
    else if (remap(config, listening, k)) {
      listening = null;
      persist();
      sound("ui");
    } else {
      notice("请选择没有保留的字母、数字、方向键或空格");
      return;
    }
    show("controls", controlsView());
    return;
  }
  if (mode === "fight") k = resolve(config, k);
  if (!k) return;
  if (e.target.type === "range" && k.startsWith("Arrow")) return;
  if (k === "Tab" && !["fight", "map"].includes(mode)) return;
  e.preventDefault();
  if (e.repeat) return;
  startAudio();
  if (
    mode === "inspect" &&
    (k === "Backquote" ||
      (k === "Escape" && page.classList.contains("unframed")))
  ) {
    action("portraitMode");
    return;
  }
  if (k === "Escape") {
    if (mode === "fight" && precision) {
      finishAim(false);
      return;
    }
    if (mode === "fight") pause();
    else if (
      [
        "bag",
        "map",
        "talents",
        "pause",
        "trial",
        "gate",
        "lore",
        "shop",
      ].includes(mode)
    )
      resume();
    else if (["settings", "book", "help"].includes(mode)) back();
    else if (mode === "controls") action("prefs");
    else if (mode === "drillEnd") action("toDrill");
    else if (mode === "duelEnd") action("challenges");
    else if (mode === "importing") action("records");
    else if (mode === "salvage" || mode === "scribe") bag();
    else if (mode === "trophy") action("leaveVault");
    else if (!["menu", "load"].includes(mode)) action("menu");
    return;
  }
  if (mode === "inspect") {
    const play = {
      KeyK: "pause",
      KeyI: display.rate === 1 ? "slow" : "normal",
      Period: "next",
    }[k];
    if (play) {
      display.controls(play);
      return;
    }
  }
  if (mode === "inspect" && display.id < 0) {
    if (/^Digit[1-5]$/.test(k))
      action("look:" + order[Number(k.slice(-1)) - 1]);
    if (k === "Enter") action("look:" + display.hero);
    return;
  }
  if (mode === "inspect") {
    if (["ArrowLeft", "ArrowRight"].includes(k)) {
      const page = display.id >= 10 ? 10 : display.id >= 5 ? 5 : 0,
        count = page === 10 ? 11 : 5;
      action(
        "look:" +
          (page +
            ((display.id - page + (k === "ArrowLeft" ? count - 1 : 1)) %
              count)),
      );
      return;
    }
    const ix = binds.indexOf(resolve(config, k));
    if (ix >= 0 && ix < 5) {
      action(display.id < 5 ? "move:" + ix : "demoSwing");
      return;
    }
  }
  if (mode === "menu") {
    if (["ArrowLeft", "ArrowRight"].includes(k)) {
      action(
        "pick:" +
          order[(order.indexOf(save.h) + (k === "ArrowLeft" ? 4 : 1)) % 5],
      );
      return;
    }
    if (/^Digit[1-5]$/.test(k)) {
      action("pick:" + order[Number(k.at(-1)) - 1]);
      return;
    }
  }
  if (mode === "reward" && /^Digit[123]$/.test(k)) {
    action("perk:" + r.choices[+k.at(-1) - 1]);
    return;
  }
  if ((k === "Enter" || k === "NumpadEnter") && mode !== "fight") {
    let button =
      document.activeElement?.matches("button") &&
      page.contains(document.activeElement)
        ? document.activeElement
        : page.querySelector(".primary");
    button?.click();
    return;
  }
  if (mode === "fight" && (b.ending > 0 || b.dying)) return;
  if (["bag", "map", "talents", "fight", "pause", "shop"].includes(mode)) {
    const next = {
      KeyB: "bag",
      KeyI: "bag",
      KeyK: "talents",
      KeyM: "map",
      Tab: "map",
    }[k];
    if (next) {
      action(next === mode ? "resume" : next);
      return;
    }
  }
  if (mode !== "fight") return;
  if ((k === "Enter" || k === "NumpadEnter") && !b.room) {
    action("pursue");
    return;
  }
  if (k === "KeyG") {
    drag = null;
    action("interact");
    return;
  }
  let i = binds.indexOf(k);
  if (e.shiftKey && i >= 1 && i <= 5) {
    startAim(i, k);
    return;
  }
  held.add(k);
  if (i !== -1) pending.add(i);
};
window.onkeyup = (e) => {
  const k = resolve(config, e.code);
  if (precision?.code && k === precision.code) finishAim(true);
  held.delete(k);
};
window.onblur = () => {
  focusSound(false);
  resetInput();
  if (mode === "fight") pause();
};
window.onfocus = () => focusSound(true);
window.flushGame = () => {
  if (b?.ending > 0 && !b.result) {
    b.collectAll();
    b.result = "won";
    result();
    return;
  }
  if (b && !b.result) saveNow();
};
window.addEventListener("pagehide", window.flushGame);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (mode === "fight") pause();
    window.flushGame();
  }
});
function input() {
  const key = (k) => Number(held.has("Key" + k)),
    dx = key("D") - key("A"),
    dy = key("S") - key("W"),
    dir = dx || dy ? Math.atan2(dy, dx) - (b.lens?.spin || 0) : null;
  const active = new Set(pending);
  pending.clear();
  if (left || key("J")) active.add(0);
  let pointer = null;
  if (aimMouse && (!key("J") || left)) {
    pointer = worldPoint(aimMouse);
    if (b.lens) pointer = renderer.select(b, aimMouse) || pointer;
    else pointer.y += 37;
  }
  if (active.has(5) || dir != null) drag = null;
  if (active.has(5)) b.cancelPath();
  if (drag?.moving && aimMouse && b.t >= drag.next) {
    drag.next = b.t + 0.105;
    b.travel(worldPoint(aimMouse));
  }
  const aimed = aimOrders.size ? new Map(aimOrders) : null;
  aimOrders.clear();
  return { dir, active, pointer, aimed };
}
let worldMusic = "",
  lastMusic = -10,
  lastHUD = -1;
let frameSample = 0,
  frameCount = 0;
function frame(now) {
  if (config.fps && mode === "fight") {
    if (!frameSample) frameSample = now;
    if (now - frameSample >= 600) {
      $("#fps").textContent =
        Math.round((frameCount * 1000) / (now - frameSample)) + " FPS";
      frameCount = 0;
      frameSample = now;
    }
    frameCount++;
  } else if (frameSample) {
    frameSample = 0;
    frameCount = 0;
    $("#fps").textContent = "";
  }
  let elapsed = Math.max(0, Math.min(0.126, (now - (then ?? now)) / 1000));
  then = now;
  if (mode === "menu" && world && ready && !document.hidden) {
    world.inspect(
      -1,
      0.025 * Math.sin(now * 0.00053),
      0.235,
      0.625,
      now / 1000,
      0,
      null,
      0,
      false,
      false,
      0,
      {
        dt: elapsed,
        camp: true,
        active: save.h,
        footstep: stepSound,
        dy: -6,
      },
    );
  }
  if (mode === "inspect" && world && ready) display.draw(now, elapsed);
  if (mode === "fight") {
    acc += elapsed;
    while (acc + 1e-9 >= tickSeconds && !b.event && !b.result) {
      if (acc + 1e-9 < 2 * tickSeconds) presentation.snapshot(b);
      b.update(tickSeconds, input());
      acc = Math.max(0, acc - tickSeconds);
    }
    updateAim();
    if (now - lastHUD >= 32) refreshHover();
    presentation.draw(renderer, b, config, acc / tickSeconds);
    if (now - lastHUD >= 32) {
      updateHUD(b);
      lastHUD = now;
    }
    let track = b.room
      ? "overlord"
      : b.inCombat || b.idle < 4
        ? "theme"
        : "wilds";
    if (worldMusic !== track && now - lastMusic > 3200) {
      music(track);
      worldMusic = track;
      lastMusic = now;
    }
    if (!world && b.p.moving && !b.p.dash) sound("step");
    if (b.result) result();
    else if (b.event) handleEvent();
    else if (b.dirty || b.t > b.lastSave + 4) saveNow();
  }
  requestAnimationFrame(frame);
}
menu();
const boot = $("#boot"),
  artwork = Object.values(images);
let decoded = 0;
window.gameLoaded = Promise.all(
  artwork.map(async (image) => {
    await image.decode();
    boot.querySelector("i").style.width =
      (++decoded / artwork.length) * 100 + "%";
  }),
)
  .then(() => {
    if (world) renderer.prepareLightTextures();
    ready = true;
    boot.remove();
    main.dataset.ready = "yes";
    if (mode === "load") enter();
    else if (
      world &&
      (window.openHeroFormation || location.hash === "#formation") &&
      mode === "menu"
    ) {
      display.init(save.h);
      display.init(-1);
      show("inspect", inspectView(-1, display.hero));
    } else if (
      world &&
      (window.openHeroGallery || location.hash === "#gallery") &&
      mode === "menu"
    ) {
      display.init(save.h);
      show("inspect", inspectView(display.id));
    }
  })
  .catch(() => {
    boot.querySelector("em").textContent = "素材加载失败，点击重试";
    boot.onclick = () => location.reload();
    boot.style.cursor = "pointer";
  });
requestAnimationFrame(frame);
