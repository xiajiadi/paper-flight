import { journey } from './crabJourney';

const clues = {
    corridor_enter: '先推开门，我给你留着呢！',
    corridor_explore: '走廊还长着呢，往前走走？',
    about_fly: '去「关于我」坐纸飞机？我想靠窗。',
    studio_interact: '去工作室转转屏幕，藏着一枚章！',
    gallery_inspect: '阳台上挑张画点开，就有这一枚！',
    contact_choose: '去码头挑个联系方式，就差这一步！',
};

// Follow a visible line in the notebook. Favour the next locked achievement,
// then let the reader lead by hovering an entry or scrolling the list.
function notebook(s, list, now) {
    const box = list.getBoundingClientRect();
    const rows = [...list.children].filter(row => {
        const rect = row.getBoundingClientRect();
        return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
    });
    const next = rows.find(row => row.classList.contains('locked'));
    const last = rows.findLast(row => row.classList.contains('unlocked'));
    const all = !list.querySelector('.locked');
    if (s.panel !== 'awards') {
        s.lineAt = now;
        s.reading = next || last;
        s.openedBook = now;
        s.lastBadge = null;
        s.badgeHints = 0;
    }
    const hover = !s.touch.matches && now - s.openedBook > 1200 && rows.find(row => row.matches(':hover'));
    if (hover) {
        s.reading = hover;
        s.lineAt = now;
    } else if (!rows.includes(s.reading) || now - s.lineAt > 6800) {
        s.reading = rows[(rows.indexOf(s.reading) + 1) % rows.length];
        s.lineAt = now;
    }
    const row = s.reading ?? list.firstElementChild;
    const rect = row.getBoundingClientRect();
    const done = row.classList.contains('unlocked');
    const text = all
        ? '全收齐了！下次换你带我逛。'
        : done ? '这枚拿到了！我亲眼看见的。' : clues[row.dataset.badge];
    return { mode: 'awards', id: 'badge-' + row.dataset.badge, x: rect.left + 12,
        y: rect.top + rect.height / 2, span: 34, text, done };
}

function landing(s, nav, now) {
    if (nav.panel === 'awards') return notebook(s, nav.awards, now);
    const { left, top } = nav.map.getBoundingClientRect();
    return { mode: 'map', id: 'map-' + nav.marker, x: left,
        y: top - (nav.marker === 'start' ? 10 : 24), span: 44 };
}

// Deliberate menu actions always interrupt an invitation. An invitation
// only counts once the guide has landed and actually said the line.
export function tourStop(s, mode, room, now) {
    // Leave the landing on the next host's shoulder uninterrupted.
    if (mode === 'loop') s.nextVisit = Math.max(s.nextVisit || 0, now + 8000);
    const nav = journey.nav;
    journey.steppingStone = -1;
    if (s.room !== room) {
        s.room = room;
        s.arrived = now;
        s.invite = null;
        if (room) (s.rooms ??= new Set()).add(room);
    }
    if (journey.terminal) {
        const box = journey.terminal.getBoundingClientRect();
        return { mode:'terminal', id:'terminal', x:box.left, y:box.top - 10, span:47 };
    }
    if (!nav || nav.hidden || nav.panel === 'audio') {
        s.invite = null;
        s.panel = null;
        return;
    }
    if (nav.panel) {
        s.invite = null;
        if (s.panel !== nav.panel) s.answered = false;
        s.said.add(nav.panel + 'Hint');
        const stop = landing(s, nav, now);
        s.panel = nav.panel;
        return stop;
    }
    s.panel = null;
    const walker = journey.walker;
    const data = walker?.data;
    const balcony = mode === 'walker' && data;
    const free = !(mode==='pier'&&journey.pier?.data.kind!=='tower') && mode !== 'sky' && mode !== 'returning' && !(mode === 'studio' && journey.studio?.data.selected) && !journey.door && !journey.inspecting && journey.chosen == null &&
        (balcony || mode === 'shoulder' || (room && room !== 'gallery'));
    if (!free || (balcony && (data.rushing || data.escaping))) {
        s.invite = null;
        return;
    }
    if (!s.invite && now > s.nextTip && now > (s.nextVisit || 0) && (!balcony || data.readyForTour)) {
        const delay = s.rooms?.size > 1 ? 5900 : balcony ? 11000 : 17500;
        const hint = ['mapHint', 'awardsHint'].find(id => !s.said.has(id));
        if (hint && now - s.arrived > delay && !document.hidden) {
            const index = balcony && !s.reduced.matches && data.surface !== 'cloud'
                ? data.clouds.findIndex(c => c.foot > data.halfSky * .19 && c.foot < data.halfSky * .84)
                : -1;
            s.invite = { hint, index, start: now };
        }
    }
    if (!s.invite) return;
    const { hint, start, index } = s.invite;
    if (index >= 0 && now - start < 1100) {
        if (now - start > 615) journey.steppingStone = index;
        const c = data.clouds[index];
        return { mode: 'stone', id: 'stone', anchor: {
            object: walker.object.parent, x: c.foot, y: c.top + .13, z: -3.26,
        }};
    }
    if (now - start > (index >= 0 ? 6550 : 5450)) {
        s.invite = null;
        return;
    }
    const rect = nav[hint].getBoundingClientRect();
    return { mode: hint, id: hint, span: 46,
        x: rect.left + rect.width * .5, y: rect.bottom + 11 };
}
