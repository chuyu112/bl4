import { gloves } from "./gauntlets.js";
import { gorget } from "./gorgets.js";
import { steel, heater } from "./ironwork.js";
import { mount } from "./relics.js";

// Centre of grip to tip. These lengths also anchor the live blade trails.
export const reach = [94, 84, 44, 63, 88];
const sides = [-1, 1],
  cord = 0x241717;
export function equip(g, id) {
  gloves(g, id);
  gorget(g, id);
  for (const side of sides) {
    const index = g.bones.findIndex((j) => j.name === "wrist" + side);
    g.use(index);
    const { x, y, z } = g.bones[index];
    g.at(x, y, z, 0, 1, () => {
      if (side === -1 && id === 0) {
        g.rod([-9, 0, 0], [0, 0, 0], 2.4, 1.52, cord, 0);
        heater(g);
      } else if (id === 2 || id === 0) {
        steel(g, id, side, reach[id]);
      } else if (side === 1) {
        mount(g, id, id === 3 ? -1.145 : id === 4 ? -0.23 : -0.71);
      }
    });
  }
}
