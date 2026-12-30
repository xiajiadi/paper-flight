import { guidePoint } from '../crabJourney';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { MathUtils, Vector2, Vector3 } from 'three';
import { createWash, injectWash, spring } from '../inkWash';
import { createPet, draw, durations } from '../CrabSprite';

const { clamp, randFloat, smoothstep } = MathUtils;
const twirl = (x, y) => new Vector2(x, y);
const stops = [[-.75, .23], [.12, .22], [.74, -.38], [1.1, .46], [.23, -.5], [-1.08, -.35], [-.52, -.52]];

function makeState() {
    return {
        ...createPet(), wash: createWash(), bloom:{value:0}, origin:{value:twirl(.5,.5)}, nextBrush:0, spot: twirl(-1.08, .52), target: twirl(-1.08, .52),
        previous: twirl(0, 0), angle: { x: 0, v: 0 }, wait: 1.1, nextDab: 0, step: 0,
        reduced: window.matchMedia('(prefers-reduced-motion: reduce)'), action: 'look',
    };
}

function wander(p, dt, pointer) {
    p.time += dt;
    const speed = p.previous.distanceTo(pointer) / Math.max(dt, 0.01);
    p.previous.copy(pointer);
    if (p.age > .75 && speed > 5.8 && p.cooldown < p.age && p.action !== 'cling') {
        // Inertia carries the crab towards the low corner. Its claws catch the rim.
        p.action = 'cling';
        p.time = 0;
        p.fallStart = p.spot.clone();
        p.facing = p.spot.x < 0 ? -1 : 1;
        p.angle.v = -p.facing * 4;
        p.cooldown = p.age + 4.5;
    }
    if (p.action === 'cling') {
        const t = p.time;
        const fall = Math.min(1, t * t / .21);
        const climb = smoothstep(t, 1.55, 2.5);
        p.spot.x = MathUtils.lerp(p.fallStart.x, p.facing * 1.11, smoothstep(t, 0, .54));
        p.spot.y = MathUtils.lerp(p.fallStart.y, -.725, fall) + .525 * climb;
        if (t > .45 && !p.caught) {
            p.caught = true;
            p.angle.v += 6 * p.facing;
        }
        spring(p.angle, -.23 * p.facing * (1 - climb), dt, 56, 4.2);
        if (t > 2.5) {
            p.caught = false;
            p.wait = .4;
            p.action = 'look';
            p.time = 0;
        }
        return;
    }
    spring(p.angle, pointer.x * .12 + Math.sin(p.age * 3) * .04, dt, 43, 9);
    if (p.action === 'walk') {
        const distance = p.spot.distanceTo(p.target);
        const step = Math.min(distance, dt * Math.min(.68, .12 + 2.6 * distance));
        p.spot.lerp(p.target, step / Math.max(distance, .001));
        p.gait += step * 4;
        if (distance < .012) {
            p.action = ['wave','snack','hop','look'][Math.floor(Math.random() * 4)];
            p.wait = durations[p.action];
            p.time = 0;
        }
    } else if (p.time > p.wait) {
        p.step = (p.step + 1 + Math.floor(Math.random() * 2)) % stops.length;
        p.target.set(...stops[p.step]);
        p.facing = Math.sign(p.target.x - p.spot.x) || 1;
        p.action = 'walk';
        p.time = 0;
    }
}

export default function CampusPicture({ frame, opened, brush, hovered }) {
    const [sketch, colour] = useTexture([frame.image, frame.colour]);
    const pet = useMemo(makeState, []);
    const mesh = useRef();
    const painting = useRef();
    const centre = useMemo(() => new Vector3(), []);
    const w = frame.imageWidth;
    const h = frame.imageHeight;
    useEffect(() => () => { pet.map.dispose(); pet.wash.texture.dispose(); }, [pet]);
    useEffect(() => {
        if (!opened) return;
        pet.spot.set(-1.08, .52);
        pet.action = 'wave';
        pet.wait = durations.wave;
        pet.age = pet.time = pet.nextDab = pet.cooldown = 0;
        pet.angle.x = pet.angle.v = 0;
        pet.caught = false;
        pet.blinkAt = 1.65;
    }, [opened, pet]);

    const compile = useMemo(() => shader => {
        if (frame.image === frame.colour) shader.fragmentShader = '#define COLOUR_SOURCE 1\n' + shader.fragmentShader;
        injectWash(shader, pet.wash);
        shader.uniforms.uBloom=pet.bloom;
        shader.uniforms.uOrigin=pet.origin;
        shader.fragmentShader='uniform float uBloom; uniform vec2 uOrigin;\n'+shader.fragmentShader;
        shader.uniforms.uPigment = { value: colour };
        shader.fragmentShader = 'uniform sampler2D uPigment;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
            vec2 wet = wetInk(vMapUv);
            vec3 lead = texture2D(map, vMapUv).rgb;
            vec3 paint = texture2D(uPigment, vMapUv).rgb;
            #ifdef COLOUR_SOURCE
                float luma = dot(lead, vec3(.299, .587, .114));
                float stroke = min(.33, fwidth(luma) * .91);
                lead = vec3(clamp(.34 + luma * .83 - stroke, .075, 1.));
            #endif
            float front=length((vMapUv-uOrigin)*vec2(1.55,1.))
                +.024*sin(vMapUv.y*36.+sin(vMapUv.x*41.))+.015*cos(vMapUv.x*63.);
            float spread=1.-smoothstep(uBloom*2.14-.23,uBloom*2.14,front+.05);
            diffuseColor.rgb *= mix(lead,paint,max(wet.x,spread));
            diffuseColor.rgb += .17 * wet.y * vec3(.85, .93, 1.);
        `);
    }, [colour, pet, frame.id]);

    useFrame(({ pointer, clock, camera }, delta) => {
        const now = clock.elapsedTime;
        // On the wall the first contact blooms through the whole print.
        // Up close the pointer remains a wet brush even when held still.
        const mark=brush.current;
        const wall=hovered && !opened;
        if(mark){
            const x=clamp((mark.x-.5)*frame.width/w+.5,0,1);
            const y=clamp((mark.y-.5)*frame.height/h+.5,0,1);
            if(pet.bloom.value<.008 && wall)pet.origin.value.set(x,y);
            if(now>=pet.nextBrush){
                pet.wash.dab(x,y,now,opened ? .39 : .32,opened ? 4.9 : 1.8);
                pet.nextBrush=now+.065;
            }
        }
        pet.bloom.value=clamp(pet.bloom.value+Math.min(.08,delta)*(wall ? .75 : -1.08),0,1);
        if (opened) {
            const dt = pet.reduced.matches ? 0 : Math.min(.065, delta);
            pet.age += dt;
            if (dt) wander(pet, dt, pointer);
            if (pet.age > pet.blinkAt + .13) pet.blinkAt = pet.age + randFloat(2.2, 4);
            const frameIndex = Math.floor(pet.age * 24);
            if (pet.frame !== frameIndex) { draw(pet); pet.frame = frameIndex; }
            const hop = pet.action === 'hop' ? Math.sin(Math.PI * pet.time / durations.hop) * .12 : 0;
            const pop = pet.reduced.matches ? 1 : smoothstep(pet.age, .12, .48);
            const sway = pet.action === 'cling' ? .08 * Math.sin(9 * pet.time) * Math.exp(-pet.time) : 0;
            mesh.current.scale.setScalar(pop);
            mesh.current.position.set(pet.spot.x + sway, pet.spot.y + .034 + hop + .14 * Math.sin(pop * Math.PI), .037);
            mesh.current.rotation.z = pet.angle.x;
            if (now > pet.nextDab && Math.abs(pet.spot.y) < h / 2 + .08) {
                pet.wash.dab(.5 + pet.spot.x / w, .5 + pet.spot.y / h, now, .23, 4.5);
                pet.nextDab = now + .09;
            }
        }
        const distance = camera.position.z - frame.z;
        if (opened) guidePoint('picture', mesh.current, 0, 0, 0, { opened: true, clinging: pet.action === 'cling', id: frame.id, z: frame.z, distance });
        else if (hovered || (distance > .15 && distance < 14.85)) {
            painting.current.getWorldPosition(centre).project(camera);
            const inView = Math.abs(centre.x)<.84 && centre.z<1;
            guidePoint('picture', painting.current, frame.id === 'frame-4' ? .75 : -.75, -.61, .04,
                {hover:hovered, id:frame.id, z:frame.z, distance, inView});
        }
        pet.wash.paint(now, w / h);
    });

    return <>
        <mesh ref={painting} position={[0, 0, .012]}>
            <planeGeometry args={[w, h]} />
            <meshBasicMaterial map={sketch} color="#ededed" onBeforeCompile={compile}
                customProgramCacheKey={() => 'campus-wash-' + frame.id} toneMapped={false} />
        </mesh>
        <mesh ref={mesh} visible={false} renderOrder={4} raycast={() => null}>
            <planeGeometry args={[.17, .17 * 42 / 52]} />
            <meshBasicMaterial map={pet.map} transparent depthWrite={false} toneMapped={false} />
        </mesh>
    </>;
}
