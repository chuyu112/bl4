import { wings, nimbus } from "./flight.js";
import { mount } from "./relics.js";
import { steel, heater } from "./ironwork.js";
const sides = [-1, 1];
export function armHost(g, id) {
  for (let s of sides) {
    const b = g.bones.findIndex((b) => b.name === "wrist" + s);
    const { x, y, z } = g.bones[b];
    g.use(b);
    g.at(x, y, z, 0, 1, () => {
      if (s === -1) {
        if ([10, 15].includes(id)) heater(g, id);
      } else if (id >= 5 && id < 10) {
        mount(g, id, [-1.16, -1.14, -0.4, -0.31, -0.77][id - 5]);
      } else if (id === 13) mount(g, 5, -1.17, 0.83);
      else if (id === 12 || id === 20) mount(g, 7, -0.42, 0.88);
      else if (id === 18) mount(g, 8, -0.22, 0.85);
      else if (id === 10 || id === 15) steel(g, id, s, id === 10 ? 78 : 99);
      else if (id === 14) mount(g, 14, -1.39);
    });
  }
  if (id === 8 || id === 9 || id === 18) wings(g, id);
  if (id === 8) nimbus(g);
}
