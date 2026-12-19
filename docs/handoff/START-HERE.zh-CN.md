# 我的圣诞树｜工程交接与版本日志
更新：2026-12-19。此目录是交接说明，不是生产分支，不触发部署。

## 先从这里开始
- [当前对外演示入口](https://warm-night.christmas-room-noel-8842.pages.dev/?style=b)。这是用户指定的链接；未证明本机这一刻的修改均已上线。
- Windows 当前接手基线是项目根下的 `christmas-room-noel/`。本机顶层 Git 尚无提交；不能拿 GitHub 的 `main` 或早期备份冒充本机全量。
- 完整归档应保留原目录关系，各版本不要直接覆盖。现有仓库为公开仓库。真实房间数据、邀请码、密钥、代理与 CLI 状态一律不提交。用户已授权公开工程。原项目标为本机专用的资源不公开；QQ 音乐下载的第三方录音和唱片封面不随交接包再分发，唱片代码、曲目索引与可替换位置保留。
- 本分支的主工程位于 [`current/christmas-room-noel/`](../../current/christmas-room-noel/)；旧版不覆盖主工程。历史包须等 Release 资产全部上传并核对后才算发布。

## 现有主流程
进屋后拖动观察或点物件走近。书桌信封写贺卡，预览树枝位置后确认挂上；树上公开读卡，屋主可移除；屋主可发放或撤销邀请。访客可在树下留文字或图片礼物，按设计只有屋主可拆。唱片架选唱片，唱盘播放或暂停；电视插入录像带看回忆，本机选的电视照片不随邀请分享。另有灯光档位与 PNG 拍照。
当前不是早期的擦霜入场、自由装饰树或多人随机交换礼物版本。不要把探索原型里的功能写成已上线能力。

## 按工作环节接手
| 环节 | 本机目录／文件 | 续改方法 |
| --- | --- | --- |
| 早期入窗、横竖灰盒 | `mobile-preview*/`、`task-03-clay-*/`、`task-03-room-assets/` | 从已选灰模与冻结机位起步，改对照版本，别覆盖 Noel。 |
| 紧凑布局、可编辑模型与材质 | `layout-ui-revision-v1/`、`decor-plan-v32/`、`task-03-materials-v3-6/` | 按子目录找到 .blend、生成脚本、渲染参考，先保留原模型，再导出 GLB。 |
| 圣诞树和台灯 | `tree-maximalism-v1/`、`img2threejs-fir-*/`、`img2threejs-lamp-study/`；现用树见 Noel `public/mounted-tree/` | 换树后核对球灯实际挂在枝上、顶星亮度和挂卡锚点不漂移。 |
| 光影、实渲与窗景 | `christmas-room-{live,winter,solstice}/`、`task-v15-*/` 至 `task-v21-*/`；Noel `public/{live-render,optics,outdoor-night,snow-street-depth,light-moods}.js` | 区分实时场景和历史成片实验。保留窗外视差、动态雪和可交互几何，不用大面积截图顶替房间。 |
| 镜头与移动端 | `task-v18-fixed-eye/`、`mobile-preview-camera-v*/`；Noel `public/{scene,room-views,portrait-cameras}.js` | 用书桌前固定位置对照“左树右影音”目标；不要把历史候选等同于当前默认机位。横屏、竖屏各看一次。 |
| 贺卡、礼物、邀请 | `task-04-room-interactions/`、`task-v1-local/` 至 `task-v14-integrated-room/`；Noel `public/{cards,features,gifts,api}.js`、`worker/index.js`、`drizzle/` | 使用新建测试房间复现邀请、挂卡和仅屋主可拆；不回填真实用户库。 |
| 唱片与电视 | Noel `public/{record-catalog,record-interaction,room-music,tape-tv,tv-album}.js` | 分开改模型交互、媒体目录与播放；没核实许可之前使用自制或许可明确的占位媒体。 |
| 分享、拍照和加载 | Noel `public/{room-editor,pixel-postcard,arrival,room-transport}.js` | 链接保留指定样式需单独核对；验证 PNG、卡片，及缓存为空时模型能否加载。 |
| 部署与地区可达性 | Noel `DEPLOY-8842.md`、`prepare-*.mjs`；`infra/access-probe/` | 新建独立测试库或预览目标。优先本地验收后再部署；不要覆盖现有 Pages/Netlify 或承诺各地区都能免 VPN 访问。 |
| 早期并行工作 | `card-study/`、`christmas-room-{camera-light,closeups,integrated}/`、`wechat*/` | 样式或玩法参考，不是主站；分开打开及测试。 |

## 从零启动
1. 把归档解压至同一个新目录，不替换旧工程。进入 `christmas-room-noel`，使用 Node.js 24（本次为 24.20.0）。
2. 执行 `node preview-local.mjs`，打开 `http://127.0.0.1:8842/?style=b`。它会生成空的本地 SQLite；缺少本机私人雪景时使用内置景色。可通过 `PORT` 改端口，访问 URL 仍用 127.0.0.1。
3. 改网页主文件后，在 Noel 目录运行 `node --test tests/cards.test.mjs tests/gift-layout.test.mjs`。全量 `node --test tests/*.test.mjs` 的传输用例还要求本机已生成的 `.release-8842/pages/` 及压缩分段；不要把该生成目录当成源工程。要复建按 Noel 的部署日志；账号、D1 和密钥通过平台配置，不放进仓库。
4. 模型优先从对应阶段的 .blend 与脚本开始，不从最终截图逆做。无对应素材时先核对归档清单和缺件，不用旧候选替代。
5. 若从 GitHub 旧基线开始而非 Windows 归档，先读该版本自己的 `noel/README.md` 和 `package.json`，不要混用两个版本的目录和启动命令。

## 工作日志
- **灰模阶段：**布局压紧，树靠短书桌左侧；右墙电视和唱片机，左墙半嵌壁炉。旧窗台、书桌穿模、灯具与窗景是分开处理的视觉任务。
- **模型与光影：**经过材质、资产替换、窗外景深、细碎落雪、树饰加密、蝴蝶结和树顶星多轮迭代。后续试作像素材质与氛围光，不等于用扁平贴图替代空间。
- **镜头与功能：**早期 V1 将挂卡、换唱片、电视回忆做成可玩候选；固定机位与手机近景另有分支／目录。V1 的事不应自动算作所有站点均已合入。
- **部署：**Pages 是对外主入口，Netlify 有历史备用方案；测试工具、线上数据与本地数据要分开。展示墙 PR #43 已合并，但不代表本地的工程文件或功能部署也随之同步。
- **本次核对：**Windows 启动代码、模块和历史目录已盘点。Noel 本机从其目录跑 7 项自动测试全过（卡片、礼物布局、模型分段一致性）。这不是生产站复验，也不代表所有历史目录都跑过。04 交互目录还有未提交修改，不能只归档旧 Git 提交。
- **继续顺序：**先核对实际在线版本和本机源资的差异；再用新测试房间做一次手机访客挂卡、一次屋主/访客礼物权限验证；随后分开修改镜头、画面或功能并记录采用的版本。没有本机或实测证据就保留“待验证”。

