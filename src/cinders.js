// Turbulent fire and smoke are sampled in the shader. Each particle has
// its own centre, size and fuel, and is occluded by the actual scene.
import * as T from "three";
const limit = 264;
export class Cinders {
  constructor(scene) {
    const g = new T.InstancedBufferGeometry();
    const quad = new T.PlaneGeometry(1, 1);
    g.setIndex(quad.index);
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    for (const k of ["hearth", "fuel"])
      g.setAttribute(
        k,
        new T.InstancedBufferAttribute(new Float32Array(limit * 4), 4).setUsage(
          T.DynamicDrawUsage,
        ),
      );
    g.instanceCount = 0;
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 } },
      vertexShader: `
       attribute vec4 hearth,fuel;
       uniform float time;
       varying vec2 q;
       varying vec3 params;
       varying float now;
       void main(){
         vec3 view=(viewMatrix*vec4(hearth.xyz,1.)).xyz;
         q=vec2(uv.x*2.-1.,uv.y);
         params=fuel.yzw;
         now=time;
         float y=uv.y-.08;
         view.x+=position.x*hearth.w+y*y*fuel.z*fuel.x;
         view.y+=y*fuel.x;
         gl_Position=projectionMatrix*vec4(view,1.);
       }`,
      fragmentShader: `
       varying vec2 q;
       varying vec3 params;
       varying float now;
       float hash(vec2 p){
         vec3 f=fract(p.xyx*vec3(.1173,.1087,.10023));
         f+=dot(f,f.yzx+19.13);return fract(f.x*f.z+f.y*f.z);
       }
       float n(vec2 p){
         vec2 i=floor(p),f=fract(p);
         f=f*f*(3.-2.*f);
         return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
       }
       void main(){
         float offset=params.y*4.3+params.z;
         vec2 p=q*vec2(2.32,6.13)+vec2(offset,offset*.78-now*4.25);
         float flow=n(p+vec2(now*.41,0.))-.5;
         float billow=n(p*2.21-flow*1.9)+.47*n(p*4.74+flow*2.14-vec2(0.,now*4.7))+.23*n(p*9.91);
         float x=abs(q.x+flow*(.25+q.y*.94)+sin(now*3.5+offset)*q.y*.1);
         float v=q.y+.6*x;
         float heat=1.07-1.46*v+flow*.54+(billow-.64)*.69;
         float fall=(1.-smoothstep(.62,1.,q.y))*(1.-smoothstep(.62,1.,abs(q.x)))*smoothstep(.0,.128,q.y);
         float mask=smoothstep(-.09,.2,heat);
         float ember=clamp(heat,0.,1.);
         vec3 glowing=mix(vec3(.49,.044,.009),vec3(1.,.42,.071),smoothstep(.08,.53,ember));
         glowing=mix(glowing,vec3(1.1,.91,.52),smoothstep(.55,.98,ember));
         float smoke=smoothstep(.28,.93,billow)*.27*(1.-mask)*smoothstep(.1,.54,q.y);
         vec3 color=(glowing*mask*(.66+.29*ember)+vec3(.12,.049,.021)*smoke)*fall;
         float alpha=(.78*mask+smoke)*fall;
         gl_FragColor=vec4(color,alpha)*params.x;
       }`,
    });
    const mesh = (this.mesh = new T.Mesh(g, material));
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 2;
    this.g = g;
    scene.add(mesh);
  }
  begin(time) {
    this.g.instanceCount = 0;
    this.mesh.material.uniforms.time.value = time;
  }
  light(p, w, h, energy, lean, seed) {
    if (this.g.instanceCount >= limit || energy < 0.008) return;
    const k = this.g.instanceCount++;
    this.g.attributes.hearth.setXYZW(k, p.x, p.y, p.z, w);
    this.g.attributes.fuel.setXYZW(k, h, energy, lean, seed);
  }
  end() {
    const n = this.g.instanceCount;
    this.mesh.visible = n > 0;
    if (n)
      for (const attr of [this.g.attributes.hearth, this.g.attributes.fuel]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * 4);
        attr.needsUpdate = true;
      }
  }
}
