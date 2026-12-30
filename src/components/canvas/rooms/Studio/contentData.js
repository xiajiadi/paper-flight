import { galleryProjects } from '../Gallery/projects';

// Keep personal destinations separate from the illustrations and device shells.
const project = id => galleryProjects.find(p => p.id === id).url;
const exhibits = [
    ['Antigravity', 'Google Antigravity', '编辑器里的搭档', '把一个想法交给编程智能体，它能在编辑器、终端和浏览器里来回工作。比如把纸飞机的转弯调缓一点，再打开预览，看看机翼还会不会抖。', 'https://antigravity.google/', '小心，连我的脚都要飘起来了！'],
    ['Codex', 'OpenAI Codex', '夜班调试员', '假如小克进门时突然不见了，我会请 Codex 顺着代码找一遍。从门把手到晾衣绳，到底是哪一步没接上？改完还得再走一次。', 'https://openai.com/codex/', '这一行绿字，把我接回来了。'],
    ['Claude Code', 'Claude Code', '在终端里碰头', '在终端里写一句想改的地方，Claude Code 就能读项目、改文件、运行命令。出了这间屋，左手边的桌上有台电脑，可以试试和我搭档。', 'https://claude.com/product/claude-code', '这回轮到我上镜啦！'],
    ['放映室', '用代码拍电影', '镜头手记', '镜头从哪儿出发，哪一秒转弯，光怎么掠过画面，都可以写进代码。这里收藏了三部用程序做的短片。', project('film'), '灯光就位，螃蟹就位！'],
    ['动画', '纸上飞行', '一架飞机的航线', '让一架折纸飞机划过夜空。先画一条弧线，再把月亮、远景和机翼分开移动，平面的纸张也就有了远近。', project('film'), '靠窗的位子我先占了。'],
    ['声音', '课溯', '回到那一分钟', '录音里最难找的，往往是老师随口说的一句话。把笔记连到录音的时间点，点一下就能从那句话开始重听。', project('verilecture'), '倒带的时候，记得先松开我的钳子。'],
    ['校园', '二里半的春天', '校园取景簿', '从桃子湖走回校园，同一栋教学楼换个角度，就能看见新的细节。这里收着二里半校园的三维模型。', project('campus'), '这张照片里找得到我吗？'],
    ['手势', '手语星球', '无声的节拍', '不用开口，伸手比一个数字。让摄像头看懂手势，再试试换个角度，它还能不能认出来？', project('sign-language'), '我能比个二，两只钳子正好。'],
    ['对话', '校园心育', '听见你说的话', '有些话适合慢慢说。校园心育平台把学生的练习、教师的陪伴和日常记录放在一起。', project('psynova'), '我听着呢，慢慢来。'],
];
// Invented handles for this installation. A post expands locally, never to
// an unverified public profile that happens to share a handle.
const channels = [
    ['YouTube', '@LakeFrame_0520', '拍一束光', '第一镜对准向日葵，第二镜切到转动的胶片。最后才让观众发现，银幕里的太阳其实是放映机的灯。'],
    ['哔哩哔哩', '纸飞机维修部', '飞行分镜', '纸飞机从楼顶起飞，在月亮前翻个面，再从画面左边绕回来。机翼一亮，正好接上开头那一帧。'],
    ['Facebook', '@Rewind.Taozi', '录音手记', '试着给磁带贴了一张会跳转的标签，在笔记上点一下，就能回到老师刚刚说出关键词的那一秒。'],
    ['Instagram', '@halfpast.sakura', '校园相册', '今天只带了一枚定焦镜头。站在同一个地方，等风把树枝吹开，教学楼就自己走进了取景框。'],
    ['TikTok', '@whale.in.ink', '十秒小剧场', '手指在空中画出一道弧线，水面就跟着抬起来。等弧线落下，鲸鱼还在半空中多停了两帧。'],
    ['微信', '桃子湖来信 · TaoziPost38', '湖畔来信', '今天收到了两封信。一封问，怎么开口说第一句话？另一封只写了三个字，我在听。'],
    ['X', '@framebylake', '幕后花絮', '片尾最后一秒的放映机故意慢了一拍。看见齿轮旁的橙色小点了吗？那是小克在偷懒。'],
    ['QQ', '月面邮差 · 纸鸢号', '空间动态', '今晚的纸飞机带了一封信。收件地址写的是月球背面，寄件人留在桃子湖边等回信。'],
    ['抖音', '倒带研究所 · tape_0738', '声音日记', '课间十分钟，窗外蝉鸣、翻书声、粉笔碰到黑板的轻响，剪成了今天的声音日记。'],
];
const tools = exhibits.slice(0, 3).map(([label, title, date, description, url, tip], tile) => ({
    id: 'tool-' + tile, tile, title, date, description, url, tip, device: 'monitor',
    platformConfig: { label: '编程工具' }, action: '访问官网',
}));
const posts = channels.map(([label, handle, heading, post], i) => {
    const tile = i % 6 + 3;
    const [, title, , description, url, tip] = exhibits[tile];
    return {
        id: 'post-' + i, tile, title, date: handle, handle, description, url, tip,
        device: i < 2 ? 'tv' : 'phone', platformConfig: { label }, heading, post, action: '查看源码',
    };
});
const apps = [
    ['VS Code','编辑器','把风写进代码','给树冠加一点阻尼，树枝就会在风停之后，慢半拍再摆回来。左边挑文件，下边看运行结果。','https://code.visualstudio.com/','这阵风，是从第六行吹来的。'],
    ['ChatGPT','对话','试着把问题问小一点','一开始我只知道想让纸飞机飞得自然。聊着聊着，就变成了一个能动手试的小问题，松开滚轮后，它该滑行多远？','https://chatgpt.com/','我投一票，滑到下一朵云！'],
    ['Gemini','对话','给旅途选一帧','把两张图放在一起看。喀纳斯的松林和凤凰的灯，哪一段适合留到天黑再讲？','https://gemini.google.com/','我想看亮灯的那张。'],
    ['Figma','设计','先把画面摆出来','把窗框、人物和晚霞拆成图层。在写第一行代码之前，先挪一挪位置，看看窗户能不能装下整个夏天。','https://www.figma.com/','图层里给我留个位置！'],
].map(([title,label,date,description,url,tip], i) => ({
    id: 'app-' + i, title, date, description, url, tip, device:'monitor', platformConfig:{label}, action:'访问官网',
}));
const repos = galleryProjects.map((p,i) => ({
    ...p, id:'repo-' + p.id, repo:p.url.split('/').pop(), device:'monitor', date:'xiajiadi / ' + p.url.split('/').pop(),
    platformConfig:{label:i%2===0?'项目预览':'GitHub'}, action:'查看源码', preview:i%2===0,
}));
const dispatches = [
    ['山谷里的日出','天还没亮就出发了。穿过最后一层云，太阳刚刚露出一条金边。'],
    ['机翼上的乘客','试飞的时候多带了一位乘客，转弯前得先问一句，抓稳了吗？'],
    ['橘子洲头','一艘船开过，江面上那条白线慢慢分成了两条。'],
    ['喀纳斯的秋天','按快门之前，风替我把金黄的树叶吹进了画面。'],
    ['沱江亮灯了','走到桥中央，吊脚楼的灯一盏一盏亮起来。'],
    ['桃子湖边','在湖边坐了十分钟，听见两只鸭子吵完了一整架。'],
    ['校门口见','拍了三次校门，最后选了有树影的那一张。'],
    ['从云里寄出的信','今天的信折成了飞机。开窗接一下？'],
].map(([heading,post], i) => ({...posts[i], id:'dispatch-'+i, title:heading, heading, post,
    description:'收在「'+posts[i].platformConfig.label+'」里的旅行手记。'+['从清晨的山谷开始，给这段旅途选一个开场。','看看飞机第一次起飞，副驾驶有没有坐稳。','从湘江上空看长沙，洲头像一艘停在江心的船。','跟着取景框，去找秋天的第一片黄叶。','从傍晚等到夜里，看看沱江上的灯影。','绕湖走一圈，听听湖边的声音。','校园相册里，最容易认出的还是这道门。','把明信片折成飞机，从山那边寄出来。'][i], scene:i, url:project(['film','film','campus','film','film','campus','campus','film'][i]), tip:'这张是我挑的，别眨眼！', action:'看相关项目'}));

// Adjacent devices show different subjects, including at the vertical wrap.
export const CONTENT_DATA = [
    tools[1], posts[0], repos[2], posts[2], apps[0], dispatches[4], posts[7], repos[3],
    posts[5], tools[2], dispatches[2], repos[7], repos[4], posts[4], apps[2], dispatches[0],
    posts[1], tools[0], repos[0], posts[3], apps[3], repos[1], dispatches[6], posts[8],
    dispatches[3], repos[8], apps[1], repos[5], posts[6], dispatches[7], repos[10], repos[9],
    repos[11], dispatches[1], dispatches[5], repos[6],
];
