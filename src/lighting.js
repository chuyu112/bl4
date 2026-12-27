import { deposits } from "./weathering.js";
import { propMap } from "./relics.js";
import { patina } from "./patina.js";
import * as T from "three";
import { v } from "./mesh.js";
// Surface IDs are stored with vertex colour. Three repeating high-density albedos,
// per-pixel chisel relief and vertex patina replace a single stretched map painting.
// All rigs are bound at the origin. Each joint matrix already maps the bind
// pose into world space. Keep the small palettes in uniforms for both passes
// and evaluate a weighted transform once per vertex.
// Flags and vegetation share the exact same vertex displacement in
// their shadow, coverage and colour passes. Pins stay attached to poles.
const deform = `
#ifdef USE_INSTANCING
uniform float clock;
vec3 gust(vec3 world,vec2 uv,float surface){
  bool cloth=abs(surface-2.)<.25;
  if(!cloth&&abs(surface-19.)>.25)return world;
  float anchor=cloth?1.-uv.y:uv.y;
  float u=world.x*.0071+world.z*.0063;
  float ripple=sin(clock*2.7+u+world.y*.029)+.5*sin(1.41*u+clock*4.1+uv.x*4.3);
  float wave=anchor*anchor*(cloth?12.:3.04)*ripple;
  world.x+=wave;world.z+=wave*.49;
  world.y-=abs(wave)*.21;
  return world;
}
#endif
#ifdef USE_SKINNING
 uniform mat4 pose[36];
 mat4 skinWorld(){
  ivec4 ids=ivec4(skinIndex);
  mat4 b=pose[ids.x]*skinWeight.x;
  if(skinWeight.y>0.)b+=pose[ids.y]*skinWeight.y;
  if(skinWeight.z>0.)b+=pose[ids.z]*skinWeight.z;
  if(skinWeight.w>0.)b+=pose[ids.w]*skinWeight.w;
  return b;
 }
#endif
`;
const depthVertex =
  deform +
  `
#ifdef USE_INSTANCING
attribute vec4 ink;
#endif
void main(){
 #ifdef USE_SKINNING
   vec4 world=skinWorld()*vec4(position,1.);
 #else
   vec4 q=vec4(position,1.);
   #ifdef USE_INSTANCING
    q=instanceMatrix*q;
    q.xyz=gust(q.xyz,uv,ink.w);
   #endif
   vec4 world=modelMatrix*q;
 #endif
 gl_Position=projectionMatrix*viewMatrix*world;
}`;
const vertex =
  deform +
  `
attribute vec4 ink;
invariant gl_Position;
varying vec4 paint;
varying vec3 n,p;
varying vec2 tex;varying vec3 localPt;
varying vec3 lightCoord;
uniform mat4 sunVP;uniform sampler2D facade,tracery;
#ifdef REMOTE_LIGHTS
uniform vec4 lamps[5];
uniform mediump vec3 flame[5],eye;
varying mediump vec3 diffuseBounce;
varying mediump vec4 incident;
#endif
void main(){
  #ifdef USE_SKINNING
    mat4 skin=skinWorld();
    vec4 wp=skin*vec4(position,1.);
    n=mat3(skin)*normal;
  #else
  vec3 transformed = position;
  vec3 objectNormal = normal;

  if(ink.w>13.5&&ink.w<14.5){
    float depth=textureLod(facade,uv,2.).g;
    transformed+=objectNormal*depth*9.;
  }
  #ifdef USE_INSTANCING
  transformed=(instanceMatrix*vec4(transformed,1.)).xyz;
  transformed=gust(transformed,uv,ink.w);
  objectNormal=mat3(instanceMatrix)*objectNormal;
  #endif
  vec4 wp=modelMatrix*vec4(transformed,1.);
  n=mat3(modelMatrix)*objectNormal;
  #endif
  p=wp.xyz;
  paint=ink;
  #ifdef USE_SKINNING
  if(ink.w>18.5)paint.g=1.-smoothstep(.14,.78,abs(normal.z));
  #endif
  tex=uv;localPt=position;
  #ifdef USE_INSTANCING
    if(abs(ink.w-18.)<.25){
      vec2 at=instanceMatrix[3].xz;
      float col=mod(floor(at.x*.006)+floor(at.y*.013),3.);
      tex.x=fract(tex.x+col/3.);
    }
  #endif
  lightCoord=(sunVP*wp).xyz*.5+.5;
  #ifdef REMOTE_LIGHTS
  // Keep the moving light on the weapon and the nearest spell or fire
  // per fragment. Interpolate the three secondary sources on masonry.
  mediump vec3 normalV=normalize(n);
  if(dot(normalV,eye)<0.)normalV=-normalV;
  diffuseBounce=vec3(0.);
  incident=vec4(0.);
  for(int i=2;i<5;i++){
   vec3 delta=lamps[i].xyz-p;
   float d2=dot(delta,delta);
   mediump vec3 L=delta*inversesqrt(max(.01,d2));
   mediump vec3 energy=flame[i]*(lamps[i].w/(2900.+d2));
   mediump float cost=dot(normalV,L);
   mediump float power=dot(energy,vec3(.34,.52,.14));
   diffuseBounce+=max(.0,.91*cost+.08)*energy;
   incident+=vec4(L,cost)*power*smoothstep(-.19,.17,cost);

  }
  #endif
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
// A cheap coverage pass keeps the line of sight open. It shares the same
// vertex displacements with the colour pass. The latter can use early
// depth tests, including on tile-based GPUs, since it never discards.
const coverage = `
varying vec3 p;
uniform vec3 focus,center,eye;
void main(){
 // Keep a clear line of sight on both sides of a rotating camera.

 {
   float along=dot(p-focus,eye);
   vec3 delta=p-focus-eye*along;
   float gap=length(delta);
   float edgeD=smoothstep(105.,212.,gap);
   float fade=smoothstep(52.,135.,along)*(1.-edgeD);
   float wall=dot(p-center,normalize(vec3(eye.x,0.,eye.z)));
   fade=max(fade,smoothstep(160.,540.,wall)*smoothstep(29.,160.,p.y)*.83);
   if(fade>0. && fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.5698403)))<fade)discard;
 }


 gl_FragColor=vec4(0.);
}`;
const fragment = `
uniform sampler2D rock,ornament,paving,ruins,detritus,blacksteel,facade,tracery,rosette,lancets;
uniform mediump vec3 climate;
#ifdef PAVEMENT
uniform sampler2D weatherMap;
uniform float weatherScale;
#endif
uniform highp sampler2DShadow shade;
uniform mediump vec3 key,eye,haze,sun,sky,ember;uniform vec3 focus,center;
#ifdef REMOTE_LIGHTS
varying mediump vec3 diffuseBounce;
varying mediump vec4 incident;
#endif
uniform vec4 lamps[5];
uniform mediump vec3 flame[5];
uniform float flash,shimmer,fogDensity,clock,distant;
varying vec4 paint;
varying vec3 n,p,lightCoord;
varying vec2 tex;varying vec3 localPt;

float shadowAt(vec3 q,vec3 N){
 if(min(q.x,q.y)<.002||max(q.x,q.y)>.998)return 1.;
 float bias = .00022 + (1.-abs(dot(N,key)))*.00046;
 return texture(shade,vec3(q.xy,q.z-bias));
}
vec3 relief(vec3 N,vec3 xyz,float h){
 vec3 tx=dFdx(xyz),ty=dFdy(xyz);
 vec3 v=cross(ty,N),w=cross(N,tx);
 float d=dot(tx,v);
 return normalize(max(abs(d),.00001)*N-sign(d)*(dFdx(h)*v+dFdy(h)*w));
}
void main(){
 vec3 N=normalize(n);
 if(dot(N,eye)<0.) N=-N;
 float a=paint.w;
 mediump vec3 base=paint.rgb;
 mediump float metal=0.,hot=0.;float detail=0.;
 vec2 axis=abs(N.y)>.64?p.xz:(abs(N.z)>abs(N.x)?p.xy:p.zy);
 vec2 scaleUV=axis/340.;
 float noise=texture2D(rock,scaleUV).r;
 mediump float damp=0.;const mediump float grain=.5;
 if(a<.5){ base*=.8+noise*.44; }
 else if(a<1.5){ metal=.92;base*=(.47+grain*.97)*(.7+noise*.61);detail=.097*grain; }
 else if(a<2.5){float cloth=texture2D(ornament,tex*vec2(1.2,.72)).r; base*=(.53+.78*cloth)*(.4+1.19*noise);detail=cloth*.085+noise*.19;metal=.02;}
 else if(a<3.5){float t=texture2D(rock,tex*.52).r;base*=.5+t;detail=t*.68;}
 else if(a<4.5){float t=texture2D(ornament,tex*vec2(1.3,.5)).r;metal=.98;base*=(.38+grain*1.27)*(.42+t*.9);detail=t*.07+grain*.096;}
 else if(a<5.5){hot=1.;}
 else if(a<6.5){
  vec2 uv=p.xz*.00117;
  float stain=texture2D(rock,uv*.51).r;
  vec3 stone=texture2D(ruins,uv+vec2(stain-.45)*.013).rgb;
  vec3 mud=texture2D(detritus,vec2(-uv.y,uv.x)*1.35).rgb;
  float broken=smoothstep(.41,.65,stain+noise*.21);
  vec3 soil=mix(stone,mud,broken);
  damp=smoothstep(.53,.79,stain+.16*noise-soil.g*.22);
  base*=soil*1.84*(1.23-.49*stain-.21*damp)*vec3(.90,.96,1.03);
  detail=(soil.g*2.6+noise*.52)*(1.-.83*damp);
  metal=.10+damp*.46;
 }
 else if(a<7.5){
  base*=.26+noise*1.35;detail=noise*9.5;metal=.04;
 }
 else if(a<8.5){
  float mortar=texture2D(paving,scaleUV*1.07).r;
  float wear=texture2D(ruins,scaleUV*.63).g;
  base*=(.25+mortar*1.66)*(.3+wear*1.55)*(.63+noise*.67);
  detail=mortar*6.1+wear*2.7;
 }
 else if(a<9.5){
  float t=texture2D(ornament,vec2(tex.x,1.-tex.y)).r;
  base*=.34+t*1.17;detail=t*3.;metal=.54;
 }
 else if(a<10.5){
  vec2 q=p.xz*.002+clock*vec2(.009,.011);
  float r=texture2D(rock,q+noise*.04).r;
  float f=1.-smoothstep(.21,.49,r*.73+noise*.27);
  base=mix(vec3(.28,.028,.006),vec3(1.3,.18,.015),sqrt(f));
  base+=vec3(.8,.75,.21)*f*f;hot=1.;
 }
 else if(a<11.5){
  float r=texture2D(rock,axis/490.+noise*.02).r;
  float debris=texture2D(detritus,axis/880.).g;
  base*=.22+r*.9+debris*.44;base+=vec3(.13,.155,.17)*smoothstep(.32,.59,r);
  detail=r*3.2+debris*2.;metal=.29;
 }
 else if(a<12.5){base*=.35+noise*1.28;detail=noise*3.;metal=.55;}
 else if(a>18.5){base*=vec3(.62,.68,.47)+noise*.73;detail=noise*.22;metal=.061;}
 else if(a>17.5){
  vec3 glass=texture2D(lancets,tex).rgb;
  base=mix(glass*vec3(1.07,1.,.91),glass.bgr,climate.x*.57);
  base*=vec3(.86)+paint.rgb*.45;
  base+=paint.rgb*.083*glass.g;
  base*=.91+.125*noise+.034*cos(clock*2.1+p.y*.041);
  hot=.91;detail=glass.g*1.2;
 }
 else if(a>16.5){
  vec3 tile=texture2D(rosette,tex).rgb;
  mediump float grout=smoothstep(.12,.27,tile.g);
  mediump float gild=smoothstep(.37,.73,tile.r);
  base*=tile*1.61*(.665+noise*.57);
  base=mix(base,paint.rgb*(.48+.6*noise),.158);
  metal=.18+.34*gild;
  damp=.13+.4*noise;
  detail=.87*grout+.69*noise+1.33*tile.g;
 }
 else if(a>15.5){
  float chip=texture2D(blacksteel,axis/288.).g;
  vec3 stone=texture2D(ruins,axis/475.).rgb;
  base*=(.44+stone*1.15)*(.52+noise*.86)*(.79+.48*chip);
  vec2 rim=abs(tex-.5);
  float border=smoothstep(.396,.5,max(rim.x,rim.y));
  float corner=clamp(1.58*(.63-chip)+.42*noise,0.,1.);
  base*=1.03-border*.33+rim.x*.1;
  base+=vec3(.12,.107,.096)*border*corner;
  detail=stone.g*1.36+noise*1.49+chip*.72-border*corner*1.1;metal=.16;
  damp=smoothstep(.31,.68,noise)*.63;
 }
 else if(a>13.5){
   vec3 carving=a<14.5?texture2D(facade,tex).rgb:texture2D(tracery,tex).rgb;
   base*=carving*2.55;detail=carving.g*(a<14.5?1.78:1.05);metal=.07;
 }
 else { vec3 mud=texture2D(detritus,axis/744.).rgb;
  base*=mud*2.82*(.71+noise*.64);detail=mud.g*3.9+noise*.48;metal=.17; }
${deposits}
 mediump vec3 norm=relief(N,p,detail);
 mediump float sh=shadowAt(lightCoord,norm);
 mediump float diffuse=max(0., dot(norm,key));
 mediump float facing=clamp(dot(norm,eye),0.,1.);
 mediump float edge=1.-facing;edge=edge*edge*edge;
 mediump float spec=pow(max(0.,dot(normalize(key+eye),norm)),mix(14.,49.,metal));
 mediump vec3 r=reflect(-eye,norm);
 mediump vec3 light=sky*(.29+.19*norm.y)+sun*sh*(.65*diffuse+.046);
 light+=vec3(.04,.05,.065)*max(0.,norm.y); 
 mediump vec3 shine=sun*sh*spec*(.07+metal*.83);
 mediump float cool=max(0.,dot(norm,normalize(vec3(.2,.55,-1.))));
 shine+=(sky*1.5+.15)*cool*cool*cool*edge*(.46+metal*.64);
 mediump float k=max(0.,1.-abs(r.y-.28));k*=k;mediump float strip=k*k;strip*=strip*strip*k;

 shine+=(vec3(.37,.44,.55)*strip+vec3(.12,.11,.09)*smoothstep(.15,.94,r.y))*metal;
 #ifdef REMOTE_LIGHTS
 mediump float primary=clamp(dot(norm,incident.xyz)-incident.w,-.55,.55);
 light+=max(vec3(0.),diffuseBounce+primary*vec3(.89,.64,.41));
 const int count=2;
 #else
 const int count=5;
 #endif
 for(int i=0;i<count;i++){
  mediump vec3 delta=(lamps[i].xyz-p)*.03125;
  mediump float d2=dot(delta,delta);
  mediump float l=(lamps[i].w/1024.)/(2.83203125+d2);
  mediump vec3 L=delta*inversesqrt(max(d2,.0001));
  mediump float glint=clamp(dot(norm,normalize(L+eye)),0.,1.);
  light+=max(dot(L,norm)*.91+.08,0.)*flame[i]*l;
  mediump float cube=glint*glint*glint;
  mediump float sixth=cube*cube;
  mediump float power=sixth*sixth;
  shine+=metal*flame[i]*l*.44*power*power;
 }
 light+=ember*(1.-smoothstep(-95.,100.,p.y))*(.5-.5*norm.y);
#ifdef PAVEMENT
 if(damp>.49){
   mediump float wet=smoothstep(.49,.95,damp);
   mediump float smoothPool=pow(clamp(dot(normalize(vec3(-.33,.86,-.35)),r),0.,1.),9.);
   shine+=wet*(.043+.37*smoothPool)*sky;
 }
#endif
 mediump vec3 col=base*light+shine*(.39+damp*.35);
 col=max(vec3(0.),(col-.032)*1.055);
 col=col/(1.+max(col-.62,vec3(0.))*.76);
 col=mix(col,base*(1.03+.13*sin(clock*5.))+.049,hot);
#ifdef PAVEMENT
 // The projected footprint of the body falls farther behind the boots
 // in an oblique view. Reduce busy specular detail on this patch alone.
 vec3 under=p-focus;
 under-=eye*dot(under,eye);
 under.y*=.78;
 float coverage=1.-smoothstep(.04,1.,dot(under,under)*.000038);
 float reflected=dot(col,vec3(.2126,.7152,.0722));
 col*=1.-coverage*(.174+.19*smoothstep(.09,.68,reflected));
#endif

 float len=length(p.xz-center.xz);
  float smoke=texture2D(rock,p.xz*.00046+clock*vec2(.009,-.006)).r;
 float fog=smoothstep(612.,1960.,len)*fogDensity;
 fog+=smoothstep(.34,.68,smoke)*smoothstep(170.,850.,len)*.18;

 fog+=smoothstep(71.,411.,-p.y)*(a>9.5&&a<10.5?.29:.82)*fogDensity;
 col=mix(col,haze,clamp(fog,0.,.96));
 if(distant>.5)col=col*.32+vec3(.038,.028,.039);
 mediump float grey=dot(col,vec3(.23,.65,.12));
 col=mix(vec3(grey),col,.81+.15*hot);
 col=col*(1.061-.059*grey)+vec3(.011,.017,.023)*(1.-grey);
 gl_FragColor=vec4(col,1.);
}`;
// Tiny, rough nonmetallic surfaces. A shorter shader keeps the same shadow,
// lamp attenuation and weathering at battlefield scale. Zooming in switches
// back to the full relief material.
const fragments = fragment.slice(0, fragment.indexOf("void main()"));
const debris =
  fragments +
  `
void main(){
 vec3 n0=normalize(n);
 if(dot(n0,eye)<0.)n0=-n0;
 vec2 plane=abs(n0.y)>.64?p.xz:(abs(n0.z)>abs(n0.x)?p.xy:p.zy);
 float grain=texture2D(rock,plane/340.).r;
 float height=grain*step(.5,paint.w)*9.1;
 mediump vec3 N=relief(n0,p,height);
 mediump float sh=shadowAt(lightCoord,N);
 mediump vec3 light=sky*(.29+.19*N.y)+sun*sh*(.65*max(0.,dot(N,key))+.046);
 light+=vec3(.04,.05,.065)*max(0.,N.y);
 light+=max(vec3(0.),diffuseBounce+(dot(N,incident.xyz)-incident.w)*vec3(.89,.64,.41));
 for(int i=0;i<2;i++){
  mediump vec3 delta=(lamps[i].xyz-p)*.03125;
  mediump float d2=dot(delta,delta);
  mediump float power=(lamps[i].w/1024.)/(2.83203125+d2);
  light+=max(dot(delta,N)*inversesqrt(max(.0001,d2))*.91+.08,0.)*flame[i]*power;
 }
 light+=ember*(1.-smoothstep(-95.,100.,p.y))*(.5-.5*N.y);
 mediump float tint=mix(.8+grain*.44,.26+grain*1.35,step(.5,paint.w));
 mediump vec3 base=paint.rgb*tint;
 if(abs(paint.w-11.)<.25)base+=vec3(.13,.155,.17)*smoothstep(.32,.59,grain);
 mediump vec3 col=max(vec3(0.),(base*light-.032)*1.055);
 col=col/(1.+max(col-.62,vec3(0.))*.76);
 float len=length(p.xz-center.xz);
 mediump float fog=smoothstep(612.,1960.,len)*fogDensity+.09*smoothstep(170.,850.,len);
 col=mix(col,haze,clamp(fog,0.,.96));
 mediump float grey=dot(col,vec3(.23,.65,.12));
 col=mix(vec3(grey),col,.81);
 gl_FragColor=vec4(col*(1.061-.059*grey)+vec3(.011,.017,.023)*(1.-grey),1.);
}`;
const vec = (c) => v((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
const skies = [
  // void,fog,sky,sun,underlight
  [0x12101a, 0x343739, 0x87a6b9, 0xd9e1ed, 0x69381f],
  [0x162748, 0x608098, 0x9fb6cd, 0xdfeaff, 0x396282],
  [0x0b151a, 0x384c48, 0x8aa9ae, 0xe3dfc9, 0x376d59],
  [0x3e2628, 0x6b5851, 0xb2a6ad, 0xf1dec1, 0x804329],
  [0x210910, 0x812617, 0xa18ba1, 0xffd49c, 0xff3b0c],
];
export class Lighting {
  constructor(gl) {
    this.gl = gl;
    this.sunCam = new T.OrthographicCamera(-1170, 1170, 1170, -1170, 10, 5200);
    const size = 2048;
    this.rt = new T.WebGLRenderTarget(size, size, {
      format: T.RedFormat,
      depthTexture: new T.DepthTexture(size, size, T.UnsignedShortType),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    this.rt.depthTexture.compareFunction = T.LessEqualCompare;
    this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter =
      T.LinearFilter;
    this.depth = new T.ShaderMaterial({
      uniforms: {
        clock: { value: 0 },
        pose: { value: new Float32Array(36 * 16) },
      },
      vertexShader: depthVertex,
      fragmentShader: "void main(){gl_FragColor=vec4(0.);}",
      side: T.DoubleSide,
    });
    this.depth.colorWrite = false;
    this.u = {
      sunVP: new T.Matrix4(),
      shade: this.rt.depthTexture,
      key: v(-0.72, 1.07, -0.39).normalize(),
      eye: v(),
      climate: v(),
      focus: v(),
      center: v(),
      lamps: Array.from({ length: 5 }, () => new T.Vector4(0, 0, 0, 0)),
      flame: Array.from({ length: 5 }, () => v()),
      clock: 0,
      sun: v(),
      sky: v(),
      ember: v(),
      haze: v(),
      fogDensity: 1,
      flash: 0,
      shimmer: 0,

      distant: 0,
    };
    this.mats = new Map();
  }
  init(art) {
    if (this.u.paving) return;
    this.art = art;
    this.props = new Map();
    const enamel = (this.u.enamel = new T.Texture(art.insignia));
    enamel.flipY = false;
    enamel.anisotropy = 4;
    enamel.needsUpdate = true;
    for (let k of [
      "paving",
      "shale",
      "damask",
      "ruins",
      "detritus",
      "blacksteel",
      "facade",
      "tracery",
      "rosette",
      "lancets",
    ]) {
      const tex = new T.Texture(art[k]);
      tex.needsUpdate = true;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 1;
      this.u[k === "shale" ? "rock" : k === "damask" ? "ornament" : k] = tex;
    }
  }
  material(name) {
    if (this.mats.has(name)) return this.mats.get(name);
    const hero = name.startsWith("hero");
    const m = new T.ShaderMaterial({
      defines: [
        "building",
        "masonry",
        "floor",
        "props",
        "debris",
        "dais",
      ].includes(name)
        ? name === "floor"
          ? { REMOTE_LIGHTS: 1, PAVEMENT: 1 }
          : { REMOTE_LIGHTS: 1 }
        : {},
      depthFunc: name === "building" ? T.EqualDepth : T.LessEqualDepth,
      colorWrite: name !== "coverage",
      uniforms: Object.fromEntries(
        Object.entries(this.u).map(([k, a]) => [k, { value: a }]),
      ),
      vertexShader: vertex,
      fragmentShader:
        name === "coverage"
          ? coverage
          : name === "debris"
            ? debris
            : hero
              ? fragments + patina
              : fragment,
      side: T.DoubleSide,
    });
    if (hero) {
      m.uniforms.selectionLight = { value: 1 };
      m.uniforms.pose = { value: new Float32Array(36 * 16) };
      const index = +name.slice(4);
      if (index === 8 || index === 9 || index === 18) {
        const key = (index === 18 ? 8 : index) + "-wing";
        if (this.art[key]) {
          if (!this.props.has(key)) {
            const tex = new T.Texture(this.art[key]);
            tex.flipY = false;
            tex.anisotropy = 4;
            tex.needsUpdate = true;
            this.props.set(key, tex);
          }
          m.uniforms.plumage = { value: this.props.get(key) };
        }
      }
      const key = propMap(index);
      if (key !== "insignia") {
        if (!this.props.has(key)) {
          const prop = new T.Texture(this.art[key]);
          prop.flipY = false;
          prop.anisotropy = 4;
          prop.needsUpdate = true;
          this.props.set(key, prop);
        }
        m.uniforms.enamel = { value: this.props.get(key) };
      }
      const image = this.art["costume" + name.slice(4)];
      if (!image) throw Error("Texture missing for " + name);
      const map = new T.Texture(image);
      map.flipY = false;
      map.anisotropy = 4;
      map.needsUpdate = true;
      m.uniforms.costume = { value: map };
      m.uniforms.gallery = { value: 0 };
    }
    m.uniforms.distant.value = name === "distant" ? 1 : 0;

    this.mats.set(name, m);
    return m;
  }
  setChapter(l, studio = false) {
    let [dark, fog, sky, sun, under] = skies[l];
    this.gl.setClearColor(studio ? 0x0c090a : dark);
    this.u.climate.set(
      +(l === 1),
      [0.88, 0.58, 0.96, 0.47, 0.26][l],
      +(l === 4),
    );
    this.u.haze.copy(vec(fog));
    this.u.sky.copy(vec(sky));
    this.u.sun.copy(vec(sun));
    this.u.ember.copy(vec(under));
    this.u.key.set(-0.72, 1.07, studio ? 0.68 : -0.39).normalize();
  }
  render(scene, camera, center, focus, lights, t, range, studio = false) {
    const { gl, sunCam: cam, u } = this;
    u.focus.copy(focus);
    u.center.copy(center);
    u.eye.copy(camera.position).sub(center).normalize();
    const half = studio
      ? Math.max(216, range * 0.42)
      : Math.ceil((range * 0.72 + 210) / 100) * 100;
    cam.left = cam.bottom = -half;
    cam.top = cam.right = half;
    cam.updateProjectionMatrix();
    cam.position.copy(u.key).multiplyScalar(2430);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    const pixel = (half * 2) / this.rt.width;
    let origin = center.clone().applyMatrix4(cam.matrixWorldInverse);
    origin.x = Math.round(origin.x / pixel) * pixel;
    origin.y = Math.round(origin.y / pixel) * pixel;
    cam.position.add(origin.applyMatrix4(cam.matrixWorld));
    cam.updateMatrixWorld();
    u.sunVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (let i = 0; i < 5; i++) {
      let a = lights[i];
      if (!a) {
        u.lamps[i].w = 0;
        continue;
      }
      u.lamps[i].set(a[0], a[1], a[2], a[4]);
      u.flame[i].copy(vec(a[3]));
    }
    for (const m of this.mats.values()) {
      m.uniforms.clock.value = t;
      if (m.uniforms.gallery) m.uniforms.gallery.value = studio ? 1 : 0;
    }
    this.depth.uniforms.clock.value = t;
    gl.setRenderTarget(this.rt);
    scene.overrideMaterial = this.depth;
    cam.layers.set(0);
    cam.layers.enable(2);
    const clearColor = gl.autoClearColor;
    gl.autoClearColor = false;
    gl.render(scene, cam);
    gl.autoClearColor = clearColor;
    scene.overrideMaterial = null;
    gl.setRenderTarget(null);
    camera.layers.enable(1);
    gl.render(scene, camera);
  }
}
