# 恢复与验证

- 最快接手：进入 current/christmas-room-noel，Node.js 24 下运行 node preview-local.mjs。
- 若同时恢复历史工程，归档内路径已经包含原来的顶级目录。解压目标设为本分支工作树的 current/，不要往 current/christmas-room-noel/ 里面解压。
- 可先在 GitHub Release 下载 PACKAGE-INDEX.tsv、FILE-INDEX.tsv，按改动目标只下载所需 ZIP。Windows 可用 Get-FileHash -Algorithm SHA256 检查；macOS/Linux 可用 shasum -a 256。
- Git 刚克隆的公开版，在隔离目录复验了首页、scene.js、GLB、手写字数据均返回 200；卡片与礼盒 6 项测试通过。分段加载测试需要按部署文档复建输出。没有重发线上站。
- 唱片功能源代码和曲目目录保留。QQ 音乐录音与封面没有再分发，公开工程须补充有许可的录音和封面后，才具备与本机相同的唱片内容。
- 禁止把预览数据库当成项目素材；需要验收邀请、挂卡和拆礼，另建测试房间。需要实际上传时用平台自己的授权机制，不要复制账号配置到 Git。
