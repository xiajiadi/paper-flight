import { useMemo, useRef, useEffect } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { MathUtils, Vector3, TextureLoader } from 'three';
import { guidePoint, journey } from '../../crabJourney';

import { assets, screenTexture } from './screenTexture';
const aperture = {
    monitor: [.902, .765, 0, .04],
    tv: [.631, .65, -.087, .058],
    phone: [.895, .803, 0, 0],
};

export function Screen({ item, hover, selected, paint }) {
    const sources = useLoader(TextureLoader, assets);
    const map = useMemo(() => screenTexture(item, sources), [item, sources]);
    useEffect(() => () => map.dispose(), [map]);
    const wash = useMemo(() => ({ value: 0 }), []);
    const clock = useMemo(() => ({ value: 0 }), []);
    const [w, h, x, y] = aperture[item.device];
    const compile = useMemo(() => shader => {
        paint(shader);
        shader.uniforms.uWash = wash;
        shader.uniforms.uClock = clock;
        shader.fragmentShader = 'uniform float uClock; uniform float uWash;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
            vec2 p = vMapUv;
            vec2 q = abs(2. * p - 1.);
            ${item.device === 'tv' ? 'if (pow(q.x, 8.) + pow(q.y, 8.) > .995) discard;' : ''}
            vec3 ink = texture2D(map, p).rgb;
            ${['YouTube','哔哩哔哩'].includes(item.platformConfig.label) ? `
            if (p.y>.315 && p.y<.334 && p.x>.045 && p.x<.045+mod(uClock*.024+.29,.88))
                ink=vec3(.98,.084,.045);
            ` : item.id==='tool-2' ? `
            if(p.x>.063 && p.x<.083 && p.y>.155 && p.y<.242 && sin(uClock*5.)<0.) ink=vec3(.014,.015,.024);
            ` : ''}
            float gray = dot(ink, vec3(.299,.587,.114));
            vec3 pencil = vec3(clamp(.22 + .79*gray - .72*fwidth(gray), .04, .96));
            float radius = distance(p,vec2(.45,.88)) + .09 * paintNoise(p * 14.) + .04 * paintNoise(p*60.);
            float reveal = smoothstep(radius, radius+.21, 1.48*uWash);
            diffuseColor.rgb = mix(pencil, ink, reveal);
        `);
    }, [item, wash, clock, paint]);
    useFrame((_, dt) => {
        clock.value = selected ? clock.value + dt : 0;
        wash.value = MathUtils.damp(wash.value, selected || hover.current ? 1 : 0, selected ? 2.3 : 3.7, dt);
    });
    return <mesh position={[item.width * x, item.height * y, item.depth / 2 + .003]}>
        <planeGeometry args={[item.width * w, item.height * h]} />
        <meshBasicMaterial map={map} onBeforeCompile={compile} customProgramCacheKey={() => 'interface-' + item.device + (item.id==='tool-2'?'terminal':'')}
            toneMapped={false} />
    </mesh>;
}

// Normalized coordinates inside the glass, measured from the top left.
const ledges = {
    'tool-0': [[.78,.22],[.84,.48],[.75,.77]],
    'tool-1': [[.42,.46],[.69,.69],[.88,.78]],
    'tool-2': [[.35,.32],[.55,.59],[.26,.74]],
    'app-0': [[.37,.25],[.49,.48],[.38,.78]],
    'app-1': [[.63,.29],[.42,.61],[.83,.78]],
    'app-2': [[.41,.45],[.78,.45],[.69,.78]],
    'app-3': [[.33,.24],[.65,.24],[.54,.84]],
    video: [[.16,.67],[.42,.67],[.81,.67]],
    reel: [[.87,.53],[.87,.69],[.54,.91]],
    feed: [[.32,.22],[.77,.22],[.61,.77]],
    X: [[.24,.18],[.68,.37],[.48,.75]],
    Facebook: [[.15,.16],[.52,.37],[.78,.81]],
    QQ: [[.32,.34],[.67,.54],[.48,.82]],
    微信: [[.58,.12],[.29,.63],[.77,.74]],
    repo: [[.51,.36],[.81,.33],[.69,.84]],
};
export function StudioGuide({ monitors, refs, selected, motion }) {
    const route = useRef({ until: 0, turn: 0 });
    const point = useMemo(() => new Vector3(), []);
    useFrame(({ camera, clock }) => {
        const s = route.current;
        const time = clock.elapsedTime;
        if (selected) {
            const mesh = refs.current[selected.index];
            if (!mesh) return;
            if (s.pick !== selected) { s.pick = selected; s.start = time; }
            const age = time - s.start;
            const layout = selected.preview ? 'app-3' : selected.repo ? 'repo' : ['抖音','TikTok'].includes(selected.platformConfig.label)
                ? 'reel' : ['哔哩哔哩','YouTube'].includes(selected.platformConfig.label) ? 'video' : 'feed';
            const path = ledges[selected.id] || ledges[selected.platformConfig.label] || ledges[layout];
            const step = Math.max(0, age - .82) / 2.25, i = Math.floor(step) % path.length;
            const phase = Math.min(1, (step % 1) * 2.4);
            const from = step < 1 ? [.25,-.15] : path[(i+path.length-1)%path.length];
            const [w,h,x,y] = aperture[selected.device];
            const u = MathUtils.smoothstep(phase,0,1);
            const hop = (step < 1 || layout !== 'video') ? .16 * Math.sin(phase*Math.PI) : 0;
            const settle = Math.max(0, step % 1 - 1/2.4);
            const bounce = .035 * Math.sin(settle*37) * Math.exp(-settle*10);
            const px = MathUtils.lerp(from[0],path[i][0],u);
            const py = MathUtils.lerp(from[1],path[i][1],u) - hop + bounce;
            guidePoint('studio',mesh,selected.width*(x+(px-.5)*w),
                selected.height*(y+(.5-py)*h+.041),selected.depth/2+.01,
                {id:'view-'+selected.index, tip:selected.tip, selected:true, walking: phase<1,
                 cargo: age < 1.67 ? ({'tool-0':15,'tool-1':7,'tool-2':0})[selected.id] : null});
            s.until = 0;
            return;
        }
        s.pick = null;
        if (journey.onTour) { s.until = 0; return; }
        if (motion.request) s.until = 0;
        if (s.target) {
            point.set(s.dx, s.dy, s.dz);
            s.target.localToWorld(point).project(camera);
            if (Math.abs(point.x) > .88 || Math.abs(point.y) > .79 || point.z > 1) s.until = 0;
        }
        if (time >= s.until) {
            const symbols = s.turn % 2 === 1 || !!motion.request;
            const choices = [];
            const propose = (target, dx, dy, dz, id, line, bonus) => {
                if (!target || (id === s.id && !motion.request)) return;
                target.localToWorld(point.set(dx, dy, dz)).project(camera);
                if (Math.abs(point.x) > .83 || Math.abs(point.y) > .68 || point.z > 1) return;
                const score = bonus - Math.abs(point.y) - Math.abs(point.x) * .45 + Math.random() * .22;
                choices.push({ target, dx, dy, dz, id, line, score });
            };
            if (symbols) motion.marks?.forEach((mesh, i) => {
                if (mesh?.userData.mark == null) return;
                mesh.getWorldPosition(point).project(camera);
                if (Math.abs(point.x) > .31 || mesh === motion.request)
                    propose(mesh, 0, .59, .02, 'mark-' + i, mesh.userData.line, mesh === motion.request ? 9 : 3);
            });
            monitors.forEach(item => {
                const score = Math.cos(item.rot + motion.angle);
                if (score > .15) propose(refs.current[item.index], 0, item.height / 2 + .10,
                    item.depth / 2, 'screen-' + item.index, null, score);
            });
            choices.sort((a, b) => b.score - a.score);
            motion.request = null;
            if (!choices.length) return;
            Object.assign(s, choices[0]);
            s.turn++;
            s.start = time;
            s.until = time + 4.8 + Math.random() * 2;
        }
        const walk = Math.sin((time - s.start) * 1.35);
        // First step on the mark, then scuttle round its edge to hold it up.
        const mark = s.target.userData.mark;
        const age = time - s.start;
        const lift = mark == null ? 0 : MathUtils.smoothstep(age, 1.75, 2.62) * (1 - MathUtils.smoothstep(age, 3.67, 4.42));
        const around = Math.sin(Math.PI * lift);
        guidePoint('studio', s.target, s.dx + around*.6 + walk * (mark != null ? .10 : .21), s.dy - lift*1.23, s.dz,
            { id: s.id, mark, lift, lifting: lift > .69, tip: s.line, walking: Math.abs(walk) < .85 });
    });
    return null;
}
