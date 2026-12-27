import { lands } from "./lands.js";

// Both routes lead to the real campaign boss. A hunting victory must never
// silently light an altar or mark a side activity complete in the saved field.
export const firstHunt = 40;
export const foeName = (l) => lands[l].boss.split(" · ").at(-1);
export function canChallenge(run) {
  if (
    !run ||
    run.cleared ||
    run.choices ||
    run.challenge ||
    run.arena ||
    run.vault
  )
    return false;
  return (
    (run.l === 0 && run.kills >= firstHunt) ||
    run.stage.done.length === lands[run.l].goals.length
  );
}
