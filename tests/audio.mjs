import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const br = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await br.newPage({ viewport: { width: 1440, height: 900 } });
  await p.addInitScript(() => {
    window.counts = { decoded: 0, playbacks: 0, samples: 0 };
    const decode = AudioContext.prototype.decodeAudioData,
      play = HTMLMediaElement.prototype.play,
      start = AudioBufferSourceNode.prototype.start;
    AudioContext.prototype.decodeAudioData = function (...args) {
      const q = decode.apply(this, args);
      q.then(() => window.counts.decoded++);
      return q;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.numberOfChannels === 2) window.counts.samples++;
      return start.apply(this, args);
    };
    HTMLMediaElement.prototype.play = function (...params) {
      const r = play.apply(this, params);
      r.then(() => window.counts.playbacks++);
      return r;
    };
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(pathToFileURL(process.cwd() + "/dist/烬誓.html").href);
  await p.waitForSelector("main[data-ready=yes]");
  await p.locator('[data-act="pick:1"]').click();
  await p.locator("[data-act=new]").click();
  await p.waitForTimeout(530);
  await p.keyboard.down("j");
  await p.keyboard.press("q");
  await p.waitForTimeout(350);
  await p.keyboard.press("e");
  await p.waitForTimeout(800);
  await p.keyboard.up("j");
  const counts = await p.evaluate(() => window.counts);
  console.log("Audio checks", counts);
  assert.equal(counts.decoded, 7);
  assert(counts.playbacks > 0);
  assert(counts.samples > 0);
  await p.locator("[data-act=mute]").click();
  let prior = await p.evaluate(() => window.counts.samples);
  await p.keyboard.down("j");
  await p.waitForTimeout(780);
  await p.keyboard.up("j");
  assert.equal(await p.evaluate(() => window.counts.samples), prior);
  assert.deepEqual(errors, []);
} finally {
  await br.close();
}
