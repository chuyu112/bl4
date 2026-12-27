import * as T from "three";
// One depth-tested batch under the boots and paws. The surface is tangent
// to the traced step. It follows the shoe across joints and fades on lift.
const count = 192;
export class ContactShadows {
  constructor(scene) {
    const flat = new T.PlaneGeometry(2, 2),
      g = new T.InstancedBufferGeometry();
    g.setIndex(flat.index);
    g.setAttribute("position", flat.attributes.position);
    for (const name of ["spot", "along", "across"])
      g.setAttribute(
        name,
        new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(
          T.DynamicDrawUsage,
        ),
      );
    g.instanceCount = 0;
    this.g = g;
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
       attribute vec4 spot,along,across;
       varying vec2 q;
       varying float energy;
       void main(){
         q=position.xy;
         energy=spot.w;
         vec3 p=spot.xyz+along.xyz*q.y+across.xyz*q.x;
         gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
       }`,
      fragmentShader: `varying vec2 q;
       varying float energy;
       void main(){
          float core=max(0.,1.-dot(q,q));
          gl_FragColor=vec4(.014,.008,.007,energy*core*core);
       }`,
    });
    mat.forceSinglePass = true;
    const mesh = (this.mesh = new T.Mesh(g, mat));
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.renderOrder = -4;
    mesh.visible = false;
    scene.add(mesh);
  }
  update(models) {
    const g = this.g,
      { spot, along, across } = g.attributes;
    let n = 0;
    for (const m of models.values()) {
      const stance = m.userData.pose.root.userData.stance;
      if (!stance) continue;
      const scale = m.scale.x,
        feet = m.geometry.userData.feet;
      const size = feet ? (feet.length === 8 ? 0.54 : 0.74) : 1;
      for (let j = 0; j < stance.count && n < count; j++) {
        const s = stance.samples[j];
        const radiusX = scale * size * 16.3,
          radiusZ = scale * size * 24;
        const front = feet ? 0 : scale * 4.5;
        const dx = s[3],
          dz = s[4],
          pitch = s[5],
          roll = s[6],
          height = s[7];
        spot.setXYZW(
          n,
          s[0] + dx * front,
          s[1] - pitch * front + 1.22,
          s[2] + dz * front,
          0.69 / (1 + 0.144 * height),
        );
        along.setXYZW(n, dx * radiusZ, -pitch * radiusZ, dz * radiusZ, 0);
        across.setXYZW(n, dz * radiusX, roll * radiusX, -dx * radiusX, 0);
        n++;
      }
    }
    this.mesh.visible = !!n;
    g.instanceCount = n;
    if (!n) return;
    spot.needsUpdate = along.needsUpdate = across.needsUpdate = true;
  }
}
