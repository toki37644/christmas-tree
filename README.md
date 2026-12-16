# 给你一棵圣诞树

[进入月光雪夜小屋](https://warm-night.christmas-room-noel-8842.pages.dev/?style=b)

拖动画面环顾房间，点击书桌走到窗前，左右移动观察覆雪树枝、远处木屋和月亮。点击信封可以写卡，再选一根树枝挂上祝福。

## 当前版本 · 2026 年 12 月 15 日

- [小屋源码](noel/public) 包含 Three.js 场景、镜头、灯光和贺卡交互。
- [月光雪景](noel/public/snow-street-depth.js) 使用环绕式远景、立体近树和起伏雪地。近树与积雪共用一次绘制。
- [房间服务](noel/worker) 与 [数据库结构](noel/drizzle) 处理邀请和贺卡。
- [测试](noel/tests) 覆盖本地贺卡流程及带授权雪景的浏览器验收。

## 本机运行

使用 Node.js 24，在仓库根目录执行以下命令。无需安装依赖。

    cd noel
    npm test
    npm start

打开 http://127.0.0.1:8842/?style=b&nobackdrop=1 使用内置三维街景。公开源码不附带线上专用雪景照片、音乐文件或用户数据。预览服务器在本机创建独立的 SQLite 数据库。

## 历史资料

[早期原型](dist) 保留了擦窗和托盘挂饰实验。其[计时测试](tests/frost-timing.cjs) 仅适用于原型。设计方案和阶段成果收在[项目交接目录](project-handoff)。当前版本从室内开始。

Three.js 许可见 [LICENSE](noel/public/vendor/LICENSE)。
