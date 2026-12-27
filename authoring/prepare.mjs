import { blank, animate } from "./legacy.mjs";
import { puppet } from "../src/mesh.js";
import fs from "node:fs";
const items = [];
for (let h = 0; h < 5; h++) {
  const g = blank(h),
    rig = g.userData.rig,
    data = { rig, tri: Array.from(g.index.array), frames: [] };
  for (let k of ["position", "uv", "ink", "skinIndex", "skinWeight"])
    data[k] = Array.from(g.attributes[k].array);
  const m = puppet(g);
  for (let i = 0; i <= 96; i++) {
    const t = i / 24,
      atk = i <= 24 || i === 96 ? 0 : 1 - ((i - 24) % 24) / 24,
      cast = Math.floor((i - 24) / 24);
    animate(
      m,
      {
        walk: t * 125.66,
        moving: i < 24,
        attack: atk,
        swingDuration: 1,
        cast: cast === 0 ? 0 : cast === 1 ? 1 : 4,
      },
      h,
      t,
      0.04,
      0,
    );
    data.frames.push(
      rig.map(({ name }) => {
        const p = m.userData.pose[name],
          a = p.position.clone().sub(p.userData.rest),
          q = p.quaternion;
        return [a.x, -a.z, a.y, q.w, q.x, -q.z, q.y];
      }),
    );
  }
  items.push(data);
}
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync("checks/bind.json", JSON.stringify(items));
