import assert from "node:assert/strict";

// Image coordinates make a low fold of cloth look like the end of a glove.
// Cut the bind pose below the elbows and follow the actual connected surface
// through the UV seams to decide whether a vertex moves with the hand.
export function separateSleeves(data, faces, { rig, count, name }) {
  const palms = rig.filter((b) => b.name.startsWith("palm"));
  if (!palms.length) return;
  assert(palms.length === 2);
  const arms = rig
    .map((b) => /^(?:palm|arm|elbow|wrist)(-?1)$/.exec(b.name))
    .map((match) => (match ? +match[1] : 0));
  const ceiling = Math.min(
    ...palms.map((b) => rig[b.parent].y * 0.72 + b.y * 0.28),
  );
  const parent = new Int32Array(count).fill(-1),
    weld = new Map();
  const graph = new Map();
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  function link(i, j) {
    if (parent[i] < 0 || parent[j] < 0) return;
    parent[root(j)] = root(i);
    if (!graph.has(i)) graph.set(i, []);
    if (!graph.has(j)) graph.set(j, []);
    graph.get(i).push(j);
    graph.get(j).push(i);
  }
  for (let i = 0; i < count; i++) {
    const k = i * 24;
    if (data[k + 1] > ceiling) continue;
    parent[i] = i;
    const point = [data[k], data[k + 1], data[k + 2]]
      .map((v) => Math.round(v * 1000))
      .join(",");
    if (weld.has(point)) link(weld.get(point), i);
    else weld.set(point, i);
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2];
    link(a, b);
    link(a, c);
    link(b, c);
  }
  const groups = new Map();
  for (let i = 0; i < count; i++) {
    if (parent[i] < 0) continue;
    const key = root(i);
    if (!groups.has(key)) groups.set(key, { score: 0, members: [] });
    const group = groups.get(key);
    group.members.push(i);
    const k = i * 24;
    for (let j = 0; j < 4; j++)
      group.score += arms[data[k + 8 + j]] * data[k + 12 + j];
  }
  const seen = new Set();
  let changed = 0;
  const fix = (i, choices) => {
    const k = i * 24;
    const ranks = Array.from(choices)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const sum = ranks.reduce((s, e) => s + e[1], 0);
    assert(sum > 0);
    for (let j = 0; j < 4; j++) {
      data[k + 8 + j] = ranks[j]?.[0] ?? 0;
      data[k + 12 + j] = (ranks[j]?.[1] ?? 0) / sum;
    }
    changed++;
  };
  for (const { members, score } of groups.values()) {
    if (members.length < 32) continue;
    const average = score / members.length;
    if (Math.abs(average) > 0.165 && Math.abs(average) < 0.84) continue;
    const side = Math.abs(average) > 0.84 ? Math.sign(average) : 0;
    seen.add(side);
    const holes = new Set();
    for (const i of members) {
      let valid = 0;
      const k = i * 24;
      const choices = new Map();
      for (let j = 0; j < 4; j++) {
        const idx = data[k + 8 + j],
          weight = data[k + 12 + j];
        if (arms[idx] === side && weight > 0) {
          choices.set(idx, weight);
          valid += weight;
        }
      }
      if (valid < 0.15) holes.add(i);
      else if (valid < 0.999999) fix(i, choices);
    }
    // Recover completely mislabelled vertices from the neighbouring weights
    // in concentric passes to preserve continuity across UV chart boundaries.
    while (holes.size) {
      const next = new Map();
      for (const i of holes) {
        const choices = new Map();
        for (const j of graph.get(i) || []) {
          if (holes.has(j)) continue;
          const k = j * 24;
          for (let l = 0; l < 4; l++) {
            const b = data[k + 8 + l],
              w = data[k + 12 + l];
            if (w > 0 && arms[b] === side)
              choices.set(b, (choices.get(b) ?? 0) + w);
          }
        }
        if (choices.size) next.set(i, choices);
      }
      assert(next.size > 0, "Unresolved garment " + name);
      for (const [i, weights] of next) {
        fix(i, weights);
        holes.delete(i);
      }
    }
  }
  assert(
    seen.has(-1) && seen.has(0) && seen.has(1),
    "Missing separated sleeves on " + name,
  );
  return changed;
}
