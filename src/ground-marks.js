// Thin inlays on the actual floor. The same depth test that hides a
// sword behind a wall hides the selection ring behind a boot or a step.
import * as T from "three";
const capacity = 34,
  segments = 64,
  points = 2 * (segments + 1);
const vertex = `
attribute vec4 dye;
varying vec4 tint;
varying vec2 ring;
void main(){
 tint=dye;
 ring=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const fragment = `
varying vec2 ring;
varying vec4 tint;
void main(){
 float s=ring.x;
 float d=abs(s);
 float w=max(.012,fwidth(s)*.72);
 float stroke=1.-smoothstep(.048-w,.048+w,d);
 float rim=1.-smoothstep(.021-w,.021+w,abs(s-.32));
 float theta=abs(fract(ring.y*8.+.5)-.5);
 float gem=1.-smoothstep(.17,.23,theta*5.+abs(s-.32));
 float arc=1.-smoothstep(.26,.29,theta);
 float glow=max(0.,1.-d);
 float metal=clamp(gem+.49*stroke+.23*arc*rim,0.,1.);
 vec3 ink=mix(tint.rgb,vec3(.99,.79,.48),tint.w*.45*metal);
 float alpha=.76*stroke+.125*glow*glow+tint.w*(.46*arc*rim+.91*gem);
 gl_FragColor=vec4(ink,min(.96,alpha));
}`;
const cs = Array.from({ length: segments + 1 }, (_, i) =>
  Math.cos((2 * Math.PI * i) / segments),
);
const sn = Array.from({ length: segments + 1 }, (_, i) =>
  Math.sin((2 * Math.PI * i) / segments),
);
export class GroundMarks {
  constructor(scene) {
    const g = (this.geometry = new T.BufferGeometry());
    const make = (k, n) =>
      g.setAttribute(
        k,
        new T.BufferAttribute(
          new Float32Array(capacity * points * n),
          n,
        ).setUsage(T.DynamicDrawUsage),
      );
    make("position", 3);
    make("dye", 4);
    make("uv", 2);
    const ids = [];
    for (let j = 0; j < capacity; j++) {
      const start = j * points;
      for (let i = 0; i <= segments; i++) {
        const k = start + 2 * i;
        g.attributes.uv.setXY(k, -1, i / segments);
        g.attributes.uv.setXY(k + 1, 1, i / segments);
        if (i !== segments) ids.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    g.setIndex(ids);
    const material = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    material.forceSinglePass = true;
    const mesh = (this.mesh = new T.Mesh(g, material));
    mesh.visible = false;
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.renderOrder = -3;
    scene.add(mesh);
  }
  update(b, models, floor) {
    const g = this.geometry,
      { position, dye } = g.attributes;
    let count = 0;
    for (const [actor, m] of models) {
      if (count >= capacity) break;
      const player = actor === b.p;
      if (
        !actor.hero &&
        !actor.elite &&
        !actor.ally &&
        actor !== b.attackTarget &&
        actor !== b.hover
      )
        continue;
      if (player ? b.dying : !(actor.hp > 0)) continue;
      const color = player
        ? parseInt(b.c.slice(1), 16)
        : actor === b.hover
          ? 0xffec9f
          : actor.ally
            ? 0xb873ff
            : 0xf34624;
      const red = (color >>> 16) / 255,
        green = ((color >>> 8) & 255) / 255,
        blue = (color & 255) / 255;
      const size = 36 * m.scale.x,
        u = m.position.x,
        v = m.position.z;
      for (let j = 0; j <= segments; j++) {
        const k = count * points + 2 * j;
        const x = cs[j] * size,
          z = sn[j] * size;
        const surface = floor.height(u + x, v + z);
        for (let side = 0; side <= 1; side++) {
          const r = side ? 1.37 : 0.63,
            a = u + x * r,
            c = v + z * r;
          const height = Math.max(floor.height(a, c), surface);
          position.setXYZ(k + side, a, height + 1.45, c);
          dye.setXYZW(k + side, red, green, blue, player ? 1 : 0);
        }
      }
      count++;
    }
    this.mesh.visible = count > 0;
    g.setDrawRange(0, count * segments * 6);
    if (!count) return;
    for (const attr of [position, dye]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * points * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
}
