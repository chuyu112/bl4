import { build } from "esbuild";
import fs from "node:fs";
const src = (p) => fs.readFileSync("src/" + p, "utf8");
const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
const files = {};
for (let name of fs
  .readdirSync("art")
  .filter((f) => /^[a-zA-Z0-9_-]+\.(webp|mp3)$/.test(f))
  .sort())
  files[name.split(".")[0]] =
    "data:" +
    (name.endsWith("mp3") ? "audio/mpeg" : "image/webp") +
    ";base64," +
    fs.readFileSync("art/" + name).toString("base64");
const js = (
  await build({
    entryPoints: ["src/main.js"],
    bundle: true,
    define: { __GAME_VERSION__: JSON.stringify(version) },
    write: false,
    minify: true,
    target: ["safari16", "chrome110"],
  })
).outputFiles[0].text;
fs.mkdirSync("dist", { recursive: true });
const output = "dist/烬誓.html";
const staging = output + "." + process.pid + ".tmp";
try {
  fs.writeFileSync(
    staging,
    src("index.html")
      .replace(
        "</head>",
        () =>
          "<!--\n" +
          fs.readFileSync("three-LICENSE.md", "utf8") +
          "\n-->\n</head>",
      )
      .replace("/*LOGO*/", () => files.brand)
      .replace("/*STYLE*/", () => src("style.css"))
      .replace("/*JS*/", () => js)
      .replace("/*ART*/", () => JSON.stringify(files)),
  );
  fs.renameSync(staging, output);
} finally {
  fs.rmSync(staging, { force: true });
}
