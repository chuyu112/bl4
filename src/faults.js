// Tileable procedural maps. R and B are independent octave noise, G traces
// warped stone fractures and A carries porous grain. All lookups are mipmapped.
import * as T from "three";
import { random } from "./geometry.js";
const size = 256;
const smooth = (x) => x * x * (3 - 2 * x);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
function layer(n, rng) {
  const values = Float32Array.from({ length: n * n }, rng);
  return (x, y) => {
    x = (x * n) / size;
    y = (y * n) / size;
    const u = Math.floor(x),
      v = Math.floor(y);
    const a = smooth(x - u),
      b = smooth(y - v);
    const x0 = u & (n - 1),
      x1 = (u + 1) & (n - 1),
      y0 = (v & (n - 1)) * n,
      y1 = ((v + 1) & (n - 1)) * n;
    const p = values[y0 + x0] * (1 - a) + values[y0 + x1] * a;
    return p * (1 - b) + b * (values[y1 + x0] * (1 - a) + values[y1 + x1] * a);
  };
}
function cells(n, rng) {
  const sites = Float32Array.from(
    { length: 2 * n * n },
    () => 0.08 + 0.84 * rng(),
  );
  return (x, y) => {
    x *= n / size;
    y *= n / size;
    const i = Math.floor(x),
      j = Math.floor(y);
    let first = 32,
      second = 32;
    for (let b = j - 1; b <= j + 1; b++)
      for (let a = i - 1; a <= i + 1; a++) {
        const k = 2 * ((a & (n - 1)) + (b & (n - 1)) * n);
        const sq = (a + sites[k] - x) ** 2 + (b + sites[k + 1] - y) ** 2;
        if (sq < first) {
          second = first;
          first = sq;
        } else if (sq < second) second = sq;
      }
    return Math.sqrt(second) - Math.sqrt(first);
  };
}
let texture;
export function fractures() {
  if (texture) return texture;
  const rng = random(731524);
  const [broad, mid, fine, sand, frost, tilt, steam] = [
    4, 8, 16, 32, 64, 4, 16,
  ].map((n) => layer(n, rng));
  const long = cells(8, rng),
    chips = cells(16, rng);
  const pixels = new Uint8Array(size * size * 4);
  let j = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = broad(x, y),
        v = tilt(x, y),
        m = mid(x, y),
        f = fine(x, y),
        dust = sand(x, y),
        h = frost(x, y),
        w = steam(x, y);
      const dx = x + 11 * u + 4 * f + 1.9 * dust + 0.85 * h;
      const dy = y + 11 * v + 4 * w + 2.2 * h;
      const gap = long(dx, dy),
        chip = chips(dx, dy);
      const coal = Math.exp(-15 * gap) * 0.46 + Math.exp(-62 * gap) * 0.83;
      const crack =
        Math.exp(-24 * chip) *
        (0.21 + f * 0.41) *
        (1 - Math.min(1, gap * 1.55));
      pixels[j++] = byte(
        0.5 +
          1.55 *
            (0.49 * u + 0.26 * m + 0.15 * f + 0.067 * dust + 0.033 * h - 0.5),
      );
      pixels[j++] = byte(coal + crack);
      pixels[j++] = byte(
        0.5 + 1.56 * (0.49 * v + 0.29 * w + 0.14 * dust + 0.08 * h - 0.5),
      );
      pixels[j++] = byte(0.35 * f + 0.35 * h + 0.3 * rng());
    }
  texture = new T.DataTexture(pixels, size, size, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
