import fs from "node:fs";
import sharp from "sharp";
import assert from "node:assert/strict";
let originals = 0,
  frames = 0;
for (const path of ["raw", "raw/v2"]) {
  const prompts = {};
  for (const name of fs.readdirSync(path).filter((n) => n.endsWith(".json"))) {
    Object.assign(
      prompts,
      JSON.parse(fs.readFileSync(path + "/" + name, "utf8")),
    );
  }
  for (const filename of fs
    .readdirSync(path)
    .filter((n) => n.endsWith(".png"))) {
    const k = filename.slice(0, -4);
    assert(prompts[k]?.length > 20, "Missing prompt " + k);
    const art = sharp("art/" + k + ".webp");
    const meta = await art.metadata();
    assert(meta.width >= 160 && meta.height >= 160);
    originals++;
    if (
      /^(mob|boss|monsters|windup|fallen|horde|hero[0-4]|action[0-4]|avatars)$/.test(
        k,
      )
    ) {
      const cols = /hero|action|avatars/.test(k)
        ? 4
        : /monsters|fallen/.test(k)
          ? 6
          : 5;
      const rows = k === "avatars" ? 5 : 3;
      const { data, info } = await art
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const w = info.width,
        h = info.height;
      const cells = Array(rows * cols).fill(0);
      for (let i = 0; i < w * h; i++) {
        const j = i * 4;
        if (data[j + 3] > 90 && data[j] + data[j + 1] + data[j + 2] > 62)
          cells[
            Math.floor(((i % w) * cols) / w) +
              cols * Math.floor((Math.floor(i / w) * rows) / h)
          ]++;
      }
      for (let i = 0; i < cells.length; i++)
        assert(cells[i] > 1200, k + " tile " + i + " incomplete");
      frames += cells.length;
    }
  }
}
const tracks = fs.readdirSync("art").filter((f) => f.endsWith(".mp3"));
assert.equal(tracks.length, 10);
assert.equal(originals, 64);
assert.equal(frames, 236);
console.log(
  originals,
  "paintings and atlases;",
  frames,
  "character, enemy, boss and avatar frames;",
  tracks.length,
  "audio files.",
);
