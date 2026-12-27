#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export COPYFILE_DISABLE=1
mkdir -p dist
workspace="$(mktemp -d "$PWD/dist/.source-XXXXXX")"
trap 'rm -rf "$workspace"' EXIT
folder="$workspace/烬誓-源码"
mkdir -p "$folder"/{art,raw/sound,raw/v2,src,tests,icons}
cp icons/*.{png,icns} "$folder/icons/"
if [[ -e .gitattributes ]]; then cp .gitattributes "$folder/"; fi
cp .gitignore *.md *.mjs *.sh package.json package-lock.json "$folder/"
if [[ -d preview ]]; then mkdir -p "$folder/preview"; cp preview/*.jpg "$folder/preview/"; fi
if [[ -d models && -f models/README.md ]]; then
  (cd models && shasum -c SHA256SUMS.txt)
  mkdir -p "$folder/models"
  cp models/README.md models/SHA256SUMS.txt "$folder/models/"
  for group in heroes bosses creatures; do
    mkdir -p "$folder/models/$group"
    cp models/"$group"/*.glb "$folder/models/$group/"
  done
fi
mkdir -p "$folder/authoring"
cp authoring/*.{py,mjs,blend} "$folder/authoring/"
mkdir -p "$folder/authoring/tripo/surfaces" "$folder/raw/tripo"
cp authoring/tripo/*.{py,mjs,json,txt,md} "$folder/authoring/tripo/"
cp authoring/tripo/surfaces/*.{idx,vtx,json,head,side} "$folder/authoring/tripo/surfaces/"
cp raw/tripo/*.{png,json} "$folder/raw/tripo/"
cp src/*.{js,swift,css,html,json} "$folder/src/"
cp tests/*.mjs "$folder/tests/"
cp art/*.{webp,mp3} "$folder/art/"
cp raw/*.{md,json,png,wav} "$folder/raw/"
cp raw/v2/*.{png,json,wav} "$folder/raw/v2/"
cp raw/sound/*.{json,wav} "$folder/raw/sound/"
LC_ALL=en_US.UTF-8 bsdtar --format zip --options zip:hdrcharset=UTF-8,zip:compression-level=1 -cf "$workspace/source.zip" -C "$workspace" "烬誓-源码"
unzip -tq "$workspace/source.zip"
mv "$workspace/source.zip" dist/烬誓-源码.zip
du -h dist/烬誓-源码.zip
