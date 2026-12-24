# 快收伞（Open彩云）

> 一个会追着雨带跑的开源天气 PWA：多源共识天气预报、分钟级降水节奏、雷达雨团分析，以及「一键定位追雨」——找到离你最近的雨带，看它从哪儿来、要往哪儿去、多久可能到你的头顶。

「快收伞」是提醒你**别等淋湿了才想起来收伞 / 带伞**；副标 **Open彩云** 致敬彩云天气把分钟级降水带进日常的产品思路，但本项目是独立实现，不使用彩云天气的专有数据、接口或素材。

![首页](docs/screenshots/home.png)

## 在线体验

| 入口 | 地址 | 说明 |
|---|---|---|
| 妙搭线上应用（主入口） | https://jcnmqyohlq2i.doubao.link/app/app_17mdwg28njh | 推荐大陆访问；登录后即可使用 |
| GitHub Pages（备用公开入口） | `https://michael0106.github.io/kuaishousan-weather/` | GitHub Actions 自动部署；大陆访问可能不稳定 |
| 自托管 PWA | 见 [PWA-INSTALL.md](PWA-INSTALL.md) | 纯静态包，任意 HTTPS 静态站点 / 子路径可部署 |
| iOS 工程 | 见 [IOS_BUILD.md](IOS_BUILD.md) | Capacitor iOS Xcode 工程（未签名，需自行签名安装） |

> 中国大陆网络访问 GitHub Pages 的速度与稳定性可能不如妙搭；日常使用优先妙搭或自托管，GitHub 作为公开源码、备份与备用入口。

## 功能亮点

### 一键定位追雨（v1.2 核心）

在「降水云图」页点击 **一键定位**，只在你主动点击时读取一次浏览器定位（位置只保存在当前页面内存，不写 localStorage、不上传自有服务器），然后：

- **找最近雨带**：按 7 → 6 → 5 级雷达视野依次由近到远搜索，以雨带多边形边界计算最近距离（站在雨里时为 0 km）；标准阈值 ≥ 80 km²，弱回波 30–80 km² 降级提示；相距 ≤ 20 km 的雨团自动合并。
- **看过去轨迹**：回溯最多 9 帧实况雷达（约 2 小时），以重叠 / 间距 ≤ 30 km 且位移不超过 110 km/h × Δt 做连续匹配；不足 4 帧或跨度不足 30 分钟会降级为「轨迹参考 / 样本不足」，断开的历史帧不强行连线。
- **看未来轨迹**：用最近 60 分钟指数加权最小二乘拟合移动向量（半衰期 20 分钟）；轨迹稳定时生成 0–60 分钟、每 5 分钟一个状态共 13 个连续外推多边形，单步 ≤ 9.2 km，速度、面积、雨强每步衰减 2%；只有 2–3 帧样本时只保守外推 30 分钟，样本不足则不生成未来。
- **看它会不会到你头顶**：3 km 头顶缓冲区，五档结论 `正在影响 / 很可能 / 有可能 / 可能较小 / 基本不会`，给出 ETA 区间（t ± max(5, round(0.2t))，截断到 0–60 分钟），距离你最近时也会单独标注；同时显示 +15/30/45/60 分钟距你距离、移动方向与速度、面积、最大/平均雨强、有效帧数、快照时间与档位。
- **不确定走廊**：沿外推路径绘制随预报时效变宽的可能影响走廊（+15 分钟 ±10 km → +60 分钟 ±40 km）。
- **连续播放**：点击「播放追雨轨迹」约 12 秒连续扫过过去实况 + 未来模拟（100 ms × 120 步，1 分钟插值），地图上的雨带轮廓与标记连续平移而不是跳帧；系统开启「减少动效」时不自动播放，改为 −5 / +5 分钟手动步进。
- **定位降级**：定位权限被拒、超时、不可用或非安全上下文时，明确提示原因，可重试、**在地图上点选位置**（自动做 GCJ-02 → WGS84 纠偏），或继续按城市查看。
- **数据诚实**：当前 RainViewer 公共 nowcast 为空，因此未来轨迹使用**本地位移外推**并在面板与图例中明确标注「外推 · 非实况」；不生成官方预警，有官方预警时标注「官方预警优先」。三档视野都找不到达标回波时直接说暂未发现，不编造。

### 多源共识与 15 分钟统一快照

- 首页给出当前实况、逐小时趋势、未来 6 小时简报与出行建议；多模式对比展示 ECMWF / GFS / ICON 等模式差异。
- 每 15 分钟生成一次统一快照，同周期内刷新页面或切换城市优先读取本地缓存；跨周期后台更新，失败时保留上一周期快照。
- 和风天气为可选兼容源：未配置 Key 时只展示空态 / 降级说明，不伪造预警。

### 分时预报

120 分钟分钟级降水、24 小时逐时趋势、48 小时与 7 天逐日趋势共用同一份 15 分钟快照；温度口径（平均气温 / 体感温度）全局同步，图表与逐小时明细联动。

### 降水云图与雨团分析

- 基于 RainViewer 公共雷达帧识别成规模降水回波，绘制雨团多边形、质心与移动向量，列表 / 地图双向选中。
- 支持历史 2 小时回看与未来 60 分钟简单平移外推；提供 0–100% 透明度与色盲友好色板、云图设置（城市标签、我的位置、最近雨带轨迹、不确定走廊等）。
- 地图为高德公开栅格瓦片（WGS84 → GCJ-02 对齐）；局部追雨时 RainViewer 瓦片最大原生 z7，放大时自动拉伸而不请求不支持的层级。

## 截图

| 首页 · 多源共识 | 降水云图 · 一键追雨 | 分时预报 |
|---|---|---|
| ![首页](docs/screenshots/home.png) | ![云图追雨](docs/screenshots/cloudmap-rain-chase.png) | ![分时预报](docs/screenshots/forecast.png) |

截图来自本仓库代码的真实构建（1440×1000 桌面视口，定位示例为台北；你的结果以实际位置和雷达时刻为准）。

## 技术栈

- **前端**：React 19 + TypeScript + Vite 8
- **路由 / 样式**：React Router 7（standalone 构建自动识别部署子路径）、Tailwind CSS v4、shadcn/ui 风格组件
- **图表 / 地图**：ECharts、Leaflet 1.9 + react-leaflet 5（高德公开栅格瓦片、RainViewer 雷达叠加）
- **动效**：Framer Motion、GSAP、CSS 动画（支持 `prefers-reduced-motion`）
- **PWA**：自研 `public/sw.js`（应用壳 + 静态资源缓存，API 始终走网络）、Web App Manifest、离线图标
- **iOS 封装**：Capacitor 8.7.1（Swift Package Manager，无 Podfile），未签名 Xcode 工程
- **工程校验**：TypeScript `typecheck`、ESLint 9（含 react-hooks）、Node 原生测试脚本 + Rolldown 打包的合成夹具测试

## 数据源与署名

| 来源 | 用途 | 说明 / 降级 |
|---|---|---|
| [Open-Meteo](https://open-meteo.com/) | 主预报 / 实况综合源 | 免 Key；聚合 ECMWF IFS、NOAA GFS、DWD ICON 等开放模式 |
| ECMWF IFS / NOAA GFS / DWD ICON | 多模式共识对比 | 通过 Open-Meteo 多模型接口读取；ECMWF AIFS 仅作 AI 模式对照，不计入共识 |
| [RainViewer](https://www.rainviewer.com/) | 降水雷达帧与瓦片 | 公共接口演示 / 演示回退；当前 nowcast 常为空，未来轨迹为本地外推估计 |
| [高德地图](https://lbs.amap.com/) | 地图底图栅格瓦片 | 公开栅格瓦片，WGS84 定位结果转 GCJ-02 对齐；不可用时提示降级 |
| 和风天气（可选） | 官方预警 / 兼容预报 | 仅当本地配置 `VITE_QWEATHER_KEY` 时启用；公开仓库与 GitHub Pages 不包含任何 Key |

第三方数据、雷达图、地图瓦片、字体与外部服务受各自条款约束，**不纳入本仓库 MIT 许可**；本项目是独立实现，不使用彩云天气的专有数据、接口或素材。Open-Meteo、RainViewer、高德等公共接口的可用性、精度与配额由提供方决定，请勿用于航空、航海、地质灾害、生命财产等专业安全决策。

## 本地运行

环境要求：Node.js 22（建议 22.x）与 npm 10+。

```bash
npm ci
npm run dev        # Vite 开发服务，默认 http://localhost:5173
npm run typecheck  # TypeScript 检查
npm run lint:eslint
npm test           # 追雨算法合成夹具 A21–A24（等价于 npm run test:local-rain）
npm run build      # 妙搭产物：dist/output + dist/output_resource
npm run build:selfhosted  # 独立静态产物：dist/selfhosted
npm run build:ios  # Capacitor 产物：dist/ios，之后 npx cap sync ios
```


本地预览自托管产物（支持 SPA 回退）：

```bash
node scripts/serve-selfhosted.mjs dist/selfhosted 4173
# 打开 http://localhost:4173/
```

> 浏览器只允许 `https://` 或 `http://localhost` 使用定位与 Service Worker。用 `http://192.168.x.x` 访问会命中「非安全上下文」提示，此时可使用地图点选降级。

## 构建与四条部署线

| 部署线 | 命令 / 入口 | 输出 | 说明 |
|---|---|---|---|
| 1. 妙搭线上应用 | `npm run build` 后按托管流程发布 | `dist/output` + `dist/output_resource` | 主入口；资源支持 CDN 前缀与托管 base path |
| 2. 自托管 PWA | `npm run build:selfhosted` | `dist/selfhosted` | 相对 `./` 资源、运行时自动识别子路径；含 `manifest.webmanifest` 与 `sw.js` |
| 3. Capacitor iOS | `npm run build:ios && npx cap sync ios` | `dist/ios` → `ios/App/App/public` | 用 Xcode 打开 `ios/App/App.xcodeproj` 签名运行 |
| 4. GitHub Pages | push `main` 或手动触发 `.github/workflows/deploy-pages.yml` | Pages artifact | Node 22 `npm ci` → `SELF_HOSTED_BUILD=1 npm run build:selfhosted` → 复制 `index.html` 为 `404.html` 并注入 `/<repo>/` base → 上传并部署 |

GitHub Pages 工作流权限为 `contents: read`、`pages: write`、`id-token: write`，并发组 `pages` 且 `cancel-in-progress: true`；**不需要任何 Secrets**。启用方式：仓库 **Settings → Pages → Build and deployment → Source 选择 GitHub Actions**，然后推送 `main` 或手动运行 workflow。项目站点地址形如 `https://<owner>.github.io/<repo>/`；深链 `/<repo>/cloudmap` 与 `/<repo>/forecast` 由注入 base 的 `404.html` 兜底。请勿在内部路由末尾加斜杠。

## 环境变量

| 变量 | 作用 | 是否必需 | 说明 |
|---|---|---|---|
| `VITE_QWEATHER_KEY` | 和风天气 API Key | 否 | 不配置时和风只显示「未配置」空态 / 降级；**不要提交到仓库或放进公开 Pages 构建** |
| `VITE_QWEATHER_API_HOST` | 和风兼容 API Host | 否 | 默认使用内置兼容 Host；自建代理时覆盖 |
| `SELF_HOSTED_BUILD=1` | 生成本地 / Pages 独立静态包 | 构建期 | 输出 `dist/selfhosted`，相对 base |
| `CAPACITOR_BUILD=1` | 生成 iOS Web 资源 | 构建期 | 输出 `dist/ios`，关闭 Service Worker 注册 |
| `MIAODA_CLIENT_BASE_PATH` | 妙搭托管应用路由根目录 | 托管注入 | 例如 `/app/app_xxx` |
| `MIAODA_RESOURCE_CDN_PREFIX` | 妙搭 JS/CSS CDN 前缀 | 托管注入 | 为空时退回 base path |

本地如需和风，可创建 `.env.local`（已被 `.gitignore` 忽略）：`VITE_QWEATHER_KEY=你的key`。

## 目录结构

```text
.
├── .github/workflows/deploy-pages.yml  # GitHub Pages 自动部署
├── docs/
│   ├── PRD.md                          # 产品需求摘要与飞书 PRD 链接
│   └── screenshots/                    # README 真实构建截图
├── public/
│   ├── manifest.webmanifest            # 快收伞 PWA manifest
│   ├── sw.js                           # Service Worker（缓存 kuaishousan-weather-shell-v5）
│   ├── icons/                          # PWA 图标（版本①棱镜折面伞）
│   └── data/                           # 城市与省份静态数据
├── scripts/
│   ├── generate-pwa-icons.py           # Logo 图标生成脚本（版本①矢量几何母版）
│   ├── serve-selfhosted.mjs            # 本地 SPA 静态预览服务
│   └── test-local-rain.mjs             # 追雨算法合成夹具 A21–A24
├── src/
│   ├── api/                            # 多源天气、和风、雷达快照请求
│   ├── components/                     # 页头、底部导航、PWA 安装、降水条等
│   ├── context/                        # 15 分钟统一快照 WeatherProvider
│   ├── data/                           # 城市预设
│   ├── lib/
│   │   ├── consensus.ts / weather.ts   # 多模式共识与气象计算
│   │   ├── cycle.ts / storage.ts       # 周期时间与本地存储命名空间
│   │   ├── geo.ts                      # 距离、方位、GCJ-02/WGS84、多边形几何
│   │   └── radar.ts                    # 雷达像素分类、最近雨带、匹配、拟合、外推、到达判断
│   ├── pages/
│   │   ├── HomePage/                   # 首页
│   │   ├── ForecastPage/               # 分时预报
│   │   └── CloudMapPage/
│   │       ├── CloudMapPage.tsx        # 云图页与连续播放控制
│   │       ├── useOneTapLocate.ts      # 定位 / 搜索 / 回溯 / 缓存状态机
│   │       └── sections/               # RainRadarMap、NearestRainPanel、RainCellPanel 等
│   └── types/                          # 天气、快照、雷达与追雨类型
├── ios/                                # Capacitor iOS 工程（已同步 Web 资源）
├── capacitor.config.ts
├── PWA-INSTALL.md                      # 自托管 PWA 安装与部署说明
├── IOS_BUILD.md                        # iOS 构建与签名说明
├── LICENSE                             # MIT（仅源码）
└── README.md
```

## 已知边界与免责声明

- **不是官方预报**：本应用聚合公开数据并做本地可视化与外推，所有结论仅供参考；请以中国气象局等官方机构发布的预报、预警与应急指引为准。
- **降水外推的局限**：RainViewer 公共 nowcast 当前为空，未来 60 分钟轨迹是保持当前移动方向、逐步衰减速度/面积/雨强的**本地位移外推**，不模拟新生、合并、分裂与转向；轨迹只有 2–3 帧时只外推 30 分钟，样本不足不出未来图。
- **雷达覆盖与时效**：RainViewer 为公共演示数据，不同地区覆盖与更新频率不均；三档视野都找不到达标回波会显示「暂未发现」，不等于你所在城市绝对不下雨。
- **定位隐私**：只有点击「一键定位」才请求定位，位置仅存于当前页面的 React 内存，不写 localStorage、不随刷新保留、不上传任何自有服务器；刷新页面或离开云图页即清空（城市和云图视图缓存仍按原机制保存，不含定位坐标）。浏览器定位精度受设备与系统影响，室内、无 GPS 或 IP 定位可能有较大偏差。
- **地图与网络**：依赖高德公开瓦片、RainViewer 与 Open-Meteo 等外部 HTTPS 服务；公共接口偶发超时，代码对元数据（3 次退避）与瓦片（单张 18 秒超时、3 次重试）做了重试，但仍可能失败并显示降级 / 重试入口。GitHub Pages 在中国大陆的访问稳定性可能不足。
- **iOS**：交付为未签名 Xcode 工程，需 macOS + Xcode + Apple ID 自行签名；`Info.plist` 已添加 `NSLocationWhenInUseUsageDescription`，但因 WKWebView / 系统权限策略差异，定位不可用时请用「在地图上点选位置」。
- **隐私与数据**：应用不收集账号、不埋点、无自有后端；所有计算与缓存发生在浏览器本地。`localStorage` 内部命名空间沿用 `caiyun-weather` 以兼容既有缓存，不代表与彩云天气有关联。
- **名称**：「快收伞（Open彩云）」为本项目拟定正式名称，正式提交应用商店 / 商标注册前请另行完成重名与商标检索。

## License

源码以 [MIT License](LICENSE) 开源（Copyright © 2026 快收伞（Open彩云） contributors）。第三方天气数据、雷达图、地图服务与素材不纳入 MIT 授权范围，详见「数据源与署名」。

## 快照更新与通知策略（交互优化版）

- **15 分钟统一快照**：全站（天气首页、分时预报、降水云图）共享同一份按 15 分钟对齐的数据快照；同一周期内优先读取本地缓存。
- **后台静默、回页补齐**：页面切到后台（`document.hidden`）时暂停定时边界任务与自动拉取，不发起后台天气请求，也绝不弹出任何刷新 toast。重新回到页面、浏览器前进/后退缓存恢复（`pageshow`）或网络恢复（`online`）时，只触发一次单实例（single-flight）静默同步；后台请求以低优先级（`fetch priority: low`）发起，不抢占前台交互。
- **零自动弹窗、单实例反馈**：自动更新成功或失败都不使用 toast，状态统一在页头快照胶囊（`HH:MM 快照` / `正在同步` / `待同步`）与现有旧快照角标内联呈现，失败时保留当前数据不闪空。只有用户主动点击「立即同步」才反馈结果，且使用固定 toast `id` 替换叠加、全局 `Toaster` 限制 `visibleToasts={1}`。
- **跨标签页协同**：其他标签页写入同周期新快照时，当前页通过 `storage` 事件直接复用本地缓存，不重复请求。
- **现代 Web 标准**：请求统一使用 `AbortSignal.timeout` / `AbortSignal.any` 超时取消与可读中文错误；`prefers-reduced-motion` 按组件精细降级（保留颜色过渡、关闭脉冲与位移动画）；Tabs 采用手动激活 + 漫游 tabindex + 方向键/Home/End；横向滚动容器加 `overscroll-behavior-x: contain` 与滚动驱动边缘渐隐。
