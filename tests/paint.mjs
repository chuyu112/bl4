import { build } from "esbuild";
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
fs.mkdirSync("checks", { recursive: true });
let src = `
import {newRun} from './src/items.js'
import {Battle} from './src/battle.js'
import {Stage} from './src/composite.js'
import {drive} from './tests/pilot.mjs'
let canvas=document.querySelector('#stage'),g=canvas.getContext('2d'),art={}
for(let k of FILES){let i=art[k]=new Image();i.src=MEDIA[k]}
let renderer=new Stage(g,art,document.querySelector('#realm'));if(!renderer.realm) throw Error('WebGL 2 required');const ready=Promise.all(Object.values(art).map(i=>i.decode())).then(()=>renderer.prepareLightTextures())
window.haul=async()=>{
 await ready
 let run=newRun(0,false,318)
 run.arena=true
 const b=new Battle(run)
 b.p.x=670;b.p.y=695;b.boss.x=933;b.boss.y=471;
 b.hit(b.boss,1e6);
 for(let n=0;n<58;n++)b.update(1/60,{active:[]});
 renderer.draw(b,{})
 return [b.drops.length,b.ending]
}
window.start=async(h,l,ar,frames)=>{
 await ready
 let run=newRun(h,false,343)
 run.arena=ar;run.l=l;run.level=1+3*l
 const b=new Battle(run)
 for(let n=0;n<frames;n++){b.update(1/60,drive(b,n,true))}
 renderer.draw(b,{})
 return [b.t,b.p.x,b.p.y,b.result]
}
`;
let script = await build({
  stdin: { contents: src, resolveDir: process.cwd() },
  write: false,
  bundle: true,
  define: {
    MEDIA: JSON.stringify(
      Object.fromEntries(
        fs
          .readdirSync("art")
          .filter((k) => k.endsWith(".webp"))
          .map((k) => [
            k.slice(0, -5),
            "data:image/webp;base64," +
              fs.readFileSync("art/" + k).toString("base64"),
          ]),
      ),
    ),
    FILES: JSON.stringify(
      fs
        .readdirSync("art")
        .filter((x) => x.endsWith("webp"))
        .map((k) => k.split(".")[0]),
    ),
  },
});
fs.writeFileSync(
  "checks/paint.html",
  '<body style="margin:0"><style>canvas{position:absolute;inset:0}</style><canvas id="realm" width="1440" height="900"></canvas><canvas id="stage" width="1440" height="900"></canvas><script>' +
    script.outputFiles[0].text +
    "</script></body>",
);
const br = await chromium.launch({ channel: "chrome" });
try {
  const p = await br.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(pathToFileURL(process.cwd() + "/checks/paint.html").href);
  for (let [i, [h, l, ar, t]] of [
    [0, 0, false, 0],
    [1, 0, false, 175],
    [2, 1, false, 228],
    [4, 2, false, 165],
    [3, 3, false, 94],
    [2, 4, true, 134],
    [0, 0, true, 197],
    [1, 1, true, 68],
    [3, 2, true, 187],
    [4, 3, true, 77],
  ].entries()) {
    console.log(i, await p.evaluate((a) => window.start(...a), [h, l, ar, t]));
    await p.screenshot({ path: "checks/screen" + i + ".jpg", quality: 93 });
  }
  const [count, remaining] = await p.evaluate(() => window.haul());
  assert.equal(count, 2);
  assert(remaining > 0);
  await p.screenshot({ path: "checks/boss-loot.jpg", quality: 94 });
} finally {
  await br.close();
}
