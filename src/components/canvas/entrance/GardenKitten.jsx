import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { MathUtils, PlaneGeometry, SRGBColorSpace } from 'three';

// Each drawing is cropped in the design coordinates of its own atlas.
function part(left, top, right, bottom, width, pivot = 0.5, sheetW = 900, sheetH = 600) {
    const height = width * (bottom - top) / (right - left);
    const geometry = new PlaneGeometry(width, height, sheetW === 800 ? 22 : 1, 10);
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (left + uv.getX(i) * (right - left)) / sheetW,
            1 - (bottom - uv.getY(i) * (bottom - top)) / sheetH);
    }
    geometry.translate(0, height * (pivot - 0.5), 0);
    return geometry;
}

function kittenParts() {
    return {
        alert: part(24, 24, 289, 285, 0.565),
        sleeping: part(318, 24, 582, 285, 0.565),
        curious: part(616, 13, 880, 285, 0.55),
        tail: part(59, 315, 268, 581, 0.43, 1),
        // Both poses include the entire chest and legs. Their necks share
        // the same pivot, so a raised paw cannot detach from the shoulder.
        resting: part(42, 32, 342, 374, 0.383, 0.80, 800, 400),
        waving: part(398, 32, 765, 374, 0.469, 0.80, 800, 400),
    };
}

// Rotate the raised foreleg around the shoulder. The falloff blends the
// armpit into the chest while keeping the other foot planted on the rim.
function waveForeleg(geometry, wave) {
    const { position, uv } = geometry.attributes;
    const scale = 0.469 / 367;
    for (let i = 0; i < position.count; i++) {
        const x = uv.getX(i) * 800;
        const y = (1 - uv.getY(i)) * 400;
        const weight = 1 - smoothstep(x + 0.36 * (y - 160), 493, 587);
        const angle = weight * (0.54 + wave * 0.65);
        const dx = x - 550;
        const dy = 191 - y;
        const u = 550 + dx * Math.cos(angle) - dy * Math.sin(angle);
        const v = 191 - dx * Math.sin(angle) - dy * Math.cos(angle);
        position.setXYZ(i, (u - 581.5) * scale, (305.6 - v) * scale, 0);
    }
    position.needsUpdate = true;
}

const hidingSpots = [0.23, -0.54, 0.66, -0.07, -0.72, 0.37];
const { damp, smoothstep } = MathUtils;

export default function GardenKitten({ wind, garden }) {
    const [atlas, coat] = useTexture(['/textures/entrance/kitten.webp', '/textures/entrance/kitten-body.webp']);
    const parts = useMemo(kittenParts, []);
    const head = useRef();
    const tail = useRef();
    const body = useRef();
    const kitty = useRef();
    const pose = useRef({ nextBlink: 2.2, lastLook: -10, side: 1, rest: 0, tailSide: 1 });
    useLayoutEffect(() => {
        if (atlas.colorSpace !== SRGBColorSpace) {
            atlas.colorSpace = SRGBColorSpace;
            atlas.needsUpdate = true;
        }
        if (coat.colorSpace !== SRGBColorSpace) {
            coat.colorSpace = SRGBColorSpace;
            coat.needsUpdate = true;
        }
        return () => Object.values(parts).forEach(geometry => geometry.dispose());
    }, [atlas, coat, parts]);

    useFrame((_, delta) => {
        const dt = Math.min(0.1, delta);
        const time = wind.time;
        const state = pose.current;
        const dx = garden.crabX - garden.catX;
        const near = Math.abs(dx) < 0.92 && garden.crabY > -0.12 && garden.crabY < 0.88;
        const reacting = near || garden.disturbed || time - garden.meeting < 2.6;
        const tickled = time - garden.nudge < 2.6;
        if (reacting) {
            state.lastLook = time;
            if (Math.abs(dx) > 0.08) state.side = Math.sign(dx);
        }
        const watching = time - state.lastLook < 0.7;
        const approaching = garden.visitAt === Infinity;
        if (time > 0 && !watching && !tickled && !approaching && !wind.motion.matches) state.rest += dt;
        const cycle = Math.floor(state.rest / 8);
        const phase = state.rest % 8;
        const hide = smoothstep(phase, 4.1, 5.1) - smoothstep(phase, 6.55, 7.65);
        const stretch = Math.sin(Math.PI * smoothstep(phase, 1.85, 3.55));
        const attention = watching || tickled || approaching;
        const targetX = hidingSpots[(cycle + (phase > 5 ? 1 : 0)) % hidingSpots.length];
        if (!attention) garden.catX = damp(garden.catX, targetX, 4.5, dt);
        kitty.current.position.x = garden.catX;

        const tap = time - garden.meeting;
        const playRoll = !attention && cycle % 3 === 1
            ? Math.sin(Math.PI * smoothstep(phase, 3.6, 5.5)) : 0;
        const swipe = watching && tap < 2.6
            ? Math.sin(Math.PI * smoothstep(tap, 0.26, 1.32)) : 0;
        const shake = tickled ? Math.sin((time - garden.nudge) * 11) * 0.15 : 0;
        const tilt = watching ? -state.side * 0.22 : Math.sin(time * 1.75) * 0.115 + shake;
        const peek = attention ? 1 : 1 - hide;
        const lift = attention ? 0.025 : 0.033 * stretch + Math.sin(time * 2.1) * 0.009;
        const face = head.current;
        face.position.x = damp(face.position.x, watching ? state.side * (0.025 + 0.021 * swipe) : -0.095 * playRoll, 8, dt);
        face.position.y = damp(face.position.y, -0.138 + 0.44 * peek + lift, 8, dt);
        face.rotation.z = damp(face.rotation.z, tilt + playRoll * 1.2, 7, dt);
        face.scale.x = watching && state.side > 0 ? -1 : 1;
        if (time > state.nextBlink + 0.16) state.nextBlink = time + MathUtils.randFloat(2.3, 5.5);
        const sleepy = time > state.nextBlink || (!attention && (stretch > 0.76 || hide > 0.7));
        face.geometry = sleepy ? parts.sleeping : watching ? parts.curious : parts.alert;
        face.visible = face.position.y > -0.105;

        // Keep the tail rooted between the flowers, with its tip following
        // the base a little later. Swap sides only while the head is hidden.
        if (hide > 0.95 && !attention) state.tailSide = targetX > 0.1 ? -1 : 1;
        const direction = state.tailSide;
        tail.current.position.x = direction * 0.31;
        tail.current.scale.x = direction;
        const wag = Math.sin(time * 2.5) * 0.12 + Math.sin(time * 4.3) * 0.03;
        const verts = parts.tail.attributes.position;
        for (let row = 0; row <= 10; row++) {
            const t = 1 - row / 10;
            const curl = wag * t + Math.sin(time * 3.4 - t * 2) * t * t * (watching ? 0.105 : 0.055);
            verts.setX(row * 2, -0.215 + curl);
            verts.setX(row * 2 + 1, 0.215 + curl);
        }
        verts.needsUpdate = true;
        tail.current.position.y = -0.066 + 0.035 * hide - (attention ? 0 : 0.27 * smoothstep(phase, 4.8, 5.5) * (1 - smoothstep(phase, 5.5, 6.4)));
        const torso = body.current;
        const side = tickled ? 1 : state.side;
        const wave = tickled ? 0.72 + 0.23 * Math.sin((time - garden.nudge) * 7) : swipe;
        const raised = wave > 0.10;
        const aboveRim = smoothstep(face.position.y, 0.12, 0.29);
        torso.visible = aboveRim > 0.01;
        torso.geometry = raised ? parts.waving : parts.resting;
        if (raised) waveForeleg(parts.waving, wave);
        torso.scale.set((raised ? -side : 1) * (1 + stretch * 0.085), aboveRim, 1);
        // Align the asymmetric pose at the chest rather than the atlas centre.
        torso.position.set(face.position.x * 0.55 + (raised ? side * 0.052 : 0),
            -0.016 + (1 - aboveRim) * 0.09, aboveRim > 0.82 ? 0.052 : 0.019);
        torso.rotation.z = face.rotation.z * 0.08;
        face.position.z = aboveRim > 0.82 ? 0.054 : 0.025;
        garden.peek = smoothstep(face.position.y, -0.10, 0.2);
    });

    const fur = <meshBasicMaterial map={atlas} color="#f3f1ec" alphaTest={0.055} transparent depthWrite={false} toneMapped={false} />;
    return (
        <group ref={kitty} position={[garden.catX, 0, 0]}>
            <mesh ref={tail} geometry={parts.tail} position={[0.31, -0.066, 0.013]}>{fur}</mesh>
            <mesh ref={head} geometry={parts.alert} position={[0, 0.265, 0.025]}>{fur}</mesh>
            <mesh ref={body} geometry={parts.resting}>
                <meshBasicMaterial map={coat} color="#f3f1ec" alphaTest={0.055} transparent depthWrite={false} toneMapped={false} />
            </mesh>
        </group>
    );
}
