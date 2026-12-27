import { foeName } from "./encounter.js";
import { creatures } from "./menagerie.js";
import { thresholds, bossMeters, immediateThreat } from "./tactics.js";
import { keyName, skillCodes, movement } from "./bindings.js";
import { encounters } from "./stories.js";
import { vaultStatus } from "./vaults.js";
import {
  $,
  btn,
  skill,
  skills,
  imageIcon,
  inventoryIcon,
  icon,
  panel,
  difficulty,
} from "./ui.js";
import { svg, divider } from "./icons.js";
import { levelCost, points, score } from "./items.js";
import { lands, roman } from "./lands.js";
import { time, save } from "./profile.js";
import { K, dist, ang, clamp, from, pt, TAU, S, W, H } from "./geometry.js";
import { raceTime } from "./rush.js";
import { camera } from "./render.js";
const classes = {
  smith: "#ffc786",
  goal: "#ffd583",
  camp: "#ff9759",
  lore: "#e5d3b6",
  trial: "#ff746b",
  gate: "#fff3b8",
  box: "#ffdc58",
  shrine: "#88cbea",
};
const marks = {
  smith: "锻",
  camp: "火",
  lore: "卷",
  box: "宝",
  trial: "试",
  gate: "门",
  shrine: "祝",
  goal: "◆",
};
const orb = (kind) =>
  '<div class="orb ' +
  kind +
  '"><div class="liquid"><i></i></div><div class="glass"></div><div class="orbnum"></div><em></em></div>';
export function buildHUD(b) {
  $("#hud").innerHTML =
    '<div class="quest"><div class="qtitle"><span>' +
    roman[b.l] +
    "</span><strong>" +
    b.cfg.name +
    '</strong></div><div class="mission"></div><div class="qcount"></div>' +
    (b.room
      ? ""
      : '<button class="chapter-action" data-act="pursue"><i></i><b></b><kbd>回车</kbd></button>') +
    "</div>" +
    '<div class="markbar" hidden><b></b><span></span><div><i></i></div><small></small></div>' +
    '<div class="vaultclock" hidden><b></b><span><i></i></span><em></em></div>' +
    '<div id="bossbar"><b>' +
    b.cfg.boss +
    '</b><div class="bossmeter"><u></u><i></i>' +
    thresholds(b.l)
      .map((f) => '<em style="left:' + 100 * f + '%"></em>')
      .join("") +
    '</div><div class="poise"><i></i></div><span></span></div>' +
    '<div class="compass"><button data-act="map"><canvas id="radar" width="176" height="176"></canvas><i>北</i></button><em>地图　M</em></div>' +
    '<div class="navtip"><i></i><b></b></div><div id="banner"></div><div class="feed"></div><div class="streak" hidden><strong></strong><div><i></i></div></div><div class="interact"></div>' +
    '<div class="cornerName"><b>' +
    b.hero.title +
    "</b><div></div></div>" +
    '<div class="bar"><div class="foundation"></div>' +
    orb("life") +
    '<div class="barbody">' +
    skill(b.h, 5, true) +
    skills(b.h, true) +
    skill(b.h, 6, true) +
    '<div class="xp"><i></i></div></div>' +
    orb("power") +
    "</div>" +
    '<div class="shortcuts">' +
    btn("bag", svg(22, 26) + "<kbd>B</kbd>", "tool") +
    btn("talents", svg(23, 26) + "<kbd>K</kbd><em></em>", "tool") +
    '</div><div class="hint"></div><button data-act="resetView" class="reset-view" title="滚轮拉近 · 按中键或 Alt 加左键拖动旋转 · 反斜杠复位">⟳　镜头复位</button>';
  $("#bossbar").hidden = !b.boss;
  $(".compass").hidden = b.room;
  $(".vaultclock").hidden = !b.vault;
  if (b.run.challenge)
    $(".qtitle strong").textContent = b.run.challenge.chain
      ? "五王连战　" + (b.l + 1) + "/5"
      : b.drill
        ? "狩猎演练"
        : "首领挑战";
  if (b.vault) {
    $(".qtitle strong").textContent = b.trial.name;
    $(".qtitle span").textContent = "血契";
  }
  b.minimap = mapTexture(b);
  b.mapUpdate = -1;
  b.guideUpdate = -1;
}
function mapTexture(b) {
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 480;
  let g = c.getContext("2d");
  const image = g.createImageData(240, 160);
  for (let i = 0; i < b.nav.mask.length; i++)
    if (b.nav.mask[i]) {
      let edge = [i + 1, i - 1, i + 240, i - 240].some((k) => !b.nav.mask[k]);
      image.data.set(edge ? [217, 184, 134, 255] : [96, 82, 66, 196], i * 4);
    }
  const small = document.createElement("canvas");
  small.width = 240;
  small.height = 160;
  small.getContext("2d").putImageData(image, 0, 0);
  g.drawImage(small, 0, 0, 720, 480);
  return c;
}
function chart(g, b, wide = false) {
  let w = g.canvas.width,
    h = g.canvas.height,
    size = wide ? w / b.nav.w : 0.082,
    sy = wide ? h / b.nav.h : size,
    px = wide ? 0 : w / 2 - b.p.x * size,
    py = wide ? 0 : h / 2 - b.p.y * size;
  g.clearRect(0, 0, w, h);
  if (!wide) {
    g.fillStyle = "#0b0909e0";
    g.fillRect(0, 0, w, h);
  }
  if (b.arena && wide) {
    g.save();
    g.scale(size, sy);
    for (const w of b.warn) {
      g.save();
      g.translate(w.x, w.y);
      g.scale(1, K);
      g.rotate(w.a || 0);
      g.beginPath();
      if (w.shape === "line") g.rect(0, -w.width, w.r, w.width * 2);
      else if (w.shape === "fan") {
        g.moveTo(0, 0);
        g.arc(0, 0, w.r, -w.arc / 2, w.arc / 2);
        g.closePath();
      } else {
        g.arc(0, 0, w.r, 0, TAU);
        if (w.inside) {
          g.moveTo(w.inside, 0);
          g.arc(0, 0, w.inside, 0, TAU, true);
        }
      }
      g.fillStyle = "#c11a136e";
      g.strokeStyle = "#ff9766";
      g.lineWidth = 3;
      g.fill("evenodd");
      g.stroke();
      g.restore();
    }
    g.restore();
  }
  if (!b.arena) {
    g.globalAlpha = wide ? 0.29 : 0.85;
    g.drawImage(b.minimap, px, py, W * size, H * size);
    g.globalAlpha = 1;
  }
  const xy = (a) => [px + a.x * size, py + a.y * sy];
  const spot = (a, r, c, form = 0) => {
    let [x, y] = xy(a);
    g.save();
    g.fillStyle = c;
    g.strokeStyle = "#211406";
    g.lineWidth = 1.2;
    g.beginPath();
    if (form) {
      g.moveTo(x, y - r);
      g.lineTo(x + r, y);
      g.lineTo(x, y + r);
      g.lineTo(x - r, y);
      g.closePath();
    } else g.arc(x, y, r, 0, TAU);
    g.fill();
    g.stroke();
    g.restore();
  };
  if (b.trail.length) {
    g.strokeStyle = "#ffde88";
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(...xy(b.p));
    for (let a of b.trail) g.lineTo(...xy(a));
    g.stroke();
    g.setLineDash([]);
  }
  for (let e of b.en)
    if (!e.ob && (e.active || dist(b.p, e) < 653))
      spot(
        e,
        e.boss && wide ? 10 : e.elite || e.boss ? 4.5 : 2.55,
        "#ff4937",
        e.elite,
      );
  for (let n of b.nodes)
    if (!n.done && !n.used) {
      const [x, y] = xy(n),
        col = classes[n.kind];
      if (wide) {
        spot(n, 13, "#140c08");
        g.beginPath();
        g.arc(x, y, 13, 0, TAU);
        g.strokeStyle = col;
        g.lineWidth = 1.5;
        g.stroke();
        g.textAlign = "center";
        g.font = 'bold 15px "Songti SC",serif';
        g.fillStyle = col;
        g.fillText(marks[n.kind], x, y + 5);
      } else
        spot(
          n,
          n.kind === "goal" || n.kind === "gate" ? 6 : 4,
          col,
          n.kind === "goal",
        );
    }
  let [X, Y] = xy(b.p);
  g.save();
  g.translate(X, Y);
  g.rotate(Math.atan2(Math.sin(b.p.a) * K, Math.cos(b.p.a)));
  g.beginPath();
  g.moveTo(11, 0);
  g.lineTo(-6, -6);
  g.lineTo(-3, 0);
  g.lineTo(-6, 6);
  g.closePath();
  g.fillStyle = "#ebffff";
  g.strokeStyle = "#151112";
  g.lineWidth = 1.7;
  g.fill();
  g.stroke();
  g.restore();
}
export function mapPanel(b) {
  let r = b.run;
  if (b.drill) {
    const [title, , role, move, hint] = creatures[b.drill.foe];
    return panel(
      title,
      '<div class="atlas-body arena-chart"><div class="charted" style="background-image:var(--map' +
        b.l +
        ')"><canvas id="chart" width="918" height="574"></canvas></div><div class="log"><h3>' +
        role +
        "　·　" +
        move +
        "</h3><p>" +
        hint +
        "</p><h3>三波狩猎</h3><p>第三波会有精英参战。你可以试用满级装备，演练不影响冒险进度。</p>" +
        btn("resume", "继续战斗", "btn") +
        btn("toDrill", "回到图鉴", "link") +
        "</div></div>",
      "狩猎演练　·　第 " + b.drill.wave + " 波",
      "map-panel",
    );
  }
  if (b.arena) {
    const e = b.boss,
      [, move, hint] = encounters[b.l];
    return panel(
      b.cfg.boss,
      '<div class="atlas-body arena-chart"><div class="charted" style="background-image:var(--map' +
        b.l +
        ')"><canvas id="chart" width="918" height="574"></canvas></div>' +
        '<div class="log"><h3>阶段 ' +
        roman[e.phase - 1] +
        "　·　" +
        Math.ceil((e.hp * 100) / e.max) +
        '%</h3><p class="boss-guide">控制技积累失衡值。蓝条充满后，首领会短暂失衡，受到的伤害提高 35%。</p>' +
        "<h3>" +
        move +
        "</h3><p>" +
        hint +
        "</p><p>红色区域填满时闪避。点击场地可移动。</p>" +
        btn("resume", "继续战斗", "btn") +
        (r.challenge
          ? btn("challenges", "退出挑战", "link")
          : btn("retreat", "退回门前", "link")) +
        "</div></div>",
      "第 " + roman[r.l] + " 章　·　战术地图",
      "map-panel",
    );
  }
  return panel(
    b.cfg.name,
    '<div class="atlas-body"><div class="charted" style="background-image:var(--' +
      "world" +
      b.l +
      ')"><canvas id="chart" width="918" height="612"></canvas></div><div class="log"><h3>' +
      b.cfg.zone +
      "</h3><p>" +
      b.command.replace(" G ", " " + keyName(save.options, "KeyG") + " ") +
      '</p><div class="journey">' +
      lands
        .map(
          (l, i) =>
            '<div class="' +
            (i === b.l ? "now" : i < b.l ? "past" : "") +
            '">' +
            roman[i] +
            "　" +
            l.name +
            "</div>",
        )
        .join("") +
      '</div><div class="key">' +
      Object.keys(classes)
        .map(
          (n) =>
            '<span><i style="color:' +
            classes[n] +
            '">' +
            marks[n] +
            "</i>" +
            {
              smith: "铁匠",
              camp: "营火",
              goal: "目标",
              box: "宝箱",
              shrine: "圣像",
              trial: "试炼",
              lore: "残卷",
              gate: "首领",
            }[n] +
            "</span>",
        )
        .join("") +
      "</div><p>" +
      "点击地图上的位置寻路" +
      "</p>" +
      btn("pursue", b.bossReady ? "迎战" + foeName(b.l) : "追踪主线", "btn") +
      "</div></div>",
    "第 " + roman[r.l] + " 章　·　" + difficulty(),
    "map-panel",
  );
}
export function paintMap(b) {
  chart($("#chart").getContext("2d"), b, true);
}
export function mapClick(b, e) {
  const rect = $("#chart").getBoundingClientRect();
  const x = ((e.clientX - rect.x) / rect.width) * b.nav.w,
    y = ((e.clientY - rect.y) / rect.height) * b.nav.h;
  let a = pt(x, y),
    n = b.nodes
      .filter((n) => !n.used && !n.done && dist(n, a) < 76)
      .sort((m, n) => dist(m, a) - dist(n, a))[0];
  b.travel(n || a);
  if (n) b.interactTarget = n;
}
function set(el, text) {
  let item = $(el);
  if (item.textContent !== text) item.textContent = text;
}
function guide(b) {
  let u = $(".navtip"),
    n = b.objective,
    p = b.p;
  if (
    !n ||
    b.bossReady ||
    !save.options.guide ||
    b.room ||
    b.trail.length ||
    dist(n, p) < 280 ||
    (b.inCombat && b.en.some((e) => e.active && dist(e, p) < 340))
  ) {
    u.hidden = true;
    return;
  }
  const cam = camera(b, save.options.zoom);
  if (b.t > b.guideUpdate) {
    const path = b.nav.path(p, n);
    b.guidePoint = path.find((a) => dist(a, p) > 61) || n;
    b.guideUpdate = b.t + 0.24;
  }
  const a = b.guidePoint,
    here = b.lens?.project(p.x, p.y),
    there = b.lens?.project(a.x, a.y),
    t = here
      ? Math.atan2(there.y - here.y, there.x - here.x)
      : Math.atan2(a.y - p.y, a.x - p.x),
    x = here?.x ?? (p.x - cam.x) * cam.zoom,
    y = here?.y ?? (p.y - cam.y) * cam.zoom;
  const cx = clamp(x + Math.cos(t) * 265, 65, 1375),
    cy = clamp(y + Math.sin(t) * 229, 130, 707);
  if (Math.abs(cx - x) < 72 && cy < y && cy > y - 177) {
    u.hidden = true;
    return;
  }
  u.hidden = false;
  u.style.transform = "translate(" + cx + "px," + cy + "px)";
  u.querySelector("i").style.transform = "rotate(" + t + "rad)";
  set(".navtip b", Math.ceil(dist(n, p) / 33) + " 米");
}
const eliteTactics = [
  "脚下会出现火池，尽快移开",
  "周期性射出一圈冰锥",
  "雷击锁定落脚点，及时闪避",
  "死亡时爆炸，击杀后拉开距离",
];
function enemyReadout(b) {
  const box = $(".markbar");
  let e = b.hover?.hp > 0 ? b.hover : b.attackTarget;
  if (!e && !b.room)
    e = b.en.find((u) => u.elite && u.hp > 0 && u.active && dist(b.p, u) < 530);
  if (!e || e.hp <= 0 || b.room) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.classList.toggle("elite", !!e.elite);
  set(".markbar b", e.name);
  set(".markbar span", Math.ceil(e.hp) + " / " + e.max);
  box.querySelector("i").style.width =
    clamp((100 * e.hp) / e.max, 0, 100) + "%";
  let tags = [];
  if (e.burn) tags.push("灼烧");
  if (e.bleed) tags.push("流血");
  if (e.freeze) tags.push(e.control === "freeze" ? "冻结" : "眩晕");
  else if (e.slow) tags.push("减速");
  if (e.elite) tags.push(eliteTactics[e.affix]);
  set(".markbar small", tags.join("　·　"));
}
export function updateHUD(b) {
  enemyReadout(b);
  let r = b.run,
    p = b.p,
    boss = b.boss;
  const key = (k) => keyName(save.options, k);
  set(".mission", b.command.replace(" G ", " " + key("KeyG") + " "));
  let sub =
    (b.drill
      ? "战术 M"
      : b.arena
        ? "阶段 " + roman[boss.phase - 1] + "　·　战术 M"
        : b.cfg.verb + "　" + b.stage.done.length + " / " + b.goals.length) +
    "　·　击杀 " +
    r.kills;
  if (b.vault) {
    const t = b.trial;
    sub = vaultStatus(b);
    set(".vaultclock b", Math.max(0, t.time).toFixed(1) + " 秒");
    $(".vaultclock i").style.width =
      clamp((100 * t.time) / (t.time + t.elapsed), 0, 100) + "%";
    $(".vaultclock").classList.toggle("urgent", t.time <= 10);
    set(".vaultclock em", "M　查看规则");
  }
  if (!b.room) {
    const ready = b.bossReady;
    const action = $(".chapter-action");
    if (ready !== action.classList.contains("ready")) {
      action.classList.toggle("ready", ready);
      action.style.setProperty("--adversary", "var(--tyrant" + b.l + ")");
    }
    set(
      ".chapter-action b",
      ready
        ? "迎战" + foeName(b.l)
        : b.l === 0
          ? b.goals.some((g) => g.active && !g.done)
            ? "追击祭坛守卫"
            : "前往祭坛"
          : "追踪主线",
    );
    if (b.l === 0 && !ready)
      sub = "祭坛 " + b.stage.done.length + " / 2　·　击杀 " + r.kills;
    if (ready) sub = "首领战已解锁　·　击杀 " + r.kills;
  }
  set(".qcount", sub);
  if (boss) {
    const meter = bossMeters(b);
    const bar = $("#bossbar");
    $(".bossmeter i").style.width = meter.life * 100 + "%";
    $(".bossmeter u").style.width = meter.trail * 100 + "%";
    $(".poise i").style.width = meter.progress * 100 + "%";
    bar.classList.toggle("stagger", boss.stagger > 0);
    bar.classList.toggle("barrier", boss.inv > 0);
    const danger = save.options.warnings && immediateThreat(b);
    bar.classList.toggle("imminent", !!danger);
    bar.classList.toggle("urgent", !!danger && danger.t < 0.3);
    set(
      "#bossbar b",
      b.cfg.boss +
        "　" +
        Math.max(0, Math.ceil((boss.hp * 100) / boss.max)) +
        "%",
    );
    set(
      "#bossbar span",
      b.ending
        ? "已击败"
        : danger
          ? (danger.spell || "避开红区") +
            "　·　" +
            (Math.ceil(danger.t * 10) / 10).toFixed(1) +
            " 秒"
          : boss.inv > 0
            ? "转阶段 · 护盾　" + boss.inv.toFixed(1) + " 秒"
            : boss.stagger > 0
              ? "失衡 · 伤害 +35%　" + boss.stagger.toFixed(1) + " 秒"
              : boss.castEnd > b.t && boss.hp > 0
                ? boss.casting
                : "",
    );
  } else if (!b.vault && b.t > b.mapUpdate) {
    chart($("#radar").getContext("2d"), b);
    b.mapUpdate = b.t + 0.09;
  }
  guide(b);
  const charged = p.charge >= b.stat.energy,
    ready = charged && p.cd[4] <= 0.001;
  $(".power").classList.toggle("ready", ready);
  const life = clamp(p.hp / p.max, 0, 1),
    energy = clamp(p.charge / b.stat.energy, 0, 1);
  const danger = life <= 0.3 && life > 0 && !b.dying && !b.ending;
  $(".life").classList.toggle("critical", danger && !p.shield);
  $(".life").classList.toggle("shielded", p.shield > 0);
  $(".life .liquid i").style.height = 100 * (1 - life) + "%";
  $(".power .liquid i").style.height = 100 * (1 - energy) + "%";
  $(".s6").classList.toggle("useNow", !!(danger && p.pots && !p.cd[6]));
  set(".life .orbnum", Math.max(0, Math.ceil(p.hp)) + " / " + p.max);
  set(".power .orbnum", Math.floor(p.charge) + " / " + b.stat.energy);
  set(".life em", p.shield > 0 ? "护盾 " + p.shield.toFixed(1) : "生命");
  set(".power em", ready ? "大招就绪" : charged ? "冷却中" : "誓能");
  set(".s6 u", String(p.pots));
  set(
    ".cornerName div",
    "等级 " +
      r.level +
      "　 /　 " +
      (r.challenge ? raceTime(r.challenge.finish ?? r.time) : time(r.time)),
  );
  $(".xp i").style.width =
    (r.level >= 30 ? 100 : (r.xp / levelCost(r.level)) * 100) + "%";
  $(".shortcuts em").hidden = points(r) <= 0;
  set(".shortcuts em", String(points(r)));
  let banner = $("#banner"),
    ultimate = b.subtitle === "终 极 技 能";
  banner.style.opacity = b.aim ? 0 : clamp(b.banner * 2, 0, 1);
  const closeUp = b.lens && b.lens.zoom * b.lens.flat > 1.62;
  banner.classList.toggle("mini", ultimate || b.room || closeUp);
  banner.classList.toggle("invoke", ultimate || closeUp);
  if (banner.dataset.title !== b.title || banner.dataset.sub !== b.subtitle) {
    banner.innerHTML =
      (ultimate
        ? '<div class="avatar-icon">' + imageIcon(b.h, 4) + "</div>"
        : "") +
      "<div><small>" +
      b.subtitle +
      "</small><b>" +
      b.title +
      "</b>" +
      divider +
      "</div>";
    banner.dataset.title = b.title;
    banner.dataset.sub = b.subtitle;
  }
  const nodes = b.notes
    .map((n) => {
      const it = n.item,
        better = it && score(it) > score(r.equipped[it.slot]);
      return (
        '<div style="color:' +
        n.c +
        '">' +
        (better ? "<strong>↑</strong>" : "") +
        n.msg +
        (it ? inventoryIcon(it) : "") +
        "</div>"
      );
    })
    .join("");
  const feed = $(".feed");
  if (feed.dataset.hash !== nodes) {
    feed.innerHTML = nodes;
    feed.dataset.hash = nodes;
  }
  if (nodes) {
    const cam = camera(b, save.options.zoom);
    const margin = feed.classList.contains("lift") ? 62 : 0;
    const nearFeed = (u) =>
      u &&
      (b.lens?.project(u.x, u.y).x ?? (u.x - cam.x) * cam.zoom) >
        989 - margin &&
      (b.lens?.project(u.x, u.y).y ?? (u.y - cam.y) * cam.zoom) >
        716 - 53 * b.notes.length - margin;
    const lift = !!(nearFeed(p) || nearFeed(boss));
    feed.classList.toggle("lift", lift);
    feed.classList.toggle("under-radar", lift && !b.room);
  }
  let nearby = b.closestNode(),
    el = $(".interact");
  if (
    nearby &&
    ((nearby.kind === "goal" && (nearby.active || b.l !== 0)) ||
      (nearby.kind === "trial" && b.trial))
  )
    nearby = null;
  const action = nearby
    ? key("KeyG") +
      "　" +
      {
        smith: "拜访铁匠",
        camp: "点亮营火",
        shrine: "接受祝福",
        box: "打开宝箱",
        lore: "阅读残卷",
        trial: "血契试炼",
        goal: "点燃祭坛",
        gate: b.bossReady ? "进入首领战" : "门尚未解锁",
      }[nearby.kind]
    : "";
  if (el.dataset.prompt !== action) {
    el.dataset.prompt = action;
    el.innerHTML = action ? btn("interact", action, "smallbtn") : "";
  }
  const chain = $(".streak");
  chain.hidden = b.chain < 5;
  if (!chain.hidden) {
    set(".streak strong", b.chain + "　连斩");
    chain.classList.toggle("legendary", b.chain >= 20);
    chain.querySelector("i").style.width =
      clamp(b.chainTime / 3.5, 0, 1) * 100 + "%";
  }
  let hint =
    b.t < 13 && !r.l && !b.room && !b.bossReady && r.kills < 10
      ? movement(save.options) +
        " 移动　·　按住 " +
        key("KeyJ") +
        " 普攻　·　" +
        skillCodes
          .slice(1, 4)
          .map((k) => key(k))
          .join(" ") +
        " 技能　·　" +
        key("KeyF") +
        " 终极技　·　" +
        key("Space") +
        " 闪避"
      : "";
  if (
    !hint &&
    r.l === 0 &&
    !b.room &&
    !b.inCombat &&
    !b.bossReady &&
    r.time < 61 &&
    r.kills >= 7
  ) {
    hint =
      points(r) > 0
        ? "K 分配技能点　·　B 比较装备"
        : "M 打开地图　·　点击金色菱形可前往祭坛";
  }
  if (
    !b.room &&
    b.bossReady &&
    !b.inCombat &&
    !hint &&
    (b.t < 8 || b.banner > 0)
  )
    hint = "回车迎战" + foeName(b.l) + "　·　首领战开始时自动补满生命和药剂";
  if (b.arriving && !hint) hint = "抵达安全点　·　移动或出招后开始战斗";
  if (b.aim) {
    const { i, keyboard } = b.aim;
    let info =
      p.cd[i] > 0.26
        ? "冷却 " + p.cd[i].toFixed(1) + " 秒"
        : i === 4 && !charged
          ? "誓能不足"
          : keyboard
            ? "松开技能键施放"
            : "松开左键施放";
    hint = (b.hero.skills[i]?.[0] || "闪避") + "　·　" + info + "　·　右键取消";
  }
  $("#hud").classList.toggle("aim", !!b.aim);
  set(".hint", hint);
  $("#hud")
    .querySelectorAll("[data-skill]")
    .forEach((el) => {
      let i = +el.dataset.skill,
        v = p.cd[i],
        t = el.querySelector("b");
      el.querySelector(".cd").style.height = (v / p.times[i]) * 100 + "%";
      let s = i && v > 0 ? v.toFixed(1) : "";
      if (t.textContent !== s) t.textContent = s;
      el.classList.toggle("off", (i === 4 && !ready) || (i === 6 && !p.pots));
      el.classList.toggle("ready", i === 4 && ready);
    });
}
