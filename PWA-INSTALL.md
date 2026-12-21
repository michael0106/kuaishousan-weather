# 快收伞（Open彩云）— 自托管 PWA 安装与部署说明

版本：2026-12-21 构建（`dist/selfhosted`，Service Worker 缓存版本 `kuaishousan-weather-shell-v3`）

本包是**纯静态 PWA**（快收伞 v1.2）：解压后把整个目录放到任意 HTTPS 静态站点即可访问，不需要 Node 服务端或数据库。包含首页、分时预报（`/forecast`）与降水云图（`/cloudmap`，含一键定位追雨）三个前端路由。

---

## 1. 包内文件

解压后目录结构如下：

```text
kuaishousan-pwa/
├── index.html                # 单页入口（SPA）
├── assets/                   # 带 hash 的 JS / CSS
├── data/                     # 城市与省份静态数据
├── icons/                    # 32 / 180 / 192 / 512 PWA 图标
├── icons.svg
├── manifest.webmanifest      # Web App Manifest
├── sw.js                     # Service Worker（离线壳缓存）
├── tools/serve-selfhosted.mjs# 本地预览脚本（仅开发验证用）
└── PWA-INSTALL.md            # 本说明
```

---

## 2. 部署要求（必读）

1. **必须启用 HTTPS**（`http://localhost` 仅用于本机调试）。Service Worker 与「安装应用」入口在非安全上下文中不可用；iOS/Android 安装后也依赖 HTTPS。
2. **需要 SPA 回退（history fallback）**：直接访问 `/forecast`、`/cloudmap` 或刷新这些地址时，服务器必须返回 `index.html`；但带扩展名的静态文件（`/assets/*.js`、`/icons/*.png` 等）不存在时应返回 404，不能回退成 HTML。
3. **正确的 MIME 类型**：
   - `.webmanifest` → `application/manifest+json`
   - `.js` → `text/javascript`（或 `application/javascript`）
   - `.json` → `application/json`
   - `.html` → `text/html; charset=utf-8`
   - `.css` → `text/css`
   - `.png` / `.svg` → `image/png` / `image/svg+xml`
4. **缓存策略建议**：
   - `index.html`、`sw.js`、`manifest.webmanifest`：`Cache-Control: no-cache`，保证更新能及时生效。
   - `assets/*`（文件名带 hash）：可长期缓存，`Cache-Control: public, max-age=31536000, immutable`。
   - `icons/`、`data/`：可短缓存（如 `max-age=3600`）。
   - 即使静态服务器缓存较激进，`sw.js` 的页面导航采用 network-first；但如果 `sw.js` 本身被长期缓存，客户端会延迟拿到新版本：
     发版时确保 `sw.js` 不被 CDN/浏览器强缓存。
5. **目录与路径**：
   - `index.html` 使用相对资源路径 `./assets/...`；PWA 的 manifest、Service Worker 与前端路由 basename 会在运行时根据部署目录自动解析。
   - **既支持域名根路径**（`https://weather.example.com/`），**也支持子路径**（`https://example.com/weather/`），同一份包无需重新构建。
   - 子路径部署时，确保服务器把 `/weather/` 映射到本目录并配置同样的 SPA 回退；内部路由不要额外加尾斜杠（用 `/weather/cloudmap`，不要用 `/weather/cloudmap/`）。
   - 首次访问必须联网一次，以便 Service Worker 写入应用壳缓存；之后再次访问可离线打开外壳。

### Nginx 示例（部署在域名根路径）

```nginx
server {
    listen 443 ssl http2;
    server_name weather.example.com;
    root /var/www/kuaishousan-pwa;
    index index.html;

    location = /sw.js {
        add_header Cache-Control "no-cache";
    }
    location = /manifest.webmanifest {
        default_type application/manifest+json;
        add_header Cache-Control "no-cache";
    }
    location = /index.html {
        add_header Cache-Control "no-cache";
    }
    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### 子路径部署

以 `/weather/` 为例，需要让服务器把 `/weather/*` 映射到包目录，并在找不到文件时返回 `/weather/index.html`。例如 Caddy：

```caddyfile
example.com {
    handle_path /weather/* {
        root * /var/www/kuaishousan-pwa
        try_files {path} /index.html
        file_server
    }
}
```

Nginx 子路径可用 `alias` + `try_files $uri $uri/ /weather/index.html;`（注意 `alias` 与 `try_files` 的搭配规则），或把包放到独立子域名/根目录以避免路径问题。

### 本地预览（可选）

在包目录解压后执行：

```bash
node tools/serve-selfhosted.mjs . 4173
# 打开 http://localhost:4173/
```

该脚本只用于本地验证：HTTP、无 HTTPS，Service Worker 在 `localhost` 可用；生产环境请使用上面的 HTTPS 配置。

---

## 3. 安装为桌面 / 手机应用

安装前先用浏览器打开并确认首页能正常加载天气数据，等待约 5–10 秒让 Service Worker 完成注册与缓存。

### iOS（Safari）

1. 使用 **Safari** 打开应用地址（微信/QQ 等 App 内置浏览器不支持添加到主屏幕；必要时点右上角「在 Safari 中打开」）。
2. 点底部 **分享** 按钮 → **添加到主屏幕**。
3. 名称默认为「快收伞」，点右上角 **添加**。
4. 从主屏幕启动：全屏独立窗口（`standalone`），状态栏为深空色，无浏览器地址栏。

> 系统要求：iOS / iPadOS 15 及以上体验最佳；添加到主屏幕不需要 Apple 开发者账号。

### Android（Chrome / Edge）

1. 用 Chrome 或 Edge 打开应用地址。
2. 地址栏右侧出现 **安装应用** 图标时点击安装；或打开菜单 → **安装应用 / 添加到主屏幕**。
3. 确认名称「快收伞」→ 安装；之后可从桌面图标或应用抽屉启动。

> Chrome 要求 HTTPS、有效 manifest（本包已内置）与 Service Worker，首次需在线访问一次。

### 桌面 Chrome / Edge

1. 打开应用地址，点击地址栏右侧的 **安装** 图标。
2. 或菜单 → **投放、保存和分享 / 应用** → **将此站点作为应用安装**。
3. 安装后以独立窗口运行，可固定到任务栏 / Dock。

### macOS Safari 17+

Safari 打开后，菜单栏 **文件 → 添加到程序坞**（Add to Dock）即可。

### 安装后自检

- 桌面/主屏幕图标为深空青底雷达云朵图案（`icons/icon-512.png` / `icon-180.png`）。
- 应用以独立窗口启动，标题为「快收伞 · Open彩云」。
- 首页、`/cloudmap`、`/forecast` 正常渲染；Chrome DevTools → Application → Service Workers 中可见 `sw.js` 为 activated and running，Manifest 无错误。

---

## 4. 离线与缓存行为

- **会缓存**：应用壳（`index.html`）、同源静态资源（JS / CSS / 图标 / 图片）以及妙搭托管时 CDN 上的 JS/CSS bundle；缓存名 `kuaishousan-weather-shell-v3`，新版本激活时会清理旧缓存。
- **不会缓存**：天气与空气质量 API（Open-Meteo 等）、RainViewer 雷达元数据与瓦片、高德地图瓦片、和风天气 API。这些请求始终走网络。
- **离线时**：应用壳可以打开，但无法获取新天气数据；页面会展示本地缓存的上一个 15 分钟周期快照（若浏览器本地仍有）或加载失败提示。跨周期、跨城市离线无法刷新数据。
- **更新**：重新部署新文件后，用户再次打开页面（联网）时，导航请求 network-first 会拉取最新 `index.html`；`sw.js` 使用 `skipWaiting` + `clients.claim`，新资源带 hash 会自动替换。若希望强制刷新，可在浏览器清除站点数据后重开。

---

## 5. 数据、Key 与本地存储

- **默认无需任何 API Key**。浏览器直接请求以下公共服务：
  - Open-Meteo：`api.open-meteo.com`（主预报与多模型）、`air-quality-api.open-meteo.com`（空气质量）、`geocoding-api.open-meteo.com`（城市搜索）
  - RainViewer：`api.rainviewer.com`、`tilecache.rainviewer.com`（雷达演示回退）
  - 高德公开栅格瓦片：`webrd0{1-4}.is.autonavi.com`（底图，无需 Key）
- **和风天气（可选）**：默认构建未包含 Key，主源显示「Open-Meteo 综合预报 · 和风天气兼容模式」，和风状态为「未配置」，官方预警为空态（不伪造预警）。如需启用，在构建环境设置：
  ```bash
  VITE_QWEATHER_KEY="你的和风 Key" npm run build:selfhosted
  # 可选：VITE_QWEATHER_API_HOST="https://devapi.qweather.com"
  ```
  注意：前端构建会把 Key 打在 JS bundle 中，任何访问者都可能看到；公网部署请使用受限额度的 Key 或自建代理，不要使用高权限生产 Key。启用后和风仅覆盖实况、官方预警与空气质量（`/v7/air/now`，采用中国 AQI 口径，界面会标「中国 AQI」）；逐时、7 天、分钟级降水仍以 Open-Meteo 为基线。
- **本地存储**：使用 `localStorage` 命名空间 `caiyun-weather`（内部兼容键名），保存当前城市、15 分钟快照缓存、雷达缓存、温度口径、云图设置与地图视图等；仅存于当前浏览器/设备，换设备或清除站点数据后重置。**一键定位得到的位置只保存在当前页面内存，不写入 localStorage，也不随刷新保留。**
- **无账号、无埋点、无服务端上传**；「AI 摘要」为基于本周期结构化快照的规则模板，不调用 LLM，不改数字，不生成预警。
- **重新构建**（需要源码工程）：`npm install` → `npm run build:selfhosted`，产物在 `dist/selfhosted/`；可按需注入上面的 `VITE_QWEATHER_KEY`。

---

## 6. 已知边界

- 雷达为 RainViewer 演示回退，并非和风空间雷达或官方雷达拼图；降水云团面积、跨度、雨强由 256px 栅格瓦片像素分类估测，未来 +15/+30/+45/+60 分钟仅按移动向量平移并衰减，不代表新云团生成；不识别雪与地物杂波。
- 高德底图瓦片会从 WGS84 转换为 GCJ-02 对齐；底图使用公开栅格服务，属于降级/回退方案。
- 和风官方预警、空气质量需配置 Key 后才可用；未配置时为空态。
- 未做账号体系、跨设备同步、服务端推送/后台提醒。
- 主 JS 约 1.09 MB（gzip 约 315 KB），未做路由级代码拆分；首次加载需要等待网络。

---

## 一键定位追雨的网络依赖

- 定位由浏览器 Geolocation API 提供，点击工具栏「一键定位」时才会请求权限；拒绝权限后可重试、在地图上点选位置，或继续按城市查看。
- 最近雨带搜索与轨迹匹配使用 RainViewer 公共雷达帧（当前为 13 帧历史、nowcast 为空），未来轨迹为**本地位移外推**，不是官方预报；无网络时该功能会提示失败，不影响首页与分时预报的已缓存快照。
- 若在 iOS Safari / 主屏幕 PWA 中定位不可用，请检查系统「设置 → 隐私与安全性 → 定位服务 → Safari 网站」以及站点权限，或使用地图点选降级方案。
