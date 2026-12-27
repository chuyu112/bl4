import { approach, paceTime } from "../../src/approach.js";
import { lands } from "../../src/lands.js";
import { creatures } from "../../src/menagerie.js";
import { propMap } from "../../src/relics.js";
// Build self-contained glTF files from exactly the vertex and motion data
// consumed by Three.js. No game engine, web server or add-on needed in Blender.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import sharp from "sharp";
import { Matrix4, Vector3, Quaternion } from "three";
import { form, animate } from "../../src/armory.js";
import { heroes } from "../../src/classes.js";
import { puppet } from "../../src/mesh.js";
const root = fileURLToPath(new URL("../../", import.meta.url));
const output = path.join(root, "dist", "烬誓-Tripo角色");
const hostOutput = path.join(root, "dist", "烬誓-Tripo敌人");
fs.mkdirSync(output, { recursive: true });
fs.mkdirSync(hostOutput, { recursive: true });
function identity(id) {
  if (id < 5) return heroes[id];
  if (id < 10) {
    const [title, name] = lands[id - 5].boss.split(" · ");
    return { title, name };
  }
  return { title: creatures[id - 10][0], name: creatures[id - 10][2] };
}
const types = {
  Uint8Array: 5121,
  Uint16Array: 5123,
  Uint32Array: 5125,
  Float32Array: 5126,
};
const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const four = (n) => Math.ceil(n / 4) * 4;
function word(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}
function builder(name) {
  const doc = {
    asset: {
      version: "2.0",
      generator: "Ember Oath / local TripoSG and custom retargeting",
    },
    scene: 0,
    scenes: [{ name, nodes: [0, 1] }],
    buffers: [],
    bufferViews: [],
    accessors: [],
    meshes: [],
    nodes: [],
    skins: [],
    animations: [],
    images: [],
    textures: [],
    materials: [],
  };
  const bin = [];
  let bytes = 0;
  const push = (data, target) => {
    const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength),
      pad = four(b.length) - b.length;
    bin.push(b, Buffer.alloc(pad));
    const id =
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: bytes,
        byteLength: b.length,
        target,
      }) - 1;
    bytes += b.length + pad;
    return id;
  };
  const access = (data, type, target, bounds = false) => {
    const count = data.length / components[type],
      componentType = types[data.constructor.name];
    assert(componentType && Number.isInteger(count) && count > 0);
    const a = { type, count, componentType, bufferView: push(data, target) };
    if (bounds) {
      const n = components[type];
      a.min = Array(n).fill(Infinity);
      a.max = Array(n).fill(-Infinity);
      data.forEach((v, i) => {
        a.min[i % n] = Math.min(a.min[i % n], v);
        a.max[i % n] = Math.max(a.max[i % n], v);
      });
    }
    return doc.accessors.push(a) - 1;
  };
  const texture = (data, name, mimeType = "image/png") => {
    const source =
      doc.images.push({ bufferView: push(data), mimeType, name }) - 1;
    return { index: doc.textures.push({ source }) - 1 };
  };
  function finish() {
    doc.buffers = [{ byteLength: bytes }];
    const json = Buffer.from(JSON.stringify(doc));
    const len = four(json.length);
    return Buffer.concat([
      Buffer.from("glTF"),
      word(2),
      word(28 + len + bytes),
      word(len),
      Buffer.from("JSON"),
      json,
      Buffer.alloc(len - json.length, 32),
      word(bytes),
      word(0x004e4942),
      ...bin,
    ]);
  }
  return { doc, access, texture, finish };
}
function clips(id, actor, doc, access) {
  const clips =
    id < 5
      ? [
          ["Idle", 4],
          ["Formation", 8],
          ["Approach", paceTime],
          ["Run", 0.6],
          ["StrafeLeft", 0.58],
          ["StrafeRight", 0.58],
          ["Backpedal", 0.64],
          ...(id === 0
            ? [
                ["Backhand", 0.41, 0, 2],
                ["Finisher", 0.46, 0, 3],
              ]
            : id === 2
              ? [["LeftCut", 0.29, 0, 2]]
              : []),
          ["Evade", 0.4],
          ["Hit", 0.4],
          ["Fall", 1.2],
          ...heroes[id].skills
            .slice(0, 5)
            .map(([label], i) => [
              "JQERF"[i] + "_" + label,
              i === 0
                ? 0.433
                : id === 0 && i === 1
                  ? 1.246
                  : i === 4
                    ? 0.967
                    : 0.8,
              i,
            ]),
        ]
      : [
          ["Idle", 4],
          ["Run", id === 17 ? 0.454 : id === 16 || id === 19 ? 0.52 : 0.77],
          ["Hit", 0.4],
          ["Fall", 1.2],
          [
            "Attack",
            id < 10
              ? 1.15
              : [0.5, 0.43, 0.51, 0.9, 0.51, 0.74, 0.63, 0.9, 0.86, 0.61, 0.89][
                  id - 10
                ],
            0,
          ],
          ["Stagger", 0.93],
        ];
  const stride =
    id < 5 ? 136 : id === 17 ? 53 : id === 16 || id === 19 ? 102 : 151;
  const joints = actor.skeleton.bones;
  for (const [title, duration, skill, combo = 1] of clips) {
    const anim = {
      name: (id < 5 ? heroes[id].name : identity(id).title) + "_" + title,
      samplers: [],
      channels: [],
    };
    const n = Math.ceil(duration * 60);
    const times = Float32Array.from(
      { length: n + 1 },
      (_, j) => (j * duration) / n,
    );
    const input = access(times, "SCALAR", undefined, true);
    const rotations = joints.map(() => []),
      loc = [],
      string = [];
    const nock = joints.findIndex((b) => b.name === "nock");
    const running = ["Run", "StrafeLeft", "StrafeRight", "Backpedal"].includes(
      title,
    );
    const side = title === "StrafeLeft" ? -1 : title === "StrafeRight" ? 1 : 0;
    actor.userData.heading = 0;
    actor.userData.gait = running ? 1 : 0;
    for (let j = 0; j <= n; j++) {
      const q = j / n,
        wave = Math.sin(q * Math.PI),
        state = {
          moving: running,
          combo,
          course:
            running && id < 5
              ? {
                  studio: true,
                  phase: q,
                  side,
                  forward: side ? 0 : title === "Backpedal" ? -1 : 1,
                  length: side ? 144 : 172,
                  bank: side * 0.93,
                  speed: 0.68,
                }
              : undefined,
          formation: title === "Formation" || title === "Approach",
          pace: title === "Approach" ? approach(id, q, 0) : null,
          walk: running ? q * stride : 0,
          dash: title === "Evade" ? 1 - q : 0,
          length: 1,
          attack: skill === undefined ? 0 : 1 - q,
          swingDuration: 1,
          cast: skill || 0,
          flash: title === "Hit" ? wave * 0.12 : 0,
        };
      if (id === 0 && skill === 1)
        Object.assign(state, { turns: 6, whirlTotal: 1, whirl: 1 - q });
      if (id >= 5) {
        state.casting = ["断头冲锋", "碎地", "毒荆蔓延", "光翼斩", "横扫"][
          id - 5
        ];
        if (title === "Stagger") {
          state.stagger = wave * 0.38;
          state.flash = wave * 0.034;
        }
      }
      const looping = title === "Idle" || title === "Formation";
      const moment =
        looping || title === "Approach"
          ? q * duration
          : running
            ? (0.5 - 0.5 * Math.cos(2 * q * Math.PI)) * 0.32
            : wave * 0.32;
      animate(
        actor,
        state,
        id,
        moment,
        duration / n,
        0,
        title === "Fall" ? q * q * (3 - 2 * q) : 0,
      );
      if (state.pace) joints[0].position.z += state.pace.z;
      if (looping && q > 0.84) {
        const e = (q - 0.84) / 0.16,
          s = e * e * (3 - 2 * e);
        joints[0].position.lerp(
          new Vector3().fromArray(loc).multiplyScalar(100),
          s,
        );
        joints.forEach((b, i) =>
          b.quaternion.slerp(new Quaternion().fromArray(rotations[i]), s),
        );
      }
      if (nock >= 0)
        string.push(...joints[nock].position.toArray().map((x) => x * 0.01));
      loc.push(...joints[0].position.toArray().map((x) => x * 0.01));
      joints.forEach((b, i) => {
        const vals = rotations[i],
          q = b.quaternion.clone().normalize().toArray();
        // Keep adjacent quaternion keys on the same hemisphere.
        const flip =
          vals.length &&
          q.reduce((s, x, k) => s + x * vals[vals.length - 4 + k], 0) < 0;
        vals.push(...q.map((x) => (flip ? -x : x)));
      });
    }
    function channel(bone, path, values) {
      assert(values.every(Number.isFinite));
      const output = access(
        Float32Array.from(values),
        path === "translation" ? "VEC3" : "VEC4",
      );
      const sampler =
        anim.samplers.push({ input, output, interpolation: "LINEAR" }) - 1;
      anim.channels.push({ sampler, target: { node: bone + 1, path } });
    }
    channel(0, "translation", loc);
    if (nock >= 0) channel(nock, "translation", string);
    rotations.forEach((r, i) => channel(i, "rotation", r));
    doc.animations.push(anim);
  }
}
async function buildActor(id) {
  const hero = identity(id),
    title = hero.title + " · " + hero.name;
  const { doc, access, texture, finish } = builder(title);
  const g = form(id),
    actor = puppet(g);
  const { position, normal, uv, skinIndex, skinWeight, ink } = g.attributes;
  const { rig, bodyTris, bodyVertices, sourceDigest, raw } = g.userData;
  assert(raw.startsWith("hero" + id + "-"));
  const n = position.count;
  const src = path.join(root, "art", "costume" + id + ".webp");
  const image = sharp(src);
  const albedo = texture(
    await image.clone().removeAlpha().png({ compressionLevel: 4 }).toBuffer(),
    title + " Albedo",
  );
  const {
    data,
    info: { width, height },
  } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const orm = Buffer.alloc(width * height * 3);
  for (let i = 0; i < data.length; i += 4) {
    const m = Math.min(1, Math.max(0, (data[i + 3] - 64) / 191)),
      j = (3 * i) / 4;
    orm[j] = 255;
    orm[j + 1] = Math.round(208 - 118 * m);
    orm[j + 2] = Math.round(m * 221);
  }
  const pbr = texture(
    await sharp(orm, { raw: { width, height, channels: 3 } })
      .png({ compressionLevel: 5, palette: true, colours: 128, dither: 0 })
      .toBuffer(),
    title + " Surface",
  );
  doc.materials = [
    {
      name: title + " 织物与甲胄",
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: albedo,
        metallicRoughnessTexture: pbr,
      },
    },
    {
      name: title + " 武器",
      doubleSided: true,
      pbrMetallicRoughness: { metallicFactor: 0.62, roughnessFactor: 0.44 },
    },
  ];
  const primitives = [];
  const byMaterial = [[], [], [], []];
  for (let i = 0; i < g.index.count; i += 3) {
    const a = g.index.getX(i),
      b = g.index.getX(i + 1),
      c = g.index.getX(i + 2);
    const wrap =
      (ink.getY(a) +
        ink.getY(g.index.array[i + 1]) +
        ink.getY(g.index.array[i + 2])) /
      3;
    const target =
      i < bodyTris * 3
        ? 0
        : ink.getW(a) === 19
          ? 3
          : ink.getW(a) === 17 && wrap > 0.226
            ? 2
            : 1;
    if (a === b || b === c || a === c) continue;
    byMaterial[target].push(a, b, c);
  }
  if (byMaterial[2].length) {
    const map = texture(
      await sharp(path.join(root, "art", propMap(id) + ".webp"))
        .removeAlpha()
        .png({ compressionLevel: 4 })
        .toBuffer(),
      title + " 雕纹",
    );
    doc.materials.push({
      name: title + " 雕纹",
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: map,
        metallicFactor: 0.65,
        roughnessFactor: 0.39,
      },
    });
  }
  if (byMaterial[3].length) {
    const surface = path.join(root, "art", (id === 18 ? 8 : id) + "-wing.webp");
    const map = texture(
      await sharp(surface)
        .removeAlpha()
        .png({ compressionLevel: 4 })
        .toBuffer(),
      title + " 羽翼",
    );
    assert.equal(doc.materials.length, 3);
    doc.materials.push({
      name: title + " 双翼",
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: map,
        metallicFactor: 0.11,
        roughnessFactor: 0.68,
      },
    });
  }
  for (const [part, tri] of byMaterial.entries()) {
    if (!tri.length) continue;
    const colors = [],
      normals = [],
      ar = new Vector3();
    const map = new Map();
    for (const k of tri) if (!map.has(k)) map.set(k, map.size);
    const ids = Array.from(map.keys());
    for (const i of ids) {
      const ao = ink.getX(i) * 0.57 + 0.43;
      const band = ink.getW(i) === 17 && part === 1;
      const fg = band
        ? ink.getX(i) < 0.43
          ? [0.24, 0.157, 0.107]
          : [0.412, 0.38, 0.345]
        : [ink.getX(i), ink.getY(i), ink.getZ(i)];
      colors.push(...(part === 1 ? fg.map((x) => x * x) : [ao, ao, ao]));
      ar.fromBufferAttribute(normal, i);
      if (ar.lengthSq() < 0.000001) ar.set(0, 1, 0);
      normals.push(...ar.normalize().toArray());
    }
    const sub = (attr) => {
      const size = attr.itemSize,
        out = new attr.array.constructor(ids.length * size);
      for (let j = 0; j < ids.length; j++)
        for (let k = 0; k < size; k++)
          out[j * size + k] = attr.array[ids[j] * size + k];
      return out;
    };
    const jointIds = Uint8Array.from(sub(skinIndex)),
      weights = sub(skinWeight);
    for (let i = 0; i < weights.length; i++)
      if (weights[i] === 0) jointIds[i] = 0;
    const attr = {
      POSITION: access(
        sub(position).map((x) => x * 0.01),
        "VEC3",
        34962,
        true,
      ),
      NORMAL: access(Float32Array.from(normals), "VEC3", 34962),
      COLOR_0: access(Float32Array.from(colors), "VEC3", 34962),
      JOINTS_0: access(jointIds, "VEC4", 34962),
      WEIGHTS_0: access(weights, "VEC4", 34962),
    };
    if (part !== 1) attr.TEXCOORD_0 = access(sub(uv), "VEC2", 34962);
    const indexType = ids.length < 65535 ? Uint16Array : Uint32Array;
    const indices = access(
      indexType.from(tri, (x) => map.get(x)),
      "SCALAR",
      34963,
    );
    primitives.push({ attributes: attr, indices, material: part, mode: 4 });
  }
  if (!byMaterial[1].length && !byMaterial[2].length) doc.materials.pop();
  doc.meshes.push({
    name: title,
    primitives,
    extras: {
      surface: raw,
      sha256: sourceDigest,
      head: g.userData.head || undefined,
      wing: g.userData.flight || undefined,
    },
  });
  doc.nodes.push({ name: title, mesh: 0, skin: 0 });
  const matrices = [];
  animate(actor, {}, id, 0, 0.1, 0);
  for (const [i, b] of rig.entries()) {
    const joint = actor.skeleton.bones[i];
    const children = rig.flatMap((el, k) => (el.parent === i ? [k + 1] : []));
    doc.nodes.push({
      name: b.name,
      translation: joint.position.toArray().map((x) => x * 0.01),
      rotation: joint.quaternion.toArray(),
      children: children.length ? children : undefined,
    });
    matrices.push(
      ...new Matrix4().makeTranslation(-b.x * 0.01, -b.y * 0.01, -b.z * 0.01)
        .elements,
    );
  }
  doc.skins.push({
    name: title + " 骨架",
    joints: rig.map((_, i) => i + 1),
    skeleton: 1,
    inverseBindMatrices: access(Float32Array.from(matrices), "MAT4"),
  });
  clips(id, actor, doc, access);
  const file = path.join(
    id < 5 ? output : hostOutput,
    String(id + 1).padStart(2, "0") + "-" + hero.title + ".glb",
  );
  fs.writeFileSync(file, finish());
  console.log(
    file,
    n,
    "vertices,",
    g.index.count / 3,
    "triangles,",
    doc.animations.length,
    "clips",
  );
  g.dispose();
  actor.skeleton.dispose();
}
const which = process.argv.includes("--all")
  ? Array.from({ length: 21 }, (_, i) => i)
  : process.argv.slice(2).map(Number);
for (const id of which.length ? which : [0, 1, 2, 3, 4]) await buildActor(id);
