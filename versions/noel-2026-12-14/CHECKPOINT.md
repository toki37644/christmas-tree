# 圣诞小屋 Noel · 2026-12-14 源码存档

这份快照来自项目日志标注的当前 Noel 源码，不是较早的 Netlify 部署。保留 ASCII 界面、信封加载动画的无缝循环、实时 3D、场景机位、卡片、礼物与影音互动。像素 3D 风格参考效果图尚未应用到网页，不算本版本功能。

## 本地运行

使用 Node.js 24。在本目录运行 node preview-local.mjs，再打开 http://127.0.0.1:8842/ 。在 Windows 使用 PowerShell 设置 PORT 可改端口。运行 npm test 可检查贺卡逻辑；传输测试需先生成 Pages 加速资源；npm run build 构建站点。发布是单独操作，需要自己的托管配置。

## 公开快照边界

仅收录可公开源码以及已公开的小屋 GLB 等必要资源；不包含私人雪景、用户照片、数据库、密钥、部署账号状态、运行日志或本机构建产物。未安装 Zpix 时自动使用系统字体；Zpix 与未使用的 Unifont 字体文件未收录。Zpix 来源和许可：https://github.com/SolidZORO/zpix-pixel-font 。.openai/hosting.json 内项目 ID 为占位符。本快照未重新部署线上站点。
