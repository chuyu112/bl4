#!/bin/zsh
set -eu
cd "$(dirname "$0")"
npm run build
tempdir="$(mktemp -d "$PWD/dist/.mac-build-XXXXXX")"
trap 'rm -rf "$tempdir"' EXIT
app="$tempdir/烬誓.app"
dir="$app/Contents"
mkdir -p "$dir/MacOS" "$dir/Resources"
node mac-assets.mjs "$dir/Resources"
for arch in arm64 x86_64; do
  swiftc -parse-as-library -O -target "${arch}-apple-macosx13.0" src/App.swift -o "$tempdir/EmberOath-$arch"
done
lipo -create "$tempdir/EmberOath-arm64" "$tempdir/EmberOath-x86_64" -output "$dir/MacOS/EmberOath"
version="$(node -p "require('./package.json').version")"
build="$(node -p "require('./package.json').version.split('.').reduce((n,s)=>n*100+Number(s),0)")"
cat >"$dir/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>game.local.emberoath</string>
<key>CFBundleExecutable</key><string>EmberOath</string>
<key>CFBundleName</key><string>烬誓</string>
<key>CFBundleDisplayName</key><string>烬誓</string>
<key>CFBundleIconFile</key><string>Ember.icns</string>
<key>CFBundleVersion</key><string>$build</string>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
mkdir -p Ember.iconset
node --input-type=module <<'JS'
import sharp from 'sharp'
let icon=await sharp("raw/v2/brand.png").resize(1024,1024).composite([{input:Buffer.from('<svg width="1024" height="1024"><rect width="1024" height="1024" rx="204" fill="white"/></svg>'),blend:'dest-in'}]).png().toBuffer()
for(let n of [16,32,128,256,512])for(let scale of [1,2])await sharp(icon).resize(n*scale).png().toFile('Ember.iconset/icon_'+n+'x'+n+(scale>1?'@2x':'')+'.png')
JS
iconutil -c icns Ember.iconset -o "$dir/Resources/Ember.icns"
plutil -lint "$dir/Info.plist"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
mkdir -p checks
if [[ "${SKIP_LAUNCH_CHECK:-0}" != "1" ]]; then
  set -o pipefail
  "$dir/MacOS/EmberOath" --smoke --check-image --launch-report | tee "$tempdir/smoke.log"
  grep -Fq 'Reload success(fight ' "$tempdir/smoke.log"
  grep -Fq 'boot ready menu 3d' "$tempdir/smoke.log"
  "$dir/MacOS/EmberOath" --check-formation --check-image --launch-report | tee "$tempdir/formation.log"
  grep -Fq 'success(formation ' "$tempdir/formation.log"
  grep -Fq 'boot ready inspect 3d' "$tempdir/formation.log"
fi
# Mark Chinese file names as UTF-8 in the ZIP headers for cross-platform extraction.
LC_ALL=en_US.UTF-8 COPYFILE_DISABLE=1 bsdtar --format zip --options zip:hdrcharset=UTF-8 -cf "$tempdir/烬誓-Mac.zip" -C "$tempdir" "烬誓.app"
unzip -tq "$tempdir/烬誓-Mac.zip"
if [[ -e dist/烬誓.app ]]; then
  mv dist/烬誓.app "$tempdir/previous.app"
fi
if ! mv "$app" dist/烬誓.app; then
  if [[ -e "$tempdir/previous.app" ]]; then mv "$tempdir/previous.app" dist/烬誓.app;fi
  exit 1
fi
mv "$tempdir/烬誓-Mac.zip" dist/烬誓-Mac.zip
codesign --verify --deep --strict dist/烬誓.app
