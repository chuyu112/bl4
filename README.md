# 烬誓 · 永夜之门

一款中文离线单人动作角色扮演游戏。选一位英雄，穿过灰烬修道院、裂冰要塞和沉骨墓园，击败五位首领，关上永夜之门。

**[下载 Mac 版](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-Mac.zip)**　·　**[下载离线网页版](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-offline.zip)**　·　[素材与完整工程](https://github.com/chuyu112/bl4/releases/tag/v3.4.0)　·　[游玩手册](PLAY.md)

![五位英雄在营地列阵](preview/company.jpg)

## 开始游戏

在 macOS 13 或更高版本上，解压后打开「烬誓」。Mac 版仅支持 Apple 芯片（arm64，含 M4），采用本地签名，未经 Apple 公证。也可以解压离线网页版，用桌面版 Chrome 打开其中的 `烬誓.html`。进入游戏后无需联网。Mac 应用与浏览器分别保存进度，可在「存档管理」中导出和导入角色。

点选画面中的人物或按 1 至 5，英雄会向前迈出一步。第一次玩可以选雷铸圣使，按住 J 攻击，Q 连锁闪电清场，E 恢复生命并获得护盾。

**第一章遇到戈尔**　击杀 40 只魔物，或点亮东西两座祭坛并击退守卫。野外按回车可以追踪目标。首领现身时按回车打开迎战面板，再按一次出战。获胜后按 1、2 或 3 选誓印，按回车进入裂冰要塞。已满足条件的旧存档可直接选「迎战戈尔」。

| 操作 | 按键 |
| --- | --- |
| 移动、持续攻击 | WASD 或点地，左键点怪或按住 J |
| 职业技、终极技 | Q、E、R 和 F |
| 预览技能范围 | 按住 Shift 和技能键，松开施放，右键取消 |
| 闪避、治疗 | 空格或右键，数字 1 喝药 |
| 交互、追踪、地图 | G、回车、M |
| 背包、技能树 | B、K |
| 旋转、缩放 | 按住中键拖动，滚轮缩放 |

## 战场

3.4 的战斗镜头拉远了。野外与试炼的人物显示高度缩小约 20%，首领近战缩小约 17.5%。滚轮调远近，按反斜杠复位。现在可以侧身追击、后退挥刀，骑士与刺客连续普攻会变换招式。

![灰烬修道院的默认战斗视角](preview/abbey.jpg)

**查看其他章节的默认视角**　[裂冰要塞](preview/snow.jpg)　·　[沉骨墓园](preview/graves.jpg)　·　[坠日圣堂](preview/sanctum.jpg)　·　[熔火王座](preview/caldera.jpg)

地面裂火沿首领的冲锋方向蔓延。冰墙落下前，观察冰棱之间留下的空隙。脚边红弧合拢时会受到伤害，及时闪避可以恢复誓能。

| 戈尔的横扫 | 尤顿的冰墙 |
| --- | --- |
| ![戈尔的扇形火浪](preview/sweep.jpg) | ![冰墙之间的安全通道](preview/ice.jpg) |
| **裂冰要塞** | **盲眼天使** |
| ![冰桥上的战斗](preview/fortress.jpg) | ![盲眼天使与雷铸圣使对战](preview/angel.jpg) |

[实机截图](preview/)　·　[下载全部 70 张 4K 截图](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-4K.zip)

五位英雄各有五招、双分支符文和职业专精。每章有一张 7200 × 4800 世界单位的野外地图、一个首领场地和一项可选试炼。主菜单可单独挑战任意首领，也能打「五王连战」。挑战与战役进度分开记录。

游戏使用 Three.js、WebGL 2 和实时骨骼动画。16∶9 三维场景最高支持 3840 × 2160，目标帧率为 60 FPS，实际表现取决于设备、窗口大小和场景。未启用 WebGL 2 时会进入兼容模式。

## 图片、模型与源码

| 文件 | 内容 |
| --- | --- |
| [原始图片与声音](raw/) · [游戏贴图与音效](art/) · [图标](icons/) | 121 张 PNG、93 张 WebP、10 段 WAV、10 段 MP3、图标和生成提示词。[整包下载](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-assets.zip) |
| [逐个下载 GLB](models/) · [完整角色包](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-characters.zip) | 五位英雄、五位首领和十一种魔物。内嵌贴图、蒙皮、骨架，共 174 段动画，其中 62 段可循环 |
| [Blender 工程](https://github.com/chuyu112/bl4/releases/download/v3.4.0/TripoHeroes.blend) | 五位英雄、78 段动作、镜头、灯光与展台 |
| [30 个原始 PLY](https://github.com/chuyu112/bl4/releases/download/v3.4.0/TripoSG-raw-meshes.zip) | 21 份全身、7 份独立头部、2 份翅膀，保留原始几何 |
| [完整源码包](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-source.zip) | 源码、构建脚本、原画、音频、模型和两份 Blender 工程 |
| [发布文件校验值](https://github.com/chuyu112/bl4/releases/download/v3.4.0/SHA256SUMS.txt) | 对照下载文件的 SHA-256 |

## 本地开发

安装 Node.js 22，在项目根目录运行以下命令。

```sh
npm ci
npm run build
```

在 Chrome 打开 `dist/烬誓.html`。有 Xcode 命令行工具的 Mac 上可运行 `./package.sh` 构建本地应用。自建测试使用 Google Chrome，运行 `npm test` 验证关卡、交互与存档，运行 `npm run check:render` 检查角色和技能表现。

本地构建游戏已具备所需的运行资产。要编辑五位英雄的 Blender 场景，从发布页下载 `TripoHeroes.blend` 放入 `authoring/`。完整源码包中已包含该文件。角色使用本地 [TripoSG](https://github.com/VAST-AI-Research/TripoSG) 生成网格，再进行贴图、绑定和动作制作。游戏运行时不会执行模型推理。

[制作流程](authoring/tripo/README.md)　·　[项目维护](agent.md)　·　[版本记录](memory.md)　·　[Three.js 许可](three-LICENSE.md)　·　[TripoSG 许可](authoring/tripo/TRIPO-LICENSE.md)
