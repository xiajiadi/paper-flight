<div align="center">

# 纸上飞行 · Paper Flight

**推开门，跟着小克走。路过的铅笔画会慢慢有颜色。**

[进入展厅](https://xiajiadi1.us.ci/)　·　[轻量入口](https://xiajiadi1.us.ci/start/)　·　[在本地运行](#在本地运行)　·　[性能记录](#性能记录)

[![樱花树、花坛和藏在花里的小猫，点击进入展厅](docs/entrance.png)](https://xiajiadi1.us.ci/)

**React 19　 /　 Three.js　 /　 React Three Fiber　 /　 GSAP　 /　 GLSL**

</div>

## 一条走廊，四扇门

我把作品挂在阳台上，把常用的工具搬进一圈会转的显示器。想看我去过的地方，就坐上纸飞机。在海边走到尽头，小克会替你推开那扇写着 ∞ 的门。

| [01　The Gallery · 阳台](https://xiajiadi1.us.ci/gallery) | [02　The Studio · 工作室](https://xiajiadi1.us.ci/studio) |
| --- | --- |
| [![晾衣绳上的项目手稿](docs/gallery.png)](https://xiajiadi1.us.ci/gallery) | [![悬空的电视、电脑和手机](docs/studio.png)](https://xiajiadi1.us.ci/studio) |
| 滚动画架，选一张纸。点开能读到项目介绍、技术栈和源码链接。 | 拖动设备，点亮一块屏幕。出门后，桌上还有一台可以敲命令的电脑。 |
| **[03　About · 纸上飞行](https://xiajiadi1.us.ci/about)** | **[04　Contact · 海边](https://xiajiadi1.us.ci/contact)** |
| [![纸飞机飞过逐渐着色的山谷](docs/flight.png)](https://xiajiadi1.us.ci/about) | [![栈桥边的漂流桶与远处的灯塔](docs/contact.png)](https://xiajiadi1.us.ci/contact) |
| 滚轮控制航程。试着突然加速，再松开滚轮，看看副驾驶还能不能爬回来。 | 点漂流桶看主页。别急着走，小克第一次上栈桥，脚底可不太稳。 |

### 别错过墙上的画

[![湖南师范大学校门局部上色，小克抓紧画框](docs/campus.png)](https://xiajiadi1.us.ci/)

进门后用滚轮或上下滑动沿走廊移动。单击画框，移动指针，观察颜色从笔尖旁边洇开。试试快速晃一下画框，再按 `Esc` 把画挂回去。

想直接去某个房间，可以用右上角的地图。上面的链接也能预选房间，打开后点一下入口大门即可。音量和成就各有自己的按钮。

## 在本地运行

使用 Node.js 22.12+ 或 24 和 npm。推荐支持 WebGL 2 的浏览器。

```bash
git clone https://github.com/xiajiadi/paper-flight.git
cd paper-flight
npm ci
npm run dev
```

生产预览用 `npm run build` 和 `npm run preview`。将 `dist/` 部署到站点根目录，参考 [Nginx 配置](deploy/nginx.conf) 替换域名、证书和站点路径。四个房间的地址都返回入口 HTML，丢失的贴图和脚本保留真实的 404。

不需要数据库或 API 密钥。桌上电脑运行预设的本地演示。海边的信纸会将草稿复制到剪贴板。GitHub 和 ChatGPT 指向我的主页，其余社交昵称是展览设定，链接通往各平台首页。

## 拆开看看

| 想改什么 | 从这里开始 |
| --- | --- |
| 小克去哪儿、什么时候说话 | [动作和落点](src/components/canvas/CrabGuide.jsx) · [台词](src/components/canvas/crabSpeech.js) · [无限门](src/components/canvas/corridor/SegmentDoors.jsx) |
| 画框里的水彩和波纹 | [湿润范围与扩散](src/components/canvas/inkWash.js) · [画框交互](src/components/canvas/corridor/CampusPicture.jsx) |
| 12 张项目手稿和工作室屏幕 | [作品清单](src/components/canvas/rooms/Gallery/projects.js) · [设备内容](src/components/canvas/rooms/Studio/contentData.js) |
| 飞行路线与海边动作 | [飞行场景](src/components/canvas/rooms/About/InfiniteSkyManager.jsx) · [小克的航线](src/components/canvas/rooms/Contact/harbour.js) |
| 进门前要加载什么 | [走廊分段](src/components/canvas/corridor/InfiniteCorridorManager.jsx) · [房间预加载](src/components/canvas/corridor/RoomWarmup.jsx) |

## 性能记录

同一台电脑，Chromium 无头模式，1440 × 806，设备像素比 1。对比改动前后的本地生产预览，各使用一个新浏览器上下文。下表是单次采样，包含开场撕纸动画，公网加载还取决于网速。

| 测量项 | 优化前 | 本版 |
| --- | ---: | ---: |
| 导航开始到首页可操作 | 16.28 s | 6.47 s |
| 此时已完成的资源请求 | 198 | 96 |
| 资源响应体总量 | 32.32 MB | 21.33 MB |
| 门外每帧绘制调用中位数 | 353 | 63 |
| 走廊每帧绘制调用中位数 | 310 | 234 |

- 走近房间再准备场景，空闲时分批绘制项目纸张和工作室屏幕。地图跳转会提前加载目标房间。
- 把地板、墙面、天花板和踢脚线分别合批。保留原有的木纹方向、拼接和开门位置。
- 七张入口插图按原尺寸无损转码。带内容版本的贴图和构建文件可长期缓存，入口页面每次重新验证。

测量以 `.sr-overlay` 挂载为可操作时间点。资源体积取 Resource Timing 的 `encodedBodySize` 之和。稳定场景各取 2.9 秒，逐帧统计 WebGL 绘制调用。绘制调用减少不代表帧率同比提高。

## 致谢与许可

基于 [Tomasz Szmajda 的 portfolio-itom](https://github.com/ITomPoland/portfolio-itom) 改作。感谢原作者设计的手绘走廊和纸张交互。代码沿用 [MIT 许可](LICENSE)。字库和技术图标的许可见 [fonts](public/fonts) 和 [tech](public/textures/gallery/tech/LICENSE.txt)。

插画、贴图、文案、品牌标志和音频的权利归各自权利人所有。代码许可不包含这些素材的再授权。背景音乐为《A Little Story》。如需另行使用相关素材，请先取得相应许可。
