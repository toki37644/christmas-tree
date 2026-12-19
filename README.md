# NOËL 冬日回忆

**把一间亮着灯的圣诞小屋，分享给想见的人。**

[进入小屋](https://noel-winter-memories.pages.dev/?style=b) · [查看工程源码](https://github.com/toki37644/christmas-tree/tree/handoff/2026-12-19/current/christmas-room-noel) · [下载历史归档](https://github.com/toki37644/christmas-tree/releases/tag/handoff-2026-12-19)

窗外在下雪，窗边的书桌上有信封。写一张卡，把它挂在自己挑的树枝上；也可以给屋主留一份礼物，或者到唱片机边换一首歌。这是一间可以环顾、靠近物件并和朋友分享的 3D 小屋，用像素质感和冷暖灯光呈现雪夜。

## 在小屋里可以做什么

- **圣诞邮局：**点书桌上的信封写贺卡，选一根树枝挂上；在树上可以翻看祝福。
- **邀请与礼物：**屋主可以分享邀请链接。朋友可以留下文字或图片礼物，只有屋主能拆开。
- **唱片与回忆：**走近唱片机选曲，或把录像带放进播放器，在电视上看回忆。
- **留一张照片：**收藏喜欢的场景，或单独保存正在查看的贺卡，导出为 PNG。

电脑上可以拖动画面，手机上可以滑动环顾。点击场景里的物件即可走近。

## 开发与接手

| 想做什么 | 从这里开始 |
| --- | --- |
| 修改场景、镜头、灯光或交互 | [工程源码](https://github.com/toki37644/christmas-tree/tree/handoff/2026-12-19/current/christmas-room-noel) |
| 核对当前正式版、补齐素材或重新部署 | [正式构建、校验清单与部署说明](https://github.com/toki37644/christmas-tree/tree/handoff/2026-12-19/releases/winter-memories-330184c6) |
| 查找建模、雪景、UI 等历史方案 | [工作日志与目录索引](https://github.com/toki37644/christmas-tree/blob/handoff/2026-12-19/docs/handoff/START-HERE.zh-CN.md) · [历史工程归档](https://github.com/toki37644/christmas-tree/releases/tag/handoff-2026-12-19) |

用 Node.js 24 启动本地预览：

```bash
git clone --branch handoff/2026-12-19 --single-branch https://github.com/toki37644/christmas-tree.git
cd christmas-tree/current/christmas-room-noel
node preview-local.mjs
```

打开 [本地预览](http://127.0.0.1:8842/?style=b)。本地使用独立的 SQLite；正式站使用 Cloudflare Pages 和 D1。仓库不含真实房间数据或密钥。原始雪景、商用录音与封面不随仓库分发，复建时按[正式版清单](https://github.com/toki37644/christmas-tree/tree/handoff/2026-12-19/releases/winter-memories-330184c6)补齐已获授权的素材。
