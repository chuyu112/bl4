// A single instanced draw for erupting ice, hail and small splinters.
// Each crystal has an asymmetric prism, chipped end and a buried base.
import * as T from "three";
const { sin, cos, PI, max, min } = Math;
const up = new T.Vector3(0, 1, 0);
const unit = new T.Quaternion(),
  rotor = new T.Quaternion();
const axis = new T.Vector3(),
  scale = new T.Vector3(),
  matrix = new T.Matrix4();
const color = new T.Color(),
  maxShards = 560;
function mineral() {
  const p = [],
    edge = [];
  function point(i, station) {
    const a = (i * 2 * PI) / 6;
    const r = [0.87, 1.04, 0.73, 0.94, 0.8, 1.09][i] * [0.77, 1, 0.73][station];
    return [
      cos(a) * r + (station - 1) * 0.067,
      [-0.076, 0.164, 0.68][station] +
        (station === 2 ? 0.13 : 0.025) * sin(i * 8.14),
      sin(a) * r * 0.77,
    ];
  }
  function tri(a, b, c, u, v, w) {
    p.push(...a, ...b, ...c);
    edge.push(...u, ...v, ...w);
  }
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    for (let s = 0; s < 2; s++) {
      const a = point(i, s),
        b = point(i, s + 1),
        c = point(j, s + 1),
        d = point(j, s);
      tri(a, b, c, [0, 0], [0, 1], [1, 1]);
      tri(a, c, d, [0, 0], [1, 1], [1, 0]);
    }
    tri(point(i, 2), [0.26, 1, -0.11], point(j, 2), [0, 0], [0.5, 1], [1, 0]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(edge, 2));
  g.computeVertexNormals();
  return g;
}
export class IceField {
  constructor(scene) {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { eye: { value: new T.Vector3() } },
      vertexShader: `
      varying vec3 loc,normalW,tint,viewRay;
      varying vec2 side;
      varying float seed;
      void main(){
        mat4 xform=modelMatrix*instanceMatrix;
        mat3 rot=mat3(xform);
        vec3 n=rot*(normal/vec3(dot(rot[0],rot[0]),dot(rot[1],rot[1]),dot(rot[2],rot[2])));
        vec4 world=xform*vec4(position,1.);
        loc=position;
        normalW=normalize(n);
        side=uv;
        tint=instanceColor;
        seed=fract(xform[3].x*.0371+xform[3].z*.0097);
        viewRay=normalize(cameraPosition-world.xyz);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
      fragmentShader: `
      varying vec3 loc,normalW,tint,viewRay;
      varying vec2 side;
      varying float seed;
      float hash(vec2 q){vec3 p=fract(q.xyx*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 N=normalize(normalW);
        float rim=pow(1.-clamp(dot(N,viewRay),0.,1.),2.3);
        vec3 R=reflect(-viewRay,N);
        float L=clamp(.54+.45*dot(N,normalize(vec3(-.5,.83,.24))),.02,1.);
        vec2 p=vec2(loc.x*.83+loc.z*1.24+loc.y*1.3,loc.y*5.-loc.z*.38)+seed*18.;
        float cloud=noise(p*2.)*.63+noise(p*6.)*.29+noise(p*26.)*.08;
        float a=abs(.5-noise(p*2.3+cloud*.38));
        float crack=(1.-smoothstep(.0,.024,a))*(.15+.85*noise(p*.83));
        float fiber=pow(noise(p*vec2(23.,.96)),3.);
        float bevel=1.-smoothstep(.003,.039,min(side.x,1.-side.x));
        float star=pow(max(0.,dot(R,normalize(vec3(.51,.73,.43)))),19.);
        float top=smoothstep(.16,.99,loc.y);
        vec3 dark=vec3(.036,.12,.186)+tint*.18;
        vec3 frost=tint*.76+vec3(.22,.27,.32);
        vec3 c=mix(dark,frost,L*L*.64+.17*top+.25*(cloud-.38));
        c+=tint*(.42*rim+.22*bevel+.42*fiber)+vec3(.84,.96,1.)*(star+.41*crack+.14*top);
        float mist=smoothstep(.2,.83,cloud);
        gl_FragColor=vec4(c,clamp(.62+.19*mist+.18*rim-.15*top,.27,.95));
      }`,
    });
    const mesh = (this.mesh = new T.InstancedMesh(mineral(), m, maxShards));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.layers.set(1);
    mesh.count = 0;
    mesh.visible = false;
    mesh.setColorAt(0, new T.Color(1, 1, 1));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
  }
  begin() {
    this.mesh.count = 0;
  }
  crystal(a, b, w, energy, phase) {
    const mesh = this.mesh;
    if (mesh.count >= maxShards || w < 0.1) return;
    axis.subVectors(b, a);
    let length = axis.length();
    if (length < 0.2) return;
    unit.setFromUnitVectors(up, axis.normalize());
    rotor.setFromAxisAngle(up, phase);
    unit.multiply(rotor);
    scale.set(w, length, w);
    matrix.compose(a, unit, scale);
    mesh.setMatrixAt(mesh.count, matrix);
    const k = min(1.14, max(0.15, energy));
    color.setRGB(0.26 * k, 0.72 * k, 0.956 * k);
    mesh.setColorAt(mesh.count++, color);
  }
  end() {
    const mesh = this.mesh;
    mesh.visible = !!mesh.count;
    if (mesh.visible)
      for (const buf of [mesh.instanceMatrix, mesh.instanceColor]) {
        buf.clearUpdateRanges();
        buf.addUpdateRange(0, mesh.count * buf.itemSize);
        buf.needsUpdate = true;
      }
  }
}
