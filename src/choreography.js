import { clamp } from "./geometry.js";

// Unequally spaced cubic keys. Use a common tangent on both sides of
// each key and zero velocity at extrema. In particular the blade doesn't
// brake at the centre of its cut, or jump as the next key takes over.
export function curveSample(times, poses, channel, x) {
  const slope = (i) => {
    if (i < 0 || i >= times.length - 1) return 0;
    return (
      ((poses[i]?.[channel] || 0) - (poses[i - 1]?.[channel] || 0)) /
      (times[i + 1] - times[i])
    );
  };
  const tangent = (a, b) => (a * b > 0 ? (2 * a * b) / (a + b) : 0);
  const i = x < times[1] ? 0 : x < times[2] ? 1 : x < times[3] ? 2 : 3;
  const d = times[i + 1] - times[i],
    t = clamp((x - times[i]) / d, 0, 1);
  const v = slope(i),
    start = poses[i - 1]?.[channel] || 0,
    end = poses[i]?.[channel] || 0;
  return (
    start +
    (end - start) * ease(t) +
    d *
      t *
      (1 - t) *
      ((1 - t) * tangent(slope(i - 1), v) - t * tangent(v, slope(i + 1)))
  );
}
const { sin, PI } = Math;
const ease = (u) => u * u * (3 - 2 * u);
const ramp = (a, b, t) => ease(clamp((t - a) / (b - a), 0, 1));
const pulse = (a, b, c, t) => ramp(a, b, t) - ramp(b, c, t);
const hold = (a, b, c, d, t) => ramp(a, b, t) - ramp(c, d, t);
const power = [1.1, 0.76, 0.86, 1.16, 0.79];
const timing = [
  [0.28, 0.51, 0.31, 0.42, 0.48],
  [0.25, 0.36, 0.43, 0.46, 0.53],
  [0.242, 0.335, 0.27, 0.38, 0.41],
  [0.28, 0.43, 0.475, 0.51, 0.52],
  [0.255, 0.395, 0.49, 0.46, 0.54],
];
// Weapon, arm, clavicle, pelvis and boot lead one another. The authored
// phase is visual only. Logic still uses the original fixed contact ticks.
export function actionAt(id, u, t) {
  const slot = u.cast || 0;
  const basic = slot === 0;
  const heavy = id === 0 && basic && u.combo > 0 && u.combo % 3 === 0;
  const backhand =
    (id === 0 || id === 2) &&
    basic &&
    u.combo > 0 &&
    u.combo % 2 === 0 &&
    !heavy;
  const sign = backhand ? -1 : 1;
  const spin = id === 0 && slot === 1;
  const brace =
    (id === 0 && slot === 3) ||
    (id === 1 && slot === 3) ||
    (id === 3 && slot === 2);
  const close = id === 0 || id === 2 || id === 3;
  const end = timing[id][slot] + (heavy ? 0.026 : 0);
  const prep = end * (basic ? 0.42 : 0.48);
  const settle = end + (1 - end) * 0.41;
  const wind = pulse(0, prep, end + 0.025, t);
  const thrust = hold(0.016, end + 0.042, settle - 0.045, 0.985, t);
  const attack = hold(prep * 0.81, end + 0.085, settle - 0.068, 0.956, t);
  const release = pulse(end * 0.71, settle, 0.967, t);
  const rest = pulse(settle - 0.12, 0.829, 1, t);
  const carry = pulse(0.01, end * 0.76, end + 0.23, t);
  const energy =
    power[id] *
    (heavy ? 1.35 : basic ? 0.85 : 1) *
    (spin ? 0 : brace ? 0.58 : 1);
  const advance = hold(0.005, end * 0.87, settle + 0.036, 0.965, t);
  const gather = ramp(0.003, end * 0.88, t);
  const plant = ramp(settle + 0.04, 0.969, t);
  const foot = [-1, -1, 1, -1, 1][id] * (id === 2 ? sign : 1);
  const reach = (close ? 15.6 : 10.3) * advance * energy;
  const lift = sin(PI * gather) * 4.65 + sin(PI * plant) * 3.22;
  const up = energy * lift;
  const pitch =
    energy * (0.21 * sin(2 * PI * gather) - 0.152 * sin(2 * PI * plant));
  const out = energy * advance * 2.57;
  const tilt = (basic ? 0.085 : 0.11) * energy;
  const turn = id === 1 || id === 4 ? -1 : sign;
  const twist =
    (wind * 0.195 - thrust * 0.173 - release * 0.081 + rest * 0.055) *
    turn *
    energy;
  const contact = slot === 4 ? hold(0.135, 0.48, 0.533, 0.83, t) : 0;
  const jump = [2, 16.8, 7, 5, 21.3][id] * contact;
  const impact = slot === 4 ? pulse(0.72, 0.849, 1, t) * 6.5 : 0;
  const strength = clamp(0.4 * wind + 0.97 * thrust + 0.12 * release, 0, 1);
  const lag = sin(PI * t);
  // Remap the seven upper-body channels to the contact time of each
  // class. This continuous warp preserves tangents between the keys.
  const phase = t / (t + (1 - t) * (end / (1 - end)) * 0.961);
  return {
    t,
    slot,
    basic,
    backhand,
    sign,
    heavy,
    spin,
    brace,
    close,
    foot,
    reach,
    up,
    pitch,
    out,
    wind,
    thrust,
    attack,
    release,
    rest,
    carry,
    advance,
    energy,
    tilt,
    turn,
    twist,
    jump,
    impact,
    strength,
    lag,
    phase,
    end,
  };
}

export function transfer(j, action, gait, id) {
  const {
    foot,
    advance,
    wind,
    energy,
    thrust,
    rest,
    release,
    carry,
    twist,
    tilt,
    turn,
    impact,
  } = action;
  const legs = 1 - 0.77 * gait;
  const root = j.root,
    head = j.head.rotation,
    chest = j.spine.rotation;
  root.position.x +=
    foot * energy * legs * (-3.1 * wind + 3.62 * thrust + 1.2 * release);
  root.position.z +=
    energy * legs * (9.4 * thrust - 2.58 * wind + 1.62 * advance - 1.34 * rest);
  root.position.y -=
    legs *
      energy *
      (2.93 * wind + 1.84 * carry + 2.47 * release - 0.86 * rest) +
    impact;
  root.rotation.y += twist * legs;
  root.rotation.z += 0.28 * tilt * turn * (wind - release);
  chest.z += turn * tilt * (0.53 * wind - 0.69 * thrust + 0.37 * rest);
  chest.x += tilt * (0.73 * thrust - 0.45 * wind - 0.36 * rest);
  head.y -= 0.65 * twist;
  head.x += tilt * (0.45 * wind - 0.4 * release);
  head.z -= turn * tilt * 0.49 * (wind - release);
  if (action.brace) {
    chest.x += 0.114 * thrust;
    root.position.y -= 2.75 * advance;
  }
  if (id === 3 && action.slot === 3) root.position.y -= 3.72 * release;
}

// The shield follows a short counter arc while the raised blade travels
// across the body. Endpoints are measured from the shoulder girdle in cm.
export function reachTarget(action, id, s) {
  const {
    slot,
    backhand,
    heavy,
    wind,
    thrust,
    release,
    rest,
    carry,
    attack,
    sign,
    lag,
  } = action;
  if (id === 0) {
    if (s < 0) {
      const cover = slot === 3 ? 1 : slot === 2 ? 0.74 : 0.04;
      return [
        -23 - 10 * thrust + 11 * cover * thrust,
        107 + 9.4 * wind + cover * 19 * thrust - 7 * release,
        31 + 14 * carry - 12 * thrust + cover * 28 * thrust,
      ];
    }
    if (slot === 3)
      return [
        34 + 12 * thrust,
        112 + 17 * wind - 9 * release,
        22 + 16 * thrust,
      ];
    if (slot === 2)
      return [30 + 17 * wind, 112 + 9 * lag - 17 * release, 31 + 29 * thrust];
    if (slot === 4)
      return [
        31 + 9 * wind - 8 * attack,
        106 + 67 * thrust + 29 * wind,
        28 + 17 * release,
      ];
    if (heavy)
      return [
        23 + 11 * wind - 13 * attack,
        108 + 54 * wind + 17 * carry - 25 * release,
        24 + 34 * thrust - 16 * wind,
      ];
    if (backhand)
      return [
        22 - 25 * wind + 20 * attack + 15 * release,
        104 + 3 * wind + 24 * thrust + 13 * release,
        30 + 32 * thrust - 15 * release,
      ];
    return [
      27 + 25 * wind - 25 * attack - 17 * release + 2 * rest,
      109 + 29 * wind + 9 * carry + 11 * thrust - 15 * release,
      26 + 38 * thrust - 15 * wind - 11 * release,
    ];
  }
  if (id === 2) {
    const lead = s === sign;
    if (!lead)
      return [
        s * (29 + 19 * thrust),
        101 + 11 * wind + 17 * release,
        22 - 23 * thrust + 15 * wind,
      ];
    return [
      s * (28 + 18 * wind - 29 * attack - 6 * release),
      104 + 17 * wind + 14 * thrust - 18 * release,
      27 + 34 * thrust - 19 * wind - 11 * release,
    ];
  }
}

export function bladePose(action, id, s, x, y, z) {
  const {
    backhand,
    heavy,
    wind,
    release,
    attack,
    thrust,
    rest,
    carry,
    slot,
    sign,
    lag,
  } = action;
  if (id === 0) {
    if (s === -1)
      return [
        x - 0.17 * thrust,
        y + 0.29 * thrust - 0.14 * wind,
        z + 0.17 * release,
      ];
    if (slot === 4)
      return [
        x - 0.51 * thrust + 0.66 * release,
        y - 0.19 * lag,
        z + 0.17 * lag,
      ];
    if (slot === 3)
      return [
        x - 0.33 * thrust + 0.23 * release,
        y + 0.38 * wind,
        z - 0.16 * thrust,
      ];
    if (slot === 2)
      return [
        x + 0.75 * thrust + 0.18 * release,
        y - 0.48 * thrust,
        z + 0.13 * carry,
      ];
    if (heavy)
      return [
        x - 0.96 * wind + 1.17 * attack + 0.25 * release,
        y - 0.45 * lag,
        z + 0.18 * thrust,
      ];
    if (backhand)
      return [
        x + 0.81 * thrust - 0.18 * release + 0.52 * wind,
        y - 1.21 * wind - 0.39 * carry + 0.56 * attack + 0.35 * release,
        z + 0.38 * thrust,
      ];
    return [
      x - 0.195 * wind + 0.61 * thrust + 0.298 * release - 0.08 * rest,
      y +
        0.72 * wind +
        0.31 * carry -
        1.05 * attack -
        0.57 * release +
        0.12 * rest,
      z + 0.28 * wind - 0.13 * release,
    ];
  }
  if (id === 2) {
    if (s === sign)
      return [
        x - 0.49 * wind + 0.21 * thrust + 0.45 * release,
        y + s * (0.72 * wind - 1.24 * attack - 0.32 * release),
        z + s * 0.42 * carry,
      ];
    return [
      x + 0.76 * thrust - 0.25 * release,
      y + s * (0.43 * thrust - 0.34 * wind),
      z - 0.47 * s * thrust,
    ];
  }
  return [x, y, z];
}
