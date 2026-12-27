// World positions and yaw angles in hero order. The heading oscillates
// within a narrow range to leave all five faces visible.
export { default as formationMarks } from "./formation.json" with { type: "json" };
export const formationTurn = (t) => 0.134 * Math.sin(t * 0.184);
