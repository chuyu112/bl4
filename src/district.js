import { extendRavine } from "./ravine.js";
import { scatter } from "./wayside.js";
import { weatherMap } from "./weathering.js";
import { PavingView } from "./paving-view.js";
import { WalkSurface } from "./footing.js";
import * as T from "three";
import { Foundry, v, PI, TAU, sin, cos, abs, min, max, tone } from "./mesh.js";
import { random, K, clamp, S, W as width, H as depth } from "./geometry.js";
import { sculpt } from "./sculpt.js";
import { elevation } from "./space.js";
import { paving, districtWalls } from "./masonry.js";
import { populateEdges } from "./remnants.js";
import { chapters, stonework } from "./keep.js";
// An expanded signed distance field keeps the bevel OUTSIDE the navigation
// raster. March the zero contour to build real bridge decks and cliff walls.
function survey(b) {
  const grid = b.nav.cell;
  let W = b.room ? 110 : 244,
    H = b.room ? 71 : 164,
    N = W * H;
  const inside = new Uint8Array(N),
    d = new Float32Array(N).fill(999);
  const index = (x, z) =>
    clamp(Math.round((z * K) / grid + 1.5), 0, H - 1) * W +
    clamp(Math.round(x / grid + 1.5), 0, W - 1);
  for (let i = 0; i < N; i++) {
    let x = ((i % W) - 1.5) * grid,
      z = (Math.floor(i / W) - 1.5) * grid;
    inside[i] = b.room
      ? +(x >= 134 && x <= 1677 && z >= 204 && z <= 951)
      : +b.nav.ok(x, z);
  }
  for (let i = 0; i < N; i++)
    if (
      inside[i] &&
      (inside[i - 1] === 0 ||
        !inside[i + 1] ||
        !inside[i + W] ||
        !inside[i - W])
    )
      d[i] = 0;
  for (let step of [1, -1])
    for (let k = 0; k < N; k++) {
      let i = step === 1 ? k : N - 1 - k,
        j = i - step * W;
      if (i % W && i % W !== W - 1 && j >= 0 && j < N)
        d[i] = min(
          d[i],
          d[i - step] + 1,
          d[j] + 1,
          d[j - 1] + 1.414,
          d[j + 1] + 1.414,
        );
    }
  for (let i = 0; i < N; i++) d[i] = inside[i] ? -d[i] - 1.7 : d[i] - 2.25;
  return { W, H, d, grid, sample: (x, z) => d[index(x, z)] * grid };
}
function platform(b, field) {
  const g = new Foundry(),
    rng = random(5765 + b.l),
    l = b.l,
    [stone, cap, cloth, fire, pave] = chapters[l],
    { W, H, d, grid } = field;
  const mode = l === 1 ? 11 : l === 2 ? 13 : 6;
  const vertex = (i) => [
    ((i % W) - 1.5) * grid,
    ((Math.floor(i / W) - 1.5) * grid) / K,
    d[i],
  ];
  const verts = Array.from(d, (_, i) => vertex(i));
  const height = (x, z) => (b.room ? 0 : elevation(l, x, z));
  const point = (p) => {
    let [x, z, margin] = p,
      y = height(x, z),
      edge = max(0, 1 + margin * 0.203);
    let shade =
      0.98 -
      0.34 * edge +
      0.085 * sin(x * 0.016) * cos(z * 0.029) +
      0.05 * sin(z * 0.07 + x * 0.041);
    if (l === 1) shade = 1.09 - 0.26 * edge;
    g.point(x, y, z, pave, mode, x / 325, z / 325, shade);
  };
  const wall = (p, q) => {
    const [x, z] = p,
      [X, Z] = q,
      y = height(x, z),
      Y = height(X, Z);
    g.quad(
      [x, y, z],
      [X, Y, Z],
      [X, -492, Z],
      [x, -492, z],
      tone(stone, 0.74),
      l === 1 ? 11 : l === 2 ? 7 : 8,
    );
    g.quad(
      [x, y - 12, z],
      [X, Y - 12, Z],
      [X, Y - 35, Z],
      [x, y - 35, z],
      cap,
      7,
    );
    let w = Math.hypot(x - X, z - Z);
    if (w < 1) return;
    let a = Math.atan2(z - Z, X - x),
      r = max(y, Y) + 1;
    g.at((x + X) * 0.5, r, (z + Z) * 0.5, a, 1, () => {
      g.box(0, -3, 0, w + 2, 12, 16, tone(cap, 0.76 + rng() * 0.3), 7);
      if (!b.room && rng() < 0.27)
        g.box(0, 5, 0, w, 12 + rng() * 13, 13, stone, 8);
      if (!b.room && rng() < 0.045) g.box(0, -165, 0, 36, 355, 37, stone, 8);
    });
  };
  const cut = (a, c) => {
    let t = a[2] / (a[2] - c[2]);
    return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, 0];
  };
  const poly = (points) => {
    let list = [],
      ends = [];
    for (let j = 0; j < 4; j++) {
      let a = points[j],
        c = points[(j + 1) % 4];
      if (a[2] < 0) list.push(a);
      if (a[2] < 0 !== c[2] < 0) {
        let p = cut(a, c);
        list.push(p);
        ends.push(p);
      }
    }
    const offset = g.size;
    for (let a of list) point(a);
    for (let i = 1; i < list.length - 1; i++)
      g.f.push(offset, offset + i, offset + i + 1);
    for (let k = 0; k < ends.length; k += 2) wall(ends[k], ends[k + 1]);
  };
  for (let j = 0; j < H - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      let a = j * W + i;
      if (min(d[a], d[a + 1], d[a + W], d[a + W + 1]) < 0)
        poly([verts[a], verts[a + W], verts[a + W + 1], verts[a + 1]]);
    }
  paving(g, b, field, height);
  // Inlaid sanctuary mosaic, radiating carved brass in the centre of each arena.
  if (b.room) {
    let hue =
      l === 1 ? 0x96d4ed : l === 2 ? 0x78855a : l === 4 ? 0xab4232 : 0xba9053;
    g.at(900, 1.89, 564 / K, 0, 1, () => {
      const R = b.vault ? 207 : 318;
      for (let i = 0; i < 5; i++)
        g.ring(
          0,
          0,
          0,
          R * [0.145, 0.302, 0.82, 0.935, 1][i],
          i === 3 ? 3.5 : 1.8,
          hue,
          1,
          92,
        );
      for (let i = 0; i < 16; i++)
        g.at(0, 0, 0, (i * PI) / 8, 1, () => {
          g.box(0, 0.3, R * 0.969, 7, 1.7, 11, hue, 1);
          if (i % 2 === 0) g.box(0, 0.6, R * 1.015, 4, 1.9, 18, hue, 1);
        });
      for (let s of [-1, 1])
        for (let k = 0; k < 2; k++)
          g.box(0, 0.19, s * (411 + k * 14), 1480, 1, 4, hue, 1);
    });
  }
  return g.finish();
}
export class District {
  constructor(b, lighting) {
    this.group = new T.Group();
    this.lamps = [];
    this.meshes = [];
    this.unique = [];
    let l = b.l,
      rng = random(4112 + l + b.room * 125 + b.vault * 73);
    const field = survey(b),
      batch = new Map(),
      [rock, cap, cloth, fire] = chapters[l],
      small = b.room;
    const floor = new T.Mesh(platform(b, field), lighting.material("floor"));
    this.surface = new WalkSurface(floor.geometry, b);
    if (!small) this.paving = new PavingView(floor.geometry);
    floor.layers.set(1);
    this.unique.push(floor.geometry);
    this.group.add(floor);
    const deep = new Foundry();
    const abyss =
      l === 4
        ? 0xff3c04
        : l === 1
          ? 0x385071
          : l === 2
            ? 0x284037
            : l === 3
              ? 0x684644
              : 0x44323e;
    deep.quad(
      [-4000, -360, depth / K + 4000],
      [width + 4000, -360, depth / K + 4000],
      [width + 4000, -360, -4100],
      [-4000, -360, -4100],
      abyss,
      l === 4 ? 10 : l === 1 ? 11 : 7,
    );
    let lake = new T.Mesh(deep.finish(), lighting.material("floor"));
    lake.layers.set(1);
    this.group.add(lake);
    this.unique.push(lake.geometry);
    const height = (x, z) => (small ? 0 : elevation(l, x, z));
    const places = [],
      landmarks = [];
    const put = (type, x, z, s = 1, a = 0, dy = 0) => {
      if (type === "abbey") landmarks.push([x, z, s]);
      else if (
        [
          "spire",
          "arch",
          "gallery",
          "shrineWall",
          "tree",
          "hill",
          "pillar",
          "ruin",
          "tomb",
        ].includes(type) &&
        landmarks.some(
          ([u, v, q]) => Math.hypot(x - u, z - v) < q * 228 + 66 * s,
        )
      )
        return;
      let y = height(x, z) + dy;
      if (!["spire", "hill", "rock"].includes(type)) {
        // The shafts reach into the gorge. Small models never float on the void.
        const size = {
          light: 68,
          banner: 45,
          tree: 122,
          tomb: 86,
          arch: 81,
          pillar: 100,
        }[type];
        if (size) {
          const variants = type === "arch" ? [-135, 135] : [0];
          for (const dx of variants) {
            const p = x + dx * s * cos(a),
              q = z - dx * s * sin(a);
            const top = y + (type === "light" || type === "pillar" ? -3 : 2);
            if (field.sample(p, q) < -field.grid) continue;
            const section =
              type === "tree" || type === "tomb" ? "rockbase" : "plinth";
            if (!batch.has(section)) batch.set(section, []);
            batch.get(section).push({
              m: new T.Matrix4()
                .makeRotationY(a)
                .scale(v((s * size) / 100, 1, (s * size) / 100))
                .setPosition(p, top, q),
              x: p,
              z: q,
              s,
              type: section,
            });
          }
        }
      }
      let m = new T.Matrix4()
        .makeRotationY(a)
        .scale(v(s, s, s))
        .setPosition(x, y, z);
      if (type === "light")
        this.lamps.push([x, y + 118 * s, z, fire, 26800 * s * s, s]);
      if (type === "abbey")
        this.lamps.push([
          x + sin(a) * 129 * s,
          y + 116 * s,
          z + cos(a) * 129 * s,
          0xffa450,
          43700,
          0,
        ]);
      if (type === "spire")
        this.lamps.push([x, y + 136 * s, z, fire, 28500 * s * s, 0]);
      const key =
        type +
        ":" +
        ([
          "tree",
          "hill",
          "heath",
          "scree",
          "pyre",
          "fallen",
          "ruin",
          "butte",
          "bracken",
          "hoarfrost",
          "vespers",
          "embers",
        ].includes(type)
          ? Math.floor(rng() * 3)
          : 0);
      if (!batch.has(key)) batch.set(key, []);
      batch.get(key).push({ m, x, z, s, type });
      if (
        ![
          "rock",
          "tomb",
          "banner",
          "scree",
          "heath",
          "pyre",
          "fallen",
          "ruin",
        ].includes(type)
      )
        places.push([x, z]);
    };
    if (small) put("abbey", 900, 63, 0.92, 0, -21);
    else {
      // Stand in the first outward-facing slot clear of the playable ground.
      for (let [index, anchor] of [
        b.cfg.spawn,
        b.cfg.camp,
        b.cfg.gate,
        ...b.cfg.goals,
      ].entries()) {
        if (l === 2 && index > 2) continue;
        const X = anchor[0] * S,
          Z = (anchor[1] * S) / K;
        let best = Infinity,
          choice;
        for (let j = 0; j < 32; j++) {
          const a = (j * PI) / 16,
            sn = sin(a),
            co = cos(a);
          for (let r = 310; r < 1170; r += 46) {
            let x = X - sn * r,
              z = Z - co * r,
              score = r + 194 * (1 - co);
            if (score >= best || field.sample(x, z) < 146) continue;
            if (
              [-170, 0, 170].some(
                (k) =>
                  field.sample(x + k * co + sn * 112, z - k * sn + co * 112) <
                  16,
              )
            )
              continue;
            if (landmarks.some(([u, v]) => Math.hypot(x - u, z - v) < 890))
              continue;
            choice = [x, z, 0.91 + index * 0.023, a, -43];
            best = score;
            break;
          }
        }
        if (choice) put("abbey", ...choice);
      }
    }
    if (small) {
      for (let j = 0; j < 7; j++) {
        let x = 93 + j * 269;
        put(j === 3 ? "spire" : "pillar", x, 99, 0.9, 0, -16);
        if (j < 6) put("arch", x + 134, 104, 0.99, 0, -55);
        if (j % 2 === 0) put("banner", x, 179, 0.73);
      }
      for (let s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          let x = 900 + s * 843,
            z = 279 + k * 248;
          put(
            l === 2 ? "tree" : l === 1 ? "hill" : "pillar",
            x,
            z,
            0.82 + rng() * 0.53,
          );
          if (k % 2 === 0) put("light", x - s * 56, z, 0.67);
        }
        for (const dx of [217, 610]) put("light", 900 + dx * s, 208, 0.72);
      }
    } else {
      // Matched pier spacing at the first causeway and dedicated silhouettes per chapter.
      if (l === 0 || l === 3 || l === 4) {
        for (let i = 0; i < 4; i++) {
          let z = (b.cfg.spawn[1] * S - i * 331) / K;
          for (let s of [-1, 1]) {
            let x = b.cfg.spawn[0] * S;
            for (
              ;
              field.sample(x, z) < 58 && abs(x - b.cfg.spawn[0] * S) < 890;
              x += s * 12
            ) {}
            if (abs(x - b.cfg.spawn[0] * S) > 872) continue;
            put(
              i % 2 === 0 ? "pillar" : "spire",
              x + s * (i % 2 === 0 ? 27 : 118),
              z,
              i % 2 === 0 ? 1 : 0.9,
              0,
              -33,
            );
            put("light", x - s * 38, z - 62, 0.76);
            if (i % 2 === 0) put("banner", x - s * 28, z + 53, 0.89, -s * 0.75);
          }
        }
      }
      for (let i = 0; i < 1880; i++) {
        let x = rng() * (width + 630) - 316,
          z = rng() * (depth / K + 650) - 323,
          d = field.sample(x, z);
        if (
          d < 65 ||
          d > 530 ||
          places.some(
            (a) =>
              (a[0] - x) ** 2 + (a[1] - z) ** 2 < (d > 155 ? 211 : 139) ** 2,
          )
        )
          continue;
        const type =
          d > 165
            ? [
                ["spire", "spire", "hill"],
                ["hill", "tree", "spire"],
                ["tree", "hill", "tree"],
                ["spire", "pillar", "spire"],
                ["hill", "spire", "hill"],
              ][l][Math.floor(rng() * 3)]
            : [
                "pillar",
                rng() < 0.5 ? "pillar" : "tree",
                "tree",
                "pillar",
                "pillar",
              ][l];
        put(type, x, z, 0.55 + rng() * 0.77, rng() * 0.6, d > 170 ? -117 : -41);
        if (d < 135 && rng() < 0.45)
          put("banner", x + 41, z + 26, 0.73, rng() * TAU);
      }
      for (let i = 0; i < 20200; i++) {
        let x = rng() * width,
          z = (rng() * depth) / K,
          d = field.sample(x, z);
        if (d > -60 && d < 6) {
          put("rock", x, z, 0.21 + rng() * 0.62, rng() * TAU, -1);
          if (l === 2 && rng() < 0.22)
            put("tomb", x, z, 0.48 + rng() * 0.6, rng() * 0.53);
          if (l === 1 && rng() < 0.06)
            put("hill", x, z, 0.15 + rng() * 0.27, rng() * TAU, -8);
        }
      }
      for (let j = 0; j < 6850; j++) {
        let x = rng() * width,
          z = (rng() * depth) / K,
          d = field.sample(x, z);
        if (
          d < 2 ||
          d > 24 ||
          places.some((a) => (a[0] - x) ** 2 + (a[1] - z) ** 2 < 175 ** 2)
        )
          continue;
        put("light", x, z, 0.53 + rng() * 0.33);
      }
      for (let [x, y] of b.cfg.lights) {
        let z = (y * S) / K;
        x *= S;
        if (
          field.sample(x, z) > 0 &&
          field.sample(x, z) < 180 &&
          !places.some((a) => (a[0] - x) ** 2 + (a[1] - z) ** 2 < 125 ** 2)
        )
          put("light", x, z, 0.86);
      }
      let [xx, yy] = b.cfg.gate;
      put("arch", xx * S, (yy * S) / K - 145, 1.35);
    }
    districtWalls(put, b, field);
    populateEdges(
      put,
      field,
      b,
      small ? 1800 : width,
      (small ? 1125 : depth) / K,
      random(743761 + b.l * 113),
    );
    scatter(put, field, b);
    extendRavine(put, field, b);
    if (floor.material.uniforms)
      this.weather = weatherMap(batch, b, floor.material);
    for (let [key, items] of batch) {
      const [type, i] = key.split(":"),
        geo = type === "abbey" ? sculpt("abbey") : stonework(type, l, +i + 1);
      this.unique.push(geo);
      const mesh = new T.InstancedMesh(
        geo,
        lighting.material("building"),
        items.length,
      );
      const minor = [
        "heath",
        "scree",
        "pyre",
        "fallen",
        "rock",
        "hoarfrost",
        "bracken",
        "embers",
        "vespers",
      ].includes(type);
      const regular = lighting.material("masonry");
      const weathered =
        minor && !["fallen", "vespers", "embers"].includes(type)
          ? lighting.material("debris")
          : regular;
      const opaque = new T.InstancedMesh(geo, regular, items.length);
      opaque.frustumCulled = false;
      const mask = new T.InstancedMesh(geo, lighting.material("coverage"), 1);
      mask.instanceMatrix = mesh.instanceMatrix;
      mask.renderOrder = -10;
      mask.layers.set(1);
      mask.frustumCulled = mesh.frustumCulled = false;
      this.group.add(mask, mesh, opaque);
      geo.computeBoundingBox();
      const bounds = geo.boundingBox;
      this.meshes.push({
        mesh,
        mask,
        opaque,
        items,
        bounds,
        radius:
          Math.max(bounds.max.x, -bounds.min.x, bounds.max.z, -bounds.min.z) *
          1.44,
        minor,
        regular,
        weathered,
      });
    }
  }
  update(view, focus, padX = 0) {
    this.paving?.update(view, padX);
    let { cenX: x, cenZ: z, zoom, rise } = view;
    let r = Math.min(2010, Math.hypot(760, 514 / rise) / zoom + 465);
    const { sn, co, flat } = view;
    const fx = (focus.x - x) * co - (focus.z - z) * sn,
      fz = (focus.x - x) * sn + (focus.z - z) * co;
    for (let {
      mesh,
      mask,
      opaque,
      items,
      bounds,
      radius,
      minor,
      regular,
      weathered,
    } of this.meshes) {
      let n = 0,
        solid = 0;
      opaque.material = zoom > 1.58 ? regular : weathered;
      for (let a of items) {
        if ((a.x - x) ** 2 + (a.z - z) ** 2 > r * r) continue;
        let sx = (a.x - x) * view.co - (a.z - z) * view.sn,
          sy = (a.x - x) * view.sn + (a.z - z) * view.co;
        const y = a.m.elements[13],
          pad = radius * a.s + (minor ? 30 : 109);
        const projectedY = sy * rise + (view.h - y) * view.flat;
        if (
          Math.abs(sx) > (724 + padX) / zoom + pad ||
          projectedY - bounds.max.y * a.s * view.flat > 455 / zoom + pad ||
          projectedY - bounds.min.y * a.s * view.flat < -455 / zoom - pad
        )
          continue;
        let top =
          a.type === "abbey"
            ? 515
            : a.type === "spire"
              ? 650
              : a.type === "pillar"
                ? 390
                : 265;
        // Trim the foreground when looking through a wall. The whole structure
        // dissolves at its base rather than leaving its roof floating on screen.
        if (
          top > 330 &&
          Math.abs(sx * zoom) < 438 &&
          sy > 174 &&
          sy * rise < top * a.s * view.flat + 111
        )
          continue;
        // Only objects which may block the eye line need the coverage pass.
        // Use the object's rotated bounds, including facade displacement.
        const m = a.m.elements,
          margin = 10 * Math.max(m[5], a.s);
        const hw = Math.max(Math.abs(bounds.max.x), -bounds.min.x);
        const hd = Math.max(Math.abs(bounds.max.z), -bounds.min.z);
        const ax =
          Math.abs(m[0] * co - m[2] * sn) * hw +
          Math.abs(m[8] * co - m[10] * sn) * hd +
          margin;
        const az =
          Math.abs(m[0] * sn + m[2] * co) * hw +
          Math.abs(m[8] * sn + m[10] * co) * hd +
          margin;
        const hi = y + bounds.max.y * m[5] + margin,
          lo = y + bounds.min.y * m[5] - margin;
        const foreground = !minor && sy + az > 160 && hi > 29;
        const overlap =
          (!minor || hi > focus.y - 38) &&
          Math.abs(sx - fx) < ax + 212 &&
          (sy - fz + az) * flat + (hi - focus.y) * rise > 52 &&
          (sy - fz - az) * rise - (hi - focus.y) * flat < 212 &&
          (sy - fz + az) * rise - (lo - focus.y) * flat > -212;
        if (foreground || overlap) mesh.setMatrixAt(n++, a.m);
        else opaque.setMatrixAt(solid++, a.m);
      }
      opaque.count = solid;
      opaque.visible = !!solid;
      if (solid) opaque.instanceMatrix.needsUpdate = true;
      mask.count = mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mask.visible = mesh.visible = !!n;
    }
  }
  dispose() {
    this.weather?.dispose();
    for (const { mesh, mask, opaque } of this.meshes) {
      mesh.dispose();
      mask.dispose();
      opaque.dispose();
    }
    for (let g of this.unique) g.dispose();
  }
}
