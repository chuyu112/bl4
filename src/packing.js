// The offline build embeds its maps and compact rig streams. New engines
// decode straight into an ArrayBuffer, without building a second JS string.
export function bytesFromBase64(input) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(input);
  const s = atob(input),
    bytes = new Uint8Array(s.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}
