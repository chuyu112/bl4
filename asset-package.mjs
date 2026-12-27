// Pack all editable art and audio in one download, without local generator caches.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const name = "EmberOath-assets";
fs.mkdirSync("dist", { recursive: true });
const stage = fs.mkdtempSync(path.resolve("dist", ".assets-"));
const base = path.join(stage, name);
const sums = [];
const inventory = {};
try {
  for (const [dir, ext] of [
    ["raw", /\.(?:json|wav|md|png)$/],
    ["art", /\.(?:webp|mp3)$/],
    ["icons", /\.(?:icns|png)$/],
  ]) {
    const names = fs.readdirSync(dir, { recursive: true }).sort();
    for (const filename of names) {
      if (
        !ext.test(filename) ||
        filename.split(path.sep).some((s) => s.startsWith("."))
      )
        continue;
      const src = path.join(dir, filename);
      assert(fs.lstatSync(src).isFile());
      const dst = path.join(base, src);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      const digest = createHash("sha256")
        .update(fs.readFileSync(dst))
        .digest("hex");
      sums.push(digest + "  " + src.split(path.sep).join("/"));
      const key = dir + path.extname(src);
      inventory[key] = (inventory[key] || 0) + 1;
    }
  }
  for (const [type, n] of Object.entries({
    "raw.png": 121,
    "raw.wav": 10,
    "art.webp": 93,
    "art.mp3": 10,
    "icons.png": 10,
    "icons.icns": 1,
  }))
    assert.equal(inventory[type], n, type);
  fs.writeFileSync(path.join(base, "SHA256SUMS.txt"), sums.join("\n") + "\n");
  fs.writeFileSync(
    path.join(base, "README.md"),
    `# 烬誓 · 永夜之门

[原图及音频清单](raw/README.md)列出了各组原图、生成提示词与音频用途。每个目录都与源码采用相同的文件名。

- [raw](raw/) 收录 121 张原始 PNG 图像、10 段 WAV 音频与提示词。
- [art](art/) 收录 93 张运行时 WebP 纹理和 10 段 MP3。
- [icons](icons/) 收录 10 种桌面图标尺寸及 ICNS 文件。
- [文件校验](SHA256SUMS.txt)列出本压缩包中的素材与说明文件摘要。

[模型与动作](https://github.com/chuyu112/bl4/releases/tag/v3.4.0)可单独下载。角色包内有 GLB 和 Blender 工程，另提供未经减面的 PLY 网格。
`,
  );
  const zip = path.join(stage, name + ".zip");
  execFileSync(
    "bsdtar",
    [
      "--format",
      "zip",
      "--options",
      "zip:hdrcharset=UTF-8,zip:compression-level=1",
      "-cf",
      zip,
      "-C",
      stage,
      name,
    ],
    { env: { ...process.env, COPYFILE_DISABLE: "1", LC_ALL: "en_US.UTF-8" } },
  );
  execFileSync("unzip", ["-tq", zip]);
  fs.renameSync(zip, "dist/" + name + ".zip");
  console.log(sums.length, inventory);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
