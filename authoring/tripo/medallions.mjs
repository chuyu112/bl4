// Render the in-game rigs with their actual gallery lights for the selector.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { strict as assert } from "node:assert";
import sharp from "sharp";
const root = fileURLToPath(new URL("../../", import.meta.url));
const actors = Object.keys(
  JSON.parse(fs.readFileSync(path.join(root, "src/figures.json"))),
).map(Number);
const study = process.argv.includes("--study");
if (!study) assert.equal(actors.length, 21);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "oath-cameos-"));
const file = path.join(temp, "cameos.html");
const sheets = [
  "paving",
  "shale",
  "damask",
  "ruins",
  "detritus",
  "blacksteel",
  "facade",
  "tracery",
  "choir",
  "insignia",
  "relics",
  "dread",
  "zenith",
  "8-wing",
  "9-wing",
];
const channels = [...sheets, ...actors.map((i) => "costume" + i)];
const images = Object.fromEntries(
  channels.map((k) => [
    k,
    "data:image/webp;base64," +
      fs.readFileSync(path.join(root, "art", k + ".webp")).toString("base64"),
  ]),
);
const br = await chromium.launch({ channel: "chrome" });
try {
  const bundle = await build({
    stdin: {
      resolveDir: root,
      contents: `
 import {Realm} from "./src/realm.js";
 import {Vector3} from "three";
 const art={};
 const c=document.querySelector('canvas'), r=new Realm(c,art);
 r.setSize(640,800);
 window.ready=Promise.all(Object.keys(embedded).map(k=>{let im=art[k]=new Image();im.src=embedded[k];return im.decode()}));
 window.medallion=(id)=>{
   const species=[16,17,19].includes(id);
   const spider=id===17;
   const angle=species?(spider?-.16:-.63):-.317;
   const tilt=spider?.75:species?.132:.032;
   r.inspect(id,angle,tilt,2.38,1.21,0,null,0);
   const j=r.hero.userData.pose, cam=r.camera;
   const center=(spider?j.jaw:j.head).getWorldPosition(new Vector3());
   const h=[43,39,45,40,48,52,57,62,55,53,44,44,47,49,44,44,57,75,48,59,48][id];
   center.y+=species?0:4;
   if(species)center.add(new Vector3(0,0,spider?-7:23).applyQuaternion(r.hero.quaternion));
   cam.position.set(0,Math.sin(tilt),Math.cos(tilt)).multiplyScalar(2570).add(center);
   cam.lookAt(center);
   cam.top=h*.5;cam.bottom=-cam.top;cam.right=h*.4;cam.left=-cam.right;
   cam.updateProjectionMatrix();
   r.gl.render(r.scene,cam);
   return c.toDataURL("image/png").split(",")[1];
 }
`,
    },
    bundle: true,
    write: false,
    define: { embedded: JSON.stringify(images) },
  });
  fs.writeFileSync(
    file,
    "<canvas></canvas><script>" + bundle.outputFiles[0].text + "</script>",
  );
  const p = await br.newPage({ offline: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 280));
  });
  await p.goto(pathToFileURL(file).href);
  await p.evaluate(() => window.ready);
  const portraits = [];
  for (const i of actors) {
    const image = await p.evaluate((id) => window.medallion(id), i);
    const input = await sharp(Buffer.from(image, "base64"))
      .resize(224, 280)
      .sharpen({ sigma: 1.08, m1: 1.19, m2: 1.87 })
      .modulate({ saturation: 1.12, brightness: 1.1 })
      .png()
      .toBuffer();
    portraits.push({
      input,
      left: 224 * (i % 7),
      top: 280 * Math.floor(i / 7),
    });
  }
  assert(!errors.length, errors.join("\n"));
  await sharp({
    create: {
      width: 224 * 7,
      height: 280 * 3,
      channels: 3,
      background: "#0b0908",
    },
  })
    .composite(portraits)
    .webp({ quality: 95, effort: 5 })
    .toFile(
      path.join(root, study ? "checks/tripo/cameos.webp" : "art/cameos.webp"),
    );
  console.log(actors.length, "3D portraits baked");
} finally {
  await br.close();
  fs.rmSync(temp, { recursive: true, force: true });
}
