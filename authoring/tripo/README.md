# 烬誓的三维角色

成品离线运行。游戏包内的控制器、材质和骨骼代码直接读取编译好的模型。只有重新生成原始几何时才需要下载生成模型的权重。常规构建在工程根目录执行 `npm ci` 和 `npm run build`。

## 动作与重放

3.4 随 21 份 GLB 提供 174 段骨骼动作。按每秒至少 60 次采样，包含 62 段首尾相接的循环。五位英雄分别有 17、15、16、15、15 段。五人 Blender 工程包含其中 78 段，帧率 60，默认显示 8 秒列阵动作。

- Run、StrafeLeft、StrafeRight、Backpedal 是原地跑动、左移、右移和后退循环。Approach 自带向前位移。
- 烬刃骑士的 Backhand、Finisher 与血影刺客的 LeftCut 对应连击中额外的姿态。
- 在游戏中，位移和地面高度参与左右脚的落点求解。GLB 以平地为基准。运行 `npm run check:animations` 可让 Blender 回读成品包中的网格变形并检查每个循环的接缝。

## 模型来源与过程

人物和怪物的输入是 [原始设定图](../../raw/tripo/) 中的原创透明底图，每张图的生成指令都保存在 [prompts.json](../../raw/tripo/prompts.json)。五名英雄的正、侧、背和胸像分别出图。三个兽形敌人的补充视角、四组人形杂兵的正、背、侧面图、衣料、盾牌与武器、两只展开的单翼，以及图鉴背景也保留了输入。

使用 VAST 的 [TripoSG 源代码](https://github.com/VAST-AI-Research/TripoSG/tree/a2fce33522cebc080247ad35ab811aeeedc19581) 和 [预训练权重](https://huggingface.co/VAST-AI/TripoSG/tree/2c1c516d22d58db486a058d98d31bb6177344e06) 在本机 Apple Silicon 上运行。版本号、字节数与 SHA-256 在 [weights.json](weights.json)，上游许可见 [TRIPO-LICENSE.md](TRIPO-LICENSE.md)。未调用付费的 Tripo Studio 云端接口。权重、第三方仓库、推理缓存均不在发行包内。

每次推理只输入一个视角。先在白底合成有透明通道的图像，以 DINOv2 编码，再通过 TripoSG 的扩散变换器与 VAE 得到三维有符号距离场。为适应本机的统一内存，infer.py 依次装载三个模型，分块解码，只在距离场变号的区域细化网格。最终用 Marching Cubes 提取几何，输出高密度 PLY。不同硬件上的浮点运算和网格简化可能产生差异，原始网格另有存档。

| 内部编号 | 对象 | 建模和动画 |
| --- | --- | --- |
| 0 – 4 | 烬刃骑士至冥魂女巫 | 每人各生成全身和头部，以布尔运算在颈甲下合并。简化后身体与头部合计 103,000 个三角形，另加手持物。四位露出双眼的英雄另有游戏内眼睑动画 |
| 5 – 7 | 前三章首领 | 全身模型局部提高颅面保真度，另用双视角头像和侧身图校正颜色 |
| 8 – 9 | 盲眼天使与最终首领 | 独立的头部和翼部模型。每个角色将单翼对称装配，翼根、外翼均受骨骼驱动 |
| 10 – 15、18、20 | 人形魔物 | 从成对的正背向图中分离，按标记适配人形骨架。侧面按头、躯干、臂和腿的横截面投影，融合为 1536 × 1536 的颜色与金属材质贴图。编号 18 复用低面数羽翼 |
| 16、17、19 | 冰原狼、食尸蛛、熔岩猎犬 | 按外形与关节建立四足或八足骨架。根据表面路径分配权重，逐帧求解爪底位置 |

fit.py、heads.py、crowns.py、profiles.py、flanks.py、beasts.py 和 fieldguides.py 负责姿态匹配、重拓扑前的简化、多视图颜色对应、权重、环境遮蔽与 UV 展开。独立参考图之间有差异，局部会保留重建产生的褶皱和拉伸。武器和盾牌按握把与刃尖位置用轮廓和实体截面单独建模，方便换手和驱动武器轨迹。光环、獠牙、小饰件由游戏端补充。

## 最短重建路径

主工程已包含所有打包后素材和 `surfaces` 中的拟合数据。在工程根目录执行以下命令，可以从设定图和拟合结果重烘焙贴图并验证绑定。

```sh
npm ci
npm run assets
npm run check:characters
npm run build
```

- 整理身体贴图时 `sleeves.mjs` 在肘下对网格按连通区域划分。UV 切口两侧按同一三维位置处理，避免手腕、下摆与腿相互牵动。游戏和 GLB 共用 `gorgets.js` 的护颈、`gauntlets.js` 的握持手及 `fingers.js` 的施法手。三位施法英雄各有 14 根可动指骨，末节带光效挂点。
- `npm run models:shadows` 在构建机上调用 meshoptimizer，仅为战场远景的阴影创建轻量索引。索引引用完整模型的原始顶点和骨骼权重。改动任何角色结构后要重新生成。执行 `npm run assets` 会自动完成这步。
- `npm run models:portraits` 用本机 Chrome 离线渲染 21 个实机头像。仅在修改模型或灯光后需要重新生成。请随后重新构建游戏。
- `node authoring/tripo/export.mjs --all` 按游戏相同的骨骼与姿态导出 GLB。运行 `node tests/glb.mjs --all` 检查每个模型、材质、动作和骨骼。GLB 带金属与粗糙度材质，外部软件的光照、游戏实时眼睑、粒子和着色器不会一起导出。
- `npm run models:tripo` 还调用 /Applications/Blender.app 创建五人可编辑场景 `authoring/TripoHeroes.blend`。请先备份人工修改。首领和魔物的 GLB 可单独导入 Blender。
- `workshop.py` 使用游戏的 `formation.json` 复现列阵位置与朝向，给每套骨架选中 Formation 动作。其余动作在动作编辑器和非线性动画轨道中。灯光、镜头、展台独立于 GLB，可在大纲视图中隐藏。
- `./character-package.sh` 重建并验证模型，生成一份包含 21 个 GLB 和五人 Blender 场景的压缩包。
- `node tests/portraits.mjs` 以 3840 × 2160 窗口采集编译后角色图鉴与列阵。只对本机测试浏览器生效。

## 从高密度网格重新绑定

可选步骤。将另附的「烬誓-Tripo原始网格」中 shapes 文件夹放到 `checks/tripo/shapes`。以下命令使用 Python 3.12。原始 PLY 在生成坐标系中，无骨骼与贴图。

```sh
python3.12 -m venv checks/tripo/env
py=checks/tripo/env/bin/python
"$py" -m pip install -r authoring/tripo/requirements.txt
"$py" authoring/tripo/archive.py --check
"$py" authoring/tripo/fit.py 0 1 2 3 4 8 9 --heads
"$py" authoring/tripo/fit.py 5 6 7 --crown
"$py" authoring/tripo/fit.py 10 11 12 13 14 15 16 17 18 19 20
"$py" authoring/tripo/flanks.py 10 11 12 13 14 15 18 20
"$py" authoring/tripo/flight.py 8 9
node authoring/tripo/bake.mjs --all --study
```

存档校验命令读取位于 `dist` 的原始网格 ZIP 和导出的 PLY。如没有 ZIP 可省略这项。推理和拟合都写到 `checks/tripo` 下。试烘焙写入 `checks/tripo/study`，可在替换发行资源前核对网格。使用 `--study` 时不要同时运行其他写同一清单的任务。

确认后先备份，整批替换可用以下命令。若只修改部分人物，请按编号单独复制对应文件。调整武器源图后可单独运行 `"$py" authoring/tripo/forge.py` 重制 src/arsenal.json。

```sh
cp checks/tripo/surfaces/*.{idx,vtx,json,head,side} authoring/tripo/surfaces/
cp checks/tripo/study/src/plumes.json src/plumes.json
npm run assets
npm run models:portraits
npm run check:characters
npm run build
```

## 自行执行 TripoSG 推理

只有决定从设定图重新生成三维形状时才做这一步。需要网络下载源码与约 7.95 GB 的模型权重。执行 setup_models.py 后 infer.py 在离线模式下启动。每次处理一张图，保留形状缓存并控制显存峰值。

```sh
py=checks/tripo/env/bin/python
"$py" authoring/tripo/setup_models.py
"$py" authoring/tripo/setup_models.py --check
for i in 0 1 2 3 4 ; do
  "$py" authoring/tripo/infer.py "$i" --chunk 8192
done
for i in 0 1 2 3 4 8 9 ; do
  "$py" authoring/tripo/infer.py "$i" --heads --resolution 384 --chunk 8192
done
for i in 5 6 7 8 9 ; do
  "$py" authoring/tripo/infer.py "$i" --steps 38 --resolution 448 --chunk 8192
done
for i in 8 9 ; do
  "$py" authoring/tripo/infer.py "$i" --wings --steps 38 --resolution 448 --chunk 8192
done
for i in 10 11 12 13 14 15 16 17 18 19 20 ; do
  "$py" authoring/tripo/infer.py "$i" --steps 27 --tokens 1536 --resolution 320 --chunk 8192
done
```

推理默认值为 MPS 半精度、随机种子 42、引导系数 7。首次使用新的设定图先更新 references.py 读取的参数表。相同输入会复用已有潜变量和 PLY。更换图片时用 `--suffix` 写新文件，并在拟合时用 `--mesh` 或 `--portrait` 明确指定新文件名。重新验证后，执行 `npm run models:archive` 将实际使用的原始 PLY、网格清单和校验摘要单独打包。
