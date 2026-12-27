import * as T from "three";
import { random, K } from "./geometry.js";

// Store four fields in one small map generated from this district's
// instance transforms. A dark crease under a pile of rubble follows that
// same rubble as the camera rotates. No screen-space reprojection.
export function weatherMap(batch, b, material) {
  const w = b.room ? 384 : 1024,
    world = b.room ? 1840 : 7280;
  const rate = w / world;
  const bytes = new Uint8Array(w * w * 4);
  const stamp = (x, z, rx, rz, opacity, k, a = 0) => {
    const r = Math.ceil(Math.max(rx, rz) * rate);
    if (r < 1) return;
    const X = x * rate - 0.5,
      Z = z * rate - 0.5;
    const u = Math.cos(a),
      v = Math.sin(a),
      sx = 1 / (rx * rate),
      sz = 1 / (rz * rate);
    const left = Math.max(0, Math.floor(X - r)),
      right = Math.min(w - 1, Math.ceil(X + r));
    const top = Math.max(0, Math.floor(Z - r)),
      bottom = Math.min(w - 1, Math.ceil(Z + r));
    for (let row = top; row <= bottom; row++)
      for (let col = left; col <= right; col++) {
        const dx = col - X,
          dz = row - Z;
        const xx = (dx * u - dz * v) * sx,
          zz = (dz * u + dx * v) * sz;
        const t = 1 - xx * xx - zz * zz;
        if (t <= 0) continue;
        const i = (row * w + col) * 4 + k;
        const boost = opacity * t * t;
        bytes[i] += (255 - bytes[i]) * boost;
      }
  };
  const radii = {
    ruin: [125, 75],
    pyre: [92, 61],
    pillar: [147, 128],
    tree: [128, 80],
    hill: [135, 136],
    spire: [228, 228],
    scree: [72, 63],
    heath: [43, 37],
    shrineWall: [156, 114],
    arch: [231, 108],
    banner: [62, 54],
    fallen: [75, 48],
    rock: [28, 19],
    gallery: [255, 142],
    abbey: [355, 277],
    tomb: [88, 61],
    light: [79, 70],
    cart: [122, 79],
    shards: [91, 56],
    reeds: [61, 50],
    vespers: [79, 58],
  };
  for (const items of batch.values())
    for (const { type, x, z, s, m } of items) {
      const d = radii[type];
      if (!d) continue;
      const a = Math.atan2(m.elements[8], m.elements[0]);
      const minor = d[0] < 100;
      stamp(x, z, d[0] * s, d[1] * s, minor ? 0.48 : 0.66, 0, a);
      stamp(
        x + 7 * s,
        z - 4 * s,
        d[0] * s * 1.57,
        d[1] * s * 1.38,
        minor ? 0.36 : 0.52,
        1,
        a,
      );
      if (type === "spire" || type === "abbey")
        stamp(x + 88 * s, z + 207 * s, 212 * s, 318 * s, 0.76, 3, -0.48);
    }
  const pick = random(171894 + b.l * 617 + 173 * Number(b.room));
  const W = b.nav.w,
    D = b.nav.h / K;
  for (let i = 0; i < (b.room ? 26 : 780); i++) {
    const x = W * pick(),
      z = D * pick(),
      w = 55 + pick() * 199;
    const axis = (pick() - 0.5) * 2.9;
    stamp(x, z, w, w * (0.36 + 0.46 * pick()), 0.67 + 0.33 * pick(), 2, axis);
    for (let j = 0; j < 3; j++)
      stamp(
        x + w * (pick() - 0.5) * 1.82,
        z + w * (pick() - 0.5),
        w * 0.62,
        w * 0.32,
        0.61,
        2,
        axis,
      );
  }
  const tex = new T.DataTexture(bytes, w, w, T.RGBAFormat);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  material.uniforms.weatherMap = { value: tex };
  material.uniforms.weatherScale = { value: 1 / world };
  return tex;
}

export const deposits = `
#ifdef PAVEMENT
  if (p.y> -250. && N.y>.35 && ((a>5.5&&a<6.5)||(a>10.5&&a<11.5)||a>12.5)) {
    mediump vec4 mark=texture2D(weatherMap,p.xz*weatherScale);
    mediump float grit=texture2D(detritus,p.xz*.0039).g;
    mediump float edge=smoothstep(.35,.9,mark.g+.92*grit+.31*noise);
    mediump float dust=clamp(edge*mark.g*1.16,0.,.78);
    mediump float pocket=mark.b+.91*(noise-.45)+.72*(grit-.38);
    mediump float puddle=smoothstep(.61,.78,pocket)*smoothstep(.72,.97,N.y);
    mediump float flake=smoothstep(.27,.68,pocket);
    mediump vec3 gritTint=mix(vec3(.33,.26,.18),vec3(.52,.62,.78),climate.x);
    base=mix(base,gritTint*(.47+grit),dust*.59);
    base*=1.-mark.r*.76-dust*.14;
    base*=1.+.079*(noise-.45);
    mediump float pools=puddle*climate.y*(1.-dust);
    damp=max(damp,pools);
    detail+=dust*grit*5.;
    detail=mix(detail,.19*noise,.87*pools);
    base*=1.-.36*pools;
    metal=mix(metal,.89,pools);
    base=mix(base,vec3(.67,.765,.884)*(.77+grit*.44),climate.x*flake*.65);
    base+=climate.z*vec3(.6,.094,.004)*mark.b*smoothstep(.54,.74,grit-.26*noise);
    // Soft coloured caustics at the base of the clerestory.
    if(mark.a>.013){
      vec2 uv=vec2(p.x*.00182-p.z*.00103,p.z*.00142+p.x*.00053);
      vec3 lightGlass=texture2D(lancets,uv,.95).rgb;
      base+=lightGlass*mark.a*(.154+.064*grit);
    }
  }
#endif`;
