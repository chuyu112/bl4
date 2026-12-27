// WebKit's HTML parser blocks first paint when fed the entire offline payload
// inline. Keep the two scripts identical, but load them from the signed bundle.
import fs from "node:fs";
import path from "node:path";
const [dest, action] = process.argv.slice(2);
if (
  !dest ||
  path.basename(dest) !== "Resources" ||
  (action && action !== "--verify")
)
  throw Error("Usage: node mac-assets.mjs <.../Contents/Resources> [--verify]");
const html = fs.readFileSync("dist/烬誓.html", "utf8");
const join = "</script>\n<script>";
const start = html.indexOf("<script>const files=");
const mid = html.indexOf(join, start);
const end = html.lastIndexOf("</script>");
if (
  start < 0 ||
  mid <= start ||
  end <= mid ||
  start > 256 * 1024 ||
  html.length - end > 256
)
  throw Error(
    "Unexpected standalone layout. Check src/index.html before packaging.",
  );
const launch = fs.readFileSync("src/launch.js", "utf8");
const index =
  html.slice(0, start) +
  '<script defer src="media.js"></script>\n' +
  '<script defer src="engine.js"></script>\n' +
  "<script>" +
  launch +
  "</script>" +
  html.slice(end + "</script>".length);
for (const [name, source] of [
  ["index.html", index],
  ["media.js", html.slice(start + "<script>".length, mid)],
  ["engine.js", html.slice(mid + join.length, end)],
]) {
  const file = path.join(dest, name);
  const bytes = Buffer.from(source);
  if (!action) fs.writeFileSync(file, bytes);
  if (!bytes.equals(fs.readFileSync(file)))
    throw Error("Mac payload mismatch: " + name);
  console.log("Checked", name, bytes.length, "bytes");
}
