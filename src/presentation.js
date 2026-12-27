import { clamp } from "./geometry.js";
const timing = ["t", "shake", "dying"];
const xy = ["x", "y"];
const body = [
  "x",
  "y",
  "walk",
  "attack",
  "whirl",
  "dash",
  "flash",
  "recoil",
  "stagger",
];
const shot = ["x", "y", "life"];
const glow = ["t"];

// The simulation always owns the latest 60 Hz state. Sample the interval
// between its two last ticks just for a synchronous paint. Keeping object
// identity is important for skinned meshes, missile sockets, hover and
// retained terrain. Restore even if the GPU context is lost during paint.
export class Presentation {
  constructor() {
    this.nodes = [];
    this.fields = [];
    this.before = new Float64Array(512);
    this.after = new Float64Array(512);
    this.changed = new Uint32Array(512);
    this.clear();
  }
  clear() {
    this.world = null;
    this.count = 0;
    this.nodes.fill(null);
  }
  remember(obj, names) {
    for (let j = 0; j < names.length; j++) {
      const name = names[j],
        value = obj[name];
      if (!Number.isFinite(value)) continue;
      const i = this.count++;
      if (i === this.before.length) {
        const larger = new Float64Array(i * 2);
        larger.set(this.before);
        this.before = larger;
        this.after = new Float64Array(i * 2);
        this.changed = new Uint32Array(i * 2);
      }
      this.nodes[i] = obj;
      this.fields[i] = name;
      this.before[i] = value;
    }
  }
  snapshot(b) {
    const old = this.count;
    this.world = b;
    this.count = 0;
    this.remember(b, timing);
    this.remember(b.view, xy);
    this.remember(b.p, body);
    for (const u of b.en)
      if (u.active || u.moving || u.boss) this.remember(u, body);
    for (const u of b.allies) this.remember(u, body);
    for (const p of b.shots) this.remember(p, shot);
    for (const p of b.fx) this.remember(p, glow);
    for (const p of b.zones) this.remember(p, glow);
    for (const p of b.drops) this.remember(p, glow);
    for (const p of b.warn) this.remember(p, glow);
    if (this.count < old) this.nodes.fill(null, this.count, old);
  }
  draw(renderer, b, config, alpha) {
    if (b !== this.world || alpha >= 1 || b.t === this.before[0])
      return renderer.draw(b, config);
    const { nodes, fields, before, after, changed, count } = this;
    const weight = 1 - clamp(alpha, 0, 1);
    let edits = 0;
    try {
      for (let i = 0; i < count; i++) {
        const obj = nodes[i],
          key = fields[i];
        const previous = before[i],
          current = obj[key];
        if (previous === current || !Number.isFinite(current)) continue;
        const shift = previous - current;
        if (key === "x" || key === "y") {
          // A teleport or a chapter transition cannot be interpolated.
          if (Math.abs(shift) > 72) continue;
        } else if (
          key !== "t" &&
          key !== "walk" &&
          key !== "shake" &&
          shift < 0
        ) {
          // Newly issued actions should enter on their first frame.
          continue;
        }
        after[i] = current;
        changed[edits++] = i;
        obj[key] = current + shift * weight;
      }
      return renderer.draw(b, config);
    } finally {
      while (edits) {
        const j = changed[--edits];
        nodes[j][fields[j]] = after[j];
      }
    }
  }
}
