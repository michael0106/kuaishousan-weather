# 快收伞（Open彩云）— iOS Xcode 工程构建说明

版本：2026-12-25 构建（Capacitor 8.7.1 / Swift Package Manager / iOS 15.0+；CURRENT_PROJECT_VERSION = 2）

> 本次构建已包含最新 Apple HIG 界面、版本①「棱镜折面伞」新 Logo（桌面图标、应用内页头、favicon）以及新品牌启动图与最新前端功能。

本包是 **快收伞（Open彩云）v1.2 的 Capacitor iOS 封装工程**：Web 前端已构建为静态资源并复制进 `App/App/public/`，Xcode 打开工程、签名后即可真机运行。当前交付为**未签名 Xcode 工程**（Linux 环境无法运行 `xcodebuild` / 生成已签名 IPA），需要在 macOS + Xcode 中完成签名与安装。

---

## 1. 包内结构

解压 `kuaishousan-ios-xcode.zip` 后：

```text
kuaishousan-ios/
├── App/
│   ├── App.xcodeproj/              # 用 Xcode 打开这个文件
│   │   ├── project.pbxproj
│   │   └── project.xcworkspace/
│   ├── App/                        # App target 源码与资源
│   │   ├── AppDelegate.swift
│   │   ├── SceneDelegate.swift
│   │   ├── Info.plist
│   │   ├── capacitor.config.json
│   │   ├── Assets.xcassets/        # 已替换为快收伞 AppIcon 与启动图
│   │   ├── Base.lproj/             # LaunchScreen / Main storyboard
│   │   └── public/                 # 已同步的 Web 产物（index/assets/data/icons/manifest/sw）
│   ├── CapApp-SPM/
│   │   ├── Package.swift           # 依赖 capacitor-swift-pm exact 8.7.1
│   │   └── Sources/CapApp-SPM/
│   └── capacitor-cordova-ios-plugins/
├── debug.xcconfig
└── IOS_BUILD.md                    # 本说明
```

关键配置（已写入工程）：

| 项 | 值 |
|---|---|
| Bundle ID | `com.kuaishousan.weather` |
| 显示名称 | 快收伞 |
| URL Scheme | `Kuaishousan` |
| 最低系统 | iOS 15.0 |
| 依赖管理 | Swift Package Manager（**无 Podfile / 不需要 CocoaPods**） |
| Capacitor 版本 | 8.7.1 |
| Web 资源目录 | `App/App/public`（来自 `dist/ios`） |
| 图标 / 启动图 | `App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`（1024×1024 版本①折面伞图标）、`Splash.imageset` 三张 2732×2732 深墨蓝黑底折面伞启动图 |

> Capacitor 8 默认使用 SPM，所以工程内没有传统的 `App.xcworkspace` 与 `Podfile`；直接打开 `App/App.xcodeproj` 即可。

---

## 2. 环境要求

- macOS（建议 Sonoma 14 或更新）
- **Xcode 15 或更新版本**，并至少启动过一次、同意 License
- 首次打开工程需要联网：Xcode 会从 GitHub 解析 Swift Package `https://github.com/ionic-team/capacitor-swift-pm.git`（exact `8.7.1`）
- Apple ID（免费 Personal Team 即可真机安装），或已付费的 Apple Developer Program 账号
- iPhone（iOS 15+）与数据线；需要真机时开启 **开发者模式**

---

## 3. 真机运行步骤

1. **解压**本包，双击打开 `App/App.xcodeproj`。
   - 如果 Xcode 提示解析/下载 Swift Package，等待完成；必要时菜单 **File → Packages → Resolve Package Versions**。
   - 若无法访问 GitHub，请先配置可用的网络代理后重新解析。
2. 在左侧项目导航选择 **App** 工程 → TARGETS 选择 **App** → 进入 **Signing & Capabilities**。
3. 勾选 **Automatically manage signing**；在 **Team** 中选择你的 Personal Team（免费）或付费团队。
   - 若提示 Bundle Identifier 已被占用，可将 **Bundle Identifier** 改为唯一值，例如 `com.yourname.kuaishousan`。
   - 仅在 Xcode 中改 Bundle ID 即可完成本机安装；不需要改 `App/App/capacitor.config.json` 里的 `appId`。
4. 检查顶部运行目标：选择你的 iPhone（先用数据线连接并信任电脑）。
   - 若看不到设备，先在 iPhone 上信任此电脑。
5. 开启 iPhone **开发者模式**：设置 → 隐私与安全性 → 开发者模式 → 打开并重启（iOS 16+；iOS 15 无需）。
6. 点击工具栏 **Run**（⌘R）。首次编译会解析 SPM 并安装到 iPhone。
   - 若提示无法验证开发者：iPhone 设置 → 通用 → VPN 与设备管理 → 选择你的 Apple ID / Personal Team → **信任**。
   - 之后从主屏幕点击「快收伞」图标启动。
7. 如果 Xcode 顶部没有可用 scheme：菜单 **Product → Scheme → Manage Schemes…**，勾选 App 的 Shared 即可。

> 模拟器：选择任意 iPhone 模拟器后点 Run 也可运行，模拟器不需要真机签名；网络与真实设备一致，需要能访问 Open-Meteo / RainViewer / 高德瓦片。

### 首次启动自检

- 启动图是深墨蓝黑（`#14182E`）底 + 居中版本①白青折面伞徽记，桌面应用图标与 App 内顶栏徽记为同一套版本①品牌标识，名称「快收伞」。
- 首页加载真实天气（北京默认），可在右上角切换城市、切换「气温 / 体感」、进入「降水云图」与「分时预报」。
- App 通过 WKWebView 加载本地 `public/` 资源；原生构建不会注册 Service Worker。
- 首次需要联网获取天气数据；离线启动只显示本地可用缓存或加载失败提示。

---

## 4. 免费签名与上架限制

- **免费 Personal Team**：签名有效期约 **7 天**，到期后应用无法打开，需要重新在 Xcode 中用同一 Team 运行/重装；每台免费设备有安装数量与频次限制；**不支持** TestFlight、App Store 与 Ad Hoc 分发。
- **付费 Apple Developer Program**：可使用 TestFlight / App Store / Ad Hoc；需要创建 App ID（Bundle ID 一致）并在 App Store Connect 建应用；真机长期有效（描述文件一年）。
- 本包**未做签名、未导出 IPA、未在真实 iPhone 上运行验证**（生成环境为 Linux，无 Xcode / `xcodebuild`）。首次在 Xcode 中打开可能需要处理 Team、Bundle ID 或网络解析问题。
- 当前应用**无后台定位、无推送、无麦克风/相机等权限**。`Info.plist` 已配置 `NSLocationWhenInUseUsageDescription`（文案：「用于在地图上定位你，并查找离你最近的雨带」）；只有用户点击「一键定位」时才会请求一次前台定位，位置只保存在页面内存、不写入本地存储、不上传到自有服务器。拒绝授权时可在地图上点选手动位置，或继续按城市查看。所有外部请求均为 HTTPS。

---

## 5. 更新 Web 内容 / 重新构建

如果后续从源码修改了前端（源码工程目录为 `caiyun-weather/`，项目名为 `kuaishousan-weather`）：

```bash
# 在源码工程根目录执行（Node.js 22 及以上；Capacitor 8.7.1）
npm install
npm run build:ios        # 等价于 CAPACITOR_BUILD=1 vite build，输出 dist/ios
npx cap sync ios         # 把 dist/ios 同步到 ios/App/App/public，并更新 SPM 配置
```

然后用 Xcode 打开 `ios/App/App.xcodeproj` 重新 Run。说明：

- `capacitor.config.ts` 已配置 `appId: com.kuaishousan.weather`、`appName: 快收伞`、`webDir: dist/ios`、`ios.scheme: Kuaishousan`。
- `npx cap sync ios` **不会覆盖** `App/App/Assets.xcassets` 里已替换的 AppIcon 与 Splash；若执行过 `npx cap add ios` 重新生成工程，则品牌图标会被重置，需要重新替换。
- 可选启用和风天气：构建时设置 `VITE_QWEATHER_KEY` 后再执行 `npm run build:ios && npx cap sync ios`；**Key 会打包进前端资源**，仅在本机/内部使用时也建议使用受限 Key。当前交付包未包含和风 Key，使用 Open-Meteo 主源与和风未配置空态。

---

## 6. 当前功能与已知边界

- 默认数据源：Open-Meteo 主预报 + ECMWF / GFS / ICON 等权共识 + AIFS 对照；无 Key 时和风状态显示「未配置」，官方预警为空态，不伪造预警。
- 空气质量：Open-Meteo 为 US AQI 口径（界面标 `US AQI`，等级按美国标准：优 / 良 / 敏感人群不健康 / 不健康 / 非常不健康 / 危险）；和风启用后为中国 AQI 口径（界面标 `中国 AQI`，等级按中国标准）。
- 降水云图：RainViewer 雷达演示回退 + 高德公开栅格底图；雨团面积/雨强为像素估测，未来外推仅按移动向量平移；不识别雪与地物杂波。
- 无账号、无服务端同步、无推送提醒；AI 摘要为规则模板，不调用 LLM。
- iOS 真机上的 Leaflet 触摸/缩放、RainViewer 跨域 Canvas 读取与 WKWebView 性能未在本环境实测；如遇真机差异，需在 Xcode 真机调试中确认。