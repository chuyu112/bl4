import sharp from "sharp";
export async function processChromaAtlas(img, name, cols, rows, options = {}) {
  // Identify colored islands by four-connected flood fill to preserve outstretched blades beyond cell boundaries.
  const {
    data: b,
    info: { width: w, height: h },
  } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = w * h,
    labels = new Int32Array(n),
    queue = new Int32Array(n),
    count = cols * rows;
  for (let u = 0; u < n; u++) {
    let i = u * 4,
      m = Math.max(b[i], b[i + 2]),
      g = b[i + 1],
      spill = g - m;
    if (spill > 12 && g > 55) {
      b[i + 3] = Math.max(0, 255 - (spill - 12) * 3.6);
      b[i + 1] = m;
    }
    if (b[i + 3] < 36) labels[u] = -1;
  }
  let boxes = [],
    id = 0;
  for (let u = 0; u < n; u++)
    if (!labels[u]) {
      let x0 = w,
        x1 = 0,
        y0 = h,
        y1 = 0,
        z = 1,
        sx = 0,
        sy = 0;
      queue[0] = u;
      labels[u] = ++id;
      for (let k = 0; k < z; k++) {
        let v = queue[k],
          x = v % w,
          y = (v / w) | 0;
        sx += x;
        sy += y;
        x0 = Math.min(x, x0);
        x1 = Math.max(x, x1);
        y0 = Math.min(y, y0);
        y1 = Math.max(y, y1);
        for (let t of [v - 1, v + 1, v - w, v + w])
          if (labels[t] === 0) {
            labels[t] = id;
            queue[z++] = t;
          }
      }
      if (z > 240)
        boxes.push({
          id,
          z,
          x0,
          y0,
          x1,
          y1,
          slot:
            Math.floor((sx / z / w) * cols) +
            cols * Math.floor((sy / z / h) * rows),
        });
    }
  boxes.sort((a, b) => b.z - a.z);
  const tile = 256,
    parts = [];
  console.log(
    name,
    w,
    h,
    boxes
      .slice(0, count)
      .map((x) => x.slot)
      .sort((a, b) => a - b)
      .join(" "),
  );
  for (let slot = 0; slot < cols * rows; slot++) {
    const a = boxes.find((v) => v.slot === slot);
    if (!a) throw new Error(name + " is missing sprite " + slot);
    const pieces = options.allParts
      ? boxes.filter((b) => b.slot === slot)
      : [a];
    const include = new Set(pieces.map((b) => b.id));
    const x0 = Math.min(...pieces.map((b) => b.x0)),
      x1 = Math.max(...pieces.map((b) => b.x1)),
      y0 = Math.min(...pieces.map((b) => b.y0)),
      y1 = Math.max(...pieces.map((b) => b.y1)),
      W = x1 - x0 + 1,
      H = y1 - y0 + 1,
      p = Buffer.alloc(W * H * 4);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const j = y * w + x;
        if (include.has(labels[j]))
          p.writeUInt32LE(b.readUInt32LE(j * 4), ((y - y0) * W + x - x0) * 4);
      }
    const { data: input, info: t } = await sharp(p, {
      raw: { width: W, height: H, channels: 4 },
    })
      .resize(252, 214, { fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    parts.push({
      input,
      left: (slot % cols) * tile + Math.floor((tile - t.width) / 2),
      top: Math.floor(slot / cols) * tile + tile - t.height,
    });
  }
  await sharp({
    create: {
      width: cols * tile,
      height: rows * tile,
      channels: 4,
      background: "#0000",
    },
  })
    .composite(parts)
    .webp({ quality: 93 })
    .toFile("art/" + name + ".webp");
}
