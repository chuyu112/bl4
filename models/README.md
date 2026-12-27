# 烬誓 · 角色模型

21 个 GLB 均包含骨架、贴图与动画。点击角色名，再选 GitHub 的下载按钮，即可单独取用。用 Blender 的 glTF 2.0 导入功能打开单个文件。

[下载全部角色](https://github.com/chuyu112/bl4/releases/download/v3.4.0/EmberOath-characters.zip)　·　[五英雄 Blender 工程](https://github.com/chuyu112/bl4/releases/download/v3.4.0/TripoHeroes.blend)　·　[30 个原始 PLY 网格](https://github.com/chuyu112/bl4/releases/download/v3.4.0/TripoSG-raw-meshes.zip)

全套共 174 段动作，含 62 个循环，按每秒至少 60 次采样。英雄的 Approach 是具有前向位移的迈步动作。Formation 是列阵待机循环。StrafeLeft、StrafeRight、Backpedal 对应左移、右移和后退。骑士的 Backhand、Finisher 是第二、三击，刺客的 LeftCut 是左手追击。J、Q、E、R、F 分别对应普攻、三项技能和终极技。施法光照、粒子和伤害由游戏引擎处理。模型单位为米，正面朝向 +Z。

## 五位英雄

| 角色 | 大小 | 动作数 |
| --- | ---: | ---: |
| [烬刃骑士](heroes/01-烬刃骑士.glb) | 28.6 MiB | 17 |
| [霜语者](heroes/02-霜语者.glb) | 26.7 MiB | 15 |
| [血影刺客](heroes/03-血影刺客.glb) | 27.4 MiB | 16 |
| [雷铸圣使](heroes/04-雷铸圣使.glb) | 31.0 MiB | 15 |
| [冥魂女巫](heroes/05-冥魂女巫.glb) | 26.5 MiB | 15 |

## 五位首领

| 角色 | 大小 | 动作数 |
| --- | ---: | ---: |
| [断誓者](bosses/06-断誓者.glb) | 14.0 MiB | 6 |
| [永冻巨像](bosses/07-永冻巨像.glb) | 14.4 MiB | 6 |
| [朽根之母](bosses/08-朽根之母.glb) | 13.7 MiB | 6 |
| [盲眼天使](bosses/09-盲眼天使.glb) | 25.5 MiB | 6 |
| [渊王](bosses/10-渊王.glb) | 22.5 MiB | 6 |

## 十一种魔物

| 角色 | 大小 | 动作数 |
| --- | ---: | ---: |
| [枯骨卫](creatures/11-枯骨卫.glb) | 9.2 MiB | 6 |
| [血爪](creatures/12-血爪.glb) | 5.2 MiB | 6 |
| [堕火祭司](creatures/13-堕火祭司.glb) | 7.6 MiB | 6 |
| [碎铁巨兵](creatures/14-碎铁巨兵.glb) | 8.0 MiB | 6 |
| [白骨猎手](creatures/15-白骨猎手.glb) | 7.3 MiB | 6 |
| [断誓骑士](creatures/16-断誓骑士.glb) | 9.9 MiB | 6 |
| [冰原狼](creatures/17-冰原狼.glb) | 5.0 MiB | 6 |
| [食尸蛛](creatures/18-食尸蛛.glb) | 6.1 MiB | 6 |
| [执刑天使](creatures/19-执刑天使.glb) | 10.7 MiB | 6 |
| [熔岩猎犬](creatures/20-熔岩猎犬.glb) | 5.9 MiB | 6 |
| [招魂人](creatures/21-招魂人.glb) | 6.9 MiB | 6 |

参考 [重建流程](../authoring/tripo/README.md)、[TripoSG 许可](../authoring/tripo/TRIPO-LICENSE.md)和 [SHA-256 清单](SHA256SUMS.txt)。执行 npm run models:library 可从已生成的 GLB 更新此目录。
