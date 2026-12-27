import * as T from "three";
import { Foundry, PI, TAU, sin, cos, v } from "./mesh.js";
import { random } from "./geometry.js";
import { stonework } from "./keep.js";

function plinth(flames) {
  const g = new Foundry();
  const rng = random(825);
  // Three levels of stone moulding with thin, dark brass inlay.
  g.shell(
    0,
    0,
    [
      [-58, 205],
      [-47, 207],
      [-45, 202],
      [-43, 196],
      [-32, 194],
      [-30, 188],
      [-28, 181],
      [-23, 180],
      [-18, 171],
      [-14, 169],
      [-11, 167],
      [-9, 172],
      [-4, 171],
      [-0.4, 165],
    ],
    0x3b3430,
    16,
    105,
  );
  // Separate the horizontal slab from its edge to retain a flat walking surface.
  g.shell(
    0,
    0,
    [
      [-2.5, 165],
      [0, 165],
    ],
    0x53433a,
    16,
    105,
  );
  const center = g.size;
  g.point(0, 0, 0, 0x493f37, 16, 0.5, 0.5);
  for (let k = 0; k < 105; k++) {
    const a = (k * TAU) / 105;
    g.point(
      165 * sin(a),
      0,
      165 * cos(a),
      0x40362d,
      16,
      0.5 + 0.5 * sin(a),
      0.5 + 0.5 * cos(a),
    );
    g.f.push(center, center + 1 + k, center + 1 + ((k + 1) % 105));
  }
  for (let r of [158, 148, 114, 109, 79, 78]) {
    g.ring(0, 0.09, 0, r, r === 114 ? 0.55 : 0.33, 0x604731, 4, 128);
  }
  for (let i = 0; i < 56; i++)
    g.at(0, 0, 0, (i * TAU) / 56, 1, () => {
      g.box(0, 0.12, 132, 0.44, 0.34, 27, 0x433124, 1, 0.08);
      if (i % 4 === 0) {
        g.path(
          [
            [0, 0.16, 113, 0],
            [0, 0.2, 128, 1.76],
            [0, 0.25, 144, 0],
          ],
          0x85603a,
          1,
          4,
        );
        g.ring(0, 0.22, 128, 5.3, 0.37, 0x78583a, 4, 14);
      }
    });
  for (let j = 0; j < 24; j++)
    g.at(0, 0, 0, (TAU * j) / 24, 1, () => {
      g.box(0, 0.09, 95, 0.255, 0.22, 28, 0x271f17, 1);
      if (j % 3 === 0)
        g.path(
          [
            [0, 0.15, 6, 0.06],
            [0, 0.18, 28, 1.12],
            [0, 0.22, 73, 0.19],
          ],
          0x927055,
          1,
          6,
        );
    });
  for (let i = 0; i < 135; i++) {
    const a = rng() * TAU,
      r = 121 + rng() * 40,
      h = rng() ** 2 * 3.73;
    g.oval(
      r * cos(a),
      0.06,
      r * sin(a),
      h * 1.5,
      h * 0.6,
      h,
      0x302621,
      3,
      5,
      4,
    );
  }
  // Each flame is a real emitter with a corresponding screen-facing halo.
  for (let s of [-1, 1])
    for (let j = 0; j < 22; j++) {
      const x = s * (95 + sin(j * 2.5) * 13 + rng() * 23),
        z = -41 - rng() * 62;
      const y = 4 + 23 * rng() ** 1.8,
        r = 1 + rng() * 1.55;
      if (x * x + z * z > 152 ** 2) continue;
      g.shell(
        x,
        z,
        [
          [0, r * 2.4],
          [0.35, r * 2.1],
          [0.88, r * 1.3],
          [y * 0.73, r],
          [y, r * 0.91],
          [y - 0.46, r * 0.63],
          [y - 0.74, 0],
        ],
        0xb19670,
        0,
        10,
        0.05,
      );
      g.rod([x, y - 0.84, z], [x, y + 1, z], 0.24, 0.17, 0x281407, 0, 5);
      g.shell(
        x,
        z,
        [
          [y + 0.43, 0.17],
          [y + 1.2, 0.72],
          [y + 2.6, 0.47, 0.47, 0.13],
          [y + 4.2, 0, 0, 0.56],
        ],
        0xffba70,
        5,
        6,
      );
      flames.push([x, y + 2.1, z, 11 + rng() * 14, 0]);
      for (let k = 0; k < 3; k++) {
        const a = rng() * TAU;
        g.rod(
          [x + cos(a) * r * 0.92, y, z + sin(a) * r * 0.92],
          [x + cos(a) * r, y * (0.33 + rng() * 0.5), z + sin(a) * r],
          0.27,
          0.46,
          0xa28865,
          0,
          5,
        );
      }
    }
  return g.finish();
}
function air(seeds, time, tint) {
  const rng = random(11933);
  for (let i = 0; i < 212; i++) {
    seeds.push([
      (rng() - 0.5) * 485,
      rng() * 269 - 11,
      rng() * 165 - 139,
      0.21 + rng() ** 3 * 1.4,
      rng() < 0.17 ? 2 : 1,
    ]);
  }
  const pts = [],
    offset = [],
    flags = [],
    indices = [];
  for (const [x, y, z, r, k] of seeds) {
    const j = pts.length / 3,
      u = rng();
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pts.push(x, y, z);
      offset.push(a, b);
      flags.push(k, u, r);
    }
    indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  geom.setAttribute("corner", new T.Float32BufferAttribute(offset, 2));
  geom.setAttribute("flags", new T.Float32BufferAttribute(flags, 3));
  geom.setIndex(indices);
  const mat = new T.ShaderMaterial({
    uniforms: { time, tint },
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
  uniform float time;
  attribute vec2 corner;
  attribute vec3 flags;
  varying vec2 tc;
  varying vec3 particle;
  void main(){
    vec3 world=position;
    float phase=flags.y*91.;
    float motion=time*(.06+.28*flags.y);
    if(flags.x>.5){
      world.x+=21.*sin(motion*.88+phase);
      world.y=mod(position.y+time*(.55+flags.y*2.4),262.)-9.;
      world.z+=15.*cos(motion*1.8-phase);
    }
    vec4 center=modelViewMatrix*vec4(world,1.);
    center.xy+=corner*flags.z;
    gl_Position=projectionMatrix*center;
    tc=corner;
    particle=vec3(flags.x,.64+.35*sin(time*(flags.x<.5?6.3:1.15)+phase)*sin(time*3.1+flags.y*74.),flags.y);
  }`,
    fragmentShader: `
  uniform vec3 tint;
  varying vec2 tc;
  varying vec3 particle;
  void main(){
    float r=dot(tc,tc);
    float falloff=max(0.,1.-sqrt(r));
    if(particle.x<.5){
      float a=pow(falloff,3.)*.39+exp(-r*97.)*.54;
      gl_FragColor=vec4(1.,.45,.115,a*particle.y);
    }else{
      vec3 c=particle.x>1.5?tint:vec3(.77,.69,.55);
      gl_FragColor=vec4(c,.38*particle.y*falloff*falloff);
    }
  }`,
  });
  const mesh = new T.Mesh(geom, mat);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  return mesh;
}
function depth(time, angle, tint, art, light, chorus) {
  const img = new T.Texture(art.choir);
  img.needsUpdate = true;
  const shader = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      time,
      angle,
      tint,
      chorus,
      alb: { value: img },
      cloud: { value: light.u.rock },
    },
    vertexShader: `
  varying vec2 screenUV;
  void main(){screenUV=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `
  varying vec2 screenUV;
  uniform sampler2D alb,cloud;
  uniform vec3 tint;
  uniform vec2 angle; uniform float chorus;
  uniform float time;
  void main(){
    float close=clamp(angle.y-1.,0.,1.6);
    // Keep the high windows behind the silhouette, with a slower parallax
    // than the plinth. A coarser mip separates the nave from fine hair.
    vec2 pos=screenUV-vec2(.624-chorus*.124,.552);
    vec2 uv=vec2(.553-.053*chorus,.534)+pos*vec2(1.027,.958)/(1.+close*.057);
    uv.y+=.016*close-.147*clamp(angle.x-.12,-.5,.86);
    uv.x+=.007*sin(.167*time);
    vec3 stone=texture2D(alb,uv,1.42+.42*close).rgb;
    float mist=texture2D(cloud,vec2(uv.x*.83+time*.0021,uv.y*.61-time*.0048)).r;
    float mist2=texture2D(cloud,vec2(uv.x*1.1-time*.0065,uv.y*.47+time*.0016)).r;
    float halo=max(0.,1.-length(pos*vec2(1.91-.86*chorus,1.47)));
    vec3 fill=mix(vec3(.184,.202,.219),tint*.265,.34);
    vec3 color=stone*vec3(.837,.775,.737)+fill*(.10+.665*halo)*(.47+.69*mist+.45*mist2);
    float edge=smoothstep(.68,.95,screenUV.x);
    color+=vec3(.215,.112,.035)*edge*exp(-abs(screenUV.y-.2)*18.)*(.53+.5*mist); 
    color+=vec3(.16,.072,.026)*exp(-abs(screenUV.y-.116)*7.)*(.44+mist2)*halo;
    gl_FragColor=vec4(color*(.58+.42*halo),1.);
  }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  mesh.layers.set(1);
  mesh.renderOrder = -500;
  mesh.frustumCulled = false;
  return mesh;
}
function footShadows() {
  const claws = { value: Array.from({ length: 10 }, () => v(0, 2000, 0)) };
  const mat = new T.ShaderMaterial({
    uniforms: { claws },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 place;void main(){place=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,.26,position.y,1.);}`,
    fragmentShader: `
   varying vec2 place;
   uniform vec3 claws[10];
   float occlusion(vec3 foot){
     vec2 delta=place-foot.xz;
     float d2=dot(delta,delta);
     return (.58*exp(-d2*.007)+.23*exp(-d2*.00089))*exp(-abs(foot.y)*.054);
   }
   void main(){
     float ao=0.; for(int i=0;i<10;i++) ao+=occlusion(claws[i]);
     gl_FragColor=vec4(.018,.011,.014,min(.84,ao+.35*exp(-dot(place,place)*.00044)));
   }`,
    side: T.DoubleSide,
  });
  mat.forceSinglePass = true;
  const m = new T.Mesh(new T.PlaneGeometry(508, 231), mat);
  m.layers.set(1);
  m.frustumCulled = false;
  return m;
}
export class Vigil {
  constructor(art, light) {
    this.time = { value: 0 };
    this.tint = { value: v() };
    this.angle = { value: new T.Vector2() };
    const flames = [];
    const group = (this.group = new T.Group());
    this.chorus = { value: 0 };
    group.add(
      (this.dais = new T.Mesh(plinth(flames), light.material("floor"))),
    );
    this.feet = footShadows();
    group.add(this.feet);
    this.columns = [];
    const column = stonework("pillar", 0, 2);
    for (const s of [-1, 1]) {
      const stone = new T.Mesh(column, light.material("distant"));
      stone.layers.set(1);
      stone.scale.setScalar(1.1);
      stone.position.set(164 * s, -119, -180);
      group.add(stone);
      this.columns.push(stone);
    }
    if (art.choir)
      group.add(
        depth(this.time, this.angle, this.tint, art, light, this.chorus),
      );
    group.add((this.flames = air(flames, this.time, this.tint)));
  }
  update(actor, t, color, tilt, zoom) {
    this.time.value = t;
    this.angle.value.set(tilt, zoom);
    this.tint.value.set(
      (color >> 16) / 255,
      ((color >> 8) & 255) / 255,
      (color & 255) / 255,
    );
    const team = Array.isArray(actor),
      size = team ? 1.56 : 1;
    this.chorus.value = +team;
    this.dais.scale.set(size, 1, size);
    this.flames.scale.copy(this.dais.scale);
    for (const col of this.columns)
      col.position.x = Math.sign(col.position.x) * (team ? 285 : 164);
    const contact = this.feet.material.uniforms.claws.value;
    let i = 0;
    if (team) {
      for (const m of actor) i = this.contacts(m, contact, i);
    } else i = this.contacts(actor, contact, 0);
    for (; i < contact.length; i++) contact[i].set(0, 2000, 0);
  }
  contacts(actor, contact, start) {
    actor.updateWorldMatrix(true, true);
    const { rig, feet } = actor.geometry.userData;
    for (let i = 0; i < (feet?.length || 2); i++) {
      const point = contact[start++];
      const bone =
        actor.userData.pose[feet ? "paw" + i : i ? "foot1" : "foot-1"];
      const origin = rig.find((b) => b.name === bone.name);
      if (feet) point.fromArray(feet[i]).sub(origin);
      else point.set(0, -origin.y, 2.5);
      point.applyMatrix4(bone.matrixWorld);
    }
    return start;
  }
}
