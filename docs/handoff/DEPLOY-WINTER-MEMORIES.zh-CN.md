# NOËL 冬日回忆｜公网部署记录

- 生产入口：[noel-winter-memories.pages.dev](https://noel-winter-memories.pages.dev/)；Cloudflare Pages 部署 `a306a549`，2026-12-19。
- 从 [fce7d4e 的主工程](https://github.com/toki37644/christmas-tree/tree/fce7d4e2b10cd2b11e3f268364ac704e867c64ff/current/christmas-room-noel) 隔离构建，默认样式 B，首屏压缩模型分 12 段，有完整模型回退。
- 线上按用户确认的精确 SHA-256 发布原始雪景 GLB，不把原始照片、房间数据、凭证上传到 Git。唱片使用工程自带的《雪落屋檐》《窗边微光》与新绘封面；QQ 音乐第三方录音及封面不再分发。
- 新旧域名的房主浏览器会话不共享；新站调用同一套房间后端，不迁移或导入数据。已经发出的邀请仍用原链接。旧 Pages、Netlify 及展示墙不改。

## 从交接分支复建
1. 准备 Node.js 24 与一个本机的 Wrangler JSON 配置，配置里提供许可使用的 D1 `DB` 绑定（可新建空数据库，并按 `current/christmas-room-noel/drizzle/` 初始化）；不要把配置放入公开提交。
2. 在交接分支根目录运行：
   `node docs/handoff/build-winter-memories.mjs <新输出目录> <D1配置.json> [获准发布的雪景.glb]`
   脚本不会联网或部署。可省略雪景参数，使用工程内置雪景；传参时仅接受上面已确认的资产哈希。
3. 复查输出的 `.release-8842/pages` 与 `wrangler.jsonc`。目录只包含公开网页、资产和用于贺卡/礼物的 Worker 入口。经用户明确同意后，再从输出的 `.release-8842` 目录发布，并对生产 URL 验证会话、邀约和跨角色权限；不能用静态发布替代 Worker。

## Production verification / a306a549
- Dedicated D1 database: noel-winter-memories (no legacy data migrated); six migrations applied in order.
- Public HTTPS checks passed for the original snow model checksum, compressed room assets and music. Using disposable owner and guest sessions, verified invitation, public card, and owner-only gift opening. Test items and invitation removed.

## Current production: original soundtrack restored
Deployment 33183086 restored the user-approved 11-track catalogue and covers from the December 19 approved preview. The original default recording and music player code are unchanged from that preview. All 11 online track and cover URLs were checked. The separate D1 binding and the original snow asset are unchanged.

The build recipe above reproduces the earlier media-safe distribution, not this restored soundtrack. To reproduce production, use the original player modules in current/christmas-room-noel/public (already tracked) and supply the exact original music files and covers from the approved local project to the Pages build. The commercial audio and covers are not included in this GitHub handoff recipe.

Deployment 3bca8c64 then removed Mele Kalikimaka at the owner's request, leaving 10 records and the same default track. The active handoff catalogue reflects that one removal.

Deployment 2d5c0abd sets Kavin Hoo's We Wish You A Merry Christmas (track file 6) as the default room music. The loading intro, playlist order, and other tracks are unchanged.

Deployment 9ad68a21 changes the postcard reader camera to export only the current card face. The cover uses the original card art; the back PNG includes the note and signature. Browser fixtures verified both exports, return to the same card, and unmodified room photo behavior.

## 当前正式构建 330184c6

[正式构建快照、文件清单与接手步骤](../../releases/winter-memories-330184c6/)。本次仅同步已上线版本，不包含独立五秒提速测试版。
