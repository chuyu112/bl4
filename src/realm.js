import { approach, advance, settle } from "./approach.js";
import { formationMarks } from "./formation.js";
import { GroundMarks } from "./ground-marks.js";
import { bodyView } from "./body-view.js";
import { depthMesh, shadowActor } from "./silhouette.js";
import { ContactShadows } from "./contact-shadows.js";
import { Stance } from "./footing.js";
import { portraitLens } from "./framing.js";
import { Quiver } from "./quiver.js";
import { gaze } from "./gaze.js";
import { Vigil } from "./vigil.js";
import { Sorcery } from "./sorcery.js";
import * as T from "three";
import {
  Foundry,
  PI,
  TAU,
  abs,
  sin,
  cos,
  max,
  min,
  v,
  puppet,
} from "./mesh.js";
import {
  animate,
  artColor,
  encounterModels,
  modelId,
  modelScale,
  form,
} from "./armory.js";
import { District } from "./district.js";
import { relic, stonework } from "./keep.js";
import { Lighting } from "./lighting.js";
import { K, clamp, ang } from "./geometry.js";
import { lens, levelAt } from "./space.js";
const color = (c) => parseInt(c.slice(1, 7), 16);
function position(b, u) {
  return v(u.x, levelAt(b, u.x, u.y), u.y / K);
}
function moveFrame(camera, zoom, control) {
  if (!control || (!control.dx && !control.dy)) return;
  camera.left -= control.dx / zoom;
  camera.right -= control.dx / zoom;
  camera.top += control.dy / zoom;
  camera.bottom += control.dy / zoom;
  camera.updateProjectionMatrix();
}
function aimCamera(camera, lens) {
  const { cenX, h, cenZ, flat, sn, co, rise, zoom } = lens,
    center = v(cenX, h, cenZ);
  camera.position
    .set(sn * flat, rise, co * flat)
    .multiplyScalar(2570)
    .add(center);
  camera.left = -(720 + (camera.userData.pad || 0)) / zoom;
  camera.right = -camera.left;
  camera.top = 450 / zoom;
  camera.bottom = -camera.top;
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  return center;
}
function tag(b, n) {
  if (n.totem != null) return n.totem === 0 ? "bell" : "lamp";
  if (n.crystal) return "ice";
  if (n.kind === "goal")
    return ["altar", "ice", "grave", "banner", "rift"][b.l];
  if (n.kind) return n.kind;
  return n.prop === 2 ? "barrel" : "crate";
}
export class Realm {
  constructor(canvas, art) {
    const gl = (this.gl = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: window.devicePixelRatio < 1.5,
      powerPreference: "high-performance",
    }));
    this.art = art;
    this.light = new Lighting(gl);
    this.scene = new T.Scene();
    // Three has updated the skeleton hierarchy at this point. Do not draw
    // off-screen actors in colour, but keep them in the shadow map.
    this.scene.onBeforeRender = (_gl, _scene, camera) => {
      if (!this.b || this.studio || camera !== this.light.sunCam) return;
      for (const actor of this.models.values()) {
        if (bodyView(actor, this.view, this.pad || 0)) continue;
        if (actor.userData.shade.visible) actor.layers.disableAll();
        else actor.layers.set(2);
      }
    };
    this.magic = new Sorcery(this.scene);
    this.quiver = new Quiver(this.scene);
    this.shadows = new ContactShadows(this.scene);
    this.marks = new GroundMarks(this.scene);
    this.camera = new T.OrthographicCamera(-720, 720, 450, -450, 1, 5800);
    this.models = new Map();
    this.props = new Map();
    this.cache = new Map();
    this.reset();
    canvas.addEventListener("webglcontextrestored", () => {
      this.gl.resetState();
      this.last = -1;
    });
  }
  reset() {
    this.spin = 0;
    this.tilt = 0;
    this.magnify = 1;
  }
  setSize(w, h) {
    this.camera.userData.pad = this.pad || 0;
    if (this.gl.domElement.width !== w || this.gl.domElement.height !== h)
      this.gl.setSize(w, h, false);
  }
  geometry(id) {
    const key = "rig" + id;
    if (!this.cache.has(key)) this.cache.set(key, form(id));
    return this.cache.get(key);
  }
  shadowGeometry(id) {
    const key = "shadow" + id;
    if (!this.cache.has(key))
      this.cache.set(key, depthMesh(this.geometry(id), id));
    return this.cache.get(key);
  }
  // Charge decompression and mip generation to area entry. A summoned enemy
  // should only need a new pose and a draw call on the actual attack frame.
  reserve(b) {
    const textures = new Set();
    for (const id of encounterModels(b)) {
      this.shadowGeometry(id);
      const u = this.light.material("hero" + id).uniforms;
      textures.add(u.costume.value);
      textures.add(u.enamel.value);
      if (u.plumage) textures.add(u.plumage.value);
    }
    for (const texture of textures) this.gl.initTexture(texture);
  }
  mesh(id) {
    const m = puppet(this.geometry(id), this.light.material("hero" + id));
    const count = m.skeleton.bones.length;
    if (count > 36) throw Error("Palette too large for " + id);
    m.onBeforeRender = (gl, scene, camera, g, mat) => {
      if (!mat.uniforms?.pose) return;
      mat.uniforms.pose.value.set(
        m.skeleton.boneMatrices.subarray(0, count * 16),
      );
      mat.uniformsNeedUpdate = true;
      if (mat.uniforms.flash) {
        if (mat.uniforms.selectionLight)
          mat.uniforms.selectionLight.value = m.userData.selectionLight ?? 1;
        mat.uniforms.flash.value = m.userData.hit || 0;
        mat.uniforms.shimmer.value = m.userData.glow || 0;
      }
    };
    return m;
  }
  clearEntities() {
    this.pickPlaces = null;
    this.shadows.mesh.visible = this.marks.mesh.visible = false;
    for (let m of this.models.values()) {
      m.userData.lids?.geometry.dispose();
      m.skeleton.dispose();
      m.removeFromParent();
    }
    for (let m of this.props.values()) m.removeFromParent();
    this.models.clear();
    this.props.clear();
  }
  stage(b) {
    this.light.init(this.art);
    this.clearEntities();
    if (this.studio) {
      this.studio.removeFromParent();
      this.studio = null;
    }
    const level = b.l + (b.arena ? 5 : b.vault ? 10 : 0);
    if (this.district && this.floorId !== level) {
      this.district.group.removeFromParent();
      this.district.dispose();
      this.district = null;
    }
    if (!this.district) {
      this.district = new District(b, this.light);
      this.scene.add(this.district.group);
      this.floorId = level;
    }
    this.district.group.visible = true;
    this.light.setChapter(b.l);
    this.reserve(b);
    this.b = b;
    this.last = -1;
    this.reset();
  }
  draw(b, config) {
    if (this.b !== b) this.stage(b);
    let dt = this.last < 0 ? 1 : clamp(b.t - this.last, 0, 0.15);
    const view =
        (this.view =
        b.lens =
          lens(b, config, this.spin, this.tilt, this.magnify)),
      center = aimCamera(this.camera, view),
      focus = position(b, b.p);
    this.last = b.t;
    if (this.trackWorld !== b) {
      this.tracks = [];
      this.trackWorld = b;
    }
    this.district.update(
      view,
      v(focus.x, focus.y + 71, focus.z),
      this.pad || 0,
    );
    const lights = this.district.lamps.slice(),
      visible = (u, margin = 194) => {
        let a = view.project(u.x, u.y);
        return (
          a.x >= -margin &&
          a.x <= 1440 + margin &&
          a.y >= -margin &&
          a.y <= 900 + margin * 2
        );
      };
    const alive = new Set(),
      bodies = this.models;
    const body = (u, id, fell = 0) => {
      if (!visible(u)) return;
      let m = bodies.get(u);
      if (!m) {
        m = this.mesh(id);
        m.userData.runtime = "combat";
        m.userData.shade = shadowActor(
          m,
          this.shadowGeometry(id),
          this.light.depth,
        );
        m.userData.shade.onBeforeRender = m.onBeforeRender;
        bodies.set(u, m);
        this.scene.add(m);
      }
      alive.add(u);
      // At inspection distance a centimetre spans several pixels.
      const detailed = view.zoom > 1.54;
      m.layers.set(detailed ? 0 : 1);
      m.userData.shade.visible = !detailed;
      let pos = position(b, u),
        hero = u === b.p,
        facing = hero
          ? u.a
          : u.ally
            ? (u.angle ?? (u.face === 1 ? 0 : PI))
            : ang(u, b.p);
      if (id === 14 && u.attack && u.volleyAngle != null)
        facing = u.volleyAngle;
      if (u.rush) facing = u.ra ?? facing;
      if (fell && !hero) facing = u.face === 1 ? 0.5 : PI - 0.5;
      const factor = modelScale(id) * (u.elite ? 1.2 : 1);
      m.position.copy(pos);
      if (fell && u.t < 17) m.position.y -= factor * min(53, 53 * (17 - u.t));
      m.scale.setScalar(factor);
      const root = m.userData.pose.root;
      root.userData.stance ??= new Stance(this.district.surface, m);
      if (!dt && m.userData.motor?.started)
        m.position.y += root.userData.stance.lift ?? 0;
      else root.userData.stance.setRoot(dt);
      // A restrained key on the active hero keeps armour legible after
      // the tactical view pulls back. Inspection lighting stays unchanged.
      m.userData.selectionLight = hero
        ? 1 + 0.173 * clamp((1.4 - view.zoom) / 0.68, 0, 1)
        : u.boss
          ? 1.07
          : 1;
      m.userData.hit = clamp((u.flash || 0) * 5, 0, 0.68);
      m.userData.glow =
        u.freeze > 0
          ? 0.64
          : u.slow
            ? 0.15
            : u.ally
              ? 0.37
              : hero && u.shield > 0
                ? 0.2
                : 0;
      animate(m, u, id, b.t, dt, PI / 2 - facing, fell);
      if (hero && dt > 0 && !fell) {
        const step = m.userData.motor.step;
        if (step) {
          const boot = m.userData.pose["foot" + step].getWorldPosition(v());
          this.tracks.push({
            x: boot.x,
            y: boot.z * K,
            dir: PI / 2 - m.rotation.y,
            side: step,
            time: b.t,
          });
          b.sound("step", b.l, step);
        }
        while (this.tracks.length && b.t - this.tracks[0].time > 4.2)
          this.tracks.shift();
      }
    };
    body(b.p, b.h, b.dying ? clamp((1.1 - b.dying) * 1.5, 0, 1) : 0);
    for (let e of [...b.en, ...b.allies])
      if (e.hp > 0 && !e.ob) body(e, modelId(e));
    for (let f of b.decals)
      if (f.t > 16)
        body(f, (f.boss ? 5 : 10) + f.kind, clamp((21.04 - f.t) * 2.8, 0, 1));
    for (let [u, m] of bodies)
      if (!alive.has(u)) {
        m.skeleton.dispose();
        this.scene.remove(m);
        bodies.delete(u);
      }
    const physical = new Set();
    for (const a of [
      ...b.nodes,
      ...b.objects,
      ...(b.trial?.decor || []),
      ...b.en.filter((e) => e.crystal && e.hp > 0),
    ]) {
      if (!visible(a) || a.done || (a.owner && !a.owner.ob) || a.hp <= 0)
        continue;
      let name = tag(b, a),
        lit =
          a.kind === "gate"
            ? b.bossReady
            : a.kind === "smith" || !!a.used || !!a.active;
      let code = name + b.l + Number(lit);
      if (!this.cache.has(code)) this.cache.set(code, relic(name, b.l, lit));
      let m = this.props.get(a);
      if (!m) {
        m = new T.Mesh(this.cache.get(code), this.light.material("props"));
        this.props.set(a, m);
        this.scene.add(m);
      }
      m.geometry = this.cache.get(code);
      m.position.copy(position(b, a));
      if (name === "trial") m.scale.setScalar(0.72);
      physical.add(a);
      if (name === "smith" || name === "camp" || (name === "altar" && lit))
        lights.push([
          a.x,
          m.position.y + (name === "altar" ? 117 : 32),
          a.y / K,
          0xff8119,
          28800,
          0.91,
        ]);
      if (name === "rift" || name === "trial" || (name === "gate" && lit))
        lights.push([
          a.x,
          m.position.y + 70,
          a.y / K,
          name === "rift" ? 0xff3111 : name === "trial" ? 0xc071ff : 0xffc04c,
          14500,
          0,
        ]);
    }
    for (let [a, m] of this.props)
      if (!physical.has(a)) {
        this.scene.remove(m);
        this.props.delete(a);
      }
    let nearest = lights
      .map((a) => [a, (a[0] - focus.x) ** 2 + (a[2] - focus.z) ** 2])
      .sort((a, b) => a[1] - b[1]);
    this.lamps = nearest
      .filter((a) => a[1] < 2500 ** 2 && a[0][5])
      .map((a) => a[0]);
    let list = [
      [
        focus.x + 47,
        focus.y + 135,
        focus.z + 41,
        artColor(b.h),
        b.p.attack ? 14600 : 7900,
      ],
    ];
    for (let a of b.fx)
      if ((a.type === "atlas" || a.type === "meteor") && list.length < 3)
        list.push([
          a.x,
          levelAt(b, a.x, a.y) + 85,
          a.y / K,
          color(a.c),
          min(1, a.t * 4) * 15300,
        ]);
    for (let [a] of nearest.slice(0, 5)) list.push(a);
    this.shadows.update(this.models);
    this.marks.update(b, this.models, this.district.surface);
    this.quiver.update(b, this.models);
    this.magic.draw(
      b,
      this.models.get(b.p),
      b.h,
      b.t,
      b.dying ? 0 : b.p.whirl || b.p.attack,
      4,
      this.district.surface,
    );
    if (this.magic.fields.flare) list.splice(1, 0, this.magic.fields.flare);
    if (this.magic.flare) list.splice(1, 0, this.magic.flare);
    focus.y += 71;
    this.light.render(
      this.scene,
      this.camera,
      center,
      focus,
      list,
      b.t,
      1440 / view.zoom,
    );
    return view;
  }
  // Project the live characters, including their changing depth, onto the
  // same virtual coordinates as the mouse. No invisible HTML hit boxes.
  heroAt(point) {
    if (!this.pickPlaces || this.actorId !== -1 || !this.studio) return -1;
    let best = -1,
      score = Infinity;
    for (const { x, y, halfWidth, height, id } of this.pickPlaces) {
      const distance = Math.abs(point.x - x) / halfWidth;
      if (
        distance < 1 &&
        distance < score &&
        point.y > y - height &&
        point.y < y + 10
      ) {
        best = id;
        score = distance;
      }
    }
    return best;
  }
  company(spin, tilt, zoom, t, control) {
    const actors = [...this.models.values()];
    const camp = control?.camp,
      active = control?.active ?? -1;
    const lock = control?.closeUp ? settle(control.age) : 0;
    const dt = control?.dt ?? 0.05;
    let keyLight = null;
    for (const [id, m] of actors.entries()) {
      const [x, z, heading] = formationMarks[id];
      const old = m.userData.approach ?? 0;
      const value = active < 0 ? 0 : advance(old, active === id, dt);
      m.userData.approach = value;
      if (old < 0.525 && value >= 0.525 && control?.footstep)
        control.footstep();
      const yaw = (heading + spin) * (1 - lock) - 0.24 * lock;
      const pace = value > 0 ? approach(id, value, yaw) : null;
      const weight = pace?.body || 0;
      const plain = active < 0;
      m.position.set(x, 0, (camp ? z * 0.67 - 27 : z) + (pace?.z || 0));
      m.userData.selectionLight = plain
        ? 1
        : (0.62 + 0.43 * weight) *
          (id !== active ? 1 - lock * 0.86 : 1) *
          (camp && id === 2 ? 1.26 : 1);
      if (control) m.userData.heading = yaw;
      animate(
        m,
        { walk: 0, moving: false, attack: 0, formation: true, pace },
        id,
        t,
        dt,
        yaw,
      );
      if (id === active && lock > 0) {
        // Match the close-up's relaxed guard before switching stages.
        // Re-evaluate in the same bind space so both poses share the
        // exact same feet and the model never slides with the camera.
        const snapshots = (m.userData.salute ??= m.skeleton.bones.map((j) => ({
          q: j.quaternion.clone(),
          p: j.position.clone(),
        })));
        m.skeleton.bones.forEach((j, k) => {
          snapshots[k].p.copy(j.position);
          snapshots[k].q.copy(j.quaternion);
        });
        animate(m, {}, id, t, dt, yaw);
        m.skeleton.bones.forEach((j, k) => {
          j.position.lerp(snapshots[k].p, 1 - lock);
          j.quaternion.slerp(snapshots[k].q, 1 - lock);
        });
      }
      if (id === active)
        keyLight = [
          x - 29,
          155,
          m.position.z + 94,
          0xffdeae,
          8750 + weight * 9800,
        ];
      gaze(m, t + 0.64 * id + id * id * 0.217);
    }
    this.vigil.update(actors, t, 0xdecbb6, tilt, zoom);
    this.quiver.update(null, this.models);
    this.magic.draw(null, actors, 0, t, 0, 0);
    const height = 86 + Math.max(0, 1 - 1 / zoom) * 100;
    const scale = 3.085 * zoom * (1 - lock) + 3.94 * lock;
    const chosen = actors[active]?.position;
    const center = aimCamera(this.camera, {
      cenX: (chosen?.x || 0) * lock,
      cenZ: (chosen?.z || 0) * lock,
      h: height * (1 - lock) + 88 * lock,
      sn: 0,
      co: 1,
      flat: cos(tilt),
      rise: sin(tilt),
      zoom: scale,
    });
    moveFrame(this.camera, scale, {
      dx: (camp ? 251 : control?.dx || 0) * (1 - lock) + 151 * lock,
      dy: (control?.dy || 0) * (1 - lock),
    });
    const lights = [
      [-66, 177, 141, 0xffc09a, 15200],
      [0, 180, -22, 0xffab60, 36100],
      [-140, 132, -116, 0x669bff, 20400],
      ...this.magic.touch,
    ];
    if (keyLight) lights[1] = keyLight;
    this.light.render(
      this.scene,
      this.camera,
      center,
      center,
      lights,
      t,
      665,
      true,
    );
    this.pickPlaces = actors.map((m, id) => {
      const base = m.position.clone().project(this.camera);
      return {
        id,
        x: 720 + (720 + (this.pad || 0)) * base.x,
        y: 450 - 450 * base.y,
        halfWidth: 42.5 * scale,
        height: (m.geometry.userData.height + 4) * scale * cos(tilt),
      };
    });
  }
  // Render the same rig as combat from a close, independently orbiting camera.
  inspect(
    id,
    spin,
    tilt,
    zoom,
    t,
    attack,
    walk = null,
    slot = 4,
    camp = false,
    clean = false,
    take = 0,
    control = null,
  ) {
    if (!this.studio || this.actorId !== id) {
      this.light.init(this.art);
      this.b = null;
      this.actorId = id;
      this.clearEntities();
      if (this.district) this.district.group.visible = false;
      if (this.studio) this.scene.remove(this.studio);
      this.vigil ||= new Vigil(this.art, this.light);
      const group = (this.studio = this.vigil.group);
      this.scene.add(group);
      const members = id < 0 ? [0, 1, 2, 3, 4] : [id];
      for (const i of members) {
        const actor = this.mesh(i);
        group.add(actor);
        this.models.set(i, actor);
      }
      this.hero = this.models.get(members[0]);
      this.light.setChapter(0, true);
    }
    if (id < 0) return this.company(spin, tilt, zoom, t, control);
    this.hero.userData.runtime = "studio";
    if (control) this.hero.userData.heading = spin;
    animate(
      this.hero,
      {
        walk: walk || 0,
        moving: walk !== null,
        attack,
        swingDuration: 0.83,
        cast: slot,
        combo: control?.combo || 1,
      },
      id,
      t,
      control?.dt ?? 0.05,
      spin,
    );
    const fauna = this.hero.geometry.userData.feet;
    const frame = portraitLens(id, zoom, tilt, take);
    zoom = frame.zoom;
    gaze(this.hero, t);
    this.vigil.update(this.hero, t, artColor(id), tilt, zoom);
    this.quiver.update(null, this.models);
    this.magic.draw(null, this.hero, id, t, attack, slot);
    const closeHeight =
      [
        90, 84, 85, 95, 82, 86, 91, 82, 84, 79, 87, 82, 80, 85, 82, 85, 28, 9,
        84, 27, 84,
      ][id] ?? 88;
    const base = frame.base;
    // At high magnification follow the front of a long muzzle as it turns.
    const follow = fauna
      ? (id === 17 ? 29 : 62) * clamp((zoom - 1.45) / 1.12, 0, 1)
      : 0;
    const center = v(
        follow * sin(this.hero.rotation.y),
        camp
          ? this.hero.geometry.userData.height +
              (id === 4 || id === 1 ? 15 : 12) -
              101 / zoom
          : base + (1 - 1 / Math.max(1, zoom)) * closeHeight,
        follow * cos(this.hero.rotation.y),
      ),
      rise = sin(tilt);
    const view = {
      cenX: center.x,
      h: center.y,
      cenZ: center.z,
      sn: 0,
      co: 1,
      flat: cos(tilt),
      rise,
      zoom: 3.94 * zoom,
    };
    aimCamera(this.camera, view);
    const offset = clean ? 0 : camp ? (id === 4 || id === 1 ? 226 : 246) : 151;
    this.camera.left -= offset / view.zoom;
    this.camera.right -= offset / view.zoom;
    moveFrame(this.camera, view.zoom, control);
    this.camera.updateProjectionMatrix();
    this.light.render(
      this.scene,
      this.camera,
      center,
      center,
      [
        [-91, 184, 87, 0xffc69c, camp ? 13420 : 10640],
        [
          63,
          174,
          -65,
          artColor(id),
          camp ? 30820 + 3020 * sin(t * 2.68) : 19200,
        ],
        this.magic.flare ||
          (camp
            ? [-37, 115, -46, artColor(id), 16400]
            : [28, 124, -93, 0x94d4ff, 12700]),
        [-105, 26, -60, 0xff9f40, 11300],
        [105, 26, -60, 0xff9f40, 11300],
      ],
      t,
      510,
      true,
    );
  }
}
