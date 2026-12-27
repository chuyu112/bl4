import { SpellFields } from "./spell-fields.js";
import { Volley } from "./volley.js";
import { Aether } from "./aether.js";
import { Cinders } from "./cinders.js";
import { IceField } from "./ice.js";
import { propLength } from "./relics.js";
import { reach } from "./regalia.js";
import * as T from "three";
import { artColor } from "./armory.js";
import { K, clamp, random } from "./geometry.js";
import { levelAt } from "./space.js";
const { sin, cos, min, max, PI } = Math,
  V = (x, y, z) => new T.Vector3(x, y, z);
const capacity = 98304;
// Single additive stream shared between spells. It consumes terrain and character
// depth, but never occludes the next particle or enters the sun's shadow pass.
export class Sorcery {
  constructor(scene) {
    const g = (this.g = new T.BufferGeometry());
    for (const name of ["position", "tint"])
      g.setAttribute(
        name,
        new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
          T.DynamicDrawUsage,
        ),
      );
    this.pos = g.attributes.position.array;
    this.col = g.attributes.tint.array;
    const m = new T.ShaderMaterial({
      vertexShader:
        "attribute vec3 tint; varying vec3 glow; void main(){glow=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 glow; void main(){gl_FragColor=vec4(glow,1.);}",
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });
    m.forceSinglePass = true;
    const mesh = (this.mesh = new T.Mesh(g, m));
    mesh.frustumCulled = false;
    mesh.layers.set(1);
    mesh.renderOrder = 4;
    mesh.visible = false;
    scene.add(mesh);
    this.history = [];
    this.ice = new IceField(scene);
    this.volley = new Volley(scene);
    this.cinders = new Cinders(scene);
    this.fields = new SpellFields(scene);
    this.aether = new Aether(scene);
  }
  color(c) {
    let i = typeof c === "number" ? c : parseInt(c.slice(1, 7), 16);
    this.r = (i >> 16) / 255;
    this.green = ((i >> 8) & 255) / 255;
    this.b = (i & 255) / 255;
  }
  point(p, a) {
    const i = this.n++ * 3;
    this.pos[i] = p.x;
    this.pos[i + 1] = p.y;
    this.pos[i + 2] = p.z;
    this.col[i] = a * this.r;
    this.col[i + 1] = a * this.green;
    this.col[i + 2] = a * this.b;
  }
  tri(p, q, r, a, b, c) {
    if (this.n + 3 > capacity) return;
    this.point(p, a);
    this.point(q, b);
    this.point(r, c);
  }
  // Crossed tapered planes keep a beam visible when the view orbits.
  ray(a, b, w, h, t = h) {
    const z = b.clone().sub(a).normalize(),
      u = V(-z.z, 0, z.x);
    if (u.lengthSq() < 0.001) u.set(1, 0, 0);
    u.normalize();
    for (let dir of [u, z.clone().cross(u)])
      for (let s of [-w, w]) {
        const p = a.clone().addScaledVector(dir, s),
          q = b.clone().addScaledVector(dir, s * 0.8);
        this.tri(a, b, p, h, t, 0);
        this.tri(b, q, p, t, 0, 0);
      }
  }
  shard(base, tip, w, intensity, phase = 0) {
    const delta = tip.clone().sub(base),
      u = V(-delta.z, 0, delta.x);
    if (u.lengthSq() < 0.001) u.set(1, 0, 0);
    u.normalize();
    const v = delta.clone().normalize().cross(u),
      mid = base.clone().lerp(tip, 0.35);
    const facet = (i) =>
      mid
        .clone()
        .addScaledVector(u, cos(phase + (i * PI) / 3) * w)
        .addScaledVector(v, sin(phase + (i * PI) / 3) * w);
    let p = facet(0);
    for (let i = 1; i <= 6; i++) {
      const q = facet(i),
        k = intensity * [0.12, 0.33, 0.05, 0.19, 0.48, 0.1][i - 1];
      this.tri(p, q, tip, k, k * 0.45, intensity * 0.65);
      this.tri(q, p, base, k * 0.45, k, 0);
      p = q;
    }
  }
  // Anchor thin filaments in the last joint of each finger, independently
  // of the arm roll. A faint contact glint lights the actual tips.
  filaments(actor, center, color, t, power, swirl) {
    const pivots = actor.geometry.userData.digits;
    if (!pivots || power < 0.003) return;
    const bones = actor.userData.pose;
    const [r, g, b] = color;
    const endCount = swirl ? 8 : 5;
    for (const [k, { joint, point }] of pivots.entries()) {
      const a = 5.73 * t + k * 2.492;
      const p = V().fromArray(point).applyMatrix4(bones[joint].matrixWorld);
      const intensity = power * (0.59 + 0.29 * sin(a) + 0.099 * cos(1.934 * a));
      let start = p;
      this.aether.arcs.push(
        p,
        p.clone().lerp(center, 0.057),
        0.424,
        r,
        g,
        b,
        intensity * 0.65,
      );
      if (intensity < 0.11 && k !== 1) continue;
      for (let i = 1; i <= endCount; i++) {
        const u = i / endCount,
          rad = sin(PI * u);
        const curve = swirl
          ? 0.87 * cos(a + 5.6 * u)
          : 0.67 * sin(27.3 * i + t * 16.1);
        const dot = p
          .clone()
          .lerp(center, u)
          .add(
            V(
              rad * (curve + 0.87 * sin(a + u * 2.94)),
              rad * (0.47 * curve + 0.45 * cos(a + 2.68 * u)),
              rad * (0.37 * sin(a * 0.64 + 5.5 * u) + 0.188 * curve),
            ),
          );
        this.aether.arcs.push(
          start,
          dot,
          0.13 + 0.052 * curve,
          r,
          g,
          b,
          intensity * (0.295 + 0.17 * rad),
        );
        start = dot;
      }
    }
  }
  channel(actor, id, t, k, slot) {
    const charge = sin(PI * clamp((k - 0.027) / 0.75, 0, 1)) ** 2;
    if (charge < 0.003 || (id === 3 && slot < 2)) return;
    const joints = actor.userData.pose;
    const start = V().setFromMatrixPosition(joints["palm-1"].matrixWorld);
    const center = V().setFromMatrixPosition(joints.middleB.matrixWorld);
    const normal = V()
      .setFromMatrixPosition(joints.index.matrixWorld)
      .sub(start)
      .cross(V().setFromMatrixPosition(joints.little.matrixWorld).sub(start))
      .normalize();
    center.addScaledVector(normal, 7 + 6 * charge);
    const color =
      id === 1
        ? [0.25, 0.683, 1]
        : id === 4
          ? [0.714, 0.233, 1]
          : [1, 0.627, 0.212];
    const [r, g, b] = color;
    this.filaments(actor, center, color, t, charge, id === 4);
    const end = center.clone().lerp(start, 0.132);
    this.aether.mist.push(
      center,
      end,
      12.9 * charge,
      r * 0.63 * charge,
      g * 0.62 * charge,
      b * 0.67 * charge,
      t * 2.432,
    );
    this.aether.arcs.push(center, end, 1.41, r, g, b, 0.74 * charge);
    if (k < 0.47 || (id === 3 && slot === 2))
      this.flare = [center.x, center.y, center.z, artColor(id), 3540 * charge];
  }

  attune(actor, id, t) {
    actor.updateWorldMatrix(true, true);
    const hand = actor.userData.pose["palm-1"];
    const at = hand.getWorldPosition(V());
    const frost = id === 1,
      phase = t * (frost ? 1.67 : -1.15) + id;
    const center = at.clone().add(V(-2, 16 + Math.sin(phase) * 1.55, 8));
    const mote = frost ? [0.35, 0.74, 1] : [0.62, 0.34, 0.92];
    const [r, g, b] = mote;
    const light = 0.68 + 0.13 * sin(t * 2.67 + id);
    this.aether.mist.push(
      center,
      center.clone().add(V(0, 5, 0)),
      17,
      r * 0.24,
      g * 0.25,
      b * 0.29,
      phase,
    );
    this.aether.mist.push(
      center,
      center.clone().add(V(0, 3, 0)),
      8,
      r * 0.84,
      g * 0.81,
      b * 0.83,
      phase * 2.72,
    );
    this.aether.arcs.push(at, center, 1.78, r, g, b, 0.064);
    this.filaments(actor, center, mote, t, 0.768, !frost);
    if (frost)
      this.ice.crystal(
        center.clone().add(V(0, 6, 0)),
        center.clone().add(V(0, -4.8, 0)),
        1.92,
        0.73,
        t * 0.78,
      );
    for (let i = 0; i < 29; i++) {
      const a = i * 2.399 + phase,
        u = (t * 0.34 + i * 0.719) % 1;
      const rad = (2.39 + 5.52 * u) * (frost ? 0.84 : 1);
      const pt = center
        .clone()
        .add(V(cos(a) * rad, (u - 0.36) * (frost ? 26 : 20), sin(a) * rad));
      const power = light * Math.sin(u * PI);
      const tail = pt.clone().add(V(-sin(a) * 1.6, u * 1.9, cos(a) * 1.6));
      this.aether.arcs.push(pt, tail, 0.18 + 0.43 * (1 - u), r, g, b, power);
      if (i % 4 === 0 && !frost) {
        this.aether.mist.push(
          pt,
          tail,
          3.41 + u * 2,
          r * power * 0.46,
          g * power * 0.39,
          b * power * 0.53,
          i * 3.4 + t * 0.9,
        );
      }
    }
    return [
      center.x,
      center.y,
      center.z,
      frost ? 0x6ecbff : 0xb087ff,
      5330 + 2800 * light,
    ];
  }
  // Spinning the exhibit changes its frame of reference. Move previous
  // world samples with it instead of dragging a static ribbon off the blade.
  orbit(actor) {
    const yaw = actor.rotation.y,
      delta = yaw - (this.galleryHeading ?? yaw);
    if (this.owner === actor && delta !== 0) {
      const s = sin(delta),
        c = cos(delta);
      for (const sample of this.history)
        for (const blade of sample.samples)
          for (const p of blade) {
            const { x, z } = p;
            p.x = c * x + s * z;
            p.z = c * z - s * x;
          }
    }
    this.galleryHeading = yaw;
  }
  weapons(actor, id, t, attack) {
    if (
      id === 14 ||
      !actor.userData.pose.wrist1 ||
      (id >= 10 && !actor.geometry.userData.sockets?.[1])
    ) {
      this.history = [];
      this.owner = actor;
      this.attack = 0;
      return;
    }
    if (
      this.owner !== actor ||
      t < this.time ||
      attack > this.attack ||
      t - this.time > 0.16
    )
      this.history = [];
    if (attack > 0 && (t !== this.time || !this.history.length)) {
      actor.updateWorldMatrix(true, true);
      const samples = [];
      for (const hand of id === 2 ? [1, -1] : [1]) {
        const mat = actor.userData.pose["wrist" + hand].matrixWorld;
        const length = reach[id] ?? propLength(id) ?? 65;
        const [x, y, z] = actor.geometry.userData.sockets?.[hand] || [
          0,
          length,
          0,
        ];
        samples.push(
          [0.17, 0.91, 1].map((k) => V(x * k, y * k, z * k).applyMatrix4(mat)),
        );
      }
      this.history.push({ t, samples });
    }
    this.time = t;
    this.owner = actor;
    this.attack = attack;
    while (this.history.length && this.history[0].t < t - 0.142)
      this.history.shift();
    this.color(artColor(id));
    const last = this.history.at(-1);
    if (last) {
      const strength = clamp(1 - (t - last.t) / 0.142, 0, 1);
      const end = last.samples[0][2];
      if (strength > 0)
        this.flare = [end.x, end.y, end.z, artColor(id), 5800 * strength];
      for (const [p, q, r] of last.samples) {
        const pole = id === 1 || id === 4 || id === 7 || id === 8;
        const tip = pole ? q : r;
        const width = pole ? 8.4 : 4.2;
        if (pole)
          this.aether.arcs.push(
            q,
            r,
            1.79,
            this.r,
            this.green,
            this.b,
            0.33 * strength,
          );
        if (id === 4 && strength > 0.24)
          this.aether.mist.push(
            q,
            q.clone().add(V(-18, 20, -5)),
            11,
            this.r * strength,
            this.green * strength,
            this.b * strength,
            11.37,
          );
        if (id === 3 && strength > 0.6) {
          let prev = q;
          for (let j = 1; j <= 12; j++) {
            const f = j / 12,
              a = f * 9 + t * 14;
            const p = q
              .clone()
              .lerp(r, f)
              .add(V(5.3 * cos(a), sin(3 * a) * 1.7, 6.3 * sin(a)));
            this.aether.arcs.push(prev, p, 0.34, 1, 0.7, 0.25, strength * 0.76);
            prev = p;
          }
        }
        if (id === 0 || id === 5 || id === 9) {
          for (let i = 0; i < 7; i++) {
            const v = 0.18 + 0.132 * i;
            this.cinders.light(
              p.clone().lerp(r, v),
              11,
              16 + 9 * v,
              0.74 * strength,
              0.13 * sin(t * 8 + i),
              i * 7.33,
            );
          }
        }
        for (let n = 0; n < (pole ? 13 : 5); n++) {
          const u = (t * 2.8 + n * 0.6180339887) % 1;
          const angle = t * 3 + n * 2.399;
          const radius = width * (0.39 + 1.87 * u);
          const orb = tip
            .clone()
            .add(V(radius * cos(angle), 23 * u - 5, radius * sin(angle)));
          this.ray(
            orb,
            orb.clone().add(V(-sin(angle) * 3, 2, cos(angle) * 3)),
            0.75 * (1 - u) + 0.35,
            1.35 * strength * (1 - u),
            0,
          );
        }
      }
    }
    for (let i = 1; i < this.history.length; i++) {
      const a = this.history[i - 1],
        b = this.history[i];
      const ga = (1 - (t - a.t) / 0.142) ** 2,
        gb = (1 - (t - b.t) / 0.142) ** 2;
      for (let j = 0; j < a.samples.length; j++) {
        const [p, q, r] = a.samples[j],
          [u, v, w] = b.samples[j];
        if (r.distanceToSquared(w) > 240 ** 2) continue;
        this.tri(p, q, u, 0, 0.36 * ga, 0);
        this.tri(u, v, q, 0, 0.36 * gb, 0.36 * ga);
        this.tri(q, r, v, 0.26 * ga, ga, 0.26 * gb);
        this.tri(r, v, w, ga, 0.26 * gb, gb);
        this.ray(r, w, 4, 0.31 * ga, 0.31 * gb);
      }
    }
  }
  cut(f, k, h) {
    const r = f.r,
      scale = f.blade === 2 ? 0.78 : 1,
      reverse = f.rev ? -1 : 1;
    const t = 1 - k,
      span = f.span,
      ring = span > 5.6;
    const power = min(1, k * 2.8) * scale;
    const count = ring ? 74 : 42;
    let last;
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        fade = sin(u * PI) ** 0.46;
      const a =
        f.ang + reverse * ((u - 0.5) * span + (t - 0.5) * (ring ? 2.7 : 1.35));
      const R = r * (0.79 + 0.16 * fade + 0.05 * t);
      const height =
        h + 53 + sin(a * 1.3 + 0.6) * (ring ? 14 : 26) + 12 * sin(t * PI);
      const pos = (radius, y) =>
        V(f.x + cos(a) * radius, height + y, f.y / K + (sin(a) * radius) / K);
      const edge = pos(R, 0),
        inside = pos(R - 32 * fade, -5 * fade),
        rim = pos(R + 4, 1);
      const amp = power * fade * (0.43 + 0.57 * u);
      if (last) {
        this.tri(last.edge, last.inside, edge, last.amp * 0.59, 0, amp * 0.59);
        this.tri(last.inside, inside, edge, 0, 0, amp * 0.59);
        this.tri(last.edge, edge, last.rim, last.amp * 1.1, amp * 1.1, 0);
        this.tri(last.rim, edge, rim, 0, amp * 1.1, 0);
        if (i % 3 === 1) {
          const spark = pos(R + sin(i * 3.71) * 17, cos(i * 17.4) * 9);
          this.ray(
            spark,
            spark
              .clone()
              .add(
                V(
                  15 * sin(a) * reverse,
                  3 + 5 * sin(8 * i),
                  -16 * cos(a) * reverse,
                ),
              ),
            1.18,
            1.32 * amp,
            0,
          );
        }
        if (f.blade === 0 && i % 3 === 2)
          this.cinders.light(
            inside,
            14 + 14 * fade,
            18 + 27 * fade,
            amp * 0.84,
            0.26 * sin(a),
            i * 4.28,
          );
      }
      last = { edge, inside, rim, amp };
    }
  }
  bolt(b, f, k) {
    const sky = Math.abs(f.y - f.ty) > 650,
      age = f.d - f.t;
    const seed = (f.seed || 28) + Math.floor(age * 8.3) * 573;
    const rng = random(seed),
      arcs = this.aether.arcs,
      wobble = () => rng() - 0.5;
    const end = V(
      f.tx,
      levelAt(b, f.tx, f.ty + 40) + (sky ? 6 : 58),
      (f.ty + 40) / K,
    );
    const start = sky
      ? V(f.x, end.y + 1070, end.z - 121)
      : V(f.x, levelAt(b, f.x, f.y + 51) + 67, (f.y + 51) / K);
    const height = start.distanceTo(end);
    const line = (a, b, w, p) =>
      arcs.push(a, b, w, this.r, this.green, this.b, p);
    // Midpoint displacement, with diminishing lateral variance between
    // persistent major bends. Branches split from the same 3D points.
    const path = (a, b, width, amplitude, strength, depth, branch = false) => {
      let active = [a, b];
      for (let i = 0; i < depth; i++) {
        const parts = [active[0]];
        for (let n = 1; n < active.length; n++) {
          const middle = active[n - 1]
            .clone()
            .lerp(active[n], 0.5 + wobble() * 0.28);
          middle.x += amplitude * wobble();
          middle.y += amplitude * wobble() * (sky ? 0.23 : 0.77);
          middle.z += amplitude * wobble() * 0.748;
          parts.push(middle, active[n]);
        }
        active = parts;
        amplitude *= 0.532;
      }
      const length = active.length - 1;
      for (let i = 1; i <= length; i++) {
        const fraction = i / length;
        const power = (branch ? 1 - fraction * 0.921 : 1) * strength;
        line(
          active[i - 1],
          active[i],
          width * (0.75 + 0.37 * rng()) * (branch ? 1 - fraction * 0.66 : 1),
          power,
        );
      }
      return active;
    };
    const energy = k * (0.74 + 0.36 * rng()),
      width = sky ? 0.97 : 0.69;
    const knots = path(
      start,
      end,
      width,
      min(182, height * 0.263),
      energy,
      sky ? 7 : clamp(Math.ceil(Math.log2(max(8, height) / 5)), 3, 6),
    );
    const branches = sky ? 23 : 5;
    for (let i = 0; i < branches; i++) {
      const j = 1 + Math.floor(rng() * (knots.length - 2));
      const p = knots[j],
        r = sky ? 56 + 103 * rng() : 35 + 46 * rng();
      const d = V(
        wobble() * 1.48,
        sky ? -0.54 - 0.49 * rng() : wobble(),
        wobble(),
      );
      const q = p.clone().addScaledVector(d, r);
      const branch = path(
        p,
        q,
        0.483,
        r * 0.57,
        energy * (0.48 + rng() * 0.38),
        4,
        true,
      );
      if (i % 2 === 1)
        path(
          branch[5],
          branch[5]
            .clone()
            .addScaledVector(V(wobble(), -0.56, wobble()), r * 0.54),
          0.25,
          r * 0.239,
          energy * 0.43,
          3,
          true,
        );
    }
    if (sky) {
      const c = typeof f.c === "number" ? f.c : parseInt(f.c.slice(1, 7), 16);
      this.flare = [end.x, end.y + 45, end.z, c, 21400 * energy];
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          delta = V(Math.cos(a), 0.023, Math.sin(a)).multiplyScalar(
            14 + rng() * 67,
          );
        const q = end.clone().add(delta);
        path(end, q, 0.428, 23, energy * 0.79, 3, true);
        const p = end.clone().addScaledVector(delta, age * 1.85);
        p.y += max(0, age * (310 * rng() - 315 * age));
        line(p, p.clone().addScaledVector(delta, 0.17), 0.513, energy * 0.94);
      }
    }
  }
  hostileShot(s, b, t) {
    // A shared ground position also drives the red danger indicator. The
    // pieces are depth-tested and use the local chapter's spell colour.
    if (s.kind === "arrow") return;
    const dir = V(cos(s.t), 0, sin(s.t));
    const p = V(s.x, levelAt(b, s.x, s.y) + 54, s.y / K);
    const end = p.clone().addScaledVector(dir, 13);
    const tail = p.clone().addScaledVector(dir, -46);
    this.color(s.c);
    if (s.kind === "shard") {
      this.ice.crystal(
        p.clone().addScaledVector(dir, -17),
        end,
        6.75,
        0.92,
        11 * t + s.t,
      );
      this.ray(end, tail, 4, 0.53, 0);
      this.aether.mist.push(p, tail, 14, 0.108, 0.31, 0.47, s.t);
    } else {
      const start = p.clone().addScaledVector(dir, -9);
      this.shard(start, end, 7.3, 1.45, s.t + t * 7);
      this.aether.mist.push(
        p,
        tail,
        18,
        this.r * 0.53,
        this.green * 0.47,
        this.b * 0.5,
        s.t,
      );
      this.aether.arcs.push(end, tail, 4.4, this.r, this.green, this.b, 0.74);
    }
    for (let i = 0; i < 4; i++) {
      const phase = s.t + i * 1.571 + t * 9;
      const off = V(-dir.z * cos(phase), sin(phase), dir.x * cos(phase));
      const k = (i * 0.249 + t * 2.6) % 1;
      const spark = p
        .clone()
        .addScaledVector(off, 6 + k * 6)
        .addScaledVector(dir, -29 * k);
      this.aether.arcs.push(
        spark,
        spark.clone().addScaledVector(dir, -6 + k * 2),
        0.92 - k * 0.49,
        this.r,
        this.green,
        this.b,
        1 - k,
      );
    }
  }
  // In the gallery the plinth is flat. Use the same spell geometry at close range.
  preview(id, attack, slot = 4) {
    if (id >= 10) {
      const elapsed = 0.83 - attack - 0.536;
      if (elapsed < 0 || !attack) return null;
      const c = artColor(id),
        scene = { room: true, fx: [], shots: [] };
      const f = { x: 0, y: 0, c, d: 0.42, t: 0.42 - elapsed };
      if (id === 12 || id === 17 || id === 20)
        scene.zones = [{ ...f, kind: id === 12 ? "flames" : "void", r: 83 }];

      if (id === 13 || id === 19)
        for (let i = 0; i < 30; i++)
          scene.fx.push({
            ...f,
            type: "spark",
            size: 1.7 + (i % 4) * 0.33,
            vx: cos(2.4 * i) * 215,
            vy: sin(2.4 * i) * 148 - 56,
          });
      return scene;
    }
    const boss = id >= 5;
    const elapsed = 0.83 - attack - (boss ? 0.52 : 0.18);
    if (elapsed < 0 || !attack) return null;
    const f = { x: 91, y: 39, c: artColor(id), d: 0.65, t: 0.65 - elapsed };
    const scene = { room: true, fx: [], shots: [] };
    if (boss) id = [2, 1, 4, 3, 0][id - 5] ?? 2;
    const ward =
      (slot === 3 && [0, 1, 2].includes(id)) || (slot === 2 && id === 3);
    const zone = (kind, r = 85) => {
      scene.zones = [{ ...f, x: 0, y: 0, kind, r }];
    };
    if (!boss && slot !== 4) {
      if ((id === 0 && slot !== 3) || (id === 2 && slot !== 1 && slot !== 3))
        scene.fx.push({
          ...f,
          x: 0,
          y: 0,
          type: "slash",
          blade: id,
          r: 121,
          ang: 1.3,
          span: slot === 1 ? PI * 2 : 3.12,
        });
      if (ward || (id === 0 && slot === 1))
        zone(id === 0 ? "flames" : "stars", 72 + slot * 5);
      else if (id === 1 && slot === 2)
        scene.fx.push({ ...f, x: 0, y: 0, type: "spikes", r: 99 });
      else if (id === 3) {
        for (let j = 0; j < (slot === 1 ? 3 : 1); j++) {
          const x = slot === 3 ? 64 : [-95, 68, 113][j];
          scene.fx.push({
            ...f,
            type: "bolt",
            x,
            y: -810,
            tx: x,
            ty: j === 1 ? -119 : -32 + 14 * j,
            seed: 97 + 32 * j,
          });
        }
      } else if (id === 4 && (slot === 1 || slot === 2))
        zone("void", slot === 1 ? 108 : 61);
      else if (id === 1 || (id === 2 && slot === 1) || id === 4) {
        const count = slot === 0 ? 1 : id === 2 ? 7 : 9;
        for (let j = 0; j < count; j++) {
          const a = (j - count / 2 + 0.5) * 0.239 + 1.19;
          scene.shots.push({
            ...f,
            x: cos(a) * (0.01 + elapsed) * 311,
            y: K * sin(a) * elapsed * 311,
            age: elapsed,
            height: 79 + 31 * (1 - elapsed) + 25 * cos(j * 2.46),
            kind: id === 4 ? "soul" : id === 2 ? "blade" : "frost",
            t: a,
          });
        }
      }
      const count = slot === 1 ? 56 : 22;
      for (let i = 0; i < count; i++) {
        scene.fx.push({
          ...f,
          x: 0,
          y: 0,
          type: "spark",
          size: 1.31 + (i % 4) * 0.33,
          vx: cos(2.4 * i) * (186 + 55 * sin(14 * i)),
          vy: sin(2.4 * i) * 188 - 70,
        });
      }
      return scene;
    }
    if (id === 1) zone("storm", 115);
    if (id === 4 && boss) zone("void", 133);
    if (id === 0 && elapsed < 0.39)
      scene.fx.push({
        ...f,
        x: -124,
        y: 14,
        type: "meteor",
        d: 0.39,
        t: 0.39 - elapsed,
      });
    if (id === 1) scene.fx.push({ ...f, x: 0, y: 0, type: "spikes", r: 121 });
    if (id === 3)
      scene.fx.push({
        ...f,
        type: "bolt",
        x: 68,
        y: -810,
        tx: 71,
        ty: -22,
        seed: 151,
      });
    if (id === 4)
      for (let i = 0; i < 8; i++) {
        const angle = elapsed * 4 + (i * PI) / 4;
        scene.shots.push({
          ...f,
          kind: "soul",
          x: 119 * cos(angle),
          y: 119 * K * sin(angle),
          height: 54 + 32 * sin(angle * 3 + elapsed * 6),
          t: angle + PI / 2,
        });
      }
    if (elapsed > 0.39 || id === 2)
      for (let i = 0; i < 42; i++) {
        scene.fx.push({
          ...f,
          x: id === 0 ? -124 : 0,
          y: 0,
          type: "spark",
          size: 1.8,
          vx: sin(i * 2.4) * 247,
          vy: cos(i * 2.4) * 197 - 70,
          d: 0.65,
          t: f.t + (id === 2 ? 0 : 0.39),
        });
      }
    return scene;
  }
  draw(b, actor, id, t, attack, slot = 4, surface = null) {
    this.volley.begin();
    this.ice.begin();
    this.cinders.begin(t);
    this.aether.begin(t);
    this.flare = null;
    const gallery = !b;
    if (gallery) b = this.preview(id, attack, slot);
    this.n = 0;
    if (Array.isArray(actor)) {
      this.owner = null;
      this.history = [];
      this.touch = [this.attune(actor[1], 1, t), this.attune(actor[4], 4, t)];
    } else if (actor) {
      if (gallery) this.orbit(actor);
      this.weapons(actor, id, t, attack);
      if (attack > 0 && actor.geometry.userData.digits) {
        const span = gallery ? 0.83 : b.p.swingDuration || 0.33;
        this.channel(
          actor,
          id,
          t,
          clamp(1 - attack / span, 0, 1),
          gallery ? slot : b.p.cast || 0,
        );
      }
    }
    for (const f of b?.fx || []) {
      const { type, x, y } = f;
      if (!["spark", "spikes", "bolt", "meteor", "slash"].includes(type))
        continue;
      const k = clamp(f.t / f.d, 0, 1),
        age = f.d - f.t,
        z = y / K,
        h = levelAt(b, x, y);
      this.color(f.c);
      if (type === "slash") this.cut(f, k, h);
      if (type === "bolt") this.bolt(b, f, k ** 0.58);
      if (type === "spark") {
        const rise = 65 + f.size * 47;
        const dot = (s) =>
          V(
            x + s * f.vx,
            h + max(3, 31 + s * (rise - 561 * s)),
            z + (s * (f.vy + 70)) / K,
          );
        this.aether.arcs.push(
          dot(age),
          dot(age - 0.027),
          0.33 * f.size,
          this.r,
          this.green,
          this.b,
          k * 0.91,
        );
      }
      if (type === "spikes") {
        for (let i = 0; i < 36; i++) {
          const a = i * 2.39996,
            d = f.r * (0.78 + 0.22 * sin(i * 5.1)),
            u = x + cos(a) * d,
            v = z + sin(a) * d;
          const g =
            clamp((age - 0.074 * (1 + sin(i))) * 8, 0, 1) * min(1, k * 4);
          if (!g) continue;
          const p = V(u, levelAt(b, u, v * K) - 6, v),
            q = p
              .clone()
              .addScaledVector(
                V(cos(a) * 43, 87 + 37 * sin(i * 13), sin(a) * 43),
                g,
              );
          const w = (12 + 4 * cos(i)) * g;
          this.ice.crystal(p, q, w, 0.98, i * 0.77);
          for (let j = 0; j < 2; j++) {
            const b = a + (j ? 1 : -1) * 0.58;
            const splinter = p
              .clone()
              .addScaledVector(
                V(cos(b) * 39, 49 + 21 * cos(i * 2.6 + j), sin(b) * 39),
                g,
              );
            this.ice.crystal(p, splinter, w * 0.49, 0.71 + cos(i) * 0.29, b);
          }
          this.ray(p, q, 6, 0.08, 0.29 * g);
          for (let j = 0; j < 4; j++) {
            const b = i * 2.14 + j * 5.163,
              d = age * 74;
            const start = q
              .clone()
              .add(
                V(
                  d * sin(b),
                  age * (122 + 61 * sin(i * 2 - j * 7) - 288 * age),
                  d * cos(b),
                ),
              );
            this.ray(
              start,
              start.clone().add(V(1.4 * sin(b), 1.25, 1.4 * cos(b))),
              0.86,
              0.92 * g,
              0,
            );
          }
        }
      }
      if (type === "meteor") {
        const p = V(x + 292 * k, h + 12 + 975 * k, z),
          axis = V(0.3, 1, 0);
        this.ray(p, p.clone().addScaledVector(axis, 338), 62, 0.43, 0);
        for (let j = 0; j < 12; j++) {
          const a = j * 2.4 + age * 9,
            r = 24 + 11 * sin(a * 7);
          this.cinders.light(
            p.clone().add(V(cos(a) * r, 5 + j * 8, sin(a) * r)),
            44 + 20 * sin(j),
            77 + 58 * cos(j * 2),
            0.97,
            0.3 + 0.1 * cos(a),
            j * 3.12,
          );
        }
        for (let j = 0; j < 18; j++) {
          const a = j * 2.4 + age * 6,
            w = 24 + 10 * sin(j * 22);
          const q = p.clone().add(V(w * cos(a), w * sin(j * 4), w * sin(a)));
          this.shard(
            q.clone().addScaledVector(axis, 132 + 67 * cos(j)),
            q,
            9,
            0.59,
            j,
          );
          this.ray(q, q.clone().addScaledVector(axis, 68), 9, 0.8, 0);
        }
        this.color(0xffc65a);
        this.ray(p, p.clone().addScaledVector(axis, 92), 34, 1.71, 0);
      }
    }
    for (const s of b?.shots || []) {
      if (s.enemy) {
        this.hostileShot(s, b, t);
        continue;
      }
      this.color(s.c);
      const p = V(s.x, levelAt(b, s.x, s.y) + (s.height ?? 49), s.y / K),
        dir = V(cos(s.t), 0, sin(s.t));
      // Attach a projectile to the emitting palm, then blend toward its
      // actual ballistic path so the visible impact and hit test coincide.
      const age = gallery ? s.age : 1.24 - s.life;
      if (
        (s.kind === "soul" || s.kind === "frost") &&
        actor &&
        (!gallery || slot !== 4)
      ) {
        const hand = actor.userData.pose["palm-1"];
        if (hand) {
          const alpha = gallery ? 1 : clamp(1 - age / 0.105, 0, 1);
          if (alpha > 0) {
            const start = hand.getWorldPosition(V());
            if (gallery) {
              const angle = (slot === 0 ? 2.95 : s.t) - actor.rotation.y - 0.24;
              dir.set(cos(angle), 0.07, sin(angle)).normalize();
              const travel = slot === 0 ? 38 + 97 * s.age : 48 + 201 * s.age;
              p.copy(start).addScaledVector(dir, travel);
              if (slot === 1) p.y += 18 * sin(s.t * 9);
            } else {
              const a = actor.getWorldPosition(V());
              p.x += (start.x - a.x) * alpha;
              p.y += (start.y - a.y - 49) * alpha;
              p.z += (start.z - a.z) * alpha;
            }
          }
        }
      }
      if (s.kind === "blade" && actor && id === 2) {
        if (gallery) {
          const a = s.t - actor.rotation.y - 0.24;
          dir.set(cos(a), 0.052 * cos(s.t * 3.41), sin(a)).normalize();
          p.set(0, s.height, 0).addScaledVector(dir, 51 + 184 * age);
        }
        this.volley.throwBlade(actor, p, dir, t, s.t, this.aether, gallery);
        continue;
      }
      if (s.kind === "soul") {
        const tail = p.clone().addScaledVector(dir, -83);
        tail.y += 9 * sin(t * 4.2 + s.x * 0.015);
        this.aether.mist.push(
          p,
          tail,
          22,
          this.r,
          this.green,
          this.b,
          s.t * 4.36,
        );
        for (let j = 0; j < 4; j++) {
          const a = t * 11 + j * 1.571,
            h = 10 + 4 * sin(2.81 * j + t * 5);
          const ring = p
            .clone()
            .add(V(-dir.z * cos(a) * h, sin(a) * h, dir.x * cos(a) * h));
          ring.addScaledVector(dir, -23 * cos(a * 1.35));
          const tip = ring.clone().addScaledVector(dir, -7.33);
          tip.y += 2.4 * cos(a);
          this.aether.arcs.push(ring, tip, 0.43, 0.84, 0.57, 1, 0.54);
        }
      } else {
        if (s.kind === "frost") {
          const rear = p.clone().addScaledVector(dir, -25);
          this.ice.crystal(
            rear,
            p.clone().addScaledVector(dir, 23),
            5.2,
            0.89,
            t * 12,
          );
          for (let i = 0; i < 3; i++) {
            const r = i * 2.399 + t * 9;
            const delta = V(
              -dir.z * cos(r) * 5.7,
              5.7 * sin(r),
              dir.x * cos(r) * 5.7,
            );
            const origin = rear.clone().addScaledVector(delta, 0.67 + i * 0.51);
            this.ice.crystal(
              origin,
              p
                .clone()
                .addScaledVector(dir, i * 5 - 1)
                .addScaledVector(delta, 0.56),
              1.7 + i * 0.48,
              0.84,
              t * 19 + r,
            );
            const glint = origin.clone().addScaledVector(delta, 1.17);
            this.aether.arcs.push(
              glint,
              glint.clone().addScaledVector(dir, -9),
              0.39,
              0.55,
              0.83,
              1,
              0.97,
            );
          }
        } else
          this.shard(
            p.clone().addScaledVector(dir, -26),
            p.clone().addScaledVector(dir, 18),
            6,
            1.1,
            t * 10,
          );
        this.ray(p, p.clone().addScaledVector(dir, -92), 7, 0.38, 0);
      }
    }

    for (const zone of b?.zones || []) {
      if (!["void", "stars", "storm", "flames"].includes(zone.kind)) continue;
      this.color(zone.c);
      const frost = zone.kind === "storm",
        fire = zone.kind === "flames";
      const power = min(1, zone.t * 3, (zone.d - zone.t) * 5);
      if (zone.kind === "stars" && id === 4) {
        // The eight stars share the moving damage ring. Render them in
        // the world even after the casting animation has ended.
        for (let i = 0; i < 8; i++) {
          const angle = (zone.d - zone.t) * 3.9 + (i * PI) / 4;
          const r = zone.r * (0.93 + 0.043 * sin(3 * angle + t));
          const x = zone.x + r * cos(angle),
            z = zone.y / K + r * sin(angle);
          const core = V(
            x,
            levelAt(b, x, z * K) + 61 + 32 * sin(3 * angle + 2 * t),
            z,
          );
          const tail = core
            .clone()
            .add(
              V(sin(angle) * 61, -9 * cos(3 * angle + 2 * t), -cos(angle) * 61),
            );
          this.aether.mist.push(
            core,
            tail,
            21,
            this.r * power,
            this.green * power,
            this.b * power,
            i,
          );
          for (let k = 0; k < 4; k++) {
            const start = core
              .clone()
              .add(
                V(
                  11 * cos(k * 3.16 + angle),
                  13 * sin(angle * 5 + k),
                  4 * sin(angle * 2 - k),
                ),
              );
            this.aether.arcs.push(
              start,
              start.clone().lerp(tail, 0.135),
              0.6,
              this.r,
              this.green,
              this.b,
              power * 0.84,
            );
          }
        }
        continue;
      }
      for (let i = 0; i < (fire ? 13 : 48); i++) {
        if (fire) {
          const a = i * 2.399,
            d = zone.r * (0.28 + 0.64 * (0.5 + 0.5 * sin(16 * i)));
          const x = zone.x + cos(a) * d,
            z = zone.y / K + sin(a) * d;
          const h = levelAt(b, x, z * K) + 3;
          this.cinders.light(
            V(x, h, z),
            43 + 18 * cos(i),
            68 + 26 * cos(t * 6 + i * 32),
            power,
            0.18 * sin(a),
            i * 7.712,
          );
        }
        const u = (t * (frost ? 1.55 : fire ? 1.3 : 0.72) + i * 0.618) % 1;
        const a = i * 2.4 + t * (fire ? 0.34 : 2.3);
        const d =
          zone.r * (0.72 + sin(i * 23) * 0.26) * (frost || fire ? 1 : 1 - u);
        const x = zone.x + cos(a) * d,
          z = zone.y / K + sin(a) * d;
        const p = V(
          x,
          levelAt(b, x, z * K) +
            (frost ? 255 * (1 - u) : fire ? 92 * u : 102 * u) +
            7,
          z,
        );
        const tip = p
          .clone()
          .add(
            frost
              ? V(-16, 42, 0)
              : fire
                ? V(3, -25, 0)
                : V(sin(a) * 38, -5, -cos(a) * 38),
          );
        if (fire) {
          this.ray(
            p,
            p.clone().add(V(sin(u * 16) * 3, -7, cos(a) * 3)),
            1.02,
            1.4 * power * (1 - u),
            0,
          );
          continue;
        }
        const glow = sin(PI * u) * power;
        if (zone.kind === "void") {
          const side = V(cos(a), 0.35 * sin(a * 3), sin(a));
          const aim = p.clone().lerp(tip, 0.71).addScaledVector(side, -4);
          if (i % 5 === 1) {
            this.aether.mist.push(
              p,
              aim,
              10 + 6 * glow,
              this.r * glow * 0.53,
              this.green * glow * 0.43,
              this.b * glow * 0.81,
              7.31 * i,
            );
          } else {
            this.aether.arcs.push(
              p,
              p.clone().lerp(aim, 0.35),
              0.51,
              this.r,
              this.green,
              this.b,
              glow * 0.74,
            );
          }
          continue;
        }
        this.aether.arcs.push(
          p,
          tip,
          frost ? 0.53 : 0.71,
          this.r,
          this.green,
          this.b,
          glow * (frost ? 0.33 : 0.63),
        );
        if (frost)
          this.ice.crystal(
            tip,
            p,
            (1.7 + 1.09 * cos(i * 4)) * glow,
            1,
            t * 13 + i * 1.27,
          );
      }
    }
    this.fields.draw(gallery ? null : b, surface, this);
    this.volley.end();
    this.ice.end();
    this.cinders.end();
    this.aether.end();
    this.mesh.visible = this.n > 0;
    this.g.setDrawRange(0, this.n);
    if (this.n)
      for (const a of Object.values(this.g.attributes)) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.n * 3);
        a.needsUpdate = true;
      }
  }
}
