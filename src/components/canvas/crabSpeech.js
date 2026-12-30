import { MathUtils } from 'three';
import { journey } from './crabJourney';

const { clamp } = MathUtils;
const pick = lines => lines[Math.floor(Math.random() * lines.length)];
const tips = {
    outdoor: '欢迎来我家，点门进来吧！',
    studioHandle: '这间屋里的电视，得转着看。',
    desk: '我钻进电脑啦！点屏幕，来找我。',
    terminal: '试试输入「夜里飘花」！',
    studio: '拖一拖，转到喜欢的屏幕，点开看看！',
    shoulder: '滚动滚轮，咱们前后走走！',
    aboutHandle: '这扇门通往云上。飞机折好啦！',
    keepsake: '看镜头，我也要入画！',
    blossom: '嘘，猜猜我藏在哪朵花后面？',
    contactHandle: '下一站，去海边吹吹风。',
    pier: '木桶里装的是链接。点一个，捞起来看看！',
    frame: '点画框，给校门上色！',
    picture: '晃轻点，我要掉啦！',
    handle: '点这扇门，看我的项目！',
    walker: '滚轮换画，点开看详情。',
    mapHint: '这儿藏着地图，点哪儿去哪儿！',
    awardsHint: '点一下奖杯，数数咱攒了几枚章？',
    map: '想去哪儿？点一下，我带你抄近路！',
};
const reactions = {
    flung: ['我回来了！刚才路过一只鸽子。', '呼……差点飞去隔壁阳台。', '刚才那圈空翻，算我自愿的。'],
    slip: ['云没赶上。还好有栏杆！', '脚下一滑，正好下来吹吹风。'],
    sprint: ['等等我，腿多也架不住腿短呀！', '慢点慢点，我的腿快打结了！'],
    saved: ['搭上了！这朵云顺路。', '还好这朵云接住我了。'],
    gust: ['好大的风！我差点也成了落樱。', '抓紧啦，今天的风有点皮！'],
};
const idle = {
    outdoor: ['你数花瓣，我数猫耳朵。', '嘘，花丛里有双耳朵在动。', '听，风铃又在敲代码了。'],
    shoulder: ['这边看得远，就是有点挠脖子。', '我搭个顺风肩，你带路？'],
    frame: ['这幅画还差点颜色，借你的手用用？'],
    picture: ['手指划过的地方，春天就来了。', '我走两步，你看脚下的颜色。'],
    handle: ['门把手我捂热了，进来吧。'],
    rope: ['晾的是作品，我负责看风。', '走钢丝这事，腿多确实占便宜。'],
    paper: ['这张画还在晃。嗯，是我干的。', '凑近点看，纸背面还有故事。'],
    cloud: ['这朵云好软，借我趴一会儿。', '今天天气真好，连云都肯捎我一程。'],
    rail: ['从这儿看长沙，正好不用踮脚。', '阳台的风，吹得我有点想吃点心。'],
};

function place(s, bubble, mode, width, height) {
    const narrow = mode === 'awards' && width < 625;
    bubble.classList.toggle('compact', narrow);
    bubble.style.maxWidth = narrow ? Math.max(80, s.x - 36) + 'px' : '';
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const mark = mode === 'studio' && journey.studio?.data.mark != null;
    const aside = mode === 'awards' && s.x >= bw + 32;
    const below = !aside && (s.y < bh + s.size * .34 + (mark ? 82 : 26) || mode.endsWith('Hint') || (mode==='frame' && s.y+bh+46<height));
    let left = s.x - bw * (mode === 'frame' ? .91 : .55);
    let top = below ? s.y + s.size * .31 + 11 : s.y - s.size * .3 - 10 - bh;
    if (mark && !below) top -= journey.studio.data.lift * 54;
    if (mark && below) top += (1 - journey.studio.data.lift) * 50;
    if (mode === 'terminal' && !below) top -= 28;
    if (mode === 'sky' && journey.sky?.data.id === 'cloud-rest' && !below) top -= height*.044;
    if (mode === 'studio' && journey.studio?.data.selected && !below) top -= Math.min(74, height * .09);
    if (aside) {
        left = s.x - bw - 24;
        top = s.y - bh / 2;
    }
    left = clamp(left, 10, width - bw - 10);
    bubble.classList.toggle('aside', aside);
    bubble.classList.toggle('below', below);
    bubble.style.setProperty('--tail', clamp(s.x - left - 5, 13, bw - 24) + 'px');
    bubble.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(clamp(top, 9, height - bh - 10)) + 'px,0) rotate(-1.5deg)';
}

export function talk(s, bubble, mode, now, width, height, visible, stop) {
    const data = journey[mode === 'frame' ? 'picture' : mode]?.data;
    const panel = mode === 'map' || mode === 'awards';
    const hint = mode.endsWith('Hint');
    const id = mode === 'sky' || mode === 'pier' ? data.lineId : mode === 'card' ? data.id : mode === 'awards' ? stop.id :
        mode === 'studio' && data.tip ? 'studio-' + data.id :
        mode === 'frame' || mode === 'picture' ? mode + data.id : mode;
    const elapsed = now - s.since;
    const show = visible && !document.hidden && journey.nav?.panel !== 'audio';
    const speaking = show && id === s.speaking && now < s.until &&
        (!data?.escaping || s.handled === data.reaction?.at && !!data.reaction);
    if (!speaking) bubble.style.opacity = '0';
    if (mode === 'terminal') s.said.add('desk');
    if (mode === 'outdoor' && data) {
        if (s.gust !== undefined && data.gust !== s.gust) s.gustAt = now;
        s.gust = data.gust;
    }
    if (!show || (mode === 'card' && !data.open)) return;
    if (speaking) {
        bubble.style.opacity = '1';
        place(s, bubble, mode, width, height);
        return;
    }

    const event = mode === 'walker' ? data?.reaction :
        mode === 'outdoor' && s.gustAt ? { kind: 'gust', at: s.gustAt } : null;
    const delay = mode === 'desk' ? 1550 : mode === 'studio' && data.selected ? 1620 : mode === 'outdoor' ? 900 : mode === 'walker' ? 3200 : mode === 'card' ? 780 : 630;
    let line;
    if (mode === 'loop') {
        if (elapsed < 720 || s.lastLoop === data.gate) return;
        s.lastLoop = data.gate;
        line = s.touch.matches ? '门我来推，你往上滑，咱们再逛一圈！' : '门我来推，往前滚一滚，又到起点啦！';
    } else if(mode==='pier'){
        if(!data.tip || s.said.has(id) || (id!=='bay-splash' && now<s.nextTip))return;
        if(id==='bay-splash'&&data.impact<.1)return;
        line=data.tip;
        s.said.add(id);
    } else if (mode === 'sky') {
        if (!data.tip || elapsed < 460 || s.said.has(id)) return;
        if (id.startsWith('grip-') || id.startsWith('safe-')) {
            if(now < (s.stuntAgain || 0)) return;
            s.stuntAgain = now + 6500;
        } else if (now < (s.skyAgain || 0)) return;
        line = data.tip;
        s.said.add(id);
        s.skyAgain = now + (id.startsWith('sight-') ? 10500 : 3700);
    } else if (panel) {
        // Opening a panel is an explicit request. Give one answer, even
        // immediately after the invitation, but never repeat on each hover.
        if (now < (s[mode + 'Again'] || 0) || elapsed < 480 || now - (s.lastPanel || 0) < 2300) return;
        if (mode === 'map' && s.answered) return;
        if (mode === 'awards' && (id === s.lastBadge || s.badgeHints >= 2)) return;
        s.answered = true;
        if (mode === 'awards') {
            s.lastBadge = id;
            s.badgeHints++;
        }
        line = stop.text || tips.map;
        s.lastPanel = now;
        s[mode + 'Again'] = now + 13500;
        s.nextVisit = now + 18800;
    } else if (mode === 'shoulder' && !s.said.has(id) && elapsed > 1050) {
        line = s.touch.matches ? '上下滑动，咱们前后走走！' : tips.shoulder;
        s.said.add(id);
    } else if ((mode === 'terminal' || mode === 'desk') && !s.said.has(id) && elapsed > 1400) {
        line = tips[mode];
        s.said.add(id);
    } else if (event && event.at !== s.handled && now - event.at < 4200 &&
        now > s.nextTip - (event.kind === 'flung' ? 1800 : 0) &&
        now > (event.kind === 'flung' ? s.flingAgain || 0 : s.reactAgain || 0)) {
        line = pick(reactions[event.kind]);
        if (event.kind === 'flung') s.flingAgain = now + 10500;
        s.handled = event.at;
        s.reactAgain = now + (event.kind === 'flung' ? 10500 : 7600);
    } else if (now >= s.nextTip && elapsed > delay && !s.said.has(id) &&
        (mode !== 'picture' || data?.clinging) && !data?.escaping && !data?.rushing) {
        line = mode === 'frame' && data.id === 'frame-4' ? '爱晚亭的枫叶，等你来染红。' :
            mode === 'frame' && data.id === 'frame-3' ? '看见洲头了吗？点开，咱们沿湘江走走。' :
            mode === 'frame' && data.id === 'frame-2' ? '点一下桃子湖，给对岸的教科院上色！' :
            mode === 'card' || (mode === 'studio' && data.tip) ? data.tip : mode === 'walker' && s.touch.matches ? '左右滑，点画看详情。' : tips[mode];
        if (line) s.said.add(id);
        if (hint) s.nextVisit = now + 21500 + 4000 * Math.random();
    }
    if (!line && now > (s.idleAt ??= now + 22000) && elapsed > 2800 && !data?.escaping && !data?.rushing) {
        const lines = idle[mode === 'walker' ? data.surface : mode];
        if (lines) {
            line = pick(lines.filter(l => l !== s.lastLine));
            if (!line) s.idleAt = now + 8500;
        }
    }
    if (!line) return;
    s.lastLine = line;
    s.speaking = id;
    s.until = now + (panel || hint ? 4000 : 3150);
    s.nextTip = now + (mode === 'card' ? 8500 : 5800);
    s.idleAt = now + 18500 + Math.random() * 12500;
    bubble.textContent = line;
    bubble.style.opacity = '1';
    place(s, bubble, mode, width, height);
}
