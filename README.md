# 梅花心易

![License](https://img.shields.io/badge/license-MIT-green)
![Tech](https://img.shields.io/badge/tech-Vanilla%20HTML%20%2F%20CSS%20%2F%20JS-1f6feb)
![Desktop](https://img.shields.io/badge/desktop-Windows%20%2F%20Electron-0078d4)
![Android](https://img.shields.io/badge/android-APK%20%2F%20Capacitor-3ddc84)
![Offline](https://img.shields.io/badge/offline-single--file%20HTML-2ea043)

默念所问，依数起卦。

一款梅花易数起卦与体用断卦应用：不用注册、没有后端。写下想问的事，按时间、报数或字数起卦，自动排出本卦、互卦、变卦，按体用生克与月令旺衰给出评定、白话解读与经典原文；想听得更细，可以填上自己的大模型 API Key，让 AI 结合所问之事深度解读并连续追问。

- **电脑版**：Windows 便携 exe（Electron），双击即用，见 [电脑版（Windows）](#电脑版windows)
- **手机版**：Android APK（Capacitor），与电脑版同一套界面与功能，见 [手机版（Android）](#手机版android)
- **网页版**：纯前端页面，可在线使用，也可打包成单个 HTML 离线打开

![梅花心易](docs/screenshot-light.png)

## 功能特点

### 三种起卦方式

- **时间起卦**：以起卦时刻的农历年支、月、日与时辰入卦，晚子时（23 点后）按次日论；支持手动选择任意时刻，默认跟随当前时间
- **报数起卦**：心中默念所问，随口报两数（前数上卦、后数下卦，和除 6 取动爻）或三数（第三数除 6 取动爻），也可以点「随机报数」
- **字数起卦**：心念一句话或几个字，去标点空格后按字数平分上下卦（少一字为上、多一字为下），动爻取字数加时辰数除 6 的余数
- 三种方式都带实时卦象预览：输入时就能看到上下卦、动爻与本卦，起卦前心中有数

### 排盘与体用断卦

- 先天八卦数（乾一、兑二、离三、震四、巽五、坎六、艮七、坤八）与六十四卦经文（传世本《周易》）内置离线可用
- 一次排出本卦（现状）、互卦（过程）、变卦（结果）三张卦盘，逐爻显示阴阳、动爻与变爻，标出体卦、用卦与五行
- 按动爻所在之卦定体用：动爻所在之卦为用，另一卦为体；体卦代表问卦人自己，用卦代表所问之事或对方
- 体用生克逐项判定（用生体、比和、体克用、体生用、用克体），结合月令旺衰与三阶段权重给出综合评定（吉 / 偏吉 / 平 / 偏难 / 难）
- 每卦附白话解读六段（总断、现状、过程、结果、自身、动爻建议）与四段经典原文（本卦卦辞、动爻爻辞、互卦卦辞、变卦卦辞）
- 结果页可展开「起卦推演」，逐步核对起卦数字是怎么来的

### AI 深度解读（可选，自备 API Key）

- 内置 DeepSeek、通义千问、Kimi、智谱 GLM、OpenAI 预设，也可填任意 OpenAI 兼容接口
- 「刷新模型」一键扫描当前 Key 可用的模型，弹窗里搜索、点选即可填入；同时保留手动输入模型名
- 流式输出，可随时停止；对解读不满意或想追问细节，可以在下方连续追问
- 隐私说明：API Key 只保存在当前设备本地（浏览器为 localStorage，电脑版为本地应用数据目录，手机版为应用 WebView 本地存储）里；解读请求由客户端直接发往所选服务商，不经过任何中转服务器。
- 电脑版不受浏览器跨域（CORS）限制，本地模型和其他 OpenAI 兼容接口也能直连；手机版允许访问局域网 HTTP 模型地址，但仍遵循服务商的 CORS 规则

![模型选择](docs/screenshot-models.png)

### 历史卦例

- 起卦完成后自动保存在当前浏览器（最多保留最近 30 卦），可回看完整解读、复制卦例，手机浏览器与手机版 App 支持系统分享
- 历史记录只保存所问、起卦参数与 AI 解读内容，不保存 API Key

### 外观与离线

- 浅色 / 深色 / 跟随系统三种主题；桌面端右侧抽屉、手机端底部弹层
- 手机版 App 带独立启动图标与启动屏，状态栏颜色随主题切换，支持系统返回键逐级返回与系统分享
- 提供 PWA manifest 与 Service Worker，可添加到主屏幕离线使用
- `dist/` 是打包好的单文件离线版，一个 HTML 打开即用

![深色模式](docs/screenshot-dark.png)

## 立即使用

- **电脑版（Windows）**：`release/meihua-xinyi-0.1.0.exe`
- **手机版（Android）**：`release/meihua-xinyi-0.1.0.apk`
- **离线网页版**：下载 `dist/` 文件夹后直接用浏览器打开 `dist/index.html`，断网也能用。把 `dist/` 整个目录部署到任意 HTTPS 静态托管，还能获得 Service Worker 离线缓存与 PWA 安装能力。

## 电脑版（Windows）

下载 `meihua-xinyi-0.1.0.exe`（约 77 MB）。电脑版是与网页版同一套界面与功能的 Electron 桌面程序，打包为便携 exe，双击即可运行、无需安装：

- 窗口标题、任务栏与开始菜单使用软件图标（`build/icon.ico`）
- 单实例运行，数据保存在 `%APPDATA%\梅花心易`（历史卦例、AI 配置、主题均随应用本地保存）
- 桌面端关闭了浏览器跨域限制，AI 接口直连不再受 CORS 影响

从源码运行与打包：

```bash
npm install                    # 国内网络可加 --registry=https://registry.npmmirror.com
npm start                      # 以桌面窗口方式运行
npm run dist                   # 打包便携 exe → release/meihua-xinyi-0.1.0.exe
```

国内网络安装 Electron 依赖时可设置镜像：

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ \
ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/ \
npm install --registry=https://registry.npmmirror.com
```

> `release/` 为桌面端打包产物目录，不纳入版本管理；网页版的 `dist/` 与桌面端产物互不影响。

## 手机版（Android）

下载 `meihua-xinyi-0.1.0.apk`（已签名；安装时按系统提示允许「安装未知来源应用」）。

手机版用 Capacitor 将同一套页面封装为原生 Android 应用，离线可用、无需安装浏览器：

- 桌面图标与启动屏使用同一枚软件图标（自适应图标 + 各密度传统图标），应用名「梅花心易」
- 状态栏与导航栏颜色随浅色 / 深色主题切换；系统返回键依次关闭弹窗、回到上一页，在主页面按返回则最小化应用
- 卦例结果页可通过系统分享面板发给好友；AI 解读、历史卦例、模型扫描等全部功能与网页版一致
- 允许明文 HTTP 访问，局域网里的本地模型地址（如 `http://192.168.x.x:11434/v1`）也能填写；数据的本地存储关闭了系统云备份
- 系统要求：Android 5.1 及以上（minSdk 22，targetSdk 34）

构建手机端需要 JDK 17 与 Android SDK（Platform 34、Build-Tools 34.0.0、Platform-Tools），并设置 `ANDROID_HOME` 环境变量：

```bash
npm install
npm run android:sync     # 打包 dist/ 并同步到 android/ 工程
npm run android:apk      # 构建 release APK → android/app/build/outputs/apk/release/app-release.apk
```

- 发布签名：`android/keystore/` 与 `android/keystore.properties` 仅保存在本地、不纳入版本库；换机器或开源协作时可自行用 `keytool` 生成新的 keystore 并填好 `storeFile / storePassword / keyAlias / keyPassword` 四项
- 国内网络可从腾讯云镜像下载 [Android SDK 命令行工具](https://mirrors.cloud.tencent.com/AndroidSDK/) 与 [Gradle 发行包](https://mirrors.cloud.tencent.com/gradle/)
- iOS 工程需在 macOS + Xcode 环境下另行生成，本仓库暂未包含

## 使用说明

1. 在首页写下想问的事（越具体越好）
2. 选择起卦方式：时间起卦（默认此刻，也可改任意时刻）、报数起卦（填两数或三数）或字数起卦（输入一句字句），预览满意后点「起卦」
3. 结果页依次显示本卦 / 互卦 / 变卦三张卦盘、体用断卦与综合评定、白话解读、经典原文，以及可展开的起卦推演
4. 想用 AI 深度解读：点右上角设置 → AI 大模型，选服务商、填 API Key，点「刷新模型」选一个模型（或手动输入），保存后回到结果页点「让 AI 解读我的问题」，解读完成后可在下方继续追问
5. 所有历史卦例在首页的「历史卦例」里，点开即可回看

## 从源码运行与构建

网页版运行时没有任何依赖，直接用浏览器打开 `index.html` 即可，或用任意静态服务器预览。

```bash
node data/test-core.mjs   # 起卦与断卦核心自测（含观梅占校验）
node data/bundle.mjs      # 打包 dist/：单文件 index.html + manifest + icons + sw.js
```

桌面版构建见上文「电脑版（Windows）」，手机版构建见「手机版（Android）」。

## 目录结构

```
index.html        页面结构（提问 + 起卦方式 + 结果页 + 各类弹窗）
style.css         样式（浅色 / 深色主题变量、纸墨与梅红配色）
app.js            交互逻辑：起卦预览、排盘渲染、体用断卦、设置、历史、模型扫描、手机端原生壳适配
ai.js             AI 解读：服务商预设、消息构造、流式请求、模型列表
meihua-core.js    梅花易数核心：农历换算、三种起卦法、本互变排盘、体用生克与月令旺衰
hexagrams.js      六十四卦数据（经文 + 白话解读）
electron/main.js  桌面端主进程（Electron 窗口、单实例、外链处理）
capacitor.config.json  手机端 Capacitor 配置（应用 ID、启动页、状态栏）
android/          手机端 Android 工程（Capacitor 生成，含图标与启动屏资源）
build/            软件图标源文件（icon.png / icon.ico）
icons/            网页端图标（favicon、PWA、apple-touch-icon）
data/
  test-core.mjs   起卦与断卦核心自测
  bundle.mjs      打包单文件离线版 dist/
dist/             网页版打包产物（单文件离线版）
docs/             README 截图
```

## 数据与隐私

- 所有数据只保存在当前浏览器的 `localStorage`：`meihua.history.v1`（历史卦例）、`meihua.ai.v1`（AI 配置）、`meihua.theme.v1`（主题）；没有账号、没有后端、没有统计
- AI 请求由浏览器直接发送到所选服务商，API Key 不会出现在历史记录或页面文本中
- 清除浏览器站点数据即可清空全部本地记录

## 说明与边界

- 本程序仅供传统文化体验与娱乐参考，不构成任何决策依据
- 卦辞、爻辞、大象取自传世本《周易》（公有领域）；白话解读为本程序自撰
- 农历换算覆盖 1900–2100 年，时间起卦请选在此范围内
- AI 解读由第三方大模型生成，仅供参考；部分服务商不允许浏览器跨域直连（CORS），请改用支持 CORS 的服务商或接口
- 使用 AI 解读需自行准备 API Key，产生的费用由服务商按量计费

![手机端](docs/screenshot-mobile.png)

## License

[MIT](LICENSE)
