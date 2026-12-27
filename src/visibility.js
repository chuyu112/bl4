// Terrain stamps and hostile telegraphs are composited above the WebGL
// canvas. Project the live torso, head and limb joints onto this layer to
// attenuate only the ink covering the fighter. Keep the foot ring and UI.
let brush;
function makeBrush() {
  const a = document.createElement("canvas");
  a.width = a.height = 96;
  const g = a.getContext("2d"),
    r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  r.addColorStop(0, "rgba(0,0,0,.99)");
  r.addColorStop(0.42, "rgba(0,0,0,.93)");
  r.addColorStop(0.71, "rgba(0,0,0,.48)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 96, 96);
  return a;
}

export function reveal(ctx, realm, view, p, amount = 1) {
  const actor = realm.models.get(p);
  if (!actor) return;
  const pose = actor.userData.pose,
    ref = actor.geometry.userData;
  if (!pose.head || ref.feet) return;
  const width = 720 + (realm.camera.userData.pad || 0);
  const x = realm.camera.matrixWorldInverse.elements;
  const scale = actor.scale.x * view.zoom;
  brush ??= makeBrush();
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = amount;
  function shade(j, h, r) {
    const transform = pose[j].matrixWorld.elements;
    const a = transform[12] + h * transform[4],
      b = transform[13] + h * transform[5],
      c = transform[14] + h * transform[6];
    const u = 720 + (x[0] * a + x[4] * b + x[8] * c + x[12]) * view.zoom;
    const v = 450 - (x[1] * a + x[5] * b + x[9] * c + x[13]) * view.zoom;
    const s = r * scale;
    if (u + s < 720 - width || u - s > 720 + width || v + s < 0 || v - s > 900)
      return;
    ctx.drawImage(brush, u - s, v - s, 2 * s, 2 * s);
  }
  shade("head", 10, 21);
  shade("spine", 25, 35);
  shade("spine", 4, 31);
  shade("root", -3, 31);
  for (const sign of [-1, 1]) {
    shade("arm" + sign, -3, 19);
    shade("elbow" + sign, 0, 13);
    shade("palm" + sign, 0, 13);
    shade("leg" + sign, 3, 18);
    shade("foot" + sign, 6, 12);
  }
  ctx.restore();
}
