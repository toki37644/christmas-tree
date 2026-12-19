# 圣诞灯夜 · 小屋全景

### ASCII 界面

原版和 B 版共用 `public/room-ascii.css`。导航沿用 scene.js 的物件入口，写卡、选枝和读卡沿用 features.js、cards.js 和现有小屋数据。运行以下检查会在临时浏览器的本机测试房间挂一张贺卡，截图写入 review 的 room-ascii 系列。

    node tests/camera-light.mjs 1280 700 desktop pixelB card ascii
    node tests/camera-light.mjs 390 844 mobile pixelB card ascii

## [B 版 · 暖灯圣诞夜](http://127.0.0.1:8842/?style=b)

点击右下角灯泡可切换六种灯光氛围或进入分区控制。首次进入和恢复默认均使用经典圣诞，亮度 80%，速度 50%。浏览器会记住 B 版上次选择，独立演示时的设置不会带入。

在本机预览地址加 `?style=b`。按用户截图复原的 B 版使用蓬松松枝、多色挂球、枝间暖灯和明亮的像素明暗分层。拖动只改变视角，树枝和挂饰保持静止。点击书桌上的信封可写卡，封缄后选枝，再点预览卡确认。默认地址保留原版。七层树冠的旧实现备份在 `review/tiered-B`。

复查 B 版时在本目录运行下列命令。每次使用独立的 Chrome 临时配置，`card` 会在本机测试房间写入并读取一张贺卡。截图存放在 review 下，文件名包含 pixelB。

    node tests/camera-light.mjs 1280 700 desktop pixelB card
    node tests/camera-light.mjs 390 844 mobile pixelB card

[进入小屋](http://127.0.0.1:8842/) · [横屏实拍](review/雪夜-landscape.jpg) · [竖屏实拍](review/雪夜-portrait.jpg)

从此目录运行 node preview-local.mjs。基于 christmas-room-solstice 单独制作，独立使用 .preview.local/room.sqlite。保留原来由本机加载的雪景，不打包私人照片。

参考用户提供的照片营造圣诞夜的氛围。保留室内视角、原有布局和挂卡位置。打开直接看整树，按住拖动或滑动环顾，滚轮或双指缩放，点击物件走近。Home 复位，Esc 返回。

## 本版改动

- public/mounted-tree/model.js 新增三层落地枝，public/mounted-tree/room-tree.js 去掉树座。枝叶与地毯顶面齐平。
- public/noel.js 调整内墙和窗户，加入糖果、灯饰、松枝、壁炉袜、墙板，并重做电视表面材质。窗顶 3.55 米，室内净高 5.8 米。
- public/live-render.js 调整冷暖光、地毯纹样和高光扩散。public/optics.js 让玻璃反射和灯带跟随窗户的实际高度。
- public/portrait-cameras.js 校准横竖构图。使用 Three.js 运行时调整，原 Blender 资产与上一版保留。

## 本机验收

在本目录执行。浏览器脚本会打开独立的临时 Chrome 配置，card 用例会在测试房间内写入贺卡。

    node build.mjs
    node --test tests/cards.test.mjs
    node tests/camera-light.mjs 1280 800 desktop card
    node tests/camera-light.mjs 390 844 mobile
    node tests/camera-light.mjs 1152 720 desktop close
    node tests/camera-light.mjs 390 844 mobile close

review 目录包含日志和浏览器实拍。竖屏使用 Chrome 触控模拟。此前版本仍在 ../christmas-room-solstice。
