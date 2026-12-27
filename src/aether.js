// World-space channels. Only their transverse glow faces the camera.
// Each segment keeps the depth of its two endpoints, including at the caps.
import * as T from "three";
const vertex = `
attribute vec4 startPoint,endPoint,radiance;
varying vec2 point;
varying vec4 color;
varying float size,span;
void main(){
  vec3 a=(viewMatrix*vec4(startPoint.xyz,1.)).xyz;
  vec3 b=(viewMatrix*vec4(endPoint.xyz,1.)).xyz;
  span=max(length(b.xy-a.xy),.02);
  vec2 dir=span<.021?vec2(0.,1.):(b.xy-a.xy)/span;
  vec2 normal=vec2(-dir.y,dir.x);
  size=startPoint.w;
  color=radiance;
  #ifdef MIST
    span=max(span,size*.37);
    float margin=size*1.12;
  #else
    float margin=max(2.,size*11.);
  #endif
  point=vec2(mix(-margin,span+margin,uv.x),(2.*uv.y-1.)*margin);
  vec3 p=vec3(a.xy+point.x*dir+point.y*normal,mix(a.z,b.z,clamp(point.x/span,0.,1.)));
  gl_Position=projectionMatrix*vec4(p,1.);
}`;
const base = `
varying vec2 point;
varying vec4 color;
varying float size,span;
uniform float time;
float sq(float a){return a*a;}
`;
const spark =
  base +
  `
void main(){
  float x=point.x;
  float d=length(vec2(max(0.,max(-x,x-span)),point.y));
  float footprint=max(.085,fwidth(point.y)*.465);
  float inner=max(size,footprint);
  float core=exp2(-1.63*sq(d/inner))*min(1.,size/inner);
  float halo=exp2(-.17*sq(d/(size+.02)));
  float veil=exp2(-.032*sq(d/(size+.04)));
  vec3 light=mix(color.rgb,vec3(1.,.962,.9),.57)*core*1.9+color.rgb*(halo*.236+veil*.062);
  gl_FragColor=vec4(light*color.a,0.);
}`;
const mist =
  base +
  `
float hash(vec2 p){
 vec3 f=fract(p.xyx*vec3(.1173,.1087,.10023));f+=dot(f,f.yzx+19.13);
 return fract((f.x+f.y)*f.z);
}
float noise(vec2 u){
 vec2 i=floor(u),f=fract(u);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
 // The head condenses into a hot point while the wake shears into smoke.
 float t=point.x/span, y=point.y/size;
 vec2 p=point/size*vec2(1.21,3.43)+vec2(-time*5.13,color.a);
 float n=noise(p)-.5;
 float u=noise(p*2.52-vec2(time*1.34,n*2.1))-.5;
 float fine=noise(p*6.27+u*2.);
 vec2 q=vec2(point.x/size, y);
 float radial=length(q+vec2(.016,.11)*u);
 float head=exp2(-20.*sq(radial));
 float fade=(1.-smoothstep(.43,1.02,t))*(1.-smoothstep(.71,1.04,abs(y)));
 float mask=fade*smoothstep(-.94,.09,q.x);
 float width=max(.092,.173+.37*t);
 float wave1=y+(n*.68+.31*u+.22*sin(t*12.-time*5.1))*(.28+.97*t);
 float wave2=y-(n*.51+.23*u+.163*cos(t*16.-time*4.))*(.46+t);
 float wake=exp2(-sq(wave1/width)*1.74);
 float filament=exp2(-sq(wave2/width)*11.);
 float density=clamp(.58+n*.71+u*.97+fine*.46,0.,1.25);
 float smoke=mask*density*(wake*.51+.24);
 float glow=exp2(-2.69*sq(radial));
 vec3 rgb=color.rgb;
 float power=clamp(max(max(rgb.r,rgb.g),rgb.b)*1.22,0.,1.);
 vec3 hue=normalize(max(rgb*rgb,vec3(.006)));
 vec3 coal=mix(rgb,vec3(1.),.69);
 vec3 radiance=coal*head*1.38+hue*(glow*.36+mask*(.58*wake+.35*filament)*density)+
  rgb*.19*filament*mask+vec3(.1,.058,.124)*smoke;
 gl_FragColor=vec4(radiance,min(.87,head+.53*smoke))*power;
}`;
class Channels {
  constructor(scene, limit, wisp) {
    const quad = new T.PlaneGeometry(1, 1),
      g = (this.g = new T.InstancedBufferGeometry());
    g.setIndex(quad.index);
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    this.slots = ["startPoint", "endPoint", "radiance"].map((name) => {
      const attr = new T.InstancedBufferAttribute(
        new Float32Array(limit * 4),
        4,
      ).setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, attr);
      return attr;
    });
    const m = new T.ShaderMaterial({
      defines: wisp ? { MIST: 1 } : {},
      uniforms: { time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: vertex,
      fragmentShader: wisp ? mist : spark,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
    });
    const object = (this.mesh = new T.Mesh(g, m));
    object.layers.set(1);
    object.renderOrder = wisp ? 4 : 5;
    object.frustumCulled = false;
    object.visible = false;
    this.limit = limit;
    g.instanceCount = 0;
    scene.add(object);
  }
  begin(time) {
    this.g.instanceCount = 0;
    this.mesh.material.uniforms.time.value = time;
  }
  end() {
    const n = this.g.instanceCount;
    this.mesh.visible = n > 0;
    if (n)
      for (const a of this.slots) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 4);
        a.needsUpdate = true;
      }
  }
  push(a, b, width, r, g, c, k) {
    if (this.g.instanceCount >= this.limit) return;
    const i = this.g.instanceCount++;
    this.slots[0].setXYZW(i, a.x, a.y, a.z, width);
    this.slots[1].setXYZW(i, b.x, b.y, b.z, 0);
    this.slots[2].setXYZW(i, r, g, c, k);
  }
}
export class Aether {
  constructor(scene) {
    this.arcs = new Channels(scene, 4260, false);
    this.mist = new Channels(scene, 92, true);
  }
  begin(time) {
    this.arcs.begin(time);
    this.mist.begin(time);
  }
  end() {
    this.arcs.end();
    this.mist.end();
  }
}
