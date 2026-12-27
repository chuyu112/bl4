const { sin, cos, PI, abs } = Math;
const stance = [0.94, 0.81, 1.22, 1.03, 0.84];
const shield = [0.57, 0.86, 0.99, 0.74, 0.81];

// Lead a change of direction with the eyes, let the clavicles carry the
// load of the weapon and keep the head more stable than the ribs.
export function locomotion(j, id, t, clock, gait, motor, dash, load, hit) {
  const root = j.root,
    spine = j.spine.rotation,
    head = j.head.rotation;
  const bank = motor?.bank || 0,
    aim = motor?.ahead || 0,
    turn = motor?.turn || 0;
  const brake = motor?.pitch || 0;
  const left = (motor?.side || 0) * gait;
  const stride = motor?.forward ?? 1;
  const drive = (motor?.speed ?? 0.76) * gait;
  const balance = stance[id],
    free = 1 - load;
  const carry = sin(clock - 0.74) * gait,
    bounce = cos(2 * clock - 1.26) * gait;
  const rest = (1 - gait) * free * (1 - dash);
  const inhale = sin(PI * 0.5 * t + 0.77 * id - 0.47);
  const settle = sin(PI * 0.5 * t + 0.77 * id - 1.46);
  root.position.x +=
    1.68 * carry + left * 1.56 + 0.86 * settle * rest + turn * 1.54;
  root.position.z +=
    2.46 * drive * stride +
    1.42 * bounce -
    2.55 * hit +
    1.22 * inhale * rest +
    2.6 * brake;
  root.position.y -=
    0.94 * gait +
    2.62 * drive +
    3.1 * abs(brake) +
    2.15 * abs(left) +
    hit * 1.65 +
    0.37 * settle * rest;
  root.rotation.y +=
    0.51 * left * stride -
    0.052 * gait * sin(clock + 0.37) +
    0.038 * settle * rest;
  root.rotation.z += 0.058 * gait * cos(clock + 0.32) - bank * 0.065;
  spine.x +=
    0.11 * drive * stride -
    0.142 * (1 - stride) * gait +
    brake * 0.54 +
    balance * (0.023 * bounce + 0.012 * inhale * rest);
  spine.z -= bank * 0.123 + 0.035 * carry + 0.019 * inhale * rest + 0.13 * dash;
  spine.y +=
    0.32 * aim -
    0.41 * left * stride -
    0.07 * turn +
    0.055 * inhale * rest +
    0.06 * gait * sin(clock - 0.52);
  head.y += aim * 0.47 - 0.066 * turn - 0.042 * inhale * rest;
  head.x +=
    -0.084 * drive * stride +
    0.103 * (1 - stride) * gait -
    0.29 * brake -
    0.028 * bounce +
    0.022 * settle * rest;
  head.z += 0.068 * bank - 0.026 * carry;
  for (const side of [-1, 1]) {
    const arm = j["arm" + side].rotation,
      elbow = j["elbow" + side].rotation;
    const power = (side < 0 ? shield[id] : id === 2 ? 1 : 0.74) * balance;
    const cycle = side * gait * free;
    const drag = sin(clock - 0.12) * cycle;
    const pickup = cos(clock - 0.94) * cycle;
    // When backing away the opposite arm still meets the leading knee.
    arm.x +=
      0.46 * (stride - 1) * cycle * cos(clock - 0.7) +
      0.138 * drag * power +
      0.079 * pickup * power +
      0.042 * settle * rest * side;
    arm.z +=
      side * (0.051 * drive * free + 0.039 * settle * rest) +
      0.117 * bank +
      0.054 * drag -
      0.154 * side * hit;
    arm.y += 0.08 * drag + 0.11 * turn - 0.074 * inhale * rest * side;
    elbow.x +=
      0.263 * pickup * power -
      0.068 * drag +
      0.047 * inhale * side * rest -
      0.12 * abs(bank);
    elbow.z += side * 0.05 * gait * sin(clock * 2 - 1.42);
  }
}
