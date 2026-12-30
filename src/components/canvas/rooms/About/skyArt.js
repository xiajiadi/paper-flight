import { CanvasTexture, SRGBColorSpace } from 'three';

const ink = '#3f3b43';
export const honours = [
    ['AI+ 信息素养大赛', '省奖', '#287e8b'],
    ['MathorCup 数学建模竞赛', '全国一等奖', '#ad452e'],
    ['软件著作权', '一项', '#535997'],
];
export const tools = [
    ['ChatGPT',4,'#529882'],['Claude Code',2,'#dc865d'],['Codex',1,'#7a8ee7'],
    ['Antigravity',0,'#edb75c'],['VS Code',3,'#519ad6'],['Python',8,'#e6ae58'],['React',9,'#4e96a8'],
    ['Java',10,'#cb785a'],['C++',11,'#627fc2'],['DeepSeek',12,'#68aad7'],
];

function draw(w,h,paint) {
    const canvas = document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const c=canvas.getContext('2d');
    c.strokeStyle=ink; c.lineWidth=3; c.lineJoin='round'; c.textAlign='center';
    paint(c);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace=SRGBColorSpace;
    return tex;
}
function lettering(c,text,x,y,size,color=ink,max=c.canvas.width-32) {
    c.fillStyle=color;
    c.font='bold '+size+'px KaiTi, STKaiti, "Microsoft YaHei", serif';
    c.fillText(text,x,y,max);
}
function path(c,shape,fill) {
    const p=new Path2D(shape);
    if(fill){ c.fillStyle=fill; c.fill(p); }
    c.stroke(p);
}
function grain(c,paper) {
    c.save();
    c.globalCompositeOperation='source-atop';
    c.globalAlpha=.18; c.drawImage(paper,0,0,c.canvas.width,c.canvas.height);
    c.restore();
}

function medal([name,rank,color],paper) {
    return draw(660,470,c=>{
        path(c,'M9 11 L648 7 L653 454 L12 463 Z','#fff7df');
        c.strokeStyle=color; c.lineWidth=4;
        c.strokeRect(27,26,606,411);
        c.lineWidth=1.6; c.strokeRect(36,34,588,394);
        for(const x of [42,618]) for(const y of [42,419]) {
            c.save(); c.translate(x,y); c.scale(x>330?-1:1,y>200?-1:1);
            path(c,'M0 51 L0 0 L52 0 Q24 6 23 23 Q7 24 0 51Z',color);
            c.restore();
        }
        path(c,'M294 43 L300 141 L332 167 L362 141 L366 43Z',color);
        c.beginPath(); c.arc(330,154,53,0,Math.PI*2); c.fillStyle='#f7c96b';c.fill();c.stroke();
        c.beginPath(); c.arc(330,154,43,0,7); c.stroke();
        lettering(c,'✦',330,174,59,color);
        lettering(c,name,330,278,42,ink,557);
        lettering(c,rank,330,359,60,color);
        path(c,'M160 391 Q330 388 500 391');
        grain(c,paper);
    });
}

function balloon([name,index,color],logos,paper) {
    return draw(400,590,c=>{
        c.lineWidth=4;
        path(c,'M124 360 L163 477 M275 360 L238 477 M173 366 L184 479 M230 367 L217 476');
        path(c,'M158 472 L242 472 L233 526 L172 526Z','#ce9062');
        for(let y=482;y<526;y+=10)path(c,'M171 '+y+' h61');
        path(c,'M139 388 C128 343 19 280 25 157 C29 -40 368 -37 375 157 C384 278 278 332 261 388 Z',color);
        c.strokeStyle='#4d4047aa'; c.lineWidth=2;
        for(const x of [71,135,198,265,329]) {
            c.beginPath();c.moveTo(199,14);
            c.bezierCurveTo(x*1.5-100,58,x*1.5-100,251,132+x*.34,384);c.stroke();
        }
        c.beginPath(); c.ellipse(200,196,117,116,0,0,7); c.fillStyle='#fffaf0'; c.fill(); c.stroke();
        c.drawImage(logos[index],122,118,156,156);
        path(c,'M134 375 L267 373 L263 395 L138 396Z','#fff1cd');
        lettering(c,name,200,576,42);
        grain(c,paper);
    });
}

export function souvenirs([travel,paper,...logos]) {
    const cards=['新疆 · 喀纳斯','湘西 · 凤凰古城'].map((label,i)=>draw(1260,752,c=>{
        path(c,'M7 10 L1252 6 L1255 742 L10 747 Z','#fffaf0');
        c.drawImage(travel,0,i*travel.height/2,travel.width,travel.height/2,32,32,1196,598);
        c.strokeRect(32,32,1196,598);
        lettering(c,label,630,708,49);
        c.strokeStyle='#b45944';c.rotate(-.07);
        c.beginPath();c.arc(1092,732,58,0,7);c.stroke();
        lettering(c,'✈',1092,750,54,'#b45944');
        grain(c,paper);
    }));
    return {
        cards, medals: honours.map(h=>medal(h,paper)), balloons: tools.map(t=>balloon(t,logos,paper)),
        hint:draw(960,96,c=>lettering(c,matchMedia('(pointer:coarse)').matches?'上下滑动，乘纸飞机出发':'滚动滚轮，乘纸飞机出发',480,69,53)),
        birds:draw(500,160,c=>{
            c.lineWidth=6;
            path(c,'M8 45 Q54 29 89 85 Q111 34 166 48 M200 19 Q232 0 261 45 Q292 4 322 12 M330 113 Q380 88 407 149 Q449 83 493 99');
        }),
    };
}
