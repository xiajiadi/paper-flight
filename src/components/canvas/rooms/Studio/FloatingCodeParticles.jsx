import { journey } from '../../crabJourney';
import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../../hooks/useDeferredTexture';
import { CanvasTexture, Color, PlaneGeometry, MathUtils, Vector3 } from 'three';

const colours = ['#e86931','#009e81','#466bff','#9171fb','#288cee','#288ac7','#ee644b','#784bb5','#f43133','#15b7c6','#dd3575','#2aba65'];
// Colour the original ink, preserving the hatch marks and transparent edges.
function pigment(index, tint, wet) {
    return shader => {
        shader.uniforms.uTint = { value: tint };
        shader.uniforms.uWet = wet;
        shader.uniforms.uBrand = { value: index };
        shader.fragmentShader = 'uniform vec3 uTint; uniform float uWet; uniform float uBrand;\n' +
            shader.fragmentShader.replace('#include <map_fragment>', `
                #include <map_fragment>
                vec2 st = uBrand < 8. ? fract(vMapUv*5.) : vMapUv;
                vec3 hue = uTint;
                if (uBrand == 4. || uBrand == 3.) {
                    hue = mix(vec3(.04,.24,.96), vec3(.05,.61,.34), smoothstep(.32,.61, st.y));
                    hue = mix(hue, vec3(1.,.55,.04), smoothstep(.59,.73,st.y));
                    hue = mix(hue, vec3(.88,.08,.06), smoothstep(.69,.85,st.y));
                }
                if (uBrand == 6.) {
                    hue = st.y < .35 ? vec3(.02,.64,.32) : st.y < .63 ?
                        (st.x < .5 ? vec3(.45,.12,.92) : vec3(.03,.48,.93)) : vec3(.94,.11,.04);
                }
                if (uBrand == 9. || uBrand == 10.)
                    hue = mix(hue, vec3(1.,.04,.2), smoothstep(.35,.86,st.x));
                float pencil = dot(diffuseColor.rgb, vec3(.299,.587,.114));
                diffuseColor.rgb = mix(diffuseColor.rgb, hue * (.68+.43*pencil), uWet);
            `);
    };
}

const icons = [
    [0, '咦，Claude！这颗小太阳我认得。'], [2, '碰到 GPT 了，咱们问它个难题？'],
    [7, 'Codex 的云，借我歇歇脚。'], [3, '一颗会发光的四角星！'],
    [15, '反重力！怪不得我一直往上飘。'], [5], [6], [8],
    ['youtube', '开场啦，前排留了座！'], ['tiktok', '踩准拍子，三、二、一！'],
    ['instagram', '别动，我给你拍一张。'], ['微信'], ['</>'], ['01'], ['{}'], ['=>'], ['//'], ['#'],
];

function doodle(name) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    c.strokeStyle = c.fillStyle = '#373333';
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    if (name === 'youtube') {
        c.roundRect(9, 27, 110, 75, 19);
        c.stroke();
        c.beginPath(); c.moveTo(53, 44); c.lineTo(86, 64); c.lineTo(53, 84); c.fill();
    } else if (name === 'instagram') {
        c.roundRect(16, 16, 96, 96, 25); c.stroke();
        c.beginPath(); c.arc(64, 64, 24, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(93, 35, 6, 0, Math.PI * 2); c.fill();
    } else if (name === 'tiktok') {
        c.lineWidth = 14;
        c.moveTo(103, 44); c.quadraticCurveTo(77, 42, 72, 17); c.lineTo(72, 85);
        c.arc(49, 85, 23, 0, 4.85); c.stroke();
    } else if (name === '微信') {
        for (const [x,y,r] of [[48,50,37],[83,79,31]]) {
            c.beginPath(); c.ellipse(x,y,r,r*.79,0,0,6.29); c.stroke();
            for (const dx of [-10,10]) { c.beginPath(); c.arc(x+dx,y-5,3.5,0,6.29); c.fill(); }
        }
    } else {
        c.font = 'bold 62px monospace'; c.textAlign = 'center'; c.fillText(name,64,85);
    }
    return new CanvasTexture(canvas);
}

export default function FloatingCodeParticles({ motion, active }) {
    const atlas = useTexture('/textures/corridor/decorations/pencil-marks.webp');
    const refs = useRef([]);
    const projected = useMemo(() => new Vector3(), []);
    const particles = useMemo(() => {
        // Sample a loosely spaced field on a torus so wrapping never forms rows.
        const field = [];
        return icons.map(([icon, line], i) => {
            const geom = new PlaneGeometry(1,1);
            const uv = geom.attributes.uv;
            const mark = typeof icon === 'number';
            if (mark) for (let j=0;j<4;j++) uv.setXY(j, (icon%5 + uv.getX(j))/5, (4 - Math.floor(icon/5) + uv.getY(j))/5);
            let x, y;
            for (let trial = 0; trial < 60; trial++) {
                x = Math.random();
                y = Math.random();
                if (field.every(p => {
                    const dx = Math.abs(p.x - x), dy = Math.abs(p.y - y);
                    return Math.hypot(Math.min(dx,1-dx)*1.35, Math.min(dy,1-dy)) > .145;
                })) break;
            }
            const wet = { value: 0 };
            const particle = { geom, line, x, y, wet, compile: pigment(i, new Color(colours[i] || '#ffffff'), wet), map: mark ? atlas : doodle(icon),
                size: (i < 12 ? .68 : .48) + Math.random()*.38, phase: Math.random()*6.28,
                depth: Math.random()*2.6, speed: .17 + Math.random()*.21 };
            field.push(particle);
            return particle;
        });
    }, [atlas]);
    useEffect(() => {
        motion.marks = refs.current;
        return () => particles.forEach(p => { p.geom.dispose(); if (p.map !== atlas) p.map.dispose(); });
    }, [particles, motion, atlas]);
    useFrame(({clock, camera}, delta) => {
        if (!active) return;
        const t = clock.elapsedTime;
        const half = 7.7 * camera.aspect;
        refs.current.forEach((m, i) => {
            const p = particles[i];
            if (i < colours.length) {
                const crab = journey.studioPosition;
                let on = journey.lit === i;
                if (crab && !on) {
                    m.getWorldPosition(projected).project(camera);
                    const gap = Math.hypot((projected.x - crab.x)*camera.aspect, projected.y - crab.y);
                    if (gap < .069) p.brushed = t;
                    on = t - (p.brushed ?? -1) < .55;
                }
                const u = p.saturation = MathUtils.damp(p.saturation || 0, on ? 1 : 0, on ? 11 : 2.3, Math.min(.08, delta));
                m.material.opacity = .43 + u * .57;
                m.scale.setScalar(p.size * (1 + .14 * u));
                p.wet.value = u;
            }
            const phase = t * p.speed + p.phase;
            const x = p.x*2.46 + motion.angle * .21 + t*.011 + .048*Math.sin(phase);
            m.position.x = (MathUtils.euclideanModulo(x, 2.46) - 1.23) * half;
            m.position.y = MathUtils.euclideanModulo(p.y*17 + motion.y*.48 + .61*Math.cos(phase), 17) - 6.5;
            if (i < colours.length) {
                // Spring down on landing, then rise a little as the crab lifts.
                const u = p.saturation;
                const load = journey.lit === i && journey.studio?.data.lifting ? .22 : -.11;
                p.bend = MathUtils.damp(p.bend || 0, u * load, 9, delta);
                m.position.y += p.bend;
            }
            m.position.z = -p.depth;
            m.rotation.z = .29*Math.sin(phase*.7) + .09*Math.cos(p.phase);
        });
    });
    return <group position={[0,0,-16]} visible={active}>
        {particles.map((p,i) => <mesh key={i} ref={el => { refs.current[i] = el; }} geometry={p.geom}
            scale={p.size} userData={{ line:p.line, mark:i < 12 ? i : null }} onClick={i < 12 ? e => {
                if (!active || motion.busy || e.delta > 6) return;
                e.stopPropagation();
                motion.request = refs.current[i];
            } : undefined}>
            <meshBasicMaterial map={p.map} onBeforeCompile={p.compile} customProgramCacheKey={() => 'studio-ink'} transparent toneMapped={false} opacity={i < 12 ? .43 : .23} depthWrite={false} />
        </mesh>)}
    </group>;
}
