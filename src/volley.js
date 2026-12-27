import { InstancedMesh, DynamicDrawUsage, Object3D } from "three";
import { Foundry, v, cos, sin } from "./mesh.js";
import { steel } from "./ironwork.js";
const axis = v(0, 1, 0);

// The same curved steel blank and engraved surface as the assassin's knife.
// The local origin is on the needle point, not the centre of its handle.
function makeBlade() {
  const g = new Foundry(0.63);
  steel(g, 2, 1, 44);
  const blade = g.finish();
  const pos = blade.attributes.position;
  let tip = 0;
  for (let i = 1; i < pos.count; i++) if (pos.getY(i) > pos.getY(tip)) tip = i;
  blade.translate(-pos.getX(tip), 64 - pos.getY(tip), -pos.getZ(tip));
  blade.scale(1.46, 1, 1.46);
  return blade;
}
export class Volley {
  constructor(scene) {
    this.scene = scene;
    this.frame = new Object3D();
  }
  begin() {
    if (this.mesh) this.mesh.count = 0;
  }
  throwBlade(actor, at, direction, t, seed, collection, preview) {
    if (!this.mesh) {
      const m = (this.mesh = new InstancedMesh(
        makeBlade(),
        actor.material,
        48,
      ));
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
    }
    const m = this.mesh;
    if (m.count === m.instanceMatrix.count) return;
    m.material = actor.material;
    const f = this.frame,
      scale = preview ? 0.905 : 0.895;
    f.quaternion.setFromUnitVectors(axis, direction);
    f.rotateY(t * 6.72 + seed * 6.08);
    f.scale.setScalar(scale);
    f.position.copy(at).addScaledVector(direction, -64 * scale);
    f.updateMatrix();
    m.setMatrixAt(m.count++, f.matrix);
    // Place sparks along the cutting edge. The red wake starts at the guard,
    // so the missile remains legible in the brightest part of its flight.
    const { arcs, mist } = collection;
    const point = (ring, side = 8) =>
      v()
        .fromBufferAttribute(m.geometry.attributes.position, ring * 9 + side)
        .applyMatrix4(f.matrix);
    let previous = point(58);
    for (let j = 55; j > 0; j -= 4) {
      const next = point(j);
      const power =
        0.29 + 0.16 * cos(j * 0.072) + 0.12 * sin(t * 15 + 0.18 * j);
      arcs.push(previous, next, 0.27, 1, 0.196, 0.061, power);
      previous = next;
    }
    const guard = point(0, 4);
    const tail = guard.clone().addScaledVector(direction, -46 * scale);
    mist.push(guard, tail, 8.17, 0.73, 0.076, 0.037, t * 1.89 + seed);
    for (const side of [-1, 1]) {
      const pin = point(0, side > 0 ? 8 : 0);
      const flight = tail
        .clone()
        .add(v(-direction.z * 2, side * 1.63, direction.x * 2));
      let a = pin;
      for (let j = 1; j <= 5; j++) {
        const u = j / 5;
        const b = pin.clone().lerp(flight, u);
        const wave = side * sin(3.142 * u) * sin(t * 6 + seed + u * 3);
        b.y += wave * 1.2;
        b.x += wave * direction.z;
        b.z -= wave * direction.x;
        arcs.push(a, b, 0.42, 1, 0.114, 0.044, (1 - u) * 0.59);
        a = b;
      }
    }
  }
  end() {
    if (this.mesh) {
      const m = this.mesh;
      m.visible = m.count > 0;
      if (m.visible) m.instanceMatrix.needsUpdate = true;
    }
  }
}
