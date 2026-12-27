#!/bin/zsh
# Verify an untouched copy of both packages. All transient files are isolated.
set -eu
cd "$(dirname "$0")"
root="$PWD"
workspace="$(mktemp -d "${TMPDIR:-/tmp}/ember-check.XXXXXXXX")"
trap 'rm -rf "$workspace"' EXIT
unzip -tq dist/烬誓-源码.zip
unzip -tq dist/烬誓-Mac.zip
unzip -tq dist/烬誓-角色模型.zip
ditto -x -k dist/烬誓-Mac.zip "$workspace"
unzip -q dist/烬誓-源码.zip -d "$workspace"
for app in "$workspace/烬誓.app" "dist/烬誓.app"; do
    codesign --verify --deep --strict "$app"
    for arch in arm64 x86_64; do lipo "$app/Contents/MacOS/EmberOath" -verify_arch "$arch"; done
    /usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$app/Contents/Info.plist"
    node mac-assets.mjs "$app/Contents/Resources" --verify
done
cd "$workspace/烬誓-源码"
for item in icons/Ember.icns asset-package.mjs src/spell-fields.js src/spell-surface.js src/sigil-ink.js src/faults.js src/approach.js src/encounter.js tests/encounter.mjs tests/hunt.mjs tests/clock.mjs tests/entrance.mjs tests/fields.mjs tests/spells.mjs tests/compat.mjs tests/capture.mjs tests/launch.mjs mac-assets.mjs src/launch.js src/App.swift package.sh agent.md memory.md README.md raw/README.md tests/storage.mjs tests/magic.mjs tests/hands.mjs tests/formation.mjs tests/poses.mjs tests/reserve.mjs tests/uhd.mjs src/formation.json authoring/tripo/sleeves.mjs authoring/tripo/verify_actions.py tests/arrival.mjs tests/framing.mjs tests/archery.mjs tests/portraits.mjs tests/stills.mjs gallery-package.mjs raw/tripo/legion3-side.png authoring/tripo/flanks.py authoring/legacy.mjs authoring/EmberOath.blend authoring/atelier.py authoring/prepare.mjs src/sculpts.json src/figures.json src/plumes.json authoring/TripoHeroes.blend authoring/tripo/weights.json raw/tripo/3-head.png authoring/tripo/surfaces/1.head authoring/tripo/surfaces/9.head authoring/tripo/surfaces/7.side authoring/tripo/surfaces/17.vtx authoring/tripo/archive.py raw/tripo/8-side.png authoring/tripo/README.md; do test -s "$item"; cmp "$item" "$root/$item"; done
if find . \( -name '*.dat' -o -name '*.mp4' -o -name '*.mov' -o -name '.DS_Store' \) | grep -q .; then exit 1; fi
npm ci --ignore-scripts=false --no-audit --no-fund --prefer-offline
npm run build
cmp dist/烬誓.html "$root/dist/烬誓.html"
node mac-assets.mjs "$root/dist/烬誓.app/Contents/Resources" --verify
echo "Rebuilt HTML and split Mac resources match."
npm run check:launch
npm run assets
npm run build
cmp dist/烬誓.html "$root/dist/烬誓.html"
npm run check:characters
node tests/checkpoint.mjs
node tests/arrival.mjs
node tests/encounter.mjs
if [[ -s models/SHA256SUMS.txt ]]; then (cd models && shasum -c SHA256SUMS.txt); fi
node tests/magic.mjs
node tests/fields.mjs
echo "Original textures reproduce the entire build."
