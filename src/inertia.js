import { Quaternion, Vector3 } from "three";
import { clamp } from "./geometry.js";

const { abs, atan2, hypot, min, max, cos, sin, exp } = Math;
const wrap = (a) => atan2(sin(a), cos(a));
const smooth = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));

// A critically damped step, solved analytically so a missed refresh never
// advances a spring past its destination.
function spring(state, key, rate, goal, k, dt) {
  const offset = state[key] - goal,
    v = state[rate];
  const delta = (v + k * offset) * dt,
    f = exp(-k * dt);
  state[rate] = (v - k * delta) * f;
  state[key] = goal + (offset + delta) * f;
}
function motor(m, id, angle) {
  return {
    hero: id < 5,
    studio: m.userData.runtime === "studio",
    x: m.position.x,
    z: m.position.z,
    heading: angle,
    spin: 0,
    bank: 0,
    ahead: 0,
    pitch: 0,
    phase: 0,
    length: id < 5 ? 168 : 151,
    dx: sin(angle),
    dz: cos(angle),
    speed: 0,
    turn: 0,
    gait: 0,
    gaitRate: 0,
    step: 0,
    side: 0,
    forward: 1,
    scale: m.scale.x,
    pins: [{}, {}],
    joints: {},
    previous: new Vector3(),
    started: false,
    interrupt: 0,
    attack: 0,
    slot: null,
    dash: 0,
    impact: 0,
    fall: 0,
    load: 0,
  };
}

// All history belongs to the rendered mesh. Nothing from a pose enters
// damage, target selection, path finding or the save file. Exported clips
// use the same curves with an explicit phase instead of a live motor.
export function drive(m, u, id, dt, angle, fallen) {
  const state = (m.userData.motor ??= motor(m, id, angle));
  if (state.started && dt <= 0) {
    if (state.studio) state.heading = m.rotation.y = angle;
    return state;
  }
  const hero = state.hero,
    studio = state.studio;
  const frame = clamp(dt, 0, 0.15);
  state.dt = frame;
  const g0 = state.gait,
    scale = m.scale.x;
  const dx = m.position.x - state.x,
    dz = m.position.z - state.z;
  const d = hypot(dx, dz);
  const moved = d > 0.001 && d < max(40, frame * 1350);
  const dash = u.dash > 0 || u.rush;
  const walk = !!u.moving && !dash && !fallen && (studio || moved);
  const speed = walk ? (studio ? 216 : d / max(frame, 0.001)) : 0;
  const swing = (id === 0 && u.whirl > 0 ? u.whirl : u.attack) || 0;
  const h = state.heading;
  const attack = swing > 0;
  const aim = wrap(angle - h);
  if (!studio && state.started) {
    const k = hero ? (attack || dash ? 35 : 27) : 17;
    spring(state, "heading", "spin", h + aim, k, frame);
    const limit = (hero ? (dash ? 23 : attack ? 19 : 15) : 10.5) * frame;
    state.heading = h + clamp(state.heading - h, -limit, limit);
    state.spin = clamp(
      state.spin,
      -limit / max(frame, 0.00001),
      limit / max(frame, 0.00001),
    );
  } else state.heading = angle;
  const yaw = (m.rotation.y = m.userData.heading = state.heading);
  const co = cos(yaw),
    sn = sin(yaw);
  state.ahead = smooth(
    state.ahead,
    studio ? 0 : clamp(wrap(angle - yaw), -0.94, 0.94),
    27,
    frame,
  );
  state.turn = smooth(state.turn, clamp(state.spin / 11, -1, 1), 19, frame);
  state.x = m.position.x;
  state.z = m.position.z;
  if (walk && !studio) {
    const gain = g0 < 0.1 ? 1 : 1 - exp(-frame * 25);
    state.dx += (dx / d - state.dx) * gain;
    state.dz += (dz / d - state.dz) * gain;
  }
  if (studio) {
    state.side = 0;
    state.forward = 1;
  } else {
    const norm = max(0.8, hypot(state.dx, state.dz));
    state.side = (state.dx * co - state.dz * sn) / norm;
    state.forward = (state.dx * sn + state.dz * co) / norm;
  }
  spring(state, "gait", "gaitRate", walk ? 1 : 0, walk ? 34 : 24, frame);
  state.gait = clamp(state.gait, 0, 1);
  if (!walk && state.gait < 0.0005) state.gait = state.gaitRate = 0;
  const startPhase = state.phase;
  if (!walk && g0 > 0.05) {
    // Finish the airborne step on braking. A lifted knee never hangs
    // in the air while the body decelerates.
    const q = (state.phase * 2) % 1;
    if (q > 1e-6) state.phase += min((1 - q) * 0.5, frame * 1.67 * g0);
  }
  if (walk) {
    const pace = clamp(speed / scale, 0, 700);
    const desired = hero
      ? clamp(120 + pace * 0.156, 145, 222)
      : clamp(101 + pace * 0.227, 104, 175);
    const length = desired * (1 - 0.18 * abs(state.side));
    state.length = g0 < 0.15 ? length : smooth(state.length, length, 14, frame);
    const stride = min(d / scale, frame * state.length * (hero ? 3.18 : 2.96));
    state.phase += studio
      ? (frame * 216) / (hero ? 150 : 151)
      : stride / state.length;
  }
  const count = Math.floor(state.phase * 2);
  state.step =
    walk && state.gait > 0.69 && Math.floor(startPhase * 2) < count
      ? count % 2
        ? -1
        : 1
      : 0;
  state.speed = smooth(
    state.speed,
    clamp(speed / (hero ? 435 : 188), 0, 1.42),
    18,
    frame,
  );
  state.bank = smooth(
    state.bank,
    clamp(state.side * state.gait * 0.93 + state.turn * 0.71, -1, 1),
    12,
    frame,
  );
  const stopped = g0 - state.gait;
  state.pitch = smooth(
    state.pitch,
    clamp((-stopped / max(frame, 0.005)) * 0.038, -0.29, 0.37),
    22,
    frame,
  );
  state.load = smooth(
    state.load,
    clamp((u.flash || 0) * 10 + (u.recoil || 0) * 7, 0, 1),
    38,
    frame,
  );
  state.impact = smooth(state.impact, state.load, 40, frame);
  if (state.started) {
    const broken =
      state.attack > 0 &&
      attack &&
      (swing > state.attack + 0.001 || state.slot !== u.cast);
    const cancel = !!dash !== !!state.dash || attack !== !!state.attack;
    if (
      broken ||
      (cancel && state.attack > 0.045) ||
      (state.fall <= 0 && fallen > 0)
    )
      state.interrupt = 1;
    else state.interrupt *= exp(-frame * 19);
  }
  state.slot = u.cast;
  state.attack = swing;
  state.dash = !!dash;
  state.fall = fallen;
  m.userData.gait = state.gait;
  return state;
}

// Transfer pose momentum across abrupt animation changes, but release
// the constraint during the strike. Rotation limits are in radians/sec,
// not radians/frame. Wrists are filtered in grip space, before local IK.
export function followRotation(state, key, q, frequency = 77, limit = 22) {
  if (!state) return;
  const old = (state.joints[key] ??= new Quaternion().copy(q));
  if (!state.started) return;
  const dt = state.dt;
  const k = frequency / (1 + state.interrupt * 4.8);
  const cap = dt * limit;
  let f = 1 - exp(-k * dt);
  const dot = abs(old.dot(q));
  if (dot < 0.99999 && dot < cos(min(Math.PI, cap) * 0.5))
    f = min(f, cap / old.angleTo(q));
  old.slerp(q, f);
  q.copy(old);
}
export function followBody(state, j, twirl = false) {
  if (!state) return;
  const root = j.root;
  const prev = state.previous;
  if (state.started) {
    const f = 1 - exp((-state.dt * 88) / (1 + state.interrupt * 3.5));
    root.position.copy(prev.lerp(root.position, f));
  } else prev.copy(root.position);
  followRotation(state, "root", root.quaternion, 94, twirl ? 48 : 13);
  followRotation(state, "spine", j.spine.quaternion, 99, 19);
  followRotation(state, "head", j.head.quaternion, 70, 17);
  for (const s of [-1, 1]) {
    const arm = j["arm" + s],
      elbow = j["elbow" + s];
    followRotation(state, arm.name, arm.quaternion, 87, 23);
    followRotation(state, elbow.name, elbow.quaternion, 79, 22);
  }
}
export function followCloth(state, j) {
  if (!state) return;
  followRotation(state, "cape", j.cape.quaternion, 27, 16);
  followRotation(state, "hem", j.hem.quaternion, 31, 16);
  for (const name of ["mantle1", "mantle-1"])
    if (j[name]) followRotation(state, name, j[name].quaternion, 32, 18);
  state.started = true;
}

// Preserve angular momentum if an attack cancels a full turn halfway.
// The ankles rotate with the pelvis throughout this short exit, so that
// both the grip and the feet arrive at the new pose on the same frame.
export function exitSpin(state, turn, active) {
  if (!state) return turn;
  if (active) {
    const speed = wrap(turn - (state.rotation || 0)) / Math.max(state.dt, 1e-5);
    state.angularSpeed = clamp(speed, 0, 34);
    state.rotation = turn;
    state.braking = null;
    return turn;
  }
  if (!state.rotation) return 0;
  if (!state.braking) {
    const start = wrap(state.rotation);
    if (Math.abs(start) < 0.052 && state.angularSpeed < 2) {
      state.rotation = 0;
      return 0;
    }
    const travel = start > 1.05 ? Math.PI * 2 - start : -start;
    const duration = Math.max(
      travel < 0 ? 0.093 : 0.066,
      Math.abs(travel) / 21.8,
    );
    state.braking = {
      start,
      travel,
      age: 0,
      duration,
      entry: (state.angularSpeed || 0) * duration,
    };
  }
  const b = state.braking;
  b.age += state.dt;
  const f = clamp(b.age / b.duration, 0, 1);
  // A cubic with a nonzero initial derivative keeps the release moving.
  state.rotation =
    f >= 1
      ? 0
      : b.start + b.travel * f * f * (3 - 2 * f) + b.entry * f * (1 - f) ** 2;
  return state.rotation;
}
