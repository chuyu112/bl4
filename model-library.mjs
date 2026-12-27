// Produce the browsable version of the GLB collection alongside the source tree.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const root = "models";
const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
const base =
  "https://github.com/chuyu112/bl4/releases/download/v" + version + "/";
const names = new Map();
for (const folder of ["烬誓-Tripo角色", "烬誓-Tripo敌人"]) {
  const dir = path.join("dist", folder);
  for (const name of fs
    .readdirSync(dir)
    .filter((s) => /^\d{2}-.+\.glb$/.test(s))) {
    const n = Number(name.slice(0, 2));
    assert(n > 0 && n < 22 && !names.has(n));
    names.set(n, { name, dir });
  }
}
assert.equal(names.size, 21);
const sections = ["heroes", "bosses", "creatures"],
  headings = ["五位英雄", "五位首领", "十一种魔物"];
const data = [],
  namesList = [],
  sums = [];
for (let n = 1; n <= 21; n++) {
  const { name, dir } = names.get(n);
  const group = n <= 5 ? 0 : n <= 10 ? 1 : 2;
  const target = path.join(sections[group], name);
  const buf = fs.readFileSync(path.join(dir, name));
  const text = buf.subarray(20, 20 + buf.readUInt32LE(12)).toString("utf8");
  const gltf = JSON.parse(text);
  assert.equal(
    gltf.animations.length,
    n <= 5 ? [17, 15, 16, 15, 15][n - 1] : 6,
  );
  assert(gltf.skins.length && gltf.textures.length);
  assert(!/\/(?:Users|home|private|Volumes)\//.test(text));
  const sha = createHash("sha256").update(buf).digest("hex");
  sums.push(sha + "  " + target.split(path.sep).join("/"));
  if (n === 1 || n === 6 || n === 11)
    namesList.push(
      "",
      "## " + headings[group],
      "",
      "| 角色 | 大小 | 动作数 |",
      "| --- | ---: | ---: |",
    );
  namesList.push(
    "| [" +
      name.slice(3, -4) +
      "](" +
      target.split(path.sep).join("/") +
      ") | " +
      (buf.length / 1048576).toFixed(1) +
      " MiB | " +
      gltf.animations.length +
      " |",
  );
  data.push({ src: path.join(dir, name), target: path.join(root, target) });
}
for (const { src, target } of data) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(src, target, fs.constants.COPYFILE_FICLONE);
}
fs.writeFileSync(
  path.join(root, "README.md"),
  [
    "# 烬誓 · 角色模型",
    "",
    "21 个 GLB 均包含骨架、贴图与动画。点击角色名，再选 GitHub 的下载按钮，即可单独取用。用 Blender 的 glTF 2.0 导入功能打开单个文件。",
    "",
    "[下载全部角色](" +
      base +
      "EmberOath-characters.zip)　·　[五英雄 Blender 工程](" +
      base +
      "TripoHeroes.blend)　·　[30 个原始 PLY 网格](" +
      base +
      "TripoSG-raw-meshes.zip)",
    "",
    "全套共 174 段动作，含 62 个循环，按每秒至少 60 次采样。英雄的 Approach 是具有前向位移的迈步动作。Formation 是列阵待机循环。StrafeLeft、StrafeRight、Backpedal 对应左移、右移和后退。骑士的 Backhand、Finisher 是第二、三击，刺客的 LeftCut 是左手追击。J、Q、E、R、F 分别对应普攻、三项技能和终极技。施法光照、粒子和伤害由游戏引擎处理。模型单位为米，正面朝向 +Z。",
    ...namesList,
    "",
    "参考 [重建流程](../authoring/tripo/README.md)、[TripoSG 许可](../authoring/tripo/TRIPO-LICENSE.md)和 [SHA-256 清单](SHA256SUMS.txt)。执行 npm run models:library 可从已生成的 GLB 更新此目录。",
    "",
  ].join("\n"),
);
fs.writeFileSync(path.join(root, "SHA256SUMS.txt"), sums.join("\n") + "\n");
console.log(
  "Generated",
  sums.length,
  "individually downloadable, skinned GLB assets.",
);
