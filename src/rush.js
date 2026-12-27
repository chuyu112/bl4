import { newRun, randomItem, acquire, freshStage } from "./items.js";

// An independent local time trial. The same weapon rolls and nineteen points
// are offered on every attempt. Opening the mode never reads a campaign build.
export function newChallenge(h, hard, index, chain = false) {
  const r = newRun(h, hard, 871413);
  r.l = 4;
  r.level = 20;
  r.perks = [0, 1, 2];
  r.runes = [
    [2, 1, 1, 1, 1],
    [2, 2, 1, 1, 1],
    [1, 1, 2, 1, 1],
    [2, 2, 1, 1, 1],
    [2, 1, 1, 1, 1],
  ][h];
  r.passives = [3, 2, 1, 3, 2];
  r.mastery = [1, 1, 1];
  for (let i = 0; i < 6; i++) {
    const item = randomItem(r, [0, 2, 4].includes(i) ? 3 : 2, i);
    item.rank = 1;
    acquire(r, item);
  }
  r.arena = true;
  r.l = chain ? 0 : index;
  r.challenge = { chain, results: [], damage: 0, dodges: 0 };
  return r;
}

export function nextOpponent(r) {
  if (!r.challenge?.chain || r.l >= 4 || r.challenge.results.length !== r.l + 1)
    return false;
  r.l++;
  r.stage = freshStage();
  r.time = r.challenge.damage = r.challenge.dodges = 0;
  delete r.challenge.finish;
  return true;
}

export function finishChallenge(r, won, records) {
  const c = r.challenge;
  let runTime = c.finish ?? r.time;
  const improved = [];
  if (won) {
    c.results.push(runTime);
    if (!records[r.l] || records[r.l] > runTime) {
      records[r.l] = runTime;
      improved.push(r.l);
    }
  }
  const total = c.results.reduce((t, n) => t + n, 0);
  if (
    won &&
    c.chain &&
    c.results.length === 5 &&
    (!records.all || records.all > total)
  ) {
    records.all = total;
    improved.push("all");
  }
  return { runTime, total, improved };
}
export function raceTime(seconds) {
  if (seconds == null) return "未挑战";
  const ticks = Math.round(seconds * 100);
  const two = (n) => String(n).padStart(2, "0");
  return (
    two(Math.floor(ticks / 6000)) +
    ":" +
    two(Math.floor((ticks % 6000) / 100)) +
    "." +
    two(ticks % 100)
  );
}
