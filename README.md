# 青穗小镇（Farm Story）

> GBA《牧场物语：矿石镇的小伙伴们》同构的原创像素农场游戏 · TypeScript + 原生壳（WebView）· Windows / Android 双端 · 安装包约 1MB

一款 GBA 时代《牧场物语：矿石镇的小伙伴们》同构的原创像素风农场生活游戏：农耕、畜牧、矿洞、钓鱼、料理、节日、恋爱成家等系统的结构与数值节奏贴近原作，而镇名、20 位镇民、22 种作物、全部美术与音乐均为原创。

- **技术栈**：TypeScript（esbuild 打包为单文件 `game.js`，320×184 离屏 Canvas 像素渲染）+ WebAudio 实时合成音频；Windows 外壳为 Win32 C++（WebView2），Android 外壳为纯 Java Activity + WebView；全部美术由 Python 脚本逐像素程序化生成
- **平台**：Windows（安装版 / 便携版）+ Android 8+，两端存档为同一份 JSON（v7），可互相拷贝互通
- **体积**：Setup 1.09MB / 便携包 956.8KB / APK 333.1KB（目标每端 ≤ 10MB，实际约 1MB 级）
- **当前版本**：v0.12.0，M1–M6 主体内容与 v0.7–v0.12 共十余个版本迭代完成

---

## 截图

| 标题画面 | 农场耕作 |
|---|---|
| ![标题画面](docs/screenshots/01-标题画面.png) | ![农场耕作](docs/screenshots/02-农场耕作.png) |
| **小镇街道** | **出货箱界面（v0.12.0）** |
| ![小镇街道](docs/screenshots/03-小镇街道.png) | ![出货箱界面](docs/screenshots/04-出货箱界面.png) |
| **农舍二楼卧室（v0.12.0）** | **种苗铺商店** |
| ![农舍二楼卧室](docs/screenshots/05-农舍二楼卧室.png) | ![种苗铺商店](docs/screenshots/06-种苗铺商店.png) |
| **牧场动物** | **海边钓鱼** |
| ![牧场动物](docs/screenshots/07-牧场动物.png) | ![海边钓鱼](docs/screenshots/08-海边钓鱼.png) |

> 以上均为 v0.12.0 真实游戏画面，原生 320×184 最近邻放大 4 倍。

---

## 下载体验

| 平台 | 文件 | 怎么装 |
|---|---|---|
| Windows 安装版 | [`build/QingsuiTown-Setup-0.12.0.exe`](build/QingsuiTown-Setup-0.12.0.exe) | 双击 → 点「是」→ 解包到 `%LOCALAPPDATA%\Programs\QingsuiTown`，创建桌面 / 开始菜单「青穗小镇」快捷方式与卸载项。未买代码签名证书，SmartScreen 提示时选「更多信息 → 仍要运行」 |
| Windows 便携版 | [`build/QingsuiTown-Portable-0.12.0.zip`](build/QingsuiTown-Portable-0.12.0.zip) | 解压到任意可写目录 → 双击 `QingsuiTown.exe`，免安装 |
| Android 8+ | [`build/QingsuiTown-0.12.0.apk`](build/QingsuiTown-0.12.0.apk) | 传到手机点开安装（允许未知来源），v2/v3 签名 |

- Windows 需要 WebView2 运行时（Win11 / 新版 Win10 自带）；Android 使用系统 WebView
- 完整操作表（电脑鼠标 / 键盘 + 手机虚拟十字键）、玩法与全部系统说明见 [`使用说明.md`](使用说明.md)

---

## 核心功能

| 模块 | 内容 |
|---|---|
| 农耕与时间 | 22 种四季作物（翻地 / 播种 / 浇水 / 清理 / 收获 / 再生 / 换季枯萎）；1 现实秒 = 1 游戏分钟，26:00 昏倒次日 12:00 醒；昼夜光照、晴雨台风雪、四季地图季相与氛围粒子 |
| 经济与背包 | 9→20 格背包、多命名存档、种子 / 15 种鱼 / 8 种矿石 + 宝石 / 18 道料理 / 9 种采集物；出货箱双栏格子界面（左背包 5×4 / 右出货箱 5×4，整组移入 / 取回，60 格分页，次日清晨结算）；农舍 60 格储物箱；份数选择浮层 |
| 小镇与镇民 | 6 家店（种苗铺、铁匠铺、木匠铺、诊所、图书馆、教堂）+ 旅馆 + 6 栋可进住宅；20 位镇民有性别、人生阶段、日程巡逻、礼物偏好与好感；主角性别可选，仅成年未婚异性可结缘，蓝色羽毛求婚、婚后生子 |
| 牧场动物 | 鸡舍 / 畜棚 / 筒仓；鸡、奶牛、绵羊、马、小狗；喂食、梳毛、放牧、下蛋 / 挤奶 / 剪毛、繁育、孵化、棚舍扩容（6→9→12）、骑马与夏日赛马节 |
| 矿洞 / 钓鱼 / 料理 | 泉矿、湖矿各 20 层，4 档大小矿石对应铜 / 银 / 金 / 秘银锤，落石预警、力之实、诅咒工具与教堂净化；3 个钓点 15 种鱼，等待咬钩 + 连续 3 次绿区；6 种厨具、18 道配方 |
| 节日与长线 | 春夏秋冬四节日 + 赛马节；七个小矮人各有所长次日帮忙；女神 / 河童献礼；收藏图鉴 5 类 |
| 农舍改建（v0.12.0 重做） | Lv1 小屋 → Lv2 扩建（可加建厨房）→ Lv3 加建二楼（一楼木楼梯 ↔ 独立二楼卧室，床在二楼）→ Lv4 别墅（一楼会客厅 + 二楼主卧兼书房）；睡醒 / 旅馆 / 昏倒后落在二楼床边，配偶孩子两层皆可见 |
| 美术与音频 | 552 精灵图集（512×2048）、标题图、应用图标；9 首 WebAudio 合成 BGM（按地图 / 昼夜 / 天气 / 节日切换）+ 音效；3 帧行走 + 挥工具 / 待机眨眼、26×26 对话立绘 |

---

## 技术亮点

| 亮点 | 说明 |
|---|---|
| 原生壳 + 系统 WebView | 对比过 Flutter（桌面 30–40MB）、Godot（50MB+）、Tauri（工具链重），最终自写 Win32 C++ / Java 薄壳，把双端产物压到 1MB 级 |
| 一套渲染代码双端一致 | 320×184 离屏 Canvas + 最近邻放大；Windows 与 Android 跑的是同一份 `web/` 产物，像素零抗锯齿、双端一致 |
| 美术全程序化生成 | `tools/art/` 下 15 个 Python 脚本逐像素生成 552 个精灵、标题图、图标（配色方案「暖阳」），改风格只改脚本，无任何外部美术素材 |
| 位图字库烘焙 | 构建时扫描源码文案，把 Ark Pixel 12px 烘焙成 `font.png + font.json`（1419 字），缺字在构建期直接拦截 |
| 音频零文件 | 9 首 BGM 与全部音效由 WebAudio 实时合成，不占体积，按场景 / 昼夜 / 天气 / 节日切换 |
| 数据驱动 + 声明式地图 | `src/data/` 下 14 张独立数据表；29 张地图由 BUILDER 声明式拼装 |
| 双端存档互通 | 同一份 JSON v7，多命名存档，先写临时文件再替换；Windows 首次启动自动把旧目录 `文档\青穗镇\` 整目录改名为 `文档\青穗小镇\` 接上旧存档 |
| 工程质量 | 73 项单测 + 221 项 Chrome CDP 端到端回归 + 83 项新存档 / 触控专项回归；`node tools/build_all.mjs` 一键产出 web / exe / 安装包 / 便携包 / APK |

---

## 从源码运行与构建

```bash
npm install
npm run web      # 字体子集 + 精灵图集 + esbuild 打包 → web/（需要 Node 与 Python + Pillow）
node tools/serve.mjs 8765 web   # 起本地静态服务器，浏览器打开 http://127.0.0.1:8765/index.html

npm test         # 类型检查 + 73 项单测
npm run win      # Windows exe / 安装包 / 便携包（需要 MSVC + Windows SDK）
npm run android  # Android APK（需要 JDK + Android SDK build-tools）
npm run all      # 一键全量：web → 单测 → Windows → Android

# 端到端回归（先起上面的本地服务器）
node tools/e2e.mjs
node tools/e2e_v07.mjs
```

---

## 目录结构

```
├── src/                          TypeScript 源码（40 文件 / 约 1.14 万行）
│   ├── game.ts                   状态机 / 界面渲染 / 输入 / 多存档管理
│   ├── data/                     作物 / 物品 / 钓鱼 / 采集 / 地图 / 镇民 / 动物 / 料理 / 矿洞 / 小矮人 / 节日 / 恋爱 / 图鉴 / 提示
│   ├── world/                    农耕 / 时间 / 工坊 / 动物 / 狗 / 采集 / 钓鱼 / 料理 / 镇民 / 恋爱 / 节日 / 小矮人 / 储物 / 季节 / 电视
│   ├── render/gfx.ts             320×184 离屏画布、精灵 / 文字绘制
│   ├── generated/                构建生成的 atlas.json / font.json
│   └── audio.ts / save.ts / savefiles.ts / bridge.ts / input.ts / nameui.ts / main.ts
├── tools/
│   ├── art/                      美术与字库生成脚本（15 个 Python 文件 / 约 8600 行）
│   ├── build_web.mjs / build_win.mjs / build_android.mjs / build_all.mjs / serve.mjs
│   ├── run_tests.mjs             逻辑 / 数据 / 可达性单测
│   └── e2e.mjs / e2e_v07.mjs     Chrome CDP 端到端回归
├── shells/
│   ├── windows/                  Win32 C++ 外壳（WebView2）与安装器 setup.cpp
│   └── android/                  MainActivity.java（存档桥 + 导出）、AndroidManifest.xml、图标
├── tests/logic.test.ts           单测（73 项）
├── web/                          运行时产物（index.html + game.js + assets/ 图集 / 字库 / 标题图 / 图标）
├── build/                        v0.12.0 三件套：Setup exe / Portable zip / APK
├── docs/screenshots/             8 张 v0.12.0 真实游戏画面
├── 使用说明.md                    操作表 + 全系统玩法 + 已知限制
├── 开发计划.md                    技术路线 / 系统清单 / 版本记录 / 验收数据
└── package.json / package-lock.json / tsconfig.json
```

---

## 版本记录（简）

| 版本 | 要点 |
|---|---|
| v0.1–v0.2.1 | 工程骨架、核心农耕闭环、小镇商店与 12 位镇民、美术精修 |
| v0.3–v0.6.0 | 牧场动物、矿洞 / 钓鱼 / 料理、节日 / 恋爱 / 长线（图鉴、矮人、女神、河童、电视购物） |
| v0.7.0 | 小狗与狗窝、每日采集与树果蜂蜜、多命名存档（v6）、60 格储物箱、鱼饵钓鱼 |
| v0.8.0–v0.8.1 | M6 美术收尾、BGM 扩曲、挥工具 / 待机动作；安装器复核与便携包 |
| v0.9.0 | 4 档矿石、等待咬钩钓鱼、F 背包、进门确认、光照、静音、经济重平衡 |
| v0.10.0 | 四季地图季相、七矮人分工、全列表滑动 / 滚轮、手机虚拟键重做 |
| v0.11.0 | 20 位镇民、性别与结缘、6 栋住宅、农舍 Lv3/4 与棚舍扩大、骑马与赛马节、份数选择（v7） |
| **v0.12.0** | 改名「青穗小镇」；出货箱双栏格子界面；修复春婶家旁蜂巢树缺失、米露家与旅馆重叠；重做农舍改建系统（Lv3/Lv4 一楼木楼梯 ↔ 独立二楼卧室 / 书房，睡醒在二楼，配偶孩子两层皆可见） |

---

## 说明

- 本项目为个人作品：本人负责需求定义、技术方向拍板与逐版本验收把关，代码、美术、音频由 AI 辅助产出，经单测 / 端到端回归 / 人工目检迭代交付
- 完整过程记录见 [`开发计划.md`](开发计划.md)，面向玩家的完整说明见 [`使用说明.md`](使用说明.md)
