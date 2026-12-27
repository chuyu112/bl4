#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export COPYFILE_DISABLE=1
folder="$PWD/dist/烬誓-Tripo角色"
npm run models:tripo
node tests/glb.mjs --all
test -s authoring/TripoHeroes.blend
staging="$(mktemp -d "$PWD/dist/.characters-XXXXXX")"
trap 'rm -rf "$staging"' EXIT
name=烬誓-角色模型
mkdir -p "$staging/$name/首领和魔物"
cp dist/烬誓-Tripo敌人/*.glb "$staging/$name/首领和魔物/"
cp "$folder"/0[1-5]-*.glb authoring/TripoHeroes.blend authoring/tripo/TRIPO-LICENSE.md "$staging/$name/"
cat >"$staging/$name/说明.txt" <<'NOTE'
烬誓 · 永夜之门　|　3.4.0

五位英雄均使用两次 TripoSG 生成的全身和头部三维几何。参考图和材质为本作制作。
五位英雄的 GLB 文件均内嵌材质，分别有 17、15、16、15、15 段动作。全套 21 个角色共 174 段动作，以每秒至少 60 次采样。骑士与刺客有 19 根骨骼，霜语者和女巫各加 14 根指骨。圣使还多两根控制战袍，共 35 根骨骼。模型以米为单位，正面朝向 +Z。
Idle 为待机，Formation 为八秒的列阵循环，Approach 为带有位移的选角迈步，Run 为跑步，Evade 为闪避，Hit 为受击，Fall 为倒地。
StrafeLeft、StrafeRight 和 Backpedal 分别是左移、右移和后退循环。骑士的 Backhand、Finisher 为普攻第二、三段，刺客的 LeftCut 为左手追击。
J、Q、E、R、F 对应各职业的五个战斗动作。技能粒子、动态光照和命中判定由游戏实时计算。
「首领和魔物」目录含五位关底首领与十一类普通敌人。每个 GLB 有六段动作，包括待机、跑动、攻击、受击、踉跄和倒地。狼、猎犬和蜘蛛使用单独的四足和八足骨架。
TripoHeroes.blend 收录五位英雄，默认打开列阵动作。可独立隐藏展台集合，按小键盘 0 进入相机视角。在动作编辑器中选择相应人物的骨架与带人物名的动作。近景眨眼、动态法术和战斗判定在游戏内生效，未加入 GLB 和 Blender 工程。
三维生成使用 VAST-AI-Research 的官方开源 TripoSG。模型参数无需随游戏安装。
NOTE
LC_ALL=en_US.UTF-8 bsdtar --format zip --options zip:hdrcharset=UTF-8,zip:compression-level=2 -cf "$staging/file.zip" -C "$staging" "$name"
unzip -tq "$staging/file.zip"
mv "$staging/file.zip" "dist/$name.zip"
du -h "dist/$name.zip"
