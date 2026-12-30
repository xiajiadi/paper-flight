import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import { useScene } from '../../context/SceneContext';
import { journey } from './crabJourney';
import { tourStop } from './crabTour';
import { talk } from './crabSpeech';
import { createPet, draw } from './CrabSprite';
import '../../styles/CrabGuide.css';

const { clamp, lerp, smoothstep } = MathUtils;

export function GuideOverlay({ target }) {
    return <div ref={target} className="crab-guide">
        <canvas width="52" height="42" hidden aria-hidden="true" />
        <div className="crab-speech" role="status" aria-live="polite" />
        <span className="crab-cargo" aria-hidden="true" hidden />
    </div>;
}

function destination(room, entered, z, now) {
    const fresh = a => a && now - a.updated < 280;
    if (!entered) return journey.departure ? null : 'outdoor';
    if (room) {
        if (journey.returning?.room === room) return 'returning';
        if (room === 'contact') return fresh(journey.pier) ? 'pier' : null;
        if (room === 'about') return fresh(journey.sky) ? 'sky' : null;
        if (room === 'studio') return fresh(journey.studio) ? 'studio' : null;
        if (room !== 'gallery') return null;
        return fresh(journey.card) ? 'card' : fresh(journey.walker) ? 'walker' : null;
    }
    const photo = fresh(journey.keepsake) ? journey.keepsake.data : null;
    const branch = fresh(journey.blossom) ? journey.blossom.data : null;
    if (journey.inspecting && photo?.open) return 'keepsake';
    if (journey.inspecting) return fresh(journey.picture) && journey.picture.data.opened ? 'picture' : null;
    const door = fresh(journey.handle) ? journey.handle : null;
    const studio = fresh(journey.studioHandle) ? journey.studioHandle : null;
    const desk = fresh(journey.desk) ? journey.desk : null;
    if (journey.door && journey.door !== 'gallery') return journey.door + (journey.pressed ? 'Enter' : 'Handle');
    if (journey.door === 'gallery') return journey.pressed ? 'enter' : 'handle';
    const picture = fresh(journey.picture) ? journey.picture.data : null;
    const maple = picture?.id === 'frame-4';
    if (picture?.hover && (!maple || picture.inView)) return 'frame';
    if (photo?.hover || photo?.open) return 'keepsake';
    if (branch?.hover && branch.distance < 10) return 'blossom';
    const contact = fresh(journey.contactHandle) && journey.contactHandle.data;
    if (contact?.hover) return 'contactHandle';
    if (fresh(journey.loop) && z > journey.loop.data.gate + 3) return 'loop';
    if (photo && photo.distance>3.25 && photo.distance < (journey.leftRoom==='about'?12:7.6)
        && !journey.aboutHandle?.data.hover) return 'keepsake';
    if (maple && picture.inView && picture.distance < 9.45) return 'frame';
    if (branch && branch.distance < 8.8 && branch.distance > 2.6) {
        if(contact && branch.age > 5.05) journey.visitedTree = journey.blossom.object;
        if(journey.visitedTree !== journey.blossom.object) return 'blossom';
        if(contact) return 'contactHandle';
    }
    for (const name of ['aboutHandle', 'contactHandle']) {
        const door = journey[name];
        if (fresh(door) && (door.data.hover || door.data.distance < 7.2)) return name;
    }
    if (desk?.data.hover) return 'desk';
    if (studio?.data.hover) return 'studioHandle';
    if (door?.data?.hover) return 'handle';
    if (desk && ((journey.leftRoom === 'studio' && desk.data.distance < 11.6) || desk.data.distance < 6.4)) return 'desk';
    if (studio && studio.data.distance < 8.3) return 'studioHandle';
    if (door && door.data.distance < (journey.viewed ? 15.6 : 10.6)) return 'handle';
    if (picture && !maple && z < picture.z + 9.45)
        return 'frame';
    if (fresh(journey.shoulder)) return 'shoulder';
    return null;
}

export function CrabDirector({ target, ready }) {
    const { currentRoom, hasEntered, isTeleporting } = useScene();
    const state = useMemo(() => ({
        pet: createPet(), point: new Vector3(), said: new Set(), nextTip: 0, mode: null,
        x: 0, y: 0, size: 48, since: 0, touch: window.matchMedia('(pointer: coarse)'), reduced: window.matchMedia('(prefers-reduced-motion: reduce)'),
    }), []);
    useEffect(() => () => {
        state.runUp?.cancel();
        state.pet.map.dispose();
        journey.onTour = false;
        journey.steppingStone = -1;
    }, [state]);

    useFrame(({ camera, size }) => {
        if (!target.current) return;
        const [canvas, bubble, cargo] = target.current.children;
        cargo.hidden = true;
        journey.lit = null;
        journey.studioPosition = null;
        const now = performance.now();
        const active = ready && !isTeleporting;
        let scene = active ? destination(currentRoom, hasEntered, camera.position.z, now) : null;
        const entry = journey.entry;
        const landing = entry && ({studio:'studio',about:'sky',contact:'pier'})[entry.room];
        if (entry) {
            if (!active || journey.returning || now-entry.start>6500) journey.entry=null;
            else if (currentRoom===entry.room && scene===landing && journey[landing].updated>entry.start) {
                state.mode=entry.room+'Enter';
                journey.entry=null;
            } else scene=entry.room+'Enter';
        }
        const stop = active && hasEntered && tourStop(state, scene, currentRoom, now);
        const mode = stop?.mode || scene;
        journey.onTour = !!stop;
        target.current.classList.toggle('on-tour', !!stop);
        target.current.classList.toggle('studio-focus', mode === 'studio' && journey.studio.data.selected);
        const anchor = stop?.anchor || journey.entry?.anchor || (stop ? null : journey[mode === 'frame' ? 'picture' : mode === 'enter' ? 'handle' : mode?.endsWith('Enter') ? mode.replace('Enter', 'Handle') : mode]);
        if (!mode || (!stop && !anchor?.object)) {
            state.runUp?.cancel();
            state.runUp = null;
            canvas.hidden = true;
            bubble.style.opacity = '0';
            state.mode = journey.mode = null;
            return;
        }
        const { width, height } = size;
        const { point, pet } = state;
        const { object, x, y, z, data } = anchor || {};
        let tx = stop?.x;
        let ty = stop?.y;
        if (object) {
            object.localToWorld(point.set(x, y, z));
            point.project(camera);
            tx = (point.x + 1) * width / 2;
            ty = (1 - point.y) * height / 2;
        }
        const id = stop?.id || (mode === 'card' || mode === 'studio' || mode === 'sky' ? data.id :
            mode === 'frame' || mode === 'picture' ? mode + data.id : mode);
        const entering = mode === 'enter' || mode.endsWith('Enter');
        if (state.mode !== id) {
            state.launch = state.mode?.endsWith('Enter') && ['sky','studio','pier'].includes(mode);
            state.fromX = clamp(state.x, 0, width);
            state.fromY = clamp(state.y, 0, height);
            state.fromSize = state.size;
            // Take the actual compositor position, even if committing the
            // room took longer than one frame on this machine.
            if (state.runUp) {
                const box=canvas.getBoundingClientRect();
                state.fromX=box.left+box.width/2;
                state.fromY=box.top+box.height/2;
                state.runUp.cancel();
                state.runUp=null;
            }
            state.since = now;
            if (mode === 'card' && state.speaking === 'walker') state.nextTip = Math.min(state.nextTip, now + 900);
            if (stop && !state.mode) {
                state.fromX = width * .85;
                state.fromY = height + 24;
            }
            state.duration = (stop && !state.mode) ? 620 : !state.mode || mode === 'outdoor' || entering
                ? 0 : mode === 'walker' && state.mode === 'enter' ? 540 : mode === 'picture' ? 570 : 670;
            if (state.launch) {
                state.duration = mode === 'sky' ? 890 : 760;
                state.launchAt = now;
                state.launchAge = 0;
            }
            if (stop && journey.mode === mode) state.duration = mode === 'map' ? 350 : 310;
            state.mode = id;
        }
        if (state.launch) {
            state.launchAge += Math.min(50, now-state.launchAt);
            state.launchAt = now;
        }
        const t = (state.launch ? state.launchAge : now-state.since) / 1000;
        const u = state.reduced.matches || !state.duration ? 1 : clamp(t*1000 / state.duration, 0, 1);
        const jump = state.launch ? smoothstep(u,.09,1) : u;
        const fly = state.launch ? jump : smoothstep(u,0,1);
        const arc = 4 * jump * (1 - jump);
        let span = stop?.span || clamp(height * .075, 42, 72);
        let angle = 0;
        const native = mode === 'outdoor' || mode === 'shoulder';
        const tracking = mode === 'picture' || mode === 'walker';
        if (tracking || native) {
            const world = object.getWorldScale(state.point);
            const sx = world.x * (object.geometry.parameters.width || 1);
            const dist = -object.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse).z;
            span = clamp(sx * height * camera.projectionMatrix.elements[5] / (2 * Math.max(.1, dist)), 22, 100);
            angle = -object.rotation.z;
        }
        if (mode === 'sky') {
            span = clamp(height * .063, 33, 61);
            ty -= span * (data.action === 'cling' ? -.16 : .21);
            angle = data.angle || 0;
        }
        if (mode === 'keepsake' || mode === 'blossom') {
            span = data.span;
            ty -= span*.21;
        }
        if(mode==='pier'){
            span=data.span;
            ty-=span*(.23-.34*data.dunk);
            angle=data.angle;
        }
        if (mode === 'studio') span = data.selected ? 53 : 43;
        if (mode === 'loop') {
            if (!data.running && state.mode === 'loop' && u === 1 && !state.reduced.matches)
                angle = .07 * Math.sin(t * 4);
            span = clamp(height * .40 / data.distance, 29, 57);
            ty -= span * .21;
        }
        if (mode === 'desk') span = clamp(height * .26 / Math.max(2.8, data.distance), 22, 54) * (1 - .33 * data.inside);
        if (mode === 'frame' || mode === 'handle' || mode.endsWith('Handle')) {
            span = clamp(height * .39 / Math.max(2.9, data.distance), 32, 76);
            ty -= span * .21;
        }
        if (entering) {
            const elapsed = (now - journey.pressed) / 1000;
            const release = smoothstep(elapsed, .16, .88);
            tx = lerp(state.fromX, width * .5, release);
            ty = lerp(state.fromY + 9 * Math.sin(Math.PI * clamp(elapsed / .27, 0, 1)), height * .79, release)
                - .145 * height * Math.sin(release * Math.PI);
            ty += .135 * height * smoothstep(elapsed, .95, 2.4);
            tx += .035 * width * smoothstep(elapsed,1.2,2.35);
            // The last two steps run on the compositor through the scene swap.
            if (entry?.approaching && !state.runUp && !state.reduced.matches) {
                const side = entry.room==='about' ? -1 : 1;
                state.runUp=canvas.animate([
                    {translate:'0px 0px'},
                    {translate:side*9+'px -5px'},
                    {translate:side*18+'px 0px'},
                    {translate:side*26+'px -4px'},
                    {translate:side*31+'px 3px'},
                    {translate:side*33+'px 1px'},
                ],{duration:570,fill:'forwards',easing:'ease-out'});
            }
            span *= 1 - .32 * Math.sin(release * Math.PI);
        }
        if (mode === 'returning') {
            // Until we have cleared the threshold the handle is behind the lens.
            const u = smoothstep((now - anchor.start) / 1000, 1.04, 1.69);
            tx = u ? lerp(width * .5, clamp(tx, 24, width - 24), u) : width * .5;
            ty = u ? lerp(height * .75, clamp(ty, 20, height - 22) - 10, u) : height * .75;
            ty -= 48 * Math.sin(Math.PI * u);
            span = lerp(54, 39, u);
        }
        if (mode === 'card') {
            tx = clamp(tx, 40, width - 40);
            ty -= .20 * span;
            if (!state.reduced.matches && data.open) tx += Math.sin(t * 1.7) * Math.min(18, width * .024);
        }
        const hanging = mode.endsWith('Hint');
        if (stop && !state.reduced.matches && u === 1) {
            const sinceLanding = t - state.duration / 1000;
            const bounce = Math.sin(sinceLanding * 16) * Math.exp(-sinceLanding * 6);
            ty += bounce * 6;
            if (hanging) tx += 3.3 * Math.sin(sinceLanding * 5) * Math.exp(-sinceLanding * .6);
        }
        const moving = u < 1 || (mode === 'loop' && data.running) || entering || (mode === 'returning' && t < 1.64);
        const celebrate = ((mode === 'handle' || mode.endsWith('Handle')) && data.hover) || stop?.done;
        if (celebrate && !state.happy) state.heart = now;
        state.happy = celebrate;
        const cheer = celebrate && now - state.heart < 1500;
        if (cheer && !state.reduced.matches) ty -= Math.abs(Math.sin((now - state.heart) * .0063)) * 11;
        state.x = lerp(state.fromX, tx, fly);
        state.y = lerp(state.fromY, ty, fly) - (mode === 'walker' && state.duration === 540 ? 0 : arc) * Math.min(.18 * height, state.fromY * .55, ty * .52, 110);
        state.size = lerp(state.fromSize, span, fly) + (mode === 'walker' && state.duration === 540 ? 0 : arc * 12);
        if (state.launch && !state.reduced.matches) {
            const load = Math.sin(Math.PI * clamp(u/.14,0,1));
            const landing = Math.max(0, t - state.duration/1000);
            state.y += load*4 + Math.sin(landing*19)*Math.exp(-landing*8)*6;
            state.x += Math.min(width*.038,34)*arc;
            state.size -= load*2;
        }
        if (mode === 'sky') {
            const spot = journey.skyPosition ??= {};
            spot.x = state.x / width;
            spot.y = 1 - state.y / height;
        }
        if (mode === 'studio' && !data.selected) {
            journey.studioPosition = point.set(state.x * 2 / width - 1, 1 - 2 * state.y / height, 0);
        }
        if (mode === 'studio' && u > .86 && data.mark != null) journey.lit = data.mark;
        const visible = state.x > -state.size / 2 && state.x < width + state.size / 2 &&
            state.y > -state.size / 2 && state.y < height + state.size / 2;
        journey.mode = mode === 'shoulder' && u < 1 ? 'flight' : mode;
        canvas.hidden = !visible || (native && u === 1);
        if (!canvas.hidden) {
            const ctx = canvas.getContext('2d');
            let source;
            if (tracking && !moving) source = object.material.map.image;
            else {
                pet.age = t;
                pet.gait = t * (moving ? 7 : 3);
                pet.facing = moving ? (tx > state.fromX ? 1 : -1) : mode === 'frame' || hanging ? -1 : 1;
                pet.time = state.reduced.matches ? 0 : cheer ? (now - state.heart) / 1000 : t % 5.3;
                pet.action = state.reduced.matches ? 'look' : moving ? 'dash' : (cheer || pet.time < 1.45) ? 'wave' : 'look';
                if (mode === 'keepsake' && !moving && !state.reduced.matches) {
                    pet.action = data.action;
                    pet.facing = -1;
                    pet.time = Math.max(0,t-2.2)%5.5;
                }
                if (mode === 'blossom' && !moving && !state.reduced.matches) {
                    pet.action = data.peek>.2 ? 'wave' : 'look';
                    pet.time = Math.max(0,data.age-2.6);
                }
                if (mode === 'sky' && data.action && !moving && !state.reduced.matches) {
                    pet.action = data.action;
                    pet.gait = t * (data.action === 'dash' ? 10 : 4);
                    pet.facing = data.facing;
                }
                if (mode==='pier' && !moving && !state.reduced.matches) {
                    pet.action=data.action;
                    pet.time=data.beat%2.9;
                    pet.facing=data.facing;
                }
                if (mode === 'studio' && data.walking && !moving && !state.reduced.matches) pet.action = 'walk';
                if (mode === 'studio' && (data.lifting || data.cargo != null) && !moving && !state.reduced.matches) pet.action = 'hang';
                if (hanging && !moving && !state.reduced.matches) pet.action = 'hang';
                pet.blinkAt = Math.floor(t / 3.45) * 3.45 + 3.31;
                draw(pet);
                source = pet.map.image;
                angle = state.reduced.matches ? 0 : (mode === 'sky' || mode==='pier') && !moving ? angle : moving ? .32 * arc * pet.facing : hanging ? .14 * Math.sin(t * 5) * Math.exp(-.43 * t) : .03 * Math.sin(t * 3);
            }
            ctx.clearRect(0, 0, 52, 42);
            ctx.drawImage(source, 0, 0);
            if(mode==='pier' && data.dunk && !state.reduced.matches){
                const edge=33-23*data.dunk;
                ctx.clearRect(0,edge,52,42);
                ctx.fillStyle='#88c7d6';
                ctx.fillRect(6,edge,38,1.5);
                ctx.fillStyle='#f8ffff';
                ctx.fillRect(16,edge+2,16,1);
                for(let i=0;i<8;i++){
                    const a=(data.impact*1.84+i*.27)%1;
                    const x=26+(i%2?1:-1)*(14+10*a);
                    const y=edge-(i<4?12:23)*4*a*(1-a);
                    ctx.fillStyle=i%3?'#69b6ce':'#fff';
                    ctx.fillRect(x,y,2,3);
                }
            }
            if(mode==='blossom' && !moving && !state.reduced.matches) {
                // Occlude feet first, then eyes, behind the flowering branch.
                const edge=42-42*data.hide-15*data.peek;
                ctx.clearRect(0,edge,52,43);
            }
            canvas.style.transform = 'translate3d(' + (state.x - 26) + 'px,' + (state.y - 21) + 'px,0) rotate(' + angle + 'rad) scale(' + state.size / 52 + ')';
        }
        if (mode === 'studio' && data.cargo != null && !state.reduced.matches && visible) {
            cargo.hidden = false;
            cargo.style.backgroundImage = 'url(/textures/studio/carry-' + data.cargo + '.svg)';
            cargo.style.transform = 'translate3d(' + (state.x + 7) + 'px,' + (state.y - 29) + 'px,0) rotate(14deg)';
        }
        talk(state, bubble, mode, now, width, height, visible && u === 1 && state.x > 10 && state.x < width - 10, stop);
    });
    return null;
}
