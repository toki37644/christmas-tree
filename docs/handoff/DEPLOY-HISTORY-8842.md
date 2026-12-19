# 8842 圣诞小屋上线记录

主入口：https://christmas-room-noel-8842.pages.dev/

源版本：christmas-room-noel，本地 8842 端口。保留 Three.js 屋内、机位、圣诞树、音乐、电视、贺卡和礼物。公开机位使用真实几何和实时灯光，不把室内替换成底图。公开窗外走内置 3D 夜雪；本机专用照片、测试房间、SQLite、截图和密钥均不上传。

## 发布流程

在本目录运行 `node build.mjs` 和 `node prepare-cloudflare.mjs`。正式站使用本次新建的 `christmas-room-noel-8842` D1 库，用 `wrangler d1 migrations apply DB --remote --config .release-8842/wrangler.jsonc` 初始化或升级，不导入本机数据。该配置中的 database_id 是资源 ID，不是密钥。账号授权由 Wrangler 保管。

- Workers 备用路径：`wrangler deploy --config .release-8842/wrangler.jsonc`。部分网络对 workers.dev 直连失败。
- Pages 路径：`node prepare-pages.mjs`。在独立 .release-8842/pages-deploy 目录下，将 wrangler.pages.jsonc 复制为 wrangler.jsonc，并将 pages 发布目录放在同级；在该隔离目录运行 `wrangler pages deploy pages --project-name christmas-room-noel-8842 --branch main --commit-dirty=true`。这里的 main 是 Pages 的生产通道，不是向 GitHub 推送分支。
- 公网功能回归：`node tests/release-8842.mjs <HTTPS 地址>`。
- 浏览器回归：设置 `CHRISTMAS_PREVIEW_URL` 后，运行 `node tests/camera-light.mjs 1280 800 desktop publicSafe overviewOnly` 与 `node tests/camera-light.mjs 390 844 mobile publicSafe overviewOnly`。
- 分享链接和设备会话按域名独立。实际邀请时固定使用已验证的主入口，不混发两个域名。

本次不推送 GitHub、不覆盖任何既有测试站。

2026-12-13：Pages 公开首屏、noel.js、GLB、D1 新建邀请 / 访客写卡 / 屋主读取与删除通过。私有雪景 URL 返回 404。Workers 版本 ID 43f28b10-f59d-4996-9d98-2762c91a1371；Pages 部署 05da0f95。
2026-12-13 首载加速：Pages 正式部署 42defcff。原模型 10,494,348 字节，gzip 分包实传 8,325,196 字节（12 段／最多 6 段并发），核对 SHA-256 无变化；失败保留原模型直载。公网预览模型传输约 20–26 秒，原整包约 64 秒。加入渲染和初始房间数据请求后，已测手机模拟场景约 65 秒就绪，仍受网络与设备影响。重复访问可复用缓存分段。构建 Pages 时在 node prepare-pages.mjs 后运行 node accelerate-pages.mjs，再复制到隔离部署目录。

## 2026-12-13 多地区无 VPN 直连抽查
- Globalping 首页：上海、济南、北京完整取得 HTML；长沙等待首字节超时、芜湖 TLS 握手超时、南宁收到 200 但正文未下载完。大陆 3/6 成功，境外及香港 9/9（香港、东京、新加坡、美国、德国、巴西、澳大利亚、南非、印度）。测量 ID：283zRaFTJxPaQEJVw00021g7e / 2r43eCoquZFrdxqfC00021g7e。
- 模型首分段 HEAD：京、沪、穗、东京、美国、德国 6/6 返回 200。仅验证可达，并未证明全部模型或真实手机已加载。测量 ID：2O31Sqc3cg5exJbbH00021g7e。
- 贺卡 API：上海、广州、东京、美国、德国 HEAD 按预期返回 403（路由只接受带校验的 POST）；北京联通探针首字节超时。测量 ID：2a3h8NBLmqFyIocMy00021g7e。
- 当前保留 Pages 入口。中国内地属于跨境访问，无法承诺全网直连。候选迁移采用同一个自定义域名承接网页、所有 3D 资源与 API；优先香港托管后按电信、联通、移动和海外网络复测。需要更稳定覆盖时考虑内地托管与备案，切换前检查已发邀请和浏览器房主会话的连续性。

## Netlify 免费备用入口
不动 Pages 界面、原用户库和 GitHub。运行 node prepare-netlify.mjs 从已验证的 .release-8842/pages 加速版生成隔离的 .release-netlify；只上传 .release-netlify/public 和受限的 /api、/image 函数，不带本机照片、SQLite、私密素材或旧站 Cloudflare Worker。资格：仅选 Netlify Free，不绑卡，不设置付费加购。

- 3D 和媒体静态资源直接走 Netlify；贺卡、礼物由函数从服务器端连接现有 Cloudflare /api 或 /image。
- 函数不接受非本域表单，不转发客户端身份头，仅转发该应用的会话 Cookie；贺卡、礼物、会话响应不缓存。旧站房主会话与备用域名分开，原邀请继续由原数据库检查。真正迁移主入口前先核对旧邀请与房主身份。
- node tests/netlify-proxy.mjs 已实测上游数据库访客写卡、屋主读取和清理，以及错误来源拒绝。
- 上线后对新 URL 运行 node tests/release-8842.mjs <URL>，再确认大陆直连首页、真实分段、接口并用手机打开。

2026-12-13：Netlify 备用站 https://christmas-room-noel-8842-backup.netlify.app/ 已部署到 toki 的 Free 团队，部署 ID 6b1ebd714d093aa9d78abd75。发布目录连接成功，已按 netlify.ai 安装 16 个项目级 Skills 和 Codex MCP。未绑定付款，未连接 GitHub。公网初测全部节点 401：Netlify 默认将新项目设为私有，需要在项目的 Project visibility 单独选择 Public；不要修改整个团队默认。等待公开后复测。

2026-12-13 16:39 UTC: Netlify production is public. Globalping homepage: 6/6 mainland and 3/3 overseas returned the complete 8842 HTML (measurement 2PVN7q2odFfVbGQJs00021g8t). Production release test passed HTTPS, guest card sharing, authorization and cleanup. Homepage reachability does not verify full 3D loading from each region. Cloudflare remains unchanged.
Netlify mobile viewport (390x844, Windows Chrome): cold-load test failed waiting for room ready; UI showed model retry. First compressed part returned 200 but transfer did not finish within 18 seconds on the same Windows connection. No real mobile or universal coverage claim.
 
## 2026-12-14 轻量化正式版

Netlify 正式部署 6b2008bea26f10b05dec65a5。用户指定的窗外雪景已按 SHA-256 精确放行，其他本地数据仍排除。按上方流程执行到 prepare-netlify.mjs，接着运行 python -X utf8 optimize-netlify.py。依赖 FontTools 4.69.1、Brotli 1.2.0、esbuild、FFmpeg，后二者可用 ESBUILD 与 FFMPEG 环境变量指定路径。旧树高度来自固定哈希的原模型，换模型时先重新量取。用 NOEL_BENCH=fast 运行 node tests/perf-room.mjs。从 .release-netlify 目录部署 --dir=../review/perf-fast --functions=functions --no-build。只发布这个经过检查的子目录，禁止发布整个 review。线上验收用 node tests/netlify-dec14.mjs。
随后正式更新 6b20093bb02317b5bf5f3743。模型分段改为连续 18 秒未收到数据才超时，轻量版执行 NOEL_BENCH=fast 的 transport.test.mjs 校验。
## 2026-12-14 双线路静态资源

正式部署 6b2010d345baa2a5fbec69ae。手机构建目录 review/perf-mobile。MIP_PYTHON 指向带 Pillow 的 Python，另外安装 .preview.local/mesh-tools 下的 meshoptimizer 0.23.0 和 draco3dgltf 1.5.7。沿用 optimize-netlify.py。node prepare-static-edge.mjs 仅收集公开资源，在 .release-8842/static-edge 下将 files 发布到 christmas-room-noel-8842 的 static-edge 分支，勿覆盖 main。当前固定版本 968cc16b。资源变更后同步更新 prepare-netlify.mjs 和 optimize-netlify.py 的镜像版本，再重新构建 Netlify、执行 node tests/dual-route.mjs，从 .release-netlify 发布 ../review/perf-mobile 和 functions。接口始终只走原站。

## 2026-12-14 拍照正式版
Netlify 6b20296ad4d77807d63ae141。基于 39d115151ccc 轻量包增量更新页面、内嵌 CSS 和 esbuild 脚本 8036d80e1180。保留双线路静态资源和原函数。拍照放在导航下方，避开正式站右下徽标。正式域名运行 tests/photo-smoke.mjs 1280 700 desktop 通过横竖屏各 10 个界面、边框切换及 PNG 检查。更新样式时须同步 index.html 内嵌样式。
