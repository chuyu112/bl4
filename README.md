# 烬誓 · 永夜之门

五位英雄穿过修道院、冰桥、墓林与熔火王座，去关上永夜之门。中文离线单人动作角色扮演游戏，使用 Three.js、WebGL 2 与实时骨骼动画。

## 开始游戏

在仓库根目录安装 Node.js 22 依赖并构建。

```sh
npm ci
npm run build
```

用 Chrome 打开 `dist/烬誓.html` 即可离线游玩。macOS 13 以上可执行 `./package.sh` 构建桌面应用。

第一章可以击杀 40 只魔物或点亮两座祭坛。回车追踪任务，首领现身后按回车迎战。选取誓印后前往第二章。

WASD 移动，J 普攻，Q、E、R 释放职业技能，F 释放终极技，空格闪避，1 喝药。M 查看地图，B 打开背包，K 打开技能树，G 互动。

## 制作资产

- [运行资源](art/)包含游戏使用的图像、配乐及音效。
- [原始素材](raw/)收录 119 张 PNG、10 段 WAV 及相应的生成记录。
- [三维制作](authoring/tripo/)包含原始设定图的处理脚本、骨架、拟合数据、材质烘焙与 GLB 导出流程。
- [Three.js 许可](three-LICENSE.md)与 [TripoSG 许可](authoring/tripo/TRIPO-LICENSE.md)随附。
