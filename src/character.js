import { bytesFromBase64 } from "./packing.js";
import { mandibles } from "./predators.js";
import { armHost } from "./tyrants.js";
// The glTF authoring export, camp gallery and battle view share this decoder.
// Bind positions are absolute, in game centimetres, and +Z points forward.
import { Foundry } from "./mesh.js";
import { equip } from "./regalia.js";
import roster from "./figures.json" with { type: "json" };

export function character(id) {
  const asset = roster[id];
  if (!asset || asset.source !== "TripoSG") throw Error("Missing hero " + id);
  const bytes = bytesFromBase64(asset.blob);
  const data = new DataView(bytes.buffer);
  const stride = 24,
    end = stride * asset.count;
  const g = new Foundry();
  g.bones = asset.rig.slice();
  for (let i = 0; i < end; i += stride) {
    g.p.push(
      data.getInt16(i, true) / 160,
      data.getInt16(i + 2, true) / 160,
      data.getInt16(i + 4, true) / 160,
    );
    g.uv.push(
      data.getUint16(i + 10, true) / 65535,
      data.getUint16(i + 12, true) / 65535,
    );
    g.j.push(bytes[i + 14], bytes[i + 15], bytes[i + 16], bytes[i + 17]);
    g.w.push(
      bytes[i + 18] / 255,
      bytes[i + 19] / 255,
      bytes[i + 20] / 255,
      bytes[i + 21] / 255,
    );
    // Ambient visibility, skin coverage, side blend, material slot.
    g.ink.push(
      bytes[i + 9] / 255,
      bytes[i + 22] / 255,
      bytes[i + 23] / 255,
      18,
    );
  }
  const Index = asset.indexBytes === 4 ? Uint32Array : Uint16Array;
  g.f = Array.from(new Index(bytes.buffer, end));
  if (id < 5) equip(g, id);
  else if (!asset.feet) armHost(g, id);
  else if (id === 17) mandibles(g);
  const geometry = g.finish(),
    normal = geometry.attributes.normal;
  // Restore pre-atlas vertex normals so that UV islands do not look faceted.
  for (let i = 0, j = 0; i < end; i += stride, j++) {
    normal.setXYZ(
      j,
      data.getInt8(i + 6) / 127,
      data.getInt8(i + 7) / 127,
      data.getInt8(i + 8) / 127,
    );
  }
  // The deep sides of a shaft or axe need their own brushed metal.
  // Measure how much surface area was lost in the profile projection.
  for (const { first, last, x, z } of g.edges || []) {
    for (let i = first; i < last; i++) {
      const area = Math.abs(normal.getX(i) * x + normal.getZ(i) * z);
      geometry.attributes.ink.setY(i, Math.min(1, area));
    }
  }
  const sockets = {};
  const { position, skinIndex } = geometry.attributes;
  for (const s of id === 2 ? [-1, 1] : [1]) {
    const bone = g.bones.findIndex((a) => a.name === "wrist" + s),
      origin = g.bones[bone];
    if (!origin) continue;
    let tip = -1;
    for (let i = asset.count; i < position.count; i++) {
      if (
        skinIndex.getX(i) === bone &&
        (tip < 0 || position.getY(i) > position.getY(tip))
      )
        tip = i;
    }
    if (tip >= 0)
      sockets[s] = [
        position.getX(tip) - origin.x,
        position.getY(tip) - origin.y,
        position.getZ(tip) - origin.z,
      ];
  }
  Object.assign(geometry.userData, {
    sockets,
    digits: g.digits,
    flight: g.flight,
    feet: asset.feet,
    height: asset.height,
    lids: asset.lids,
    source: asset.source,
    assetName: asset.name,
    bodyVertices: asset.count,
    bodyTris: asset.tris,
    sourceDigest: asset.sha256,
    raw: asset.raw,
    head: asset.head,
  });
  return geometry;
}
