import { curveSample } from "./choreography.js";
import { clamp } from "./geometry.js";
// Additive animation applied above locomotion. Values are local radians at
// wind-up, contact, follow-through and recovery, independent of frame rate.
const frames = [
  // spine yaw, pitch, upper arm, outward angle, elbow, wrist pronation, off hand
  [
    [-0.66, -0.19, -0.31, 0.57, -0.24, 0.38, 0.1],
    [0.68, 0.21, 0.27, 0.32, 0.18, -0.73, -0.37],
    [0.32, 0.07, 0.12, -0.09, -0.04, -0.42, -0.17],
  ],
  [
    [0.37, -0.21, -0.53, 0.1, -0.49, 0.29, -0.81],
    [-0.34, 0.12, 0.55, 0.37, -0.17, 0.09, -0.52],
    [-0.25, 0.08, 0.33, 0.38, -0.12, 0.16, 0.31],
  ],
  [
    [-0.64, 0.08, 0.44, 0.37, -0.35, -0.91, -0.89],
    [0.95, 0.39, -0.14, -0.39, 0.38, 0.72, 0.65],
    [0.65, 0.16, 0.24, 0.25, 0.23, 0.36, 0.12],
  ],
  [
    [-0.21, -0.48, -0.91, 0.02, -0.64, 0.22, -0.47],
    [0.42, 0.67, 0.34, -0.35, 0.42, -0.37, 0.56],
    [0.17, 0.31, 0.45, -0.22, 0.22, -0.22, 0.33],
  ],
  [
    [0.63, -0.12, -0.19, 0.46, -0.13, 0.48, -0.36],
    [-0.7, -0.47, -0.64, 0.16, -0.27, 0.24, -0.29],
    [-0.29, 0.07, 0.28, 0.43, -0.03, 0.11, 0.4],
  ],
];
const sinWeight = (t) => Math.sin(Math.PI * t);
// Integrate a smooth acceleration ramp into the constant-speed spin.
function rotation(t) {
  const p = 0.082;
  const one = (x) =>
    (x * x * x) / (p * p) - (0.5 * x * x * x * x) / (p * p * p);
  return t < p
    ? one(t) / (1 - p)
    : t > 1 - p
      ? 1 - one(1 - t) / (1 - p)
      : (t - p * 0.5) / (1 - p);
}
const times = [0, 0.23, 0.51, 0.735, 1];
export function gesture(j, id, u, t, action) {
  const sequence = frames[id],
    slot = u.cast || 0;
  const phase = action.spin ? t : action.phase;
  const gain = [0.74, 1, 0.89, 1.02, 1.13][slot] || 0.9;
  const beat = sinWeight(phase);
  const sample = (k) => {
    const offset = [0.043, 0.022, -0.012, -0.013, -0.039, -0.064, -0.021][k];
    return curveSample(times, sequence, k, phase + offset * beat) * gain;
  };
  const handCut = (id === 0 && !action.spin) || (id === 2 && slot === 0);
  const yaw = handCut
    ? -sample(0) * action.sign * (action.heavy ? 0.62 : action.brace ? 0.46 : 1)
    : sample(0);
  const lift = sample(1) + (action.heavy ? 0.22 * action.release : 0);
  const body = j.spine.rotation;
  body.y += yaw;
  body.x += lift;
  j.head.rotation.y -= yaw * 0.6;
  j.head.rotation.x -= lift * 0.58;
  j.arm1.rotation.x += sample(2);
  j.arm1.rotation.z += sample(3);
  j.elbow1.rotation.x += sample(4);
  j.wrist1.rotation.y += sample(5);
  j["arm-1"].rotation.x += sample(6);
  if (id === 2) {
    j["wrist-1"].rotation.y -= sample(5);
    j["arm-1"].rotation.z -= 0.44 * beat;
  }
  if (id === 1 || id === 4) {
    j["elbow-1"].rotation.x += 0.53 * beat;
    j["arm-1"].rotation.z += 0.3 * beat;
  }
  if (id === 4) {
    // Cast Soulfire from the free palm. Carry the crook out to the
    // right, leaving the face above the casting hand, even at full reach.
    j.arm1.rotation.x += beat * [1.18, 0.42, 0.67, 0.9, 0.13][slot];
    j.arm1.rotation.z += beat * [0.59, 0.51, 0.57, 0.29, 0.48][slot];
    j["arm-1"].rotation.x -= beat * [0.49, 0.38, 0.16, 0.21, 0.6][slot];
    if (slot === 2) {
      j.spine.rotation.x += 0.36 * beat;
      j["arm-1"].rotation.y -= 0.31 * beat;
    }
    if (slot === 3)
      j["elbow-1"].rotation.x -= 1.12 * beat * clamp(phase * 3 - 1, 0, 1);
  }
  if (id === 1) {
    if (slot === 1) j["arm-1"].rotation.z += beat * 0.73;
    if (slot === 2) {
      j.spine.rotation.x += 0.43 * beat;
      j.arm1.rotation.x += 0.54 * beat;
    }
    if (slot === 3) {
      j["elbow-1"].rotation.x -= 0.98 * beat;
      j["arm-1"].rotation.z -= 0.51 * beat;
    }
  }
  if (id === 3) {
    if (slot === 2) {
      j["elbow-1"].rotation.x -= 1.15 * beat;
      j["arm-1"].rotation.z -= 0.41 * beat;
    }
    if (slot === 3) j.spine.rotation.x += 0.29 * beat;
    if (slot === 4) j["arm-1"].rotation.x -= 1.31 * beat;
  }
  if (id === 0 && slot === 1) {
    const n = u.turns || 1;
    const spin = n > 1 ? rotation(phase) : phase * phase * (3 - 2 * phase);
    j.root.rotation.y += 2 * Math.PI * n * spin;
    if (n > 1) {
      const reach = Math.min(1, beat * 3);
      j.arm1.rotation.z += 0.593 * reach;
      j["arm-1"].rotation.z -= 0.37 * reach;
      j.spine.rotation.x += 0.083 * reach;
    }
  }
  if (id === 3) j.root.position.y -= Math.max(0, lift) * 9;
  if (slot === 4) j.root.position.y += action.jump;
  if (slot === 2) j["arm-1"].rotation.y += 0.49 * beat;
  if (slot === 3) body.z -= 0.21 * beat;
}
