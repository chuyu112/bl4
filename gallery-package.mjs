// Bundle the original, unmodified game frames captured in the offline game.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { heroes } from "./src/classes.js";
import { creatures } from "./src/menagerie.js";
import { lands } from "./src/lands.js";

const name = "烬誓-4K实机",
  out = path.resolve("dist", name + ".zip");
const game = fs.statSync("dist/烬誓.html");
const dir = fs.mkdtempSync(path.resolve("dist", ".photos-"));
const album = path.join(dir, name);
const unique = new Set(),
  episodes = [1, 2, 1, 4, 4];
const pad = (i) => String(i + 1).padStart(2, "0");
async function add(folder, file, target) {
  const src = path.resolve("checks", folder, file + ".jpg");
  const meta = await sharp(src).metadata();
  assert.equal(meta.width, 3840);
  assert.equal(meta.height, 2160);
  assert.equal(meta.format, "jpeg");
  assert(
    fs.statSync(src).mtimeMs >= game.mtimeMs,
    "Refresh captures for latest build first",
  );
  const hash = createHash("sha256").update(fs.readFileSync(src)).digest("hex");
  assert(!unique.has(hash), "Duplicate frame " + src);
  unique.add(hash);
  const dest = path.join(album, target + ".jpg");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}
try {
  await add("portraits", "company", "01 五英雄");
  await add("portraits", "formation", "02 列阵");
  for (const [i, h] of heroes.entries()) {
    const role = pad(i) + " " + h.title;
    const level = pad(i) + " " + lands[i].name;
    const boss = pad(i) + " " + lands[i].boss;
    await add("portraits", "view-" + i, "03 英雄/" + role);
    await add("portraits", "bust-" + i, "03 英雄/" + role + " · 近景");
    await add(
      "stills",
      "cast-" + i,
      "04 招式/" + role + " · " + h.skills[episodes[i]][0],
    );
    await add(
      "poses",
      "motion-" + i,
      "09 招式定格/" + role + " · " + h.skills[[2, 4, 1, 1, 0][i]][0],
    );
    await add("stills", "land-" + i, "05 章节/" + level);
    await add("stills", "wide-" + i, "12 默认战斗视角/" + level);
    await add("stills", "combat-" + i, "06 交锋/" + boss);
    await add("portraits", "view-" + (i + 5), "07 首领/" + boss);
    await add("portraits", "bust-" + (i + 5), "07 首领/" + boss + " · 近景");
  }
  for (const [i, [title]] of creatures.entries())
    await add(
      "portraits",
      "view-" + (i + 10),
      "08 魔物/" + pad(i) + " " + title,
    );
  const additional = [
    ["company", "00 选择英雄"],
    ["aim-frost", "10 手动瞄准/01 霜扇"],
    ["aim-ember", "10 手动瞄准/02 破阵"],
    ["charge-early", "11 首领施法/01 断头冲锋 · 蓄力"],
    ["charge", "11 首领施法/02 断头冲锋 · 逼近"],
    ["charge-hit", "11 首领施法/03 断头冲锋 · 命中"],
    ["sweep", "11 首领施法/04 横扫 · 火浪"],
    ["sweep-hit", "11 首领施法/05 横扫 · 破地"],
    ["ice-wall", "11 首领施法/06 冰墙裂谷 · 通道"],
    ["ice-hit", "11 首领施法/07 冰墙裂谷 · 碎冰"],
    ["sun", "11 首领施法/08 光翼斩"],
    ["hell", "11 首领施法/09 狱火冲锋"],
  ];
  for (const [file, label] of additional) await add("spells", file, label);
  assert.equal(unique.size, 70);
  const temp = path.join(dir, name + ".zip"),
    env = { ...process.env, COPYFILE_DISABLE: "1", LC_ALL: "en_US.UTF-8" };
  execFileSync(
    "bsdtar",
    [
      "--format",
      "zip",
      "--options",
      "zip:hdrcharset=UTF-8,zip:compression-level=1",
      "-cf",
      temp,
      "-C",
      dir,
      name,
    ],
    { env },
  );
  execFileSync("unzip", ["-tq", temp]);
  fs.renameSync(temp, out);
  console.log(unique.size, "unique 3840 × 2160 game captures packaged.");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
