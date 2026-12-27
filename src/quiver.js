// Reuse one indexed mesh for arrows held at a nock and in flight. Archers
// use the same shot timer as the collision test. Times below are seconds.
import * as T from "three";
import { Foundry, v, TAU } from "./mesh.js";
import { K, clamp } from "./geometry.js";
import { modelScale } from "./armory.js";
import { levelAt } from "./space.js";

function bodkin() {
  const g = new Foundry();
  const a = 0x4e2c19;
  g.rod([0, 0, 0], [0, 77, 0], 0.53, 0.43, a, 0, 7);
  g.rod([0, 75, 0], [0, 81, 0], 0.75, 0.67, 0x806950, 1, 8);
  g.rod([0, 77.3, 0], [0, 85, 0], 1.75, 0, 0xb6b2a4, 1, 4);
  g.rod([0, 0, 0], [0, 2, 0], 0.61, 0.58, 0xc19868, 0, 6);
  for (let i = 0; i < 3; i++)
    g.at(0, 0, 0, (i * TAU) / 3, 1, () => {
      g.quad(
        [0, 3, 0.4],
        [0, 12, 0.4],
        [0, 7, 2.23],
        [0, 2.37, 2.22],
        0x943520,
        0,
      );
    });
  const geom = g.finish();
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
    attribute vec4 ink;
    varying vec3 tint;
    void main(){
      mat4 world=modelMatrix*instanceMatrix;
      vec3 N=normalize(mat3(world)*normal);
      tint=ink.rgb*(.82+.43*abs(dot(N,normalize(vec3(-.51,.93,.43)))))+vec3(.28,.14,.04)*ink.a;
      gl_Position=projectionMatrix*viewMatrix*world*vec4(position,1.);
    }`,
    fragmentShader: `varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}`,
  });
  const mesh = new T.InstancedMesh(geom, mat, 64);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

const axis = v(0, 1, 0);
export class Quiver {
  constructor(scene) {
    this.mesh = bodkin();
    scene.add(this.mesh);
    this.frame = new T.Object3D();
  }
  add(point, dir, scale) {
    const f = this.frame,
      m = this.mesh;
    if (m.count >= m.instanceMatrix.count) return;
    f.position.copy(point);
    f.quaternion.setFromUnitVectors(axis, dir);
    f.scale.setScalar(scale);
    f.updateMatrix();
    m.setMatrixAt(m.count++, f.matrix);
  }
  update(b, models) {
    const m = this.mesh;
    m.count = 0;
    for (const actor of models.values()) {
      const { nock, wrist1 } = actor.userData.pose;
      if (!nock) continue;
      const { pull, release } = nock.userData;
      const held = pull > 0.48 && release < -1e-6;
      if (!held && (b || release < 0 || release > 0.38)) continue;
      const grip = wrist1
        .getWorldPosition(v())
        .add(v(0, 1.4 * actor.scale.x, 0));
      const start = nock.getWorldPosition(v());
      const dir = grip.sub(start).normalize();
      if (!held) {
        dir
          .set(0, -release * 0.18, 1)
          .applyQuaternion(actor.quaternion)
          .normalize();
        actor.localToWorld(start.set(-8, 130.4, -2));
        start.addScaledVector(dir, release * 469 * actor.scale.x);
      }
      this.add(start, dir, actor.scale.x);
    }
    if (b)
      for (const s of b.shots) {
        if (s.kind !== "arrow" || !s.enemy) continue;
        const age = 4 - s.life,
          scale = modelScale(14) * (s.elite ? 1.2 : 1);
        const dir = v(
          Math.cos(s.t),
          -0.118 * Math.min(1, age * 2),
          Math.sin(s.t),
        ).normalize();
        // Move the leading edge onto the gameplay trajectory as it leaves
        // the archer. At impact it is always above the actual damage point.
        const p = v(s.x, levelAt(b, s.x, s.y) + 71, s.y / K);
        const blend = clamp(1 - age / 0.235, 0, 1);
        p.y += blend * (130.4 * scale - 71);
        p.x -= blend * 8 * scale * Math.sin(s.t);
        p.z += blend * 8 * scale * Math.cos(s.t);
        p.addScaledVector(dir, (blend * 83 - 85) * scale);
        this.add(p, dir, scale);
      }
    m.visible = !!m.count;
    if (m.visible) m.instanceMatrix.needsUpdate = true;
  }
}
