import { Foundry } from "./mesh.js";
import book from "./sculpts.json" with { type: "json" };
// Binary Blender export. Positions use centi-units. A second joint is
// sufficient for these articulated rigid pieces and the cape's flexible seam.
export function sculpt(name) {
  const asset = book[name];
  const bytes = Uint8Array.from(atob(asset.blob), (c) => c.charCodeAt(0));
  const data = new DataView(bytes.buffer),
    g = new Foundry(),
    step = 16;
  g.bones = asset.rig;
  for (let i = 0; i < asset.count * step; i += step) {
    g.use(bytes[i + 11]);
    const color = (bytes[i + 6] << 16) | (bytes[i + 7] << 8) | bytes[i + 8];
    g.point(
      data.getInt16(i, true) * asset.unit,
      data.getInt16(i + 2, true) * asset.unit,
      data.getInt16(i + 4, true) * asset.unit,
      color,
      bytes[i + 9],
      bytes[i + 14] / 255,
      bytes[i + 15] / 255,
    );
    if (g.bones.length && bytes[i + 13])
      g.blend(bytes[i + 12], bytes[i + 13] / 255);
  }
  g.f = Array.from(new Uint16Array(bytes.buffer, asset.count * step));
  const geo = g.finish();
  geo.userData.source = "Blender";
  return geo;
}
