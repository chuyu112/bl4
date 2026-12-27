# 烬誓 · 项目维护

本目录是一款中文、单人、实时动作角色扮演游戏的独立工程。保留用户提供的原始文件。当前有五位原创英雄和五章主线，每章包含一座野外地图、一场首领战与一个可选试炼。3.4 使用 Three.js 和 WebGL 2 实时渲染场景和骨骼人物，法术另有粒子及特效图层。可发行内容不含视频。

## 选角、首领和法术

- `src/approach.js` 按落脚顺序推进并可反向播放。`src/realm.js` 共用营地、图鉴和列阵的五人站位。改动作后重新导出模型并执行 `npm run check:selection` 检查步幅、脚底和点击范围。
- `src/encounter.js` 决定主线首领是否开放。仅第一章允许击杀 40 只敌人解锁。保留实际祭坛状态。首领挑战与试炼不可写入主线门外进度。`tests/encounter.mjs` 检查两条路线，`tests/hunt.mjs` 从无存档状态战斗到第二章。
- `src/spell-surface.js` 在地表投射准备与命中光效，`src/spell-fields.js` 从技能判定和计时器构建地裂、冰棱和火焰。与 `src/tactics.js` 保持命中形状一致。`tests/fields.mjs` 检查坐标与回收，`tests/spells.mjs` 检查 WebGL 2 编译和实战，`tests/compat.mjs` 覆盖兼容显示。
- 运行 `npm run models:library` 校验并更新仓库的 21 份 GLB 和 models/SHA256SUMS.txt。五位英雄分别有 17、15、16、15、15 段动画，每位首领或魔物有 6 段。全套共 174 段，其中 62 段循环。
- 公开仓库中的 `icons/` 保留 Mac 图标。用 `npm run assets:archive` 单独打包图片、音频及校验清单。源码包中的 `authoring/TripoHeroes.blend` 在 GitHub Release 也提供单独下载。

## 视野与运动

- `src/space.js` 的 lens 同时处理投影与瞄准反投影。3.4 改的是三维镜头倍率，野外与试炼为原来的 0.8 倍，近身首领战为 0.825 倍。碰撞、近景模型和技能距离保持原本尺度。`node tests/scenery.mjs` 检查五章十五个场地的取景、几何、地表贴图与资源回收。
- `src/presentation.js` 在同步绘制期间插值并还原，模拟固定为 60 Hz。`src/inertia.js` 保存单个角色的转动惯性，`src/stride.js` 处理足底支撑，`src/choreography.js` 定义出招时序与左右手分工。修改后执行 `node tests/momentum.mjs` 及 `node tests/presentation.mjs`。角色包另按平地相位导出，不依赖帧历史。
- 地面材质 17 用于拼花石面，18 与 19 用于彩窗和植被。添加可步行面时同步更新 `src/footing.js`。地表遮蔽纹理由场景摆放生成，随 District 一同释放。

## 三维版本

- 当前角色使用官方开源 TripoSG 的本地推理网格。完整步骤见 [角色制作](authoring/tripo/README.md)。「列阵」可通过 --formation 或 #formation 打开。原始参考与提示词在 raw/tripo。渲染用 src/figures.json、src/plumes.json 和 art 目录，不在游戏内执行推理。
- 运行 ./character-package.sh 后可用 npm run check:animations。Blender 从成品包逐个导入 GLB，读取蒙皮变形后的顶点，每段动作取九个时间点，检查动作不静止，待机、列阵、跑步、左右横移和后退首尾的偏差小于 0.5 毫米。结果保存在 checks/animation-playback.json。
- 运行 npm run assets 时，人物从 authoring/tripo/surfaces 内保存的坐标和 UV 重新烘焙。调整参考和模型后，依次检查预览、执行 npm run models:portraits 更新实机头像、执行 npm run check:characters 检查骨架和爪底、执行 npm run models:tripo 重建 GLB 与 authoring/TripoHeroes.blend。先备份手工修改的工程。完整发布命令会再做一次模型打包。
- authoring/legacy.mjs 只为 3.1 的 Blender 工程保留。npm run models 更新 authoring/EmberOath.blend 和现用教堂网格 src/sculpts.json。此命令不会重建 Tripo 角色。
- authoring/tripo/sleeves.mjs 按连通区域分离前臂和下摆权重。character.js 解包骨骼和手部挂点，gorgets.js 补出护颈，gauntlets.js 与 fingers.js 生成握柄和施法手。法术细丝连接末节指骨，转腕时与指尖同动。motion.js 控制转向、分阶段攻击、腿部关节和翅膀，predators.js 单独管理四足和八足。flight.js 控制翼根与翼尖，patina.js 在模型上计算金属高光、布料、皮肤与磨损。vigil.js 管理图鉴场地和脚下阴影。gaze.js 使用局部曲面驱动眨眼。
- menagerie.js 和 rush.js 分别处理魔物演练与首领战，训练记录和普通进度隔离。tests/drill.mjs 覆盖两档难度、五人和十一类魔物的 110 次演练。
- gestures.js 将各职业关键姿态叠加到跑动骨架上，sorcery.js 采样手腕矩阵，实时绘制魔法几何和武器轨迹。共享顶点流用第 1 渲染层，仅测试深度，不写入阴影贴图。判定依旧由 skills.js 和 battle.js 负责。masonry.js 与 remnants.js 生成铺路和地表物件。
- lighting.js 的人物着色器和投影深度着色器共享最多 36 块关节矩阵。可见模型、镜头拉近后的投影、图鉴和 GLB 均使用完整三角面。野外远景的投影使用 silhouettes.json 中的索引，顶点与骨骼不变。调整身体、武器或双翼后执行 `npm run models:shadows`，避免投影与造型错位。
- footing.js 根据真实石砖和路面网格求脚底高度。paving-view.js 的可见地面索引与 WalkSurface 的原始索引分开。body-view.js 用各关节的局部边界检查人物，ground-marks.js 与 contact-shadows.js 按深度测试脚下光环与接触阴影。视野外的人物仍可以在画面中投下阴影。
- tests/shadows.mjs 对比 126 个姿势的逐像素投影并检查视野边缘。tests/paving.mjs 检查 160 个地面视角及选中脚环高度。tests/arrival.mjs 检查进场保护、战斗中断和重生。营火用可行走、在交互半径内的点重生，旧版正中坐标在无战斗快照时自动调整。
- armory.js 的 encounterModels 按所在场景选择本场可能登场的人物。realm.js 在进场时解包这些角色，生成投影索引并把主贴图、武器和羽翼贴图交给 WebGL。更新召唤、试炼或首领阶段时，同时检查召唤物清单。tests/reserve.mjs 检查 130 个场景与角色组合。
- npm run check:4k:boss 分别测试五场炼狱首领战。与野外验证分开运行以减少性能干扰。记录长帧、最长帧间隔、上传和 GPU 请求，输出到 checks/4k-duels.json。
- npm run check:4k 逐章在独立离线 Chrome 窗口检测 3840 × 2160 的真实缓冲区和 GPU 同步。应用二进制参数 --benchmark 在独立临时数据区采样。屏幕锁定时，系统可能暂停窗口刷新，--measure-render 可另测 500 帧 GPU 同步耗时。该数据不含合成和送显，不能当作显示帧率。--check-formation 另测五人列阵与逐帧。测量时关闭其他测试，观察平均帧率、长帧和等待队列。

- `mesh.js` 生成网格、法线、骨骼权重，`armory.js` 统一角色编号、比例与施法色。`keep.js` 生成建筑与道具，`district.js` 根据通行区构建地面、崖壁和建筑实例，`lighting.js` 提供自定义材质、动态光源及深度阴影。
- `realm.js` 管理 3D 战斗与图鉴，`composite.js` 合成场景、法术及标签。`orbit.js` 管理镜头输入。`space.js` 在逻辑平面 (x,y) 和场景 (x,高度,y/0.78) 之间做投影，指针射线与同一地形函数求交。投影状态不进入存档。
- `tests/magic.mjs` 逐帧检查 25 招的骨骼、轨迹、特效坐标与收招清场。`tests/hands.mjs` 检查手套绑定、指尖及飞刀。`tests/poses.mjs` 通过图鉴的真实控件验证四分之一速度、定格、逐帧和平移。跨浏览器比较截图前应先确认姿态与视角相同。
- `tests/depth.mjs` 校验所有骨骼和随机地形投影，并在离线 Chrome 操作模型图鉴、旋转战斗相机、发动终极技能。`tests/paint.mjs` 覆盖五张地图与首领战。发布时保留 Three.js 的 MIT 声明，应用启动参数 `--gallery` 可以直接进入图鉴。
  
## 入口和职责

- `src/index.html` 提供画布与界面容器，保留其中的构建占位符。`build.mjs` 将游戏脚本、样式及运行素材内嵌成 `dist/烬誓.html`，运行时不请求网络。
- `src/main.js` 处理键鼠、界面状态、自动存档、60 Hz 固定步长循环。`bindings.js` 处理改键与互换。`profile.js` 处理全局记录与旧版继承。`records.js` 校验外部单角色文件。`archives.js` 提供存档管理界面。导入前显示确认页。
- `world.js`、`skills.js`、`enemies.js`、`battle.js` 逐层定义战斗。`checkpoint.js` 只序列化可恢复状态。房间战斗不可覆盖门外的野外检查点。
- `classes.js`、`items.js`、`mastery.js` 和 `forge.js` 负责技能、装备和养成。升级、符文切换与改动装备之后要重新计算角色属性。
- `rush.js` 与 `challenge-view.js` 管理独立首领战和五王连战，战役与挑战在存档入口处隔离。导入文件也不会自动切换到挑战。
- `lands.js` 地图以 1200 × 800 标定，野外乘 6 进入世界坐标，首领场地单独标定。旧版坐标由 rescaleStage 一次性转换。`geometry.js` 提供投影距离和可行走掩码，`vaults.js` 负责可选试炼。修改地图后检查道路连通性以及可互动物品间距。
- `camera.js`、`render.js`、`draw.js`、`avatar.js`、`atmosphere.js` 分别负责镜头、场景、绘图、化身特效与天气。`targeting.js` 由实际技能和瞄准预览共享。`tactics.js` 统一预警碰撞、转阶段、伤害和失衡读数。`captions.js` 处理战利品光柱、装备名与战斗数字避让。界面由 `hud.js`、`ui.js`、`stories.js`、`icons.js`、`style.css` 组成。音频入口为 `sound.js`。
- `src/App.swift` 是 WKWebView 本地外壳，应用标识 `game.local.emberoath`。测试用 `--smoke` 启动专用的临时存储和独立动画时钟。不要用用户存档做回归。
- 为避免 WKWebView 在第一帧前解析大段内嵌脚本，mac-assets.mjs 按照构建模板把签名包内资源拆成 index.html、media.js 和 engine.js。网页仍是完整单文件。只允许从应用的 Resources 目录读取，保留主框架和 URL 校验。不要把单文件直接复制到 Mac 资源目录。脚本的原始顺序、内容和 Three.js 许可必须保留。
- src/launch.js 仅用于 Mac 应用。npm run check:launch 在独立临时目录测试脚本缺失、超时提示、素材错误、进度、重试到开战及暂停。程序启动参数 --launch-report 仅记录各阶段相对时间、画布、页面与列阵人数。--smoke、--check-formation、--measure-render 为不可见的隔离测试，--benchmark 会显示一个自动控制的测试窗口。玩家使用普通启动或 --formation。包内测试必须同时检查进程状态和明确的成功输出。

## 素材与发布

开发环境使用 Node.js 22、Chrome 和 Xcode 命令行工具。原画、参考图集和提示词放在 `raw/`，运行素材在 `art/`。不分发模型会话文件、服务返回元数据和旧版归档。改动原画才需要 `npm run assets`。检查所有动作格都有图像。版本号统一在 package.json 中管理，修改后保持 package-lock.json 同步。

1. 在项目根目录执行 `npm ci`，用 `npm run format` 整理 JS、CSS 和测试。
2. 执行 `npm test`、`npm run check:launch` 以及 `npm run check:render`。涉及职业、难度或战役改动时，`npm run check:campaigns` 可逐个跑完两种难度、五位英雄的完整旅程。`npm run check:secrets` 以雷铸圣使从头游玩，验证二十个宝箱、五处营火与圣像、五篇残卷、五座试炼、隐藏结语和轮回重置。`npm run check:cycles` 逐职业与难度检查连续两轮的战役逻辑和逐关角色存取。执行 `node tests/storage.mjs` 核对十个存档的装备归属和持久化。图形验证结果写到 `checks/`。测试使用临时浏览器上下文，完整战役脚本使用游戏本身的键鼠操作和受控帧时钟。
3. 执行 `./package.sh`。先在暂存目录生成本地签名的纯 arm64 Mac 应用，运行原生测试和压缩包检查，再更新 `dist/`。
4. 执行 `./character-package.sh` 验证并打包角色模型，再执行 `./source-package.sh` 更新源码归档。保留全部推理原始文件时，另用 `npm run models:archive` 生成高密度网格包。执行 `./verify-release.sh` 解压核验、检查应用签名、比较网页与 App 资源，并在全新目录安装依赖与重建成品。
5. 用 `npm run screenshots` 从打包页面重新采集画面，随后独立运行 `npm run check:4k` 和 `npm run check:4k:boss` 测量帧率。原生前台帧率测试 `--benchmark` 需另选不会抢占玩家窗口的时间。
6. 每次交付在项目 `memory.md` 记录能力、测试情况和验证边界。保持原有项目目录和桌面入口可用。
