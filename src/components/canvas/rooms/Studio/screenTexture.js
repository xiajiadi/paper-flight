import { CanvasTexture, SRGBColorSpace } from 'three';

export const brands = ['carry-15.svg','carry-7.svg','carry-0.svg','vscode.png','openai.svg','gemini-color.svg','figma-color.svg','github.svg'].map(n=>'/textures/studio/'+n);
export const assets = [...brands, '/textures/gallery/posters.webp', '/textures/about/postcards.webp',
    '/textures/about/valley.webp','/textures/corridor/orange-isle.webp','/textures/corridor/taozi-lake.webp',
    '/textures/corridor/hunnu-colour.webp','/textures/paper-texture.webp'];
const sheets = new Map();
const ink='#252936', muted='#707787', paper='#fffdf9', blue='#326acc', white='#f9faff';
const files=['App.jsx','Flight.jsx','Willow.jsx','clouds.js','wind.js','index.css','README.md'];
const tasks=['起飞时让小克坐稳','调整转弯半径','给云朵添一点风','让机翼慢慢回正'];
const code=[
    "import { damp } from './wind'",'','export function fly(plane, dt) {','  const wind = sample(plane.x)',
    '  const bank = wind * 0.14','  plane.tilt = damp(','    plane.tilt, bank, 4, dt','  )','  return plane','}',
];
const scenes=[10,10,11,9,9,12,13,9];

// Draw at the aperture's aspect ratio so small type survives camera zoom.
export function screenTexture(item, maps) {
    if (sheets.has(item.id)) return sheets.get(item.id).clone();
    const images=maps.map(m=>m.image);
    const canvas=document.createElement('canvas');
    const phone=item.device==='phone', tv=item.device==='tv';
    const W=canvas.width=phone?390:tv?720:960, H=canvas.height=phone?672:tv?548:474;
    const c=canvas.getContext('2d');
    function box(x,y,w,h,col,r=0) {
        c.fillStyle=col; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
    }
    function text(s,x,y,size=18,col=ink,bold=false,max=W-x-12,mono=false) {
        c.fillStyle=col; c.font=(bold?'bold ':'')+size+'px '+(mono?'Consolas, monospace':'"Segoe UI", "Microsoft Yahei", sans-serif');
        c.fillText(s,x,y,max);
    }
    function dot(x,y,r,col){ c.beginPath(); c.arc(x,y,r,0,7); c.fillStyle=col;c.fill(); }
    function logo(i,x,y,n=32){ c.drawImage(images[i],x,y,n,n); }
    function pic(i,x,y,w,h,part=0) {
        const img=images[i], cell=i===8?img.width/4:img.width;
        const ch=i===8?cell:i===9?img.height/2:img.height;
        const k=Math.min(cell/w,ch/h);
        c.drawImage(img,(i===8?part%4*cell:0)+(cell-w*k)/2,(i===8?Math.floor(part/4):i===9?part:0)*ch+(ch-h*k)/2,w*k,h*k,x,y,w,h);
    }
    function titlebar(title,dark=false) {
        box(0,0,W,38,dark?'#333744':'#e9eaf0');
        ['#eb7962','#ecbb67','#63b793'].forEach((col,j)=>dot(21+j*20,19,6,col));
        text(title,338,26,17,dark?white:ink,true);
    }
    const {title,repo,handle,scene}=item;
    const label=item.platformConfig.label;
    const app=item.id.startsWith('tool')?item.tile:item.id.startsWith('app')?3+Number(item.id.slice(-1)):7;
    box(0,0,W,H,paper);
    if (handle) {
        const media=(x,y,w,h)=>{
            if(scene!=null) pic(scenes[scene],x,y,w,h,scene===4||scene===7?1:0);
            else if(label==='Instagram') pic(12,x,y,w,h);
            else pic(8,x,y,w,h,[8,8,1,4,2,7,8,8,1][Number(item.id.slice(-1))]);
        };
        const clip=['抖音','TikTok'].includes(label);
        const video=['YouTube','哔哩哔哩'].includes(label);
        const accent=({YouTube:'#df302b',Facebook:'#2072e8','哔哩哔哩':'#e16b95','微信':'#139969',Instagram:'#cd4773'})[label]||ink;
        if (clip) {
            media(0,0,W,H);
            const shade=c.createLinearGradient(0,0,0,H);
            shade.addColorStop(0,'#0008'); shade.addColorStop(.43,'#0001'); shade.addColorStop(1,'#000e');
            box(0,0,W,H,shade);
            text('♫ '+label+'      关注      推荐        ⌕',18,42,24,white,true);
            ['●','♥','◉','↪','♫'].forEach((a,i)=>text(a,332,230+83*i,37,i===1?'#fb4565':white,true));
            text(handle,22,527,23,white,true); text(item.heading,22,568,23,white);
            text('♫   原声  ·  '+title,22,608,18,white); box(0,628,W,44,'#14141a');
            text('首页      朋友       ⊞       消息      我',22,657,19,white,true);
        } else if (label==='微信') {
            box(0,0,W,H,'#eeeeee');text('‹    '+handle+'    ···',18,40,20,ink,true);
            box(18,69,354,323,paper,10);media(30,81,330,244);
            text(item.heading,40,365,24,ink,true);
            [item.post.slice(0,14),item.post.slice(14,28)].forEach((s,i)=>{
                box(22+i*41,420+i*73,307,55,i?'#a1ed79':white,8);text(s,34+i*41,455+i*73,20);
            });
            box(0,604,W,68,paper);text('◉    发消息…                       ☺   ⊕',18,647,20);
        } else if(video) {
            box(0,0,W,H,'#15161a');box(24,20,46,31,accent,9);text('▶',39,43,20,white);
            text(label,81,46,29,white,true);box(260,17,307,39,'#30323a',20);text('搜索                             ⌕',282,44,19,'#b9b9bf');
            media(20,72,W-40,335);box(20,363,W-40,44,'#151515aa');box(32,367,647,4,'#bbb');box(32,367,213,4,accent);
            text('Ⅱ      ▷       0:12  /  0:36                                        ⚙     ⛶',43,397,19,white);
            text(item.heading+'  |  '+title,26,452,27,white,true);dot(46,499,22,accent);
            text(handle,82,508,22,white);text('♡   喜欢      ↗   分享',439,506,19,white);
        } else if(label==='X') {
            box(0,0,W,H,'#10151c');dot(31,37,16,'#96c6df');
            text('X',182,48,35,white,true); text('⚙',337,46,26,white);
            text('为你推荐                   正在关注',53,103,20,white,true);
            box(48,118,95,5,blue,3);box(0,125,W,1,muted);
            dot(36,171,23,'#f1b56b'); text('Frame   '+handle,74,166,19,white,true);
            text(item.heading,74,201,21,white);text(item.post.slice(0,14),74,231,18,white);
            c.save();c.beginPath();c.roundRect(72,253,295,255,19);c.clip();media(72,253,295,255);c.restore();
            text('◯      ⇄      ♡      ▥      ↗',74,550,23,'#c4cdd7');
            box(0,593,W,1,muted);text('⌂         ⌕         ◇         ♧        ✉',20,642,25,white);
        } else if (label==='Facebook') {
            text('facebook',17,48,38,accent,true);text('⊕   ⌕   ☰',251,43,25);
            text('⌂       ▷       ♧       ⌑       ♡',26,95,27,accent,true);
            box(16,107,64,4,accent);box(0,111,W,10,'#e5e7ea');
            dot(38,162,24,'#9389ac');text(handle,77,159,21,ink,true);text('2 小时  ·  ◎',78,184,16,muted);
            text(item.heading+'   '+item.post.slice(0,12),19,226,19);
            media(0,248,W,295);
            dot(33,571,13,accent);text('♡',25,578,17,white);text('喜欢',55,578,18,muted);
            box(14,597,362,1,'#c5c5c5');text('赞             评论             分享',37,641,22,muted,true);
        } else if(label==='QQ'){
            media(0,0,W,239);box(0,0,W,76,'#20223577');
            text('‹     QQ 空间                  ＋',17,47,24,white,true);
            dot(60,233,42,white);dot(60,233,37,'#79b7d3');text('✉',42,246,32,white);
            text(handle,115,274,21,ink,true);text('说说        相册        日志        留言',20,334,19,blue,true);
            box(0,360,W,10,'#eaf1f9');text(item.heading,23,413,23,ink,true);
            [0,1,2].forEach(i=>text(item.post.slice(i*17,i*17+17),23,462+i*33,19));
            text('刚刚                  ♡   ◯   ↗',26,600,22,muted);
        } else {
            c.fillStyle=ink; c.font='italic bold 36px Georgia'; c.fillText('Instagram',16,47);
            text('♡    ↗',W-100,46,25);box(0,65,W,1,'#cccccf');
            dot(41,104,23,accent);dot(41,104,19,paper);dot(41,104,15,'#ebbf8a');
            text(handle,80,111,21,ink,true);text('···',W-53,110,22);
            media(0,145,W,354);
            text('♡     ◯     ↗',21,544,28);text('⌑',W-50,544,30);
            text(item.heading+'   '+item.post.slice(0,10),22,587,20,ink,true);
            text('⌂        ⌕        ⊞        ♡        ◉',20,649,24);
        }
    } else if (app===2) {
        box(0,0,W,H,'#20212b'); titlebar('claude   —   ~/paper-flight',true);
        logo(2,30,62,35); text('Claude Code',79,91,31,'#f4a07b',true,380,true);
        text('~/paper-flight    /    main',558,89,21,'#bab8c9',false,380,true);
        text('❯   让小克落在云上时，云朵轻轻沉下去。',32,144,23,white);
        ['Read     src/Cloud.jsx','Edit     src/Cloud.jsx','Bash     npm run preview'].forEach((s,i)=>{
            dot(43,188+i*41,6,'#9fd7a1'); text(s,65,196+i*41,22,white,false,760,true);
        });
        text('⎿   +  cloud.velocity.y -= landingImpulse',63,322,23,'#92d6a7',false,855,true);
        box(25,352,910,2,muted);text('❯   ▍',32,393,26,white);box(25,410,910,2,muted);
        text('  ? for shortcuts                                      ⏵⏵ accept edits',30,448,19,'#bfb5d0',false,870,true);
    } else if (app===0||app===3) {
        const ai=app===0;
        box(0,0,W,H,'#1c2029');titlebar('Flight.jsx    —    '+title,true);
        box(0,38,200,H,'#262b37');logo(app,14,54,31);text('EXPLORER',58,77,17,white,true);
        text('⌄  PAPER-FLIGHT',18,124,17,white,true);box(0,175,200,34,'#404756');
        files.forEach((s,i)=>text('  '+(i<3?'⚛  ':'   ')+s,11,163+36*i,18,i<3?'#9cd5ed':white));
        text('⚛  Flight.jsx     ×',221,73,18,white);box(201,38,183,3,'#77aeed');
        code.forEach((line,i)=>{
            text(String(i+1),221,117+i*26,17,muted);
            text(line,257,117+i*26,ai?18:21,['#b6caf4','#f0cb91','#c9a6f0','#9bd8c4'][i%4],false,ai?334:650,true);
        });
        box(200,371,758,1,muted);text('TERMINAL      OUTPUT',222,398,15,white,true);
        text('›  vite    ready in 280 ms',222,432,18,'#9bd8c4',false,366,true);
        if(ai){
            box(613,38,347,413,'#272a34');logo(0,632,51,30);text('Agent',678,75,21,white,true);
            box(632,103,311,62,'#3b4359',15);text('把飞机的转弯调缓一点',650,141,20,white);
            text('✓   Edited Flight.jsx',644,207,20,'#94daba');pic(10,642,226,290,121);
            box(631,364,312,71,'#3a3d49',13);text('Ask anything…            ↑',652,408,19,white);
        }
        box(0,451,W,24,ai?'#47516c':'#2477b6');text('   ⑂  main     ✓                                   UTF-8      JavaScript JSX      Ln 6, Col 8',18,469,15,white);
    } else if(app===6) {
        titlebar('Figma    /    湖边的一天');box(190,38,570,H,'#dedfe3');
        logo(6,14,52);text('Design',60,76,20,ink,true);text('Layers',17,125,18,muted);
        ['▣   湖畔首页','    T   标题','    ◇   天空','    #   窗框','    ◇   桃子湖'].forEach((s,i)=>text(s,17,168+i*39,18));
        box(255,112,432,251,blue);pic(12,257,114,428,247);
        for(const x of [250,681]) for(const y of [107,357]) box(x,y,12,12,blue);
        text('Frame  01',256,96,18,blue);box(304,401,350,51,'#252630',15);text('↖      #      ▢      ◇      T      ✎',324,437,24,white);
        ['Design     Prototype','Frame','X  128    Y  74','W  720   H  420','Fill','▣   Image    100%','Effects','Export   +'].forEach((s,i)=>text(s,781,83+i*49,17,ink,i%3===1));
    } else if(repo && item.preview) {
        titlebar(title+'    /    '+item.techStack[0]);
        const tone=['#cd8865','#8365a9','#4478a2','#48837c','#445687','#978056'][item.tile/2];
        if(item.tile===4 || item.tile===8){
            const campus=item.tile===4;
            box(0,38,W,H-38,'#282d39');
            pic(campus?13:10,12,50,712,332);
            text(campus?'视图    物体    编辑模式     |     二里半':'◀       Ⅱ      ▶           00:18  /  00:36',32,423,19,white);
            const layers=campus?['场景集合','▸  校门','▸  树木','▸  灯光','▸  相机']:['项目素材','01   航线','02   远山','03   翼尖','04   晨光'];
            layers.forEach((s,i)=>text(s,748,92+55*i,21,white,i===0));
            box(31,444,678,6,muted);box(31,444,339,6,'#ebbb60');dot(367,447,6,white);
        } else if(item.tile===2){
            box(0,38,W,H-38,'#1b293d');
            text('手语星球     /     自由练习',33,98,28,white,true);
            pic(8,32,131,396,305,2);
            text('数字手语    02  /  11',479,177,23,'#93dacf');
            text('伸出食指和中指',478,239,33,white,true);
            text('掌心朝向镜头，试着保持一秒',479,290,23,white);
            box(479,352,201,51,'#7bc6cb',25);text('开始识别   →',510,387,21);
        } else {
            box(0,38,211,H-38,'#eeeee9');
            text(title,24,93,27,tone,true);
            const sections=item.tile===0 ? ['备课工作台','教学目标','课堂活动','教案预览'] :
                item.tile===6 ? ['检索记录','匹配方式','原文证据','参考文献'] : ['我的教材','章节目录','练习记录','原文对照'];
            sections.forEach((s,i)=>text(s,27,164+i*60,21,i?muted:tone,!i));
            const lines=item.description.split('\n');
            text(lines[0],248,104,27,ink,true);
            pic(8,689,147,221,221,item.tile);
            lines.slice(1).forEach((s,i)=>{
                dot(266,177+i*63,13,tone);text(String(i+1),260,184+i*63,18,white);
                text(s,291,184+i*63,21,ink,false,369);
            });
            box(249,372,212,55,tone,10);text(sections[3]+'   →',274,409,22,white,true);
        }
    } else if(repo) {
        titlebar('github.com / xiajiadi / '+repo);
        logo(7,21,56);text('xiajiadi   /   '+repo,68,81,23,ink,true);
        text('〈〉   Code       ◉  Issues       ⑂  Pull requests       ◇  Actions',27,132,20);
        box(23,146,100,4,'#ef855d');box(25,169,125,42,'#edefef',9);text('⑂   main',43,198,19);
        box(486,169,114,42,'#298555',9);text('〈〉  Code ▾',495,198,18,white,true);
        const rows=['◇   README.md',...item.description.split('\n')];
        rows.forEach((s,i)=>{text(s,37,256+i*45,20,ink,i===0,530);box(28,272+i*45,535,1,'#d6d9df')});
        pic(8,656,155,211,211,item.tile);text(title,655,399,22,ink,true);text(item.techStack.join('   '),655,435,17,muted,false,274);
    } else {
        const codex=app===1;
        box(0,0,209,H,'#edeeef');logo(app,20,23);text(codex?'Codex':title,66,49,23,ink,true);
        text('＋  新对话',19,101,20);text('⌕   搜索',22,144,18);text('项目  /  paper-flight',18,207,17,muted);
        box(8,222,191,42,'#dfe2e7',9);tasks.forEach((s,i)=>text(s,19,250+i*42,18));
        text(codex?'起飞时让小克坐稳   ⌄':title+'  ⌄',237,49,23,ink,true);
        const question=codex?'检查一下进门后小克的位置。':app===4?'松开滚轮，飞机还该飞多远？':'这两张旅行手记，哪张放在最后？';
        box(534,79,387,55,'#edf0f6',20);text(question,554,114,20);
        logo(app,243,159,29);
        if(codex){
            text('已定位到肩膀和机翼之间的落点。',284,183,21);
            box(274,218,598,108,'#edf6ee',10);text('Flight.jsx                                + 2  − 1',298,250,19,ink,true);
            text('+  spring(wing, target, dt, 78, 12)',296,295,21,'#298253',false,533,true);
        } else if(app===5) {
            text('把凤凰留到傍晚吧，灯一亮，天就暗下来了。',288,183,21);pic(9,282,211,274,131,0);pic(9,572,211,274,131,1);
        } else {
            ['先试试半秒。','让速度逐渐衰减，机翼再慢慢回正。','这样停下来的时候，乘客就不会往前栽了。'].forEach((s,i)=>text(s,289,182+i*47,22));
        }
        box(249,366,670,86,'#f1f2f4',23);text(codex?'继续修改…':'问点什么…',274,401,20,muted);text('＋',270,438,22);
        dot(884,412,21,ink);text('↑',875,420,26,white);
    }
    c.globalAlpha=.085;c.drawImage(images[14],0,0,W,H);
    const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace;
    sheets.set(item.id,tex);
    return tex.clone();
}
