// A floor field is a small mesh that follows the paving. No screen-space
// rect, outline stroke or dash pass. The low end of an attack burns dark
// over snow; premultiplied emission carries detail over basalt.
import * as T from "three";
import { K, TAU, clamp } from "./geometry.js";
import { fractures } from "./faults.js";
const { cos, sin, ceil, max, min, PI } = Math;
const vertex = `
varying vec2 floorPoint;
varying vec2 local;
void main(){
  local=uv;
  floorPoint=position.xz;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const fragment = `
varying vec2 floorPoint;
varying vec2 local;
uniform sampler2D fractures;
uniform vec4 dimensions;  // range, half width, inner radius, line/sector
uniform vec4 cut;         // sin, cos, start, full circle
uniform vec4 phase;       // charge progress, local time, aftershock, intensity
uniform vec4 mode;        // friendly, ice, distance scale, variant seed
uniform vec3 ember,fire,core;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float haze(float x,float radius){return exp2(-sq(x/radius));}
void main(){
  float R=dimensions.x;
  float fan=dimensions.w;
  float reach=mix(local.x,length(local),fan);
  float start=mix(local.x-cut.z,reach-dimensions.z,fan);
  if(fan>.5&&dimensions.z<.01) start+=40.;
  float side=dimensions.y-abs(local.y);
  if(fan>.5)side=cut.w>.5?9999.:(cut.x*local.x-cut.y*abs(local.y));
  float lip=min(min(R-reach,side),start);
  float width=mode.z;
  float aa=max(.45,fwidth(lip)*.81);
  if(lip< -18.*width-1.5)discard;
  float k=phase.x;
  float clock=phase.y;
  float strike=phase.z;
  float manualAim=mode.x;
  float frost=mode.y;
  float seed=mode.w;
  float radius=max(1.,R-dimensions.z);
  float distance01=(reach-dimensions.z)/radius;
  float lateral=local.y;
  if(fan>.5) lateral=atan(local.y,local.x+.001)*max(65.,min(360.,R*.75));
  float time=clock*mix(1.,.8,manualAim);
  vec2 p=floorPoint*.00373+seed*.1;
  vec4 stone=texture2D(fractures,p);
  vec2 warp=stone.rb-.5;
  vec4 rough=texture2D(fractures,p*2.96+warp*.096);
  vec2 forward=vec2(reach,lateral);
  vec2 uv=(forward+vec2(-time*129.,seed*111.))*vec2(.0023,.0098);
  vec4 plume=texture2D(fractures,uv+warp*.112);
  vec4 streak=texture2D(fractures,uv*vec2(1.78,2.68)+plume.rb*.13-vec2(time*.257,.01));
  float veins=sat(stone.g*(.66+rough.a*.73)+rough.g*(.16+.22*plume.g));
  float turbulent=plume.r*.52+streak.b*.31+rough.a*.17;
  float tuft=plume.b*.54+streak.r*.31+rough.b*.15;
  float warpEdge=(rough.b-.5)*4.8+(stone.a-.5)*1.93;
  // The fire loses fuel toward either side. Only a low contrast change in
  // soot is tied to the mathematical hit test. The high energy filaments
  // can die out or curl inwards instead of closing into a bright box.
  float tip=min(start,R-reach);
  float broad=width*(.65+.6*tuft);
  float emberLip=lip+(warpEdge*2.+(plume.b-.46)*12.)*width;
  float onFloor=mix(smoothstep(-aa,aa,lip),smoothstep(-6.*width-aa,8.*width+aa,emberLip),.68);
  float inside=smoothstep(-3.*width-aa,11.*width+aa,emberLip);
  float caps=fan>.5?1.:smoothstep(-5.*width,26.*width,tip+warpEdge);
  float taper=fan>.5?1.:smoothstep(-4.*width-aa,7.*width+aa,tip+warpEdge); 
  float surge=smoothstep(.46,1.,k);
  float awake=smoothstep(.0,.086,k+.038);
  float waveCentre=manualAim>.5 ? fract(time*.78+seed*.035) : k;
  float leading=(distance01-waveCentre)*radius;
  float pressure=(turbulent-.5)*32.+(rough.a-.5)*11.;
  if(fan<.5) pressure+=sq(local.y/max(2.,dimensions.y))*min(23.,.2*radius);
  else pressure+=sin(lateral*.034+time*5.)*5.1;
  float split=emberLip-3.8*width+width*3.8*(streak.a-.52);
  float scar=haze(split-1.2*width,1.28*width+aa);
  float fringe=haze(lip,9.*width+aa);
  float fireBed=haze(lip-6.*width,19.*width+aa);
  float tongues=smoothstep(.36,.81,tuft+.18*streak.g+.22*rough.g);
  float fireTongue=haze(split-10.*broad,7.*width+aa);
  float ragged=fireTongue*(.08+1.08*tongues)*(.42+.74*plume.r);
  float rim=((.08+.61*tongues+.15*veins)*scar+.076*fringe+.56*ragged)*(.09+.91*caps);
  float winds=sat((.77*streak.r+.24*plume.b-.21)*1.98);
  float windstreak=sq(winds)*(.35+.65*rough.r);
  // The high temperature portion marches in game time. A halo chases the
  // wave, but the readable change from charred to unburnt stone stays put.
  float passing=leading+pressure*width;
  float wave=haze(passing,10.2*width+aa)+.38*haze(passing+15.*width,25.*width+aa);
  float wake=(1.-smoothstep(-15.*width,4.*width,passing));
  float trail=haze(passing+16.*width,32.*width)*wake;
  if(manualAim>.5){
    wake=.48;
    wave*=smoothstep(.0,.13,waveCentre)*(1.-smoothstep(.85,1.,waveCentre));
    trail*=.37;
    surge=.48;
    awake=1.;
  }
  float sparks=smoothstep(.60,.84,turbulent+.18*plume.g);
  float stream=sq(smoothstep(.30,.91,tuft))*(.38+sparks);
  float cuts=smoothstep(.31,.68,stone.r+rough.g*.15);
  float fume=sat(.27+1.46*(tuft-.28));
  float coal=.23+.39*turbulent+.24*stone.r;
  float charge=.52+.31*k+.35*surge;
  float flecks=step(.66,rough.a)*smoothstep(.33,.9,plume.g);
  float spit=sq(sat(.08+(turbulent-.31)*1.65));
  float curl=fireBed*spit*caps;
  float hot=wave*(.24+.79*fume)+.41*trail*spit;
  float soot=mix(.39,.24,manualAim)+.14*stone.r;
  float spine=0.;
  if(fan<.5){
    float vein=local.y+dimensions.y*.54*(stone.b-.5)+width*(rough.r-.5)*6.;
    spine=haze(vein,1.05*width+aa)*(.32+veins)+.61*haze(vein,11.*width+aa);
    spine+=.45*haze(abs(vein)-dimensions.y*.55,16.*width+aa)*windstreak;
  }
  // Leave the cracks discontinuous and coiled. The larger planes below them
  // carry an unambiguous warning on a bright as well as a dark floor.
  float fault=veins*(.19+.50*wake+.37*trail+.38*surge)*(.24+cuts);
  float dash=stream*(.48+.72*wake)+spine*(.33+.64*tuft)+windstreak*(.36+.49*wake);
  float current=sat(.29+.38*wake+.29*surge+hot*.45);
  float grit=(.22*rough.a+.42*coal+.15*sat(stone.g*2.)+.21*plume.r);
  float rift=.132*onFloor+.12*fireBed*caps+.23*inside*(.43+.70*grit);
  float lift=inside*(.30*stream+.22*fault+.18*hot);
  vec3 base=ember*(rift+lift)*(.76+.35*current);
  vec3 light=fire*(inside*(fault*.71+dash*.46+hot*.59)+rim*.63+curl*.34);
  float white=inside*(.27*sparks*trail+.095*flecks+.18*veins*wave)+scar*sq(tongues)*.18*caps;
  white+=.29*wave*spit*inside;
  float alpha=(soot*(.62+.64*grit+.33*wake)*onFloor+.118*fringe+.082*fireBed);
  if(frost>.5){
    if(manualAim<.5){
      base*=.6+.34*fireBed;
      base+=vec3(.182,.014,.009)*(fireBed*caps+inside*veins*.38);
      alpha=alpha*1.26;
      light*=.82;
    }
    light+=fire*inside*sat(veins*1.5)*(.10+.21*wake);
    white+=.15*inside*hot*rough.g;
  }
  if(manualAim>.5){
    base*=.70;
    light*=.89;
    white*=.93;
    alpha*=.64;
  }
  if(strike>.0){
    float impact=haze((distance01-(1.18*strike))*radius+pressure,24.+.095*R);
    float fade=1.-smoothstep(.32,1.,strike);
    base*=.76;
    light=fire*inside*(.74*fault+.29*dash+1.13*impact*(.55+spit)+.33*fireBed);
    white=inside*(.21*fault+.26*spit+.41*impact)*fade;
    if(frost>.5){light*=.69;white*=.53;}
    alpha=onFloor*.54*(.65+.52*stone.r);
    charge=fade;
    awake=1.;
  }
  vec3 glow=(base+light*charge+core*white)*(.38+.62*taper);
  float strength=phase.w*awake*(1.-smoothstep(.44,1.,strike));
  float bleed=1.-smoothstep(9.*width+aa,17.*width+aa,-lip);
  gl_FragColor=vec4(glow*strength,min(.89,alpha*strength))*bleed;
}`;

// Coarse triangles only displace the decal. The signed distances in the
// fragment shader reproduce the combat boundary at every angle and zoom.
export class SpellSurface {
  constructor(scene) {
    const uniforms = {
      fractures: { value: fractures() },
      dimensions: { value: new T.Vector4() },
      cut: { value: new T.Vector4() },
      phase: { value: new T.Vector4() },
      mode: { value: new T.Vector4() },
      ember: { value: new T.Vector3() },
      fire: { value: new T.Vector3() },
      core: { value: new T.Vector3() },
    };
    this.u = uniforms;
    const m = new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
      depthWrite: false,
      transparent: true,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
    });
    m.forceSinglePass = true;
    const mesh = (this.mesh = new T.Mesh(new T.BufferGeometry(), m));
    mesh.visible = false;
    mesh.layers.set(1);
    mesh.renderOrder = -4;
    this.limit = 0;
    this.plate = null;
    scene.add(mesh);
  }
  // The material is compiled during area entry, not on the first charge.
  warm() {
    this.resize(4);
    this.mesh.visible = true;
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.frustumCulled = false;
  }
  resize(n) {
    if (n <= this.limit) return;
    this.limit = 2 ** ceil(Math.log2(max(128, n)));
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(this.limit * 3), 3).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    g.setAttribute(
      "uv",
      new T.BufferAttribute(new Float32Array(this.limit * 2), 2).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    g.setIndex(
      new T.BufferAttribute(new Uint16Array(this.limit * 6), 1).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }
  ground(s, floor) {
    const { x, y, r, a, width, arc, hole, back } = s;
    const prev = this.plate;
    if (
      prev &&
      this.floor === floor &&
      prev.x === x &&
      prev.y === y &&
      prev.r === r &&
      prev.a === a &&
      prev.width === width &&
      prev.arc === arc &&
      prev.hole === hole &&
      prev.back === back
    )
      return;
    this.plate = s;
    this.floor = floor;
    const apron = 19 * s.unit + 1;
    const fan = arc > 0;
    const start = fan ? max(0, hole - apron) : -back - apron;
    const end = r + apron;
    const span = fan
      ? min(TAU, arc + (2 * apron) / max(r * 0.35, 51))
      : 2 * (width + apron);
    const layers = clamp(ceil((end - start) / 39), 2, 48);
    const sides = fan
      ? clamp(ceil((end * span) / 39), 6, 144)
      : clamp(ceil(span / 38), 2, 12);
    this.resize((layers + 1) * (sides + 1));
    const g = this.mesh.geometry;
    const { position, uv } = g.attributes;
    let i = 0,
      q = 0;
    const dx = cos(a),
      dz = sin(a);
    const z0 = y / K;
    for (let v = 0; v <= sides; v++) {
      const u = span * (v / sides - 0.5);
      const ca = fan ? cos(u) : 1,
        sa = fan ? sin(u) : 0;
      for (let l = 0; l <= layers; l++) {
        const distance = start + ((end - start) * l) / layers;
        const A = distance * ca,
          B = fan ? distance * sa : u;
        const X = x + A * dx - B * dz,
          Z = z0 + A * dz + B * dx;
        const elev = floor.height(X, Z);
        position.setXYZ(i, X, elev + 3.35, Z);
        uv.setXY(i, A, B);
        if (v < sides && l < layers) {
          const k = i + layers + 1;

          g.index.array[q] = i;
          g.index.array[q + 1] = k;
          g.index.array[q + 2] = i + 1;
          g.index.array[q + 3] = i + 1;
          g.index.array[q + 4] = k;
          g.index.array[q + 5] = k + 1;
          q += 6;
        }
        i++;
      }
    }
    g.setDrawRange(0, q);
    for (const attr of [position, uv, g.index]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, attr === g.index ? q : i * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
  paint(s, floor) {
    this.mesh.visible = true;
    this.mesh.frustumCulled = false;
    this.ground(s, floor);
    const u = this.u;
    u.dimensions.value.set(s.r, s.width, s.hole, +(s.arc > 0));
    u.cut.value.set(
      sin(s.arc * 0.5),
      cos(s.arc * 0.5),
      -s.back,
      +(s.arc >= TAU - 0.0001),
    );
    u.phase.value.set(s.progress, s.t, s.strike, s.alpha);
    u.mode.value.set(+s.friendly, +s.frost, s.unit, s.seed);
    u.ember.value.fromArray(s.inks[0]);
    u.fire.value.fromArray(s.inks[1]);
    u.core.value.fromArray(s.inks[2]);
  }
}
