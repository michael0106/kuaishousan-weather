# 产品需求文档摘要 · 快收伞（Open彩云）

- **正式名称**：快收伞（Open彩云）——主品牌「快收伞」，副标 / 英文后缀「Open彩云」
- **版本**：v1.2（已批准，执行中 / 已交付见下）
- **线上完整 PRD（飞书）**：https://my.feishu.cn/docx/GLPGdUyhrobHjbxsrbdcWoi669d
- **产品定位**：多端（Web / PWA / iOS）+ 多源智能气象产品，核心差异是 15 分钟统一快照、多模式共识、雷达雨团分析与一键定位追雨。

## 1. 目标与范围

| 阶段 | 范围 | 状态 |
|---|---|---|
| v1.0 / v1.1 | 首页多源共识、120 分钟降水、24/48 小时与 7 天分时、降水云图、PWA、自托管包、Capacitor iOS 工程 | 已交付 |
| v1.2 | 一键定位追雨、品牌更名「快收伞（Open彩云）」、GitHub 第二部署线（仓库 + Pages）、妙搭 / PWA / iOS 同步重建 | 已批准执行 |

## 2. 一键定位追雨口径

- **触发与隐私**：仅在用户点击「一键定位」时请求一次 Geolocation（高精度、10 秒超时、5 分钟最大缓存）；位置只在 React 内存与内存分析缓存中，不写 localStorage、不自动请求定位、不上传。支持权限拒绝 / 不可用 / 超时 / 非安全上下文 / 不支持五类错误提示，并提供重试、地图点选（GCJ-02 → WGS84）、继续按城市查看三种降级。
- **搜索档位**：zoom 7 / 6 / 5 各 2×2 瓦片（当前帧最多 12 张），由近到远；标准雨团 ≥ 80 km²，弱回波 30–80 km² 降级提示；间距 ≤ 20 km 的雨团合并；最近距离按用户点到雨带多边形边界的距离（在雨带内为 0）。
- **过去轨迹**：最多回溯 9 帧实况；相邻帧位移 ≤ 110 km/h × Δt，且雨带重叠或间距 ≤ 30 km 才匹配；至少 4 个有效点且跨度 ≥ 30 分钟为「轨迹稳定」，2–3 个有效点为「轨迹参考」，≤1 个为「样本不足」；断轨只展示最近连续段。
- **运动拟合**：最近 60 分钟指数加权最小二乘（半衰期 20 分钟），输出速度、方向、RMS；速度 < 3 km/h 视为几乎静止。
- **未来模拟**：稳定轨迹生成每 5 分钟一步的 0–60 分钟共 13 个状态；参考轨迹只外推 +30 分钟；样本不足不生成。单步位移 ≤ 9.2 km（110 km/h × 5 分钟），速度 / 面积 / 雨强每步衰减 2%，保持方向、逐步连续平移多边形。
- **不确定走廊**：+15 / +30 / +45 / +60 分钟对应半径 ±10 / ±20 / ±30 / ±40 km。
- **到达判断**：头顶缓冲区 3 km；结论五档 `正在影响 impacting`、`很可能 high`、`有可能 medium`、`可能较小 low`、`基本不会 unlikely`；ETA 以 1 分钟插值，区间 `t ± max(5, round(0.2t))` 截断到 0–60 分钟；同时给出依据句、置信度、未来距你距离时间线；几乎静止或样本不足单独给出诚实文案；不生成官方预警。
- **交互与视觉**：工具栏「一键定位」按钮；我的位置呼吸点、精度圈、5/15/30 km 参考圈；最近雨带加粗 + 脉冲、其他雨团降透明；实况青色实线 + 节点 + −60/−40/−20/现在标签；外推暖色虚线 + 5 分钟点 + 箭头；不确定走廊多边形；播放约 12 秒连续扫过（100 ms × 120 步，1 分钟插值），`prefers-reduced-motion` 下不自动播放，改 −5 / +5 手动步进；设置新增「显示我的位置」「显示最近雨带轨迹」「显示不确定走廊」三个开关。
- **数据口径**：RainViewer 公共 nowcast 当前为空，未来轨迹使用本地位移外推并在 UI 标注「外推 · 非实况」。

## 3. 品牌更名

| 项 | 旧 | 新 |
|---|---|---|
| 中文主品牌 | 彩云志 | 快收伞 |
| 副标 | SKY OBSERVATORY | Open彩云 |
| 页面标题 / Manifest | 彩云志 · SKY OBSERVATORY | 快收伞 · Open彩云 / short_name 快收伞 |
| iOS Bundle ID | `com.caiyunzhi.skyobservatory` | `com.kuaishousan.weather` |
| iOS 显示名称 | 彩云志 | 快收伞 |
| URL Scheme | `Caiyunzhi` | `Kuaishousan` |
| Service Worker 缓存 | `caiyun-weather-shell-v2` | `kuaishousan-weather-shell-v3` |
| 仓库名 | caiyun-weather | kuaishousan-weather（工程目录暂留 caiyun-weather） |
| localStorage 内部键 | `caiyun-weather:*` | 保持兼容，不迁移、不对外展示 |

## 4. GitHub 第二部署线

- 公开仓库 `kuaishousan-weather`，默认分支 `main`，源码 MIT License（第三方数据与服务不纳入）。
- 仓库内容完整：源码、`public`、`scripts`、iOS 工程、README（简介 / 亮点 / 在线地址 / 截图 / 技术栈 / 数据源署名 / 本地运行 / 四条部署线 / 环境变量 / 目录结构 / 边界免责 / License）、LICENSE、`.gitignore`、`.github/workflows/deploy-pages.yml`、`docs/PRD.md`、`docs/screenshots/*`、`PWA-INSTALL.md`、`IOS_BUILD.md`。
- About 描述：`快收伞（Open彩云）· 多源共识天气预报、分钟级降水与追踪最近雨带的 PWA`；Topics：`weather-app, weather-forecast, pwa, rain-radar, nowcast, react, vite, typescript, capacitor`；Website 指向 GitHub Pages 地址。
- 工作流：push main + workflow_dispatch；Node 22 `npm ci`；`SELF_HOSTED_BUILD=1 npm run build:selfhosted`；复制 `index.html` 为 `404.html` 并注入 `/<repo>/` base；上传 `dist/selfhosted` 并部署 Pages；无 Secrets；不把和风 Key 写入公开仓库或 Pages 构建。
- GitHub Pages 为公开备份与备用入口，不替代妙搭、自托管 PWA 与 iOS。

## 5. v1.2 验收矩阵

| 编号 | 验收点 | 结果 |
|---|---|---|
| A20 | 桌面 1440px 与 390px 无横向溢出；浏览器控制台无未捕获错误 | 通过 |
| A21 | 最近雨带按边界距离选取、雨带内距离 0、≤20 km 合并、三档最多 12 瓦片 | 通过（夹具） |
| A22 | 6 帧东移 40 km/h 连续匹配；大跳帧断轨且不强行连线 | 通过（夹具） |
| A23 | 稳定轨迹 13 状态、每步 ≤ 9.2 km；参考轨迹 7 状态；不足为空 | 通过（夹具） |
| A24 | 五档结论 + ETA 区间 + 依据句 + 置信度；静止 / 样本不足诚实文案 | 通过（夹具） |
| A25 | 真实页面点击一键定位得到最近雨带面板、地图高亮、轨迹与未来距离 | 通过（Chromium 授权定位） |
| A26 | 播放约 12 秒连续从过去扫到未来并自动停止 | 通过 |
| A27 | `prefers-reduced-motion` 下无播放按钮，提供 −5 / +5 步进（首次从「现在」起算） | 通过 |
| A28 | 定位与追雨缓存不写入 localStorage | 通过（仅既有 snapshot / rain 缓存键） |

## 6. 已知边界

- 本应用不是官方预报产品，不生成官方预警；请以官方气象机构信息为准。
- 未来轨迹为本地连续外推，不是集合预报；参考档只外推 30 分钟。
- RainViewer、高德、Open-Meteo 公共接口可能超时或降级；GitHub Pages 在中国大陆访问可能不稳定。
- iOS 交付为未签名 Xcode 工程，定位不可用时支持地图点选。
