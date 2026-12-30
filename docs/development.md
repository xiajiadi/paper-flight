# 开发与本地预览

网站的公开展示请见 [个人网站 README](../README.md)。此处只为需要运行或继续开发源码的读者保留操作指引。

## 在本地运行

使用 Node.js 22.12+ 或 24 和 npm。推荐支持 WebGL 2 的浏览器。

```bash
git clone https://github.com/xiajiadi/paper-flight.git
cd paper-flight
npm ci
npm run dev
```

**本地录屏**　运行 `npm run record`，打开 [127.0.0.1:4320](http://127.0.0.1:4320/)。等开场的纸张揭开再开始录制。这个版本在开场前先把四个房间画一遍，启动稍慢，第一次推门时少做很多准备工作。录屏期间请保留终端，避免同时运行 `npm run build` 清空预览目录。

生产预览用 `npm run build` 和 `npm run preview`。将 `dist/` 部署到站点根目录，参考 [Nginx 配置](../deploy/nginx.conf) 替换域名、证书和站点路径。四个房间的地址都返回入口 HTML，丢失的贴图和脚本保留真实的 404。

不需要数据库或 API 密钥。桌上电脑运行预设的本地演示。海边的信纸会将草稿复制到剪贴板。GitHub 和 ChatGPT 指向我的主页，其余社交昵称是展览设定，链接通往各平台首页。

## 拆开看看

| 想改什么 | 从这里开始 |
| --- | --- |
| 小克去哪儿、什么时候说话 | [动作和落点](../src/components/canvas/CrabGuide.jsx) · [台词](../src/components/canvas/crabSpeech.js) · [无限门](../src/components/canvas/corridor/SegmentDoors.jsx) |
| 画框里的水彩和波纹 | [湿润范围与扩散](../src/components/canvas/inkWash.js) · [画框交互](../src/components/canvas/corridor/CampusPicture.jsx) |
| 12 张项目手稿和工作室屏幕 | [作品清单](../src/components/canvas/rooms/Gallery/projects.js) · [设备内容](../src/components/canvas/rooms/Studio/contentData.js) |
| 飞行路线与海边动作 | [飞行场景](../src/components/canvas/rooms/About/InfiniteSkyManager.jsx) · [小克的航线](../src/components/canvas/rooms/Contact/harbour.js) |
| 进门前要加载什么 | [走廊分段](../src/components/canvas/corridor/InfiniteCorridorManager.jsx) · [房间预加载](../src/components/canvas/corridor/RoomWarmup.jsx) |
