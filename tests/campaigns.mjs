import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const script = fileURLToPath(new URL("./campaign.mjs", import.meta.url));
mkdirSync("checks", { recursive: true });
let failures = [];
for (const mode of ["ordinary", "hard"]) {
  for (let h = 0; h < 5; h++) {
    const label = mode + "-" + h,
      flags = mode === "hard" ? ["--hard"] : [];
    const result = spawnSync(process.execPath, [script, String(h), ...flags], {
      encoding: "utf8",
      timeout: 280000,
    });
    const output = (result.stdout || "") + (result.stderr || "");
    writeFileSync("checks/run-" + label + ".log", output);
    if (result.status !== 0) failures.push(label);
    console.log(
      label,
      result.status === 0 ? "passed" : "failed",
      output.split("\n").find((x) => x.includes("熔火王座")) ||
        output.slice(-540),
    );
  }
}
assert.deepEqual(failures, []);
console.log(
  "10 end-to-end campaigns passed from hero selection to the second cycle.",
);
