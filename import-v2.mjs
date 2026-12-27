import { processChromaAtlas } from "./atlas.mjs";
import sharp from "sharp";
import fs from "node:fs";
const src = "raw/v2/";
const dest = "art/";
const grids = {
  equipment: [
    [0, 224, 418, 628, 845, 1046, 1254],
    [0, 219, 402, 611, 799, 975, 1254],
    170,
  ],
  wisps: [[0, 315, 624, 936, 1254], [0, 324, 553, 879, 1254], 288],
};
for (const f of fs.readdirSync(src).filter((f) => f.endsWith(".png"))) {
  let k = f.slice(0, -4),
    pic = sharp(src + f),
    out = dest + k + ".webp";
  const { width, height } = await pic.metadata();
  if (k === "horde" || k === "fallen") {
    await processChromaAtlas(pic, k, k === "fallen" ? 6 : 5, 3, {
      allParts: true,
    });
    continue;
  }
  if (k.startsWith("action") || k === "totems" || k === "windup") {
    await processChromaAtlas(pic, k, k === "windup" ? 5 : 4, 3);
    continue;
  }
  if (k === "props" || k === "monsters" || k === "jewels") {
    const { data, info } = await pic
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let j = 0; j < data.length; j += 4) {
      const r = data[j],
        g = data[j + 1],
        b = data[j + 2],
        excess = g - Math.max(r, b);
      if (excess > 12 && g > 58) {
        data[j + 3] = Math.max(0, 255 - (excess - 12) * 3.2);
        data[j + 1] = Math.max(r, b);
      }
    }
    pic = sharp(data, { raw: { width, height, channels: 4 } });
  }
  if (k === "brand") pic = pic.resize(196);
  if (k === "forge") pic = pic.resize(678);
  if (grids[k]) {
    let [xs, ys, s] = grids[k],
      cols = xs.length - 1,
      tiles = [];
    for (let row = 0; row < cols; row++)
      for (let col = 0; col < cols; col++) {
        let left = xs[col] + 2,
          top = ys[row] + 2;
        let input = await pic
          .clone()
          .extract({
            left,
            top,
            width: xs[col + 1] - left - 2,
            height: ys[row + 1] - top - 2,
          })
          .resize(s, s, { fit: "contain", background: "#000" })
          .png()
          .toBuffer();
        tiles.push({ input, left: col * s, top: row * s });
      }
    pic = sharp({
      create: {
        width: cols * s,
        height: cols * s,
        channels: 3,
        background: "#000",
      },
    }).composite(tiles);
  }
  await pic
    .webp({ quality: k.startsWith("world") ? 96 : 93, smartSubsample: true })
    .toFile(out);
  console.log(k, width, height);
}
