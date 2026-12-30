import { guidePoint, journey } from '../../crabJourney';
import { useEffect, useMemo, useRef } from 'react';
import { useLoader, useFrame } from '@react-three/fiber';
import { MathUtils, Vector3, TextureLoader } from 'three';
import { createPet, draw } from '../../CrabSprite';
import { createWash, injectWash, spring } from '../../inkWash';

const { clamp, smoothstep, lerp } = MathUtils;
const noHit = () => null;
const body = () => ({ x: 0, v: 0 });
// One unevenly spaced bank moving through the viewport. Units of x are
// half the sky width. Recycle only beyond both the cloud and jumping range.
const sky = [
    // texture, initial x, altitude, width, aspect, crown offset
    ['5606fcc0-3252-447d-a58a-7bcbac73229a', -.68, 2.94, 2.12, 2.55, -.08],
    ['9b2ca72f-7bd0-473b-ba6e-dd9e0eb79d35', .13, 3.50, 1.27, 2.42, .08],
    ['2cc88dd1-483c-466d-b07e-f8308c61ccbe', .83, 3.04, 2.54, 4.04, -.11],
    ['1131c3eb-dfae-423f-924b-ff39d8ccd6dc', 1.85, 3.28, 1.66, 2.55, .03],
    ['254b8ec8-d6f7-4275-956f-7bab65b2ce2d', 2.38, 2.81, 1.75, 2.5, -.02],
    ['f6e358bc-d27c-41dd-95f4-6787a835c41e', 2.94, 3.43, 1.39, 2.36, -.01],
];
export const cloudArt = sky.map(([id]) => '/textures/clouds/' + id + '.webp');

function drift(meshes, life, dt, halfSky) {
    life.breeze = (life.breeze || 0) + dt;
    // The entire bank shares two slow wind cycles, varied by at most 16%.
    const speed = .038 + .0042 * Math.sin(life.breeze * .51) + .0019 * Math.sin(life.breeze * .83 + .4);
    life.wind += dt * speed;
    for (let i = 0; i < sky.length; i++) {
        const [, origin, altitude, size, ratio, crown] = sky[i];
        const x = MathUtils.euclideanModulo(origin + life.wind + 1.48, 4.18) - 1.48;
        const c = life.clouds[i];
        const w = Math.min(size, halfSky * .42);
        const mesh = meshes[i];
        mesh.position.set(x * halfSky, altitude + .045 * Math.sin(life.wind * 12 + i) - c.x, -3.26);
        mesh.scale.set(w * (1 + c.x * .22), w / ratio * (1 - c.x * .67), 1);
        c.foot = mesh.position.x + crown * mesh.scale.x;
        c.top = mesh.position.y + mesh.scale.y * .47 - .048;
    }
}

// Predict where the crown will be when the feet land. Rule out clouds
// drifting out of view before takeoff for the return trip.
function reachable(life, x, y, direction, ride) {
    const w = life.halfSky;
    let best = -1;
    let distance = Math.min(2.65, w * .45);
    life.clouds.forEach((c, i) => {
        const dx = c.foot + w * .038 - x;
        const cost = Math.hypot(dx, Math.max(0, c.top - y - 1.35) * .9);
        if (cost > distance || dx * direction < -.48 || c.top - y > 2.55 ||
            c.foot < -.92 * w || c.foot + w * .043 * ride > .93 * w) return;
        best = i;
        distance = cost;
    });
    return best;
}

export function createLife() {
    return {
        wash: createWash(), sag: body(), paper: body(), clouds: sky.map(body), wind: 0,
        impulse: 0, bearing: 0, paperIndex: -1, direction: 1,
        reduced: window.matchMedia('(prefers-reduced-motion: reduce)'),
    };
}

// The clothespins and tube sample the same moving deflection.
export function dip(life, x) {
    return life.sag.x * Math.exp(-Math.abs(x - life.bearing) * .78);
}

export function tint(shader, life, kind) {
    injectWash(shader, life.wash);
    const colour = {
        sky: `float luma = dot(diffuseColor.rgb, vec3(.299,.587,.114));
            float line = clamp(max(0., fwidth(luma) - .026) * .98, 0., .28);
            vec3 graphite = vec3(clamp(.42 + luma * .67 - line, .17, .98));
            diffuseColor.rgb = mix(graphite, diffuseColor.rgb, pigment.x);`,
        cloud: 'diffuseColor.rgb *= mix(vec3(1.),vec3(.59, .83, 1.),pigment.x);',
        rope: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.29,.10),pigment.x);',
        railing: 'diffuseColor.rgb *= mix(vec3(1.),vec3(.57,.78,.76),pigment.x);',
    }[kind];
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 pigment = wetInk(gl_FragCoord.xy / uWashResolution);
        ${colour}
        diffuseColor.rgb += vec3(.12,.10,.06) * pigment.y;
    `);
}

export function GallerySky({ life, onBeforeCompile }) {
    const map = useLoader(TextureLoader, '/textures/gallery/changsha.webp');
    const compile = useMemo(() => shader => {
        onBeforeCompile(shader);
        tint(shader, life, 'sky');
    }, [life, onBeforeCompile]);
    return <mesh position={[0, 3.85, -15]} raycast={noHit}>
        <planeGeometry args={[40, 16.6]} />
        <meshBasicMaterial map={map} onBeforeCompile={compile} customProgramCacheKey={() => 'campus-sky'}
            toneMapped={false} />
    </mesh>;
}

function createWalker() {
    return {
        ...createPet(), spot: new Vector3(), screen: new Vector3(), nextMark: 0,
        rush: 0, cooldown: 0, lastSurface: '', lap: 0, previous: new Vector3(),
    };
}

// Accumulate rapid wheel ticks and touch drags. Only a moving support can
// throw the crab; a landing on the rail/cloud gives it a chance to recover.
function chase(p, life, dt, busy) {
    const impulse = life.impulse;
    life.impulse = 0;
    p.rush = p.rush * Math.exp(-6 * dt) + impulse;
    if (!dt || busy || p.age < p.cooldown || (p.age < 2.6 && !p.escape)) return;
    if (p.escape) {
        if (p.escape.age < .38 && Math.abs(p.rush) > 1.65) p.escape.fling = true;
        return;
    }
    if (!['rope', 'paper'].includes(p.lastSurface)) return;
    if (Math.abs(p.rush) < .62) {
        p.running = Math.abs(p.rush) > .09 ? (p.running || 0) + dt : 0;
        if (p.running >= .65 && p.running - dt < .65) {
            p.reaction = { kind: 'sprint', at: performance.now() };
        }
        return;
    }
    p.running = 0;
    p.reaction = null;
    const direction = -Math.sign(p.rush);
    const cloud = reachable(life, p.previous.x + direction * .43, p.previous.y, direction, 2.1);
    p.escape = {
        age: 0, start: p.previous.clone(), direction, cloud,
        fling: Math.abs(p.rush) > 1.65,
    };
}

function escapePose(p, width, life, dt) {
    const a = p.escape;
    a.age += dt;
    const t = a.age;
    const scramble = clamp(t / .34, 0, 1);
    const leap = clamp((t - .34) / .88, 0, 1);
    const returnToRope = smoothstep(t, 2.05, 2.82);
    const platform = life.clouds[a.cloud];
    const home = p.spot;
    let x = a.start.x + a.direction * scramble * .43;
    let y = a.start.y + .03 * Math.sin(scramble * Math.PI * 6);
    let z = a.start.z;
    if (a.fling) {
        // Momentum takes it just past the edge. It catches the rail and
        // scrambles back into view before leaping up to the clothesline.
        const edge = a.direction * width * 1.42;
        x = lerp(x, edge, 1 - (1 - leap) ** 2);
        x = lerp(x, a.direction * width * .29, smoothstep(t, 1.04, 1.91));
        y = lerp(y, -.35, leap * leap) + .75 * Math.sin(Math.PI * leap);
        z = lerp(z, .11, leap);
        p.roll = a.direction * Math.PI * 2 * leap;
    } else if (!platform) {
        // Missed the cloud. Slide down the paper and catch the railing.
        const fall = clamp((t - .34) / .69, 0, 1);
        const bounce = clamp((t - 1.03) / .36, 0, 1);
        x = lerp(x, clamp(x + a.direction * .76, -.64 * width, .64 * width), fall);
        y = lerp(y, -.35, fall * fall) + .13 * Math.sin(bounce * Math.PI);
        z = lerp(z, .11, fall);
        p.roll = a.direction * (.72 * Math.sin(Math.PI * fall) - .25 * Math.sin(Math.PI * bounce));
    } else {
        x = lerp(x, platform.foot, leap);
        y = lerp(y, platform.top, leap)
            + 3.7 * leap * (1 - leap);
        z = lerp(z, -3.26, leap);
        p.roll = a.direction * .37 * Math.sin(Math.PI * leap);
    }
    if (!a.reported && t > (a.fling ? 1.82 : 1.32)) {
        a.reported = true;
        p.reaction = { kind: a.fling ? 'flung' : platform ? 'saved' : 'slip', at: performance.now() };
    }
    const r = returnToRope;
    home.set(lerp(x, home.x, r), lerp(y, home.y, r) + 3.4 * r * (1 - r), lerp(z, home.z, r));
    if (r === 1) {
        p.escape = null;
        p.justLanded = true;
        p.cooldown = p.age + 1.2;
        p.rush = 0;
        p.roll = 0;
    }
    return t < .34 ? 'dash' : (leap < 1 ? 'cling' : t > 2.05 ? 'hop' : a.fling ? 'dash' : 'look');
}

export function GalleryWalker({ life, curve, rope, scroll, busy, gap, count, enabled }) {
    const crab = useRef();
    const clouds = useRef([]);
    const art = useLoader(TextureLoader, cloudArt);
    const p = useMemo(createWalker, []);
    const resting = useMemo(() => rope.attributes.position.array.slice(), [rope]);
    const compileCloud = useMemo(() => shader => tint(shader, life, 'cloud'), [life]);
    useEffect(() => () => { p.map.dispose(); life.wash.texture.dispose(); }, [life, p]);

    useFrame(({ camera, gl }, delta) => {
        gl.getDrawingBufferSize(life.wash.resolution);
        const dt = life.reduced.matches ? 0 : Math.min(delta, .07);
        life.halfSky = camera.aspect * 4.19;
        drift(clouds.current, life, dt, life.halfSky);
        if (!enabled) return;
        const away = journey.onTour;
        const paused = busy || away;
        p.age += dt;
        const width = clamp(camera.aspect * 3.2, 1.05, 5.6);
        const reach = width * .72;
        chase(p, life, dt, paused);
        const climb = !life.reduced.matches && p.age < 2.6;
        if (p.escape) {
            // Return to the end of the line nearest the landing, then resume walking.
            life.direction = p.escape.fling ? -p.escape.direction :
                (p.escape.cloud < 0 ? -Math.sign(p.escape.start.x || 1) : life.clouds[p.escape.cloud].foot > 0 ? -1 : 1);
            p.time = 1.9;
        }
        const t = p.time;
        const side = life.direction;
        const near = Math.round(scroll.current / gap);
        let surface = 'rope';
        let cloud = -1;
        let jump = 0;
        let travel = 0;
        let relative = 0;
        let descent = 0;
        let rail = 0;
        let action = 'walk';
        let x = -side * reach;
        // Each leg lands on a physical support. While riding a sheet, keep
        // its identity even when the visitor scrolls the clothesline.
        // Do not switch target halfway between adjacent clips on a slow scroll.
        const nearest = near * gap - scroll.current;
        if (p.clip === undefined) p.clip = nearest;
        p.clip = MathUtils.damp(p.clip, nearest, 10, dt);
        const clip = p.clip;
        if (t < 4) {
            x = lerp(x, clip, smoothstep(t, 0, 4));
        } else if (t < 10.3 && !busy) {
            surface = 'paper';
            if (p.lastSurface !== 'paper') {
                if (Math.abs(p.clip - nearest) > .15) p.recover = .45;
                p.sheet = near;
                life.paper.v += side * .58;
            }
            x = p.sheet * gap - scroll.current;
            if (Math.abs(x) > width + .65) {
                p.sheet = near;
                x = clip;
                p.recover = .55;
            }
            relative = side * (.53 * Math.sin((t - 4) * Math.PI / 3.15));
            descent = 1.88 * smoothstep(t, 4, 6.65) * (1 - smoothstep(t, 7.6, 10.3));
            if (t > 6.6 && t < 7.6) action = 'look';
        } else if (t < 13.7) {
            x = lerp(clip, side * reach, smoothstep(t, 10.3, 13.7));
        } else if (t < 20.8) {
            x = side * reach;
            if (p.cloudLap !== p.lap) {
                p.cloudLap = p.lap;
                p.ride = reachable(life, x, 2, 0, 7.2);
            }
            cloud = p.ride;
            surface = cloud < 0 ? 'rope' : 'cloud';
            travel = smoothstep(t, 13.7, 14.65) * (1 - smoothstep(t, 19.8, 20.8));
            const air = t < 15 ? clamp((t - 13.7) / .95, 0, 1) : clamp((t - 19.8), 0, 1);
            jump = 4 * air * (1 - air) * .55;
            if (cloud < 0) {
                jump = 0;
                action = 'look';
                // No passing cloud this time. Pace along the rope instead.
                x -= side * Math.min(.68, reach * .4) * Math.sin(Math.PI * travel);
            }
            if (jump > .001) action = 'hop';
            else if (t > 16 && t < 17.45) action = 'wave';
            else if (t > 17.45 && t < 19.65) action = 'snack';
        }
        // On alternate trips leave the cloud for the balcony rail, and land
        // on the line again at the far end. The rail sits in front of the sheets.
        if (p.lap % 2 === 0 && t >= 20.8) {
            surface = 'rail';
            rail = smoothstep(t, 20.8, 21.65) * (1 - smoothstep(t, 26.55, 27.65));
            jump = 4 * rail * (1 - rail) * .88;
            x = side * reach * (1 - 2 * smoothstep(t, 21.65, 26.55));
        }
        const landing = p.escape && !p.escape.fling && p.escape.age >= 1.2 && p.escape.age < 2.05;
        const support = away ? journey.steppingStone : landing ? p.escape.cloud : cloud;
        const touching = support >= 0 && (away || (!busy && (landing || (t >= 14.65 && t < 19.8))));
        for (let i = 0; i < life.clouds.length; i++) {
            const c = life.clouds[i];
            if (touching && support === i && !p.wasOnCloud) c.v += 1.65;
            spring(c, touching && i === support ? .22 : 0, dt, 65, 6.3);
        }
        p.wasOnCloud = touching;
        if ((p.lastSurface === 'cloud' || p.lastSurface === 'rail') && surface === 'rope') life.sag.v += 1.8;
        const param = clamp((x + 16) / 32, 0, 1);
        curve.getPointAt(param, p.spot);
        life.bearing = p.spot.x;
        const scrambling = p.escape && p.escape.age < .34;
        if (scrambling) life.bearing = p.escape.start.x + p.escape.direction * p.escape.age * 1.26;
        const airborne = paused || (climb && p.age < 2.45) || (p.escape && !scrambling);
        if (p.justLanded) { life.sag.v += 1.12; p.justLanded = false; }
        const load = airborne || cloud >= 0 || surface === 'rail' ? 0 : surface === 'paper' ? .19 : .27 * (climb ? smoothstep(p.age, 2.45, 2.6) : 1);
        spring(life.sag, load, dt, 84, 9.6);
        const attr = rope.attributes.position;
        for (let i = 0; i < attr.count; i++) {
            attr.setY(i, resting[i * 3 + 1] - dip(life, resting[i * 3]));
        }
        attr.needsUpdate = true;
        p.spot.y -= dip(life, life.bearing);
        if (surface === 'paper') life.paperIndex = ((p.sheet % count) + count) % count;
        spring(life.paper, relative * .19, dt, 24, 2.45);
        if (surface === 'paper') {
            const s = 1 - Math.abs(x) / 50;
            const angle = life.paper.x;
            p.spot.x += s * (relative * Math.cos(angle) + Math.sin(angle) * descent);
            p.spot.y += s * (relative * Math.sin(angle) - Math.cos(angle) * descent);
        }
        if (cloud !== -1) {
            const c = life.clouds[cloud];
            const stride = smoothstep(t, 14.65, 16) - smoothstep(t, 17.7, 19.8);
            const scale = clouds.current[cloud].scale;
            p.spot.x = lerp(p.spot.x, c.foot + scale.x * .061 * stride, travel);
            p.spot.y = lerp(p.spot.y, c.top - scale.y * .055 * stride * stride, travel) + jump;
            p.spot.z = lerp(p.spot.z, -3.26, travel);
        }
        if (surface === 'rail') {
            p.spot.y = lerp(p.spot.y, -.35, rail) + jump;
            p.spot.z = lerp(p.spot.z, .11, rail);
            if (jump > .01) action = 'hop';
        }
        if (p.lastSurface === 'paper' && busy) p.recover = .5;
        if (p.recover > 0) {
            p.recover -= dt;
            p.spot.lerp(p.previous, Math.exp(-9 * dt));
        }
        if (climb) {
            // One continuous path through the rail. Overlap the reach and lift
            // so neither the velocity nor perspective freezes at the hand-off.
            const u = clamp(p.age / 2.6, 0, 1);
            const run = smoothstep(u, 0, .54);
            const rise = smoothstep(u, .29, 1);
            const depth = smoothstep(u, .19, 1);
            const stride = Math.sin(p.age * 25) * Math.sin(Math.PI * u);
            p.spot.x *= .32 * run + .68 * rise;
            p.spot.x += .021 * stride;
            const feet = lerp(-1.22, -.35, run) + .10 * Math.sin(run * Math.PI);
            p.spot.y = lerp(feet, p.spot.y, rise);
            p.spot.z = lerp(.25, p.spot.z, depth);
            action = 'dash';
        } else if (p.escape) {
            action = escapePose(p, width, life, dt);
        } else if (Math.abs(p.rush) > .05 && (surface === 'rope' || surface === 'paper')) {
            action = 'dash';
        }
        const change = p.spot.distanceTo(p.previous);
        if (Math.abs(p.spot.x - p.previous.x) > .001) p.facing = Math.sign(p.spot.x - p.previous.x);
        p.gait += Math.min(.16, change) * 3.1;
        if (action === 'dash') p.gait += dt * (5 + Math.min(4, Math.abs(p.rush) * 3));
        p.previous.copy(p.spot);
        p.lastSurface = surface;
        p.action = action;
        if (p.age > p.blinkAt + .12) p.blinkAt = p.age + MathUtils.randFloat(2.4, 4.2);
        const frame = Math.floor(p.age * 22);
        if (p.frame !== frame) {
            draw({ ...p, time: t - (action === 'wave' ? 16 : 17.45) });
            p.frame = frame;
        }
        const sprite = crab.current;
        sprite.position.copy(p.spot);
        sprite.position.y += .111 + (action === 'walk' ? .012 * Math.abs(Math.sin(p.gait * Math.PI * 2)) : 0);
        sprite.position.z += .19;
        sprite.rotation.z = p.escape ? p.roll : surface === 'paper' ? life.paper.x : .03 * Math.sin(p.age * 3) - jump * side * .32;
        guidePoint('walker', sprite, 0, 0, 0, {
            clouds: life.clouds, halfSky: life.halfSky,
            reaction: p.reaction, surface, escaping: !!p.escape, rushing: Math.abs(p.rush) > .08,
            readyForTour: !paused && !climb && !p.escape && (surface === 'rope' || touching),
        });
        if (!paused && p.age >= p.nextMark) {
            sprite.getWorldPosition(p.screen).project(camera);
            life.wash.dab(p.screen.x * .5 + .5, p.screen.y * .5 + .5, p.age, surface === 'rail' ? .24 : .18, 4.3);
            p.nextMark = p.age + .085;
        }
        life.wash.paint(p.age, camera.aspect);
        if (!climb && !p.escape && (!paused || cloud >= 0)) p.time += dt;
        const railTrip = p.lap % 2 === 0;
        const duration = railTrip ? 27.65 : 20.8;
        if (p.time >= duration) {
            p.time -= duration;
            if (!railTrip) life.direction *= -1;
            p.lap++;
        }
    }, -1);

    return <>
        {art.map((map, i) => <mesh ref={m => { clouds.current[i] = m; }} key={i} position={[sky[i][1] * 7, sky[i][2], -3.26]} raycast={noHit}>
            <planeGeometry />
            <meshBasicMaterial map={map} transparent alphaTest={.05} depthWrite={false} color="#ededed"
                onBeforeCompile={compileCloud} customProgramCacheKey={() => 'cloud-ink'} />
        </mesh>)}
        <mesh ref={crab} visible={false} raycast={noHit} renderOrder={2}>
            <planeGeometry args={[.55, .55 * 42 / 52]} />
            <meshBasicMaterial map={p.map} transparent depthWrite={false} toneMapped={false} />
        </mesh>
    </>;
}
