import * as T from "three";
import { bytesFromBase64 } from "./packing.js";
import sets from "./silhouettes.json" with { type: "json" };

// The depth pass and colour pass use exactly the same deformed positions.
// Only the triangle connectivity of distant shadow casters is simplified.
export function depthMesh(g, id) {
  const data = sets[id];
  if (
    !data ||
    data.vertices !== g.attributes.position.count ||
    data.indices !== g.index.count
  )
    throw Error("Stale silhouette " + id);
  const geo = new T.BufferGeometry();
  for (const key of ["position", "skinIndex", "skinWeight"])
    geo.setAttribute(key, g.attributes[key]);
  const Type = data.bytes === 4 ? Uint32Array : Uint16Array;
  const idx = new Type(bytesFromBase64(data.blob).buffer);
  geo.setIndex(new T.BufferAttribute(idx, 1));
  return geo;
}
export function shadowActor(actor, geo, material) {
  const shadow = new T.SkinnedMesh(geo, material);
  shadow.bind(actor.skeleton, actor.bindMatrix);
  shadow.frustumCulled = false;
  shadow.layers.set(2);
  actor.layers.set(1);
  actor.add(shadow);
  return shadow;
}
