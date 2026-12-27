// Coordinates are centimetres. One deliberate pace, with the rear foot
// brought forward first. Reversing time also covers changing selection
// halfway through the step without teleporting either ankle.
export const order = [2, 1, 0, 3, 4];
export const paceTime = 0.84;
const ease = (from, to, x) => {
  const u = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return u * u * (3 - 2 * u);
};
export function approach(id, fraction, heading) {
  const lead = [1, 1, -1, 1, -1][id],
    distance = [44, 43, 49, 46, 44][id];
  const p = fraction,
    body = ease(0.066, 0.94, p);
  const step = ease(0.051, 0.534, p),
    follow = ease(0.516, 0.966, p);
  const forward = Math.sin(Math.PI * step),
    catchup = Math.sin(Math.PI * follow);
  const roll = Math.sin(2 * Math.PI * ease(0, 1, p)) * lead;
  const gather = Math.sin(Math.PI * ease(0, 0.23, p)),
    landing = Math.sin(Math.PI * ease(0.38, 0.69, p));
  const release = Math.sin(Math.PI * ease(0.8, 1, p));
  // Keep the movement parallel to the player's line of sight even when
  // the head is turned. Inverse yaw puts the two pins into local space.
  const side = -Math.sin(heading),
    ahead = Math.cos(heading);
  const foot = (s) => {
    const u = s === lead ? step : follow;
    const delta = (u - body) * distance;
    return {
      x: delta * side,
      z: delta * ahead,
      up: Math.sin(u * Math.PI) * (s === lead ? 10.8 : 7.65),
      pitch: Math.sin(u * Math.PI * 2) * 0.22,
    };
  };
  return {
    z: distance * body,
    body,
    roll,
    lead,
    step,
    follow,
    plant: [foot(-1), foot(1)],
    load: Math.sin(Math.PI * ease(0, 1, p)),
    gather,
    landing,
    release,
    dip:
      0.9 * gather +
      0.82 * landing +
      0.69 * release +
      2.5 * (forward + catchup) +
      4.9 * (step - follow) +
      1.4 * Math.sin(Math.PI * p),
    lift: forward - catchup,
  };
}
export function advance(previous, selected, dt) {
  return Math.min(
    1,
    Math.max(0, previous + ((selected ? 1 : -1) * dt) / paceTime),
  );
}
export const settle = (u) => ease(0.47, 1.04, u);
