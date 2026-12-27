import { processChromaAtlas } from "./atlas.mjs";
import sharp from "sharp";
import fs from "node:fs";
for (let f of fs.readdirSync("raw").filter((f) => f.endsWith(".png"))) {
  const name = f.split(".")[0],
    img = sharp("raw/" + f);
  if (/^(portraits|map|icons)/.test(f)) {
    if (name === "icons") img.resize(800, 800, { fit: "fill" });
    await img.webp({ quality: 93 }).toFile("art/" + name + ".webp");
    continue;
  }
  await processChromaAtlas(img, name, name.startsWith("hero") ? 4 : 5, 3);
}
