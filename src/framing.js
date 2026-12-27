import { clamp } from "./geometry.js";
// Raised hammer heads, scythe blades and the enemy's overhead swings reach
// above their bind pose. Reserve room for the full arc before it arrives.
// Per actor: rest height, half-length at full extension and zoom weight.
const lifts = [
  115, 115, 88, 117, 124, 93, 124, 116, 104, 104, 88, 88, 112, 126, 88, 88, 44,
  34, 94, 44, 113,
];
const ease = (x) => x * x * (3 - 2 * x);

export function portraitLens(id, zoom, tilt, framing) {
  const animal = id === 16 || id === 17 || id === 19;
  const rest = animal
    ? id === 17
      ? 34
      : 44
    : id === 8 || id === 9
      ? 104
      : id >= 5 && id < 10
        ? 93
        : 88;
  // Honour a manually composed close-up.
  const span =
    framing *
    clamp((1.26 - zoom) / 0.25, 0, 1) *
    clamp((1 - tilt) / 0.55, 0, 1);
  const base = rest + (lifts[id] - rest) * span;
  if (id >= 5 && id < 10) zoom *= id >= 8 ? 0.79 : 0.896;
  if (animal) zoom *= id === 17 ? 1.2 : 1.32;
  zoom *=
    1 -
    span * Math.max(0, 1 - 100 / lifts[id]) * (id >= 5 && id < 10 ? 0.66 : 1);
  return { base, zoom };
}

export function preparePortrait(view, dt) {
  if (view.swing > 0.01) view.resume = 0.24;
  else view.resume = Math.max(0, view.resume - dt);
  const d = view.swing > 0 || view.resume > 0 ? dt / 0.165 : -dt / 0.438;
  view.framing = clamp(view.framing + d, 0, 1);
  return ease(view.framing);
}
