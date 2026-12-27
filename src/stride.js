import { clamp } from "./geometry.js";

const { sin, cos, PI, min, max, abs } = Math;
const ease = (v) => v * v * (3 - 2 * v);
const smoother = (v) => v * v * v * (10 + v * (-15 + 6 * v));

// The model uses centimetres in its own bind space. In support the foot
// moves exactly opposite to the body. The return curve has the same
// velocity and acceleration at both contacts, including the wrap at zero.
export function strideAt(s, phase, stride, lateral = 0, forward = 1) {
  const offset = phase + (s < 0 ? 0.5 : 0);
  const u = offset - Math.floor(offset);
  const cross = abs(lateral);
  const support = clamp((60 - 19 * cross) / stride, 0.245, 0.44);
  const swing = clamp((u - support) / (1 - support), 0, 1);
  const pass = sin(PI * swing);
  const push = (support * 0.5 - u + smoother(swing)) * stride;
  const drive = clamp((stride - 128) / 82, 0, 1);
  const high = pass * pass * (1 + 0.57 * cos(PI * swing));
  const arc = high * (16.8 + 11.3 * drive) * (1 - 0.29 * cross);
  const angle = sin(2 * PI * swing);
  const roll = (0.41 * high + 0.46 * angle * pass) * forward;
  const toe = max(0, roll) * 6.5 + max(0, -roll) * 3;
  return {
    u,
    support,
    swing,
    lift: arc + toe,
    x: lateral * push + s * (cross * 6.1 + pass * pass * 1.7),
    z: forward * push + cross * s * 12.25 + 2.8 * high * forward,
    pitch: roll,
    yaw: lateral * (0.32 * forward + 0.12) - s * cross * 0.09,
    roll: -lateral * pass * 0.163,
    plant: u <= support,
  };
}

// A boot has a short finite contact patch. Pin it in world coordinates
// as the pelvis turns. A long pivot releases the heel rather than pulling
// the knee through the other leg. The swing carries the remaining offset.
export function pinFoot(motor, side, ankle, gait, stride, free) {
  const pin = motor.pins[+(side > 0)],
    { x, z, heading, scale } = motor;
  const C = cos(heading),
    S = sin(heading);
  const wx = x + (ankle.x * C + ankle.z * S) * scale;
  const wz = z + (ankle.z * C - ankle.x * S) * scale;
  const lock = stride.plant && gait > 0.87 && !free;
  if (lock && pin.down) {
    const dx = (pin.x - wx) / scale,
      dz = (pin.z - wz) / scale;
    const gain = min(1, 13.5 / (Math.hypot(dx, dz) || 1));
    pin.dx = (dx * C - dz * S) * gain;
    pin.dz = (dx * S + dz * C) * gain;
  } else if (lock) {
    pin.x = wx;
    pin.z = wz;
    pin.dx = pin.dz = 0;
  } else {
    const fade = free ? 0 : 1 - ease(min(1, stride.swing * 2.4));
    if (pin.down) {
      pin.releasedX = pin.dx;
      pin.releasedZ = pin.dz;
    }
    if (!stride.swing || gait < 0.82 || free) {
      pin.releasedX = pin.releasedZ = 0;
    }
    pin.dx = (pin.releasedX || 0) * fade;
    pin.dz = (pin.releasedZ || 0) * fade;
  }
  pin.down = lock;
  ankle.x += pin.dx;
  ankle.z += pin.dz;
}
