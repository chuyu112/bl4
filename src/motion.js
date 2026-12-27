// Character motion is evaluated in bind space. The hand and weapon have
// separate rotations, but share a single, measured centre of grip.
import { actionAt, transfer, reachTarget, bladePose } from "./choreography.js";
import { locomotion } from "./locomotion.js";
import { strideAt, pinFoot } from "./stride.js";
import {
  exitSpin,
  drive,
  followRotation,
  followBody,
  followCloth,
} from "./inertia.js";
import { fingerPose } from "./fingers.js";
import { Quaternion, Vector3, Euler } from "three";
import { projectileDelay, archeryDuration } from "./tactics.js";
import { clamp } from "./geometry.js";
import { predator } from "./predators.js";
import { gesture } from "./gestures.js";
const { sin, cos, PI, min, max, sqrt } = Math;
const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const pose = (x, y, z) =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, t) => {
  const q = clamp((t - a) / (b - a), 0, 1);
  return q * q * (3 - 2 * q);
};
// Analytical two-link leg solve. The foot travels at the actual walking
// speed for the grounded section, then returns on a lifted recovery arc.
function plant(
  j,
  s,
  id,
  gait,
  phase,
  dash,
  load,
  fall,
  turning = 0,
  pace = null,
  motor = null,
  transfer = null,
) {
  const hip = j["thigh" + s],
    shin = j["leg" + s],
    foot = j["foot" + s],
    bindA = shin.userData.rest,
    bindB = foot.userData.rest;

  const step = strideAt(
    s,
    phase,
    motor?.length ?? (id < 5 ? 136 : 151),
    motor?.side ?? 0,
    motor?.forward ?? 1,
  );
  const back = sin(PI * step.swing);
  const ext = [8.7, 4.7, -9.2, 10.1, -6.3, 13, 8, -6, 15, -13][id] ?? 8.75;
  const z = mix(-ext * s, step.z, gait) + dash * (s * 17 - 4);
  const lift = step.lift * gait;
  // Keep the sole in the same ground plane regardless of the bind ankle's
  // distance from the neural mesh origin.
  const bind = hip.userData.rest
    .clone()
    .add(bindA)
    .add(bindB)
    .add(j.root.userData.rest);
  const ankle = v(
    bind.x +
      s * ((id === 2 ? 1.7 : 0) - 7.1 * gait + load * 1.3) +
      step.x * gait,
    bind.y + lift,
    bind.z + z,
  );
  const sole = pace?.plant[s > 0 ? 1 : 0];
  if (sole) {
    ankle.x += sole.x;
    ankle.y += sole.up;
    ankle.z += sole.z;
  }
  const strideStep = transfer && s === transfer.foot ? transfer : null;
  if (strideStep) {
    ankle.z += strideStep.reach * (1 - gait);
    ankle.y += strideStep.up * (1 - gait);
    ankle.x += s * strideStep.out * (1 - gait);
  }
  const launch = dash * (s < 0 ? 15.5 : 6.75);
  ankle.y += launch;
  if (motor && !motor.studio)
    pinFoot(
      motor,
      s,
      ankle,
      gait,
      step,
      dash > 0 || !!fall || Math.abs(turning) > 0.01 || j.root.userData.air > 0,
    );
  const stance = !fall && j.root.userData.stance;
  if (stance)
    stance.place(
      ankle,
      lift +
        (j.root.userData.air || 0) +
        launch +
        (strideStep?.up || 0) * (1 - gait),
      turning,
    );
  const inv = j.root.quaternion.clone().invert();
  const end = ankle.sub(j.root.position).applyQuaternion(inv).sub(hip.position);
  const A = bindA.length(),
    B = bindB.length(),
    D = clamp(end.length(), Math.abs(A - B) + 1, A + B - 0.08);
  const axis = end.normalize();
  const along = (D * D + A * A - B * B) / (2 * D),
    bend = sqrt(max(0, A * A - along * along));
  const outward = v(0.16 * s + step.yaw * gait, 0, 1);
  const pole = outward.addScaledVector(axis, -axis.dot(outward)).normalize();
  const knee = axis.clone().multiplyScalar(along).addScaledVector(pole, bend);
  const leg = axis.clone().multiplyScalar(D).sub(knee);
  const qHip = hip.quaternion.setFromUnitVectors(
    bindA.clone().normalize(),
    knee.normalize(),
  );
  const qShin = new Quaternion().setFromUnitVectors(
    bindB.clone().normalize(),
    leg.normalize(),
  );
  shin.quaternion.copy(qHip).invert().multiply(qShin);
  foot.quaternion
    .copy(qShin)
    .invert()
    .multiply(inv)
    .multiply(
      pose(
        gait * step.pitch +
          (sole?.pitch || 0) +
          dash * (s < 0 ? 0.64 : -0.16) +
          (strideStep?.pitch || 0) * (1 - gait),
        s * (0.046 + 0.1 * fall) + step.yaw * gait,
        step.roll * gait,
      ),
    );
  if (stance)
    foot.quaternion.multiply(
      pose(
        stance.pitch * (1 - back * gait),
        0,
        stance.roll * (1 - back * gait),
      ),
    );
}
const salute = [
  [0.67, 0.218, -0.319],
  [0.135, 0.205, -0.107],
  [2.653, 0.503, -0.49],
  [0.23, 0.518, -0.239],
  [0.08, 3.34, 0.281],
];
const mainSpeed = (id, s) => (id === 2 ? 34 : s === 1 ? 27 : 17);
function grip(j, s, id, gait, phase, dash, t, a, formation, motor, action) {
  const turn = j["wrist" + s],
    hand = j["palm" + s],
    arm = j["arm" + s],
    elbow = j["elbow" + s];
  const cast = id === 1 || id === 4,
    dual = id === 2;
  const rest = formation
    ? salute[id]
    : [
        [0.74, 0.55, -0.31],
        [0.14, 0.19, -0.23],
        [1.48, 0.645, -0.39],
        [0.69, 0.68, -0.29],
        [0.16, 3.25, 0.21],
      ][id];
  let x = rest[0],
    y = rest[1] * s,
    z = rest[2] * s;
  const wind = sin(PI * smooth(0, 0.53, a)),
    swing = smooth(0.19, 0.52, a) - smooth(0.67, 1, a);
  const u = sin(PI * a);
  const precise =
    action && ((id === 0 && !action.spin) || (id === 2 && action.basic));
  if (id === 0 && s < 0) {
    x = 0.055;
    y = 0.94;
    z = -0.136;
    if (!precise) y += u * 0.31;
    x -= gait * 0.24;
  } else if (s === 1 || dual) {
    if (precise) {
      [x, y, z] = bladePose(action, id, s, x, y, z);
    } else if (cast) {
      x -= wind * 0.47;
      x += swing * 0.85;
      y -= swing * 0.54;
      z -= wind * 0.39 - swing * 0.3;
    } else if (id === 3) {
      x -= wind * 1.22;
      x += swing * 1.04;
      y += wind * 0.28 - swing * 0.6;
      z += wind * 0.21 + swing * 0.06;
    } else {
      x += 0.77 * u - 0.65 * wind + 0.34 * swing;
      y += s * (wind * 1.14 - swing * 1.48);
      z += s * (wind * 0.45 - swing * 0.33);
      if (dual && s < 0) {
        y -= u * 0.58;
        x += u * 0.36;
      }
    }
    x += gait * (cast ? 0.21 : 0.44) + s * 0.14 * phase + dash * 0.31;
    z += s * 0.017 * sin(2.4 * t);
  }

  if (precise && id === 0 && s < 0)
    [x, y, z] = bladePose(action, id, s, x, y, z);
  if (!formation) {
    const twist = motor?.turn || 0;
    const momentum = motor?.bank || 0;
    y -= 0.135 * twist + 0.072 * momentum;
    x += 0.05 * phase * s - 0.038 * (motor?.pitch || 0);
    z += 0.09 * momentum + 0.042 * phase;
  }
  if (formation) {
    const tilt = sin(t * 0.793 + id * 2.414);
    if (id === 0 && s < 0) {
      x = 0.026;
      y = 1.08 + tilt * 0.035;
      z = -0.15;
    }
    if (id === 2 && s < 0) {
      x = 0.235 + 0.118 * tilt;
      y = 0.15 + 0.21 * tilt;
      z = -1.088 + 0.084 * cos(t * 0.91);
    } else if (s > 0) {
      x += 0.035 * tilt;
      y += 0.058 * tilt;
    }
  }
  // Pose the prop relative to the root without allowing the blade to
  // sweep through the face when both shoulder and forearm are lifted.
  const parent = j.spine.quaternion
    .clone()
    .multiply(arm.quaternion)
    .multiply(elbow.quaternion);
  const gestureYaw = turn.rotation.y;
  const target = pose(x, y + gestureYaw * (precise ? 0.055 : 0.31), z);
  followRotation(motor, "grip" + s, target, 88, mainSpeed(id, s));
  turn.quaternion.copy(parent).invert().multiply(target);
  hand.rotation.set(
    0.09 * swing - 0.03 + 0.06 * phase,
    s * u * 0.135,
    -s * (0.05 + 0.07 * wind),
  );
}
export function motion(mesh, u, id, t, dt, angle = 0, fallen = 0) {
  const j = mesh.userData.pose,
    root = j.root;
  const motor = mesh.userData.runtime
    ? drive(mesh, u, id, dt, angle, fallen)
    : null;
  if (motor?.started && dt <= 0) return;
  if (!motor) {
    const prev = mesh.userData.heading ?? angle,
      diff = angle - prev;
    mesh.rotation.y = mesh.userData.heading =
      prev +
      Math.atan2(sin(diff), cos(diff)) *
        (1 - Math.exp(-dt * (u.attack ? 31 : 16)));
    const want = u.moving ? 1 : 0;
    mesh.userData.gait = mix(
      mesh.userData.gait ?? want,
      want,
      1 - Math.exp(-dt * 19),
    );
  }
  const gait = mesh.userData.gait;
  if (mesh.geometry.userData.feet) {
    if (motor) motor.started = true;
    return predator(mesh, u, id, t, fallen, gait);
  }
  if (id >= 5) {
    hostile(j, u, id, t, fallen, gait, mesh.scale.x, motor);
    followCloth(motor, j);
    return;
  }
  if (id === 0 && u.whirl > 0)
    u = { ...u, attack: u.whirl, swingDuration: u.whirlTotal };
  const course = motor ?? u.course;
  const phase = course?.phase ?? (u.walk || 0) / 136,
    clock = 2 * PI * phase;
  const weight = cos(clock - 0.7) * gait,
    bounce = cos(2 * clock - 2.07) * gait;
  const breath = sin(PI * 0.5 * t + 0.77 * id);
  const swing =
    u.attack > 0 ? clamp(1 - u.attack / (u.swingDuration || 0.33), 0, 1) : 0;
  const action = u.attack > 0 ? actionAt(id, u, swing) : null;
  const a =
    action && !action.spin
      ? 0.47 * action.lag + 0.53 * action.strength
      : sin(swing * PI);
  const dash =
    u.dash > 0 ? sin(PI * clamp(u.dash / (u.length || 0.21), 0, 1)) : 0;
  const hit = motor?.impact ?? clamp((u.flash || 0) * 8, 0, 1);
  const cast = id === 1 || id === 4;
  const rest = (1 - a) * (1 - gait),
    lean = [0.02, -0.03, 0.11, 0.032, -0.038][id];
  const yaw = [0.105, -0.15, -0.19, 0.128, -0.18][id] * rest;
  root.position.copy(root.userData.rest);
  root.position.x +=
    1.72 * sin(clock - 0.26) * gait + 0.4 * sin((t * PI) / 2) * rest;
  root.position.y +=
    -1.34 +
    0.36 * breath -
    1.8 * Number(id === 2) -
    5.54 * gait -
    3.52 * bounce -
    10 * dash -
    3.64 * a;
  root.rotation.set(
    0,
    -0.138 * weight - 0.08 * a,
    0.036 * gait * sin(clock + 0.35),
  );
  j.spine.rotation.set(
    lean + 0.19 * gait + 0.39 * dash + 0.021 * breath - 0.22 * hit + 0.06 * a,
    yaw + 0.299 * weight,
    0.061 * weight + 0.053 * hit - 0.028 * rest,
  );
  j.head.rotation.set(
    -lean * 0.61 -
      0.128 * gait -
      0.26 * dash -
      0.024 * breath +
      0.051 +
      0.16 * hit,
    -0.75 * yaw - 0.116 * weight + 0.035 * sin((t * PI) / 2),
    -0.048 * weight + 0.017 * breath,
  );
  for (const s of [-1, 1]) {
    const main = s === 1,
      striker = main || id === 2,
      power = striker ? 1 : cast ? 0.78 : 0.33;
    const reach = power * (cast ? 1.06 : 1.27) * a;
    const stride = weight * s * (1 - a);
    const lift = [-0.23, -0.2, -0.03, -0.16, -0.2][id];
    let forward = main ? lift : cast ? -0.126 : id === 0 ? -0.25 : 0.12;
    let bend = main
      ? cast
        ? 0.67
        : 0.58
      : id === 0
        ? 0.92
        : cast
          ? 0.375
          : 0.29;
    let flare =
      id === 2 ? 0.046 : cast && main ? 0.022 : cast ? -0.232 : -0.096;
    if (id === 3 && !main) flare = -0.085;
    if (id === 0 && !main) flare = -0.137;
    j["arm" + s].rotation.set(
      forward + stride * 0.46 + dash * 0.34 - reach + 0.015 * breath,
      s * (-0.13 + 0.11 * reach),
      s * (flare + 0.098 * gait + 0.087 * a),
      "YXZ",
    );
    j["elbow" + s].rotation.set(
      -bend - 0.41 * gait + 0.23 * reach - 0.061 * breath,
      -s * 0.057,
      -s * 0.06,
    );
    j["wrist" + s].rotation.set(0, 0, 0);
  }
  if (u.formation) stand(j, id, t, breath);
  else locomotion(j, id, t, clock, gait, course, dash, a, hit);
  if (action) transfer(j, action, gait, id);
  if (u.pace) {
    const { dip, roll, load, lead, lift, body } = u.pace;
    root.position.y -= dip;
    j.spine.rotation.x += 0.027 * u.pace.gather - 0.019 * u.pace.release;
    j.head.rotation.x += 0.022 * u.pace.landing - 0.027 * u.pace.gather;
    root.position.x -= 3.75 * roll;
    root.rotation.z -= 0.046 * roll;
    root.rotation.y += 0.105 * lead * load;
    j.spine.rotation.y -= 0.195 * lead * load;
    j.spine.rotation.x += 0.088 * load;
    j.head.rotation.x -= 0.046 * load + 0.041 * body;
    j.head.rotation.y += 0.09 * lead * load;
    for (const s of [-1, 1]) {
      j["arm" + s].rotation.x += s * lead * (0.153 * load + 0.078 * lift);
      j["elbow" + s].rotation.x -= 0.069 * load + 0.049 * u.pace.landing;
      j["wrist" + s].rotation.y += s * (0.148 * lift - 0.14 * u.pace.release);
    }
  }
  const pivotYaw = root.rotation.y;
  if (action) {
    gesture(j, id, u, swing, action);
    if ((id === 0 && !action.spin) || (id === 2 && action.basic)) {
      const parent = root.quaternion.clone().multiply(j.spine.quaternion);
      for (const s of [-1, 1]) {
        const [x, y, z] = reachTarget(action, id, s);
        const reach = 1 - Math.pow(1 - action.lag, 3.8);
        guideArm(
          j["arm" + s],
          j["elbow" + s],
          j["wrist" + s],
          root,
          j.spine,
          parent,
          v(x, y, z),
          v(s * 0.94, -0.89, -0.52),
          reach,
        );
      }
    }
  }
  // During a full turning cut the feet follow the pelvis. Solving both
  // ankles at fixed world positions would cross the legs at half a turn.
  const turning = exitSpin(motor, root.rotation.y - pivotYaw, action?.spin);
  root.rotation.y = pivotYaw;
  followBody(motor, j, Math.abs(turning) > 0.01);
  j.cape.rotation.set(
    -0.052 - 0.18 * gait - 0.09 * dash - 0.082 * a,
    -0.096 * weight,
    0.039 * weight,
  );
  j.hem.rotation.set(
    -0.14 * gait + 0.13 * weight + 0.036 * breath,
    0.08 * weight,
    0.07 * weight,
  );
  const jump = action?.jump || 0;
  root.userData.air = jump;
  root.position.y -= jump;
  for (const s of [-1, 1]) {
    plant(
      j,
      s,
      id,
      gait,
      phase,
      dash,
      a,
      fallen,
      turning,
      u.pace,
      course,
      action,
    );
    grip(j, s, id, gait, weight, dash, t, swing, u.formation, motor, action);
  }
  if (cast || id === 3)
    fingerPose(j, id, swing, t, gait, u.formation, u.cast || 0);
  if (id === 3 && j.mantle1) {
    for (const s of [-1, 1]) {
      const flap = j["mantle" + s],
        thigh = j["thigh" + s];
      const wind = 0.15 * gait + 0.025 * breath + 0.195 * dash + 0.061 * a;
      flap.quaternion
        .copy(thigh.quaternion)
        .slerp(
          pose(
            wind + 0.101 * gait * sin(clock + 0.45) * s,
            0.026 * breath,
            s * 0.027,
          ),
          0.57,
        );
    }
    // The centre strip lifts above the knee moving forward.
    j.cape.rotation.x -= gait * (0.36 + 0.14 * Math.abs(weight)) + 0.14 * dash;
    j.hem.rotation.x += 0.179 * gait + 0.09 * dash;
  }
  if (cast) {
    for (const s of [-1, 1]) {
      const cloth = s < 0 ? j.cape : j.hem;
      const wave = sin(clock * s + 0.42);
      const flow =
        0.13 * dash +
        0.11 * a +
        gait * (0.175 + 0.079 * wave) +
        0.018 * sin((t * PI) / 2 + s);
      cloth.quaternion
        .copy(j["thigh" + s].quaternion)
        .slerp(
          pose(flow, 0.034 * breath, s * (0.083 * flow + 0.055 * gait)),
          0.58,
        );
    }
  }
  if (u.pace) {
    j.cape.rotation.x -= 0.193 * u.pace.load;
    j.hem.rotation.x += 0.074 * u.pace.lift;
    j.cape.rotation.y += 0.065 * u.pace.roll;
  }
  if (!u.formation) {
    const sway = course?.turn || 0,
      train = sin(clock - 1.04) * gait;
    j.cape.rotation.y +=
      0.215 * sway + 0.1 * train + (action?.twist || 0) * 0.71;
    j.cape.rotation.z -= 0.21 * sway + 0.082 * train;
    j.hem.rotation.z += 0.125 * sway - 0.065 * train;
    j.hem.rotation.x +=
      0.055 * gait * cos(2 * clock - 0.85) + 0.035 * (motor?.impact || 0);
  }
  followCloth(motor, j);
  root.position.y += jump;
  root.rotation.y += turning;
  if (fallen) {
    root.rotation.x -= 1.5 * fallen;
    root.position.y -= (root.userData.rest.y - 15) * fallen;
    j.head.rotation.x += 0.31 * fallen;
    j["arm-1"].rotation.z -= 0.55 * fallen;
    j.arm1.rotation.z += 0.49 * fallen;
  }
}

// Shift the weight between planted feet. The gaze follows the blade,
// then returns to the viewer. Each guard has its own breathing phase.
function stand(j, id, t, breath) {
  const root = j.root;
  const pulse = t * (0.764 + 0.065 * id) + 2.221 * id;
  const shift = sin(pulse);
  const watch = smooth(0.2, 0.81, sin(0.701 * pulse + 2.21));
  const dx = [3.66, -3.04, -2.44, -1.93, 2.56][id] + 0.82 * shift;
  root.position.x += dx;
  root.position.y -= [0.44, 0.25, 4.4, 0.53, 1.19][id] + 0.11 * shift;
  root.rotation.z +=
    [-0.013, 0.028, -0.041, 0.034, -0.028][id] + 0.007 * cos(pulse);
  j.spine.rotation.x += [0.021, -0.024, 0.068, 0.004, -0.033][id];
  j.spine.rotation.y += [-0.08, 0.06, 0.356, 0.09, -0.086][id] + 0.029 * shift;
  j.spine.rotation.z +=
    [-0.011, 0.025, -0.002, -0.019, 0.106][id] - 0.008 * shift;
  j.head.rotation.y +=
    [0.221, -0.297, -0.579, 0.178, 0.301][id] +
    [0.14, -0.208, 0.193, -0.149, -0.191][id] * watch;
  j.head.rotation.x +=
    [-0.045, 0.029, 0.116, -0.118, 0.059][id] +
    [0.041, 0.213, 0.049, 0.083, 0.182][id] * watch;
  j.head.rotation.z += [0, 0.049, 0.02, -0.047, -0.026][id] - 0.02 * watch;
  j.arm1.rotation.x += [0.136, 0.056, -0.127, -0.041, -0.1][id];
  j.elbow1.rotation.x += [-0.05, -0.021, 0.12, -0.32, -0.08][id];
  j["elbow-1"].rotation.x += [-0.24, -0.758, 0.082, 0.11, -0.743][id];
  j["arm-1"].rotation.z += [0.026, -0.137, -0.062, -0.054, -0.087][id];
  const parent = root.quaternion.clone().multiply(j.spine.quaternion);
  function reach(s, x, y, z, px = s * 0.89, py = -0.71, pz = -0.43) {
    const grip = v(
      x + 0.73 * shift,
      y + 1.38 * breath + 0.337 * shift,
      z + 0.71 * cos(pulse),
    );
    guideArm(
      j["arm" + s],
      j["elbow" + s],
      j["wrist" + s],
      root,
      j.spine,
      parent,
      grip,
      v(px, py, pz),
      1,
    );
  }
  switch (id) {
    case 0:
      reach(1, 24, 103, 27);
      reach(-1, -20, 107, 33);
      break;
    case 1:
      j["elbow-1"].rotation.y += 0.015;
      j["elbow-1"].rotation.z -= 0.081;
      j["arm-1"].rotation.x -= 0.092;
      j["arm-1"].rotation.y += 0.09;
      break;
    case 2:
      reach(1, 24, 86, 18);
      reach(-1, -13 + 1.68 * shift, 112 + 1.13 * watch, 33, -1, -0.944, -0.34);
      break;
    case 3:
      reach(1, 31, 111, 22);
      reach(-1, -24, 94, 15);
      break;
    case 4:
      j["elbow-1"].rotation.z += 0.087;
      j.arm1.rotation.z += 0.147;
      break;
  }
}

function guideArm(arm, elbow, wrist, root, spine, parent, target, pole, raise) {
  const pivot = arm.position
    .clone()
    .applyQuaternion(parent)
    .add(root.position)
    .add(spine.position.clone().applyQuaternion(root.quaternion));
  const line = target.sub(pivot),
    A = elbow.position.length(),
    B = wrist.position.length();
  const D = clamp(line.length(), Math.abs(A - B) + 0.09, A + B - 0.25);
  const direction = line.normalize(),
    along = (D * D + A * A - B * B) / (2 * D);
  pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  const armLine = direction
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, sqrt(max(0, A * A - along * along)));
  const fore = direction.clone().multiplyScalar(D).sub(armLine);
  const upper = new Quaternion().setFromUnitVectors(
    elbow.position.clone().normalize(),
    armLine.normalize(),
  );
  const lower = new Quaternion().setFromUnitVectors(
    wrist.position.clone().normalize(),
    fore.normalize(),
  );
  const bend = upper.clone().invert().multiply(lower);
  arm.quaternion.slerp(parent.clone().invert().multiply(upper), raise);
  elbow.quaternion.slerp(bend, raise);
}
// World-space arm targets are expressed in model coordinates. Resolve
// both elbows in the shoulder plane, then retarget the grip and nock.
function archery(j, progress, contact, period, stagger) {
  const raise =
    smooth(0.013, 0.233, progress) *
    (1 - smooth(0.81, 1, progress)) *
    (1 - stagger);
  const draw = smooth(0.236, 0.602, progress),
    loose = smooth(contact, contact + 0.061, progress);
  const load =
    smooth(0.187, 0.234, progress) *
    (1 - smooth(contact, contact + 0.029, progress)) *
    (1 - stagger);
  const root = j.root,
    spine = j.spine;
  const parent = root.quaternion.clone().multiply(spine.quaternion);
  const height = mix(105, 129, draw);
  for (const s of [-1, 1]) {
    const arm = j["arm" + s],
      elbow = j["elbow" + s],
      wrist = j["wrist" + s];
    if (raise > 0) {
      const target = v(
        -8,
        height + (s < 0 ? 1.4 : 0),
        s < 0 ? mix(20, -2, draw) - loose * 7 : mix(32, 60, draw),
      );
      const pole =
        s < 0 ? v(-1, -0.75 + 1.19 * draw, -0.57) : v(0.91, -0.69, -0.41);
      guideArm(arm, elbow, wrist, root, spine, parent, target, pole, raise);
      if (s === 1) {
        const fore = parent
          .clone()
          .multiply(arm.quaternion)
          .multiply(elbow.quaternion);
        wrist.quaternion.slerp(
          fore.invert().multiply(pose(0, -0.181, -0.036)),
          raise,
        );
      }
    }
  }
  const match = j.wrist1.worldToLocal(j["palm-1"].getWorldPosition(v()));
  j.nock.position.copy(j.nock.userData.rest).lerp(match, load);
  j.nock.userData.pull = load;
  j.nock.userData.release = (progress - contact) * period;
}
// Anticipation and recovery are tied to attack telegraphs in enemies.js.
// Distances are converted to bind space so the taller bosses take longer
// strides than their escort. A stagger interrupts a raised weapon.
function hostile(j, u, id, t, fallen, gait, scale, motor) {
  const root = j.root,
    boss = id < 10;
  const pike = id === 8 || id === 18,
    archer = id === 14,
    maul = id === 6 || id === 13;
  const shield = id === 10 || id === 15;
  const caster = id === 7 || id === 12 || id === 20;
  const claw = id === 11;
  const period =
    u.swingDuration ||
    (boss
      ? 1.15
      : u.ally
        ? 0.24
        : [
            0.5,
            0.43,
            0.51,
            0.9,
            archeryDuration,
            0.74,
            0.63,
            0.9,
            0.86,
            0.61,
            0.89,
          ][id - 10] || 0.7);
  const progress = u.attack > 0 ? clamp(1 - u.attack / period, 0, 1) : 0;
  const contact = boss
    ? clamp(
        {
          碎地: 0.73,
          横扫: 0.94,
          断头冲锋: 0.93,
          冰锥风暴: 0.82,
          光翼斩: 1.04,
          神罚: 0.91,
          毒荆蔓延: 1.1,
        }[u.casting] / 1.15 || 0.792,
        0.56,
        0.88,
      )
    : ([
        0.866,
        0.79,
        0.73,
        0.88,
        projectileDelay / archeryDuration,
        0.881,
        0.85,
        0.86,
        0.9,
        0.87,
        0.87,
      ][id - 10] ?? 0.8);
  const stagger = smooth(0, 0.28, u.stagger || 0);
  const recoil = motor?.impact ?? clamp((u.flash || 0) * 8, 0, 1);
  const wind =
    smooth(0.02, contact * 0.61, progress) *
    (1 - smooth(contact - 0.18, contact + 0.025, progress)) *
    (1 - stagger);
  const swing =
    (smooth(contact - 0.19, contact + 0.02, progress) -
      smooth(contact + 0.03, 1, progress)) *
    (1 - stagger);
  const crash = max(swing, min(1, (u.impact || 0) * 7));
  const rush = u.rush ? 1 : 0;
  const phase = motor?.phase ?? (u.walk || 0) / (151 * max(0.45, scale));
  const f = phase * 2 * PI,
    shift = cos(f - 0.7) * gait;
  const breath = sin(
    t * (id === 6 ? 1.49 : id === 11 ? 4.3 : 2.14) + (u.seed || id),
  );
  const lean = claw
    ? 0.396
    : id === 7
      ? 0.214
      : pike
        ? -0.022
        : id === 9
          ? 0.12
          : maul
            ? 0.126
            : 0.068;
  const twist = archer
    ? -0.923 *
      smooth(0.06, 0.45, progress) *
      (1 - smooth(0.824, 1, progress)) *
      (1 - stagger)
    : (caster ? 0.32 : archer ? -0.6 : pike ? 0.5 : 0.68) * wind -
      (pike ? 0.32 : 0.72) * crash;
  const strength = clamp(wind + crash, 0, 1);
  root.position.copy(root.userData.rest);
  root.position.x += 2.08 * sin(f - 0.26) * gait;
  root.position.y +=
    -1.91 +
    0.6 * breath -
    6.3 * gait -
    3.62 * cos(2 * f - 2.07) * gait -
    4.8 * wind -
    7.11 * crash -
    13.4 * stagger -
    10 * rush;
  root.rotation.set(
    0,
    -0.183 * shift + 0.168 * twist,
    0.053 * gait * sin(f + 0.35),
  );
  j.spine.rotation.set(
    lean +
      0.178 * gait +
      0.31 * rush +
      0.031 * breath -
      0.277 * recoil +
      0.379 * stagger -
      0.23 * wind +
      crash * (maul ? 0.526 : 0.297),
    0.331 * shift + twist,
    0.09 * recoil - 0.05 * wind + 0.074 * crash,
  );
  j.head.rotation.set(
    -lean * 0.65 -
      0.109 * gait -
      0.177 * rush +
      0.067 +
      0.19 * recoil +
      0.41 * stagger +
      0.115 * wind -
      0.061 * breath,
    -0.53 * twist - 0.117 * shift + 0.048 * breath,
    0.027 * breath - 0.15 * stagger,
  );
  if (motor) {
    j.head.rotation.y += 0.43 * motor.ahead;
    j.spine.rotation.y += 0.18 * motor.ahead;
    j.spine.rotation.z -= 0.065 * motor.bank;
    root.rotation.y += gait * motor.side * 0.31;
  }
  for (const s of [-1, 1]) {
    const handed = s === 1,
      main = handed || claw,
      drive = shift * s * (1 - strength);
    const arm = j["arm" + s],
      elbow = j["elbow" + s],
      hand = j["palm" + s],
      turn = j["wrist" + s];
    let a = handed ? -0.184 : shield ? -0.31 : -0.056;
    let b = handed ? 0.575 : shield ? 0.894 : 0.349;
    let flare = -0.14,
      yaw = -0.072;
    if (main) {
      a -=
        wind * (maul ? 1.88 : caster ? 1.21 : pike ? 0.39 : 0.96) +
        crash * (pike ? 1.32 : 0.91);
      flare += wind * (maul ? 0.2 : caster ? 0.61 : 0.91) - crash * 0.138;
      b += wind * 0.425 - crash * 0.31;
      yaw += wind * 0.237 - crash * 0.46;
      if (archer) {
        a = -0.48 - 1.14 * strength;
        b = 0.379 * (1 - strength);
        flare = -0.139;
      }
    } else if (archer) {
      a -= wind * 0.6 + crash * 0.84;
      b += wind * 1.53;
      flare += 0.74 * wind;
    } else {
      a -= wind * (caster ? 1.13 : 0.33);
      b += 0.44 * wind;
      flare += 0.65 * crash + 0.21 * wind;
    }
    arm.rotation.set(
      a + 0.415 * drive + 0.135 * rush + 0.157 * stagger + 0.032 * breath,
      yaw * s,
      s * (flare + 0.12 * gait + 0.174 * stagger),
      "YXZ",
    );
    elbow.rotation.set(
      -b - 0.32 * gait - 0.062 * breath,
      -s * 0.056,
      -s * 0.041,
    );
    hand.rotation.set(
      0.06 * drive + 0.15 * crash,
      -0.147 * s * wind,
      -s * 0.083,
    );
    let x = caster
      ? 0.107
      : pike
        ? 0.392
        : archer
          ? 0.172
          : maul
            ? 0.89
            : 0.657;
    let y = archer ? -0.33 : 0.34,
      z = caster ? -0.148 : maul ? -0.395 : -0.213;
    if (shield && !handed) {
      x = 0.05;
      y = 0.9;
      z = -0.11;
    } else if (handed) {
      x += 0.21 * gait + 0.096 * drive + 0.34 * rush + 0.228 * stagger;
      if (pike) {
        x += wind * 0.323 + 1.155 * crash;
        z += 0.245 * crash;
      } else if (caster) {
        x -= 0.42 * wind - 0.838 * crash;
        z -= 0.355 * wind;
      } else if (archer) {
        x -= 0.129 * wind;
        z += 0.187 * crash;
      } else if (maul) {
        x += -1.17 * wind + 1.13 * crash;
        z += 0.086 * wind;
      } else {
        x += 0.54 * wind + 1.11 * crash;
        y += 1.19 * wind - 1.28 * crash;
        z -= 0.321 * wind - 0.164 * crash;
      }
    }
    if (!archer) {
      followRotation(motor, arm.name, arm.quaternion, 84, boss ? 18 : 21);
      followRotation(motor, elbow.name, elbow.quaternion, 71, 20);
    }
    const tool = pose(x, y, z);
    if (!archer) followRotation(motor, "prop" + s, tool, 77, boss ? 19 : 25);
    turn.quaternion
      .copy(j.spine.quaternion)
      .multiply(arm.quaternion)
      .multiply(elbow.quaternion)
      .invert()
      .multiply(tool);
    const wing = j["wing" + s];
    if (wing) {
      const rhythm = t * (id === 8 ? 1.81 : 2.49) + 0.2 * s;
      const flap = sin(rhythm);
      const pinion = j["pinion" + s];
      if (pinion)
        pinion.rotation.set(
          0.056 * sin(rhythm - 0.64) - 0.29 * wind,
          s *
            (0.119 * sin(rhythm - 0.867) +
              0.31 * crash +
              0.21 * fallen -
              0.17 * wind),
          s *
            (-0.053 + 0.086 * sin(rhythm - 0.73) + 0.125 * wind - 0.04 * crash),
        );
      wing.rotation.set(
        -0.071 * breath - 0.113 * wind,
        s *
          (0.27 +
            0.08 * flap -
            0.36 * wind +
            0.375 * crash +
            0.541 * stagger +
            0.46 * fallen),
        s *
          (-0.117 +
            0.061 * flap +
            0.183 * wind -
            0.196 * crash -
            0.31 * stagger),
      );
    }
    plant(j, s, id, gait, phase, rush, strength, fallen, 0, null, motor);
  }
  if (archer && j.nock) archery(j, progress, contact, period, stagger);
  j.cape.rotation.set(
    -0.055 - 0.12 * gait - 0.155 * crash,
    0.145 * twist,
    0.034 * shift,
  );
  j.hem.rotation.set(
    -0.16 * gait + 0.14 * shift + 0.06 * breath,
    0.07 * shift,
    0.065 * shift,
  );
  if (fallen) {
    root.rotation.x -= 1.49 * fallen;
    root.position.y -= (root.userData.rest.y - 16) * fallen;
    j.head.rotation.x += 0.33 * fallen;
    j["arm-1"].rotation.z -= 0.57 * fallen;
    j.arm1.rotation.z += 0.386 * fallen;
  }
}
