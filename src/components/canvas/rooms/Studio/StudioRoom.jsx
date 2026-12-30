import { useEffect, useMemo, useRef, useState } from 'react';
import { useLoader, useFrame, useThree } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../../hooks/useDeferredTexture';
import { MathUtils, Vector3, TextureLoader } from 'three';
import gsap from 'gsap';
import { useScene } from '../../../../context/SceneContext';
import { useAchievements } from '../../../../context/AchievementsContext';
import { cue } from '../../../../utils/effects';
import { usePaintMaterial } from '../Gallery/usePaintMaterial';
import { journey } from '../../crabJourney';
import { CONTENT_DATA } from './contentData';
import FloatingCodeParticles from './FloatingCodeParticles';
import { StudioGuide, Screen } from './StudioGuide';

const paintConfig = { dirX: 0, dirY: -1, dirZ: 0, startDist: -6, endDist: 12, noiseAxes: 'xz' };
const dimensions = { monitor: [1.72, 1, .15], tv: [1.6, 1.18, .88], phone: [.66, 1.26, .1] };
const sides = {
    monitor: ['right', 'left', 'top', 'bottom', 'front', 'back'],
    tv: ['side', 'side', 'top', 'bottom', 'front', 'back'],
    phone: ['side', 'side', 'side', 'side', 'front', 'back'],
};
export const shells = Object.fromEntries(Object.entries(sides).map(([device, faces]) =>
    [device, faces.map(face => '/textures/studio/' + (device === 'monitor' && face === 'front'
        ? 'monitor-front-neutral.svg' : device + '_' + face + '.webp'))]));

import { idleSheets } from '../../../../utils/idleSheets';
import { assets, screenTexture } from './screenTexture';
export function prepare() {
    for (const shell of Object.values(shells)) useTexture.preload(shell);
    useTexture.preload(assets);
    return idleSheets(assets, CONTENT_DATA, (item, images) => {
        screenTexture(item, images.map(image => ({ image }))).dispose();
    });
}

function Device({ item, meshRef, selected, paint, inspect }) {
    const maps = useLoader(TextureLoader, shells[item.device]);
    const hover = useRef(false);
    return <group ref={meshRef} position={[item.x, item.baseY, item.z]} rotation={[0, item.rot, 0]}
        onPointerOver={e => { e.stopPropagation(); hover.current = true; cue('hover'); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { hover.current = false; document.body.style.cursor = ''; }}
        onClick={e => { e.stopPropagation(); if (e.delta <= 6) inspect(item); }}>
        <mesh>
            <boxGeometry args={dimensions[item.device]} />
            {maps.map((map, i) => <meshBasicMaterial key={i} attach={'material-' + i} map={map}
                color="#e6e3dc" onBeforeCompile={paint} customProgramCacheKey={() => 'studio-shell'} />)}
        </mesh>
        <Screen item={item} selected={selected} hover={hover} paint={paint} />
    </group>;
}

// Alternating rings retain the original hand-drawn carousel. A fixed order
// makes it possible to find the same exhibit again after closing a detail.
function build(radius) {
    return Array.from({ length: 36 }, (_, index) => {
        const ring = Math.floor(index / 4);
        const angle = index * Math.PI / 2 + (ring % 2) * Math.PI / 4;
        const item = CONTENT_DATA[index % CONTENT_DATA.length];
        const [width, height, depth] = dimensions[item.device];
        return { ...item, index, width, height, depth, rot: Math.PI / 2 - angle,
            x: Math.cos(angle) * radius, z: Math.sin(angle) * radius,
            baseY: (ring - 4) * 2.36 + .32 * Math.sin(index * 1.72) };
    });
}

export default function StudioRoom({ showRoom, onReady, isExiting, isWarmup }) {
    const { camera, size } = useThree();
    const { currentRoom, overlayContent, openOverlay, isTeleporting } = useScene();
    const { unlockAchievement, hidePopup } = useAchievements();
    const active = showRoom && !isWarmup && !isExiting && !isTeleporting && currentRoom === 'studio';
    const mobile = size.width < 768;
    const items = useMemo(() => build(mobile ? 1.52 : 2.2), [mobile]);
    const group = useRef(), tower = useRef(), devices = useRef([]);
    const [selected, select] = useState(null);
    const motion = useMemo(() => ({ frames: 0, angle: .03, speed: .12, spin: 0,
        y: 0, fall: .28, home: new Vector3(), drag: null }), []);
    const { onBeforeCompile, uniformsData, updateRoomOrigin, animatePaint, resetPaint } = usePaintMaterial(paintConfig);


    useEffect(() => {
        if (showRoom && isTeleporting) motion.teleport = true;
        if (!showRoom || isWarmup || motion.teleport) {
            uniformsData.uPaintProgress.value = 1;
            return;
        }
        resetPaint();
        animatePaint(0, 1.64);
        return () => gsap.killTweensOf(uniformsData.uPaintProgress);
    }, [showRoom, isWarmup, isTeleporting]);
    useEffect(() => {
        if (!active) return;
        hidePopup();
        const release = () => { motion.drag = null; document.body.style.cursor = ''; };
        const drag = e => {
            const last = motion.drag;
            if (!last || last.pointerId !== e.pointerId || motion.busy) return;
            const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY;
            motion.drag = e;
            motion.angle += dx * .008;
            motion.spin = MathUtils.clamp(dx * .065, -3, 3);
            if (Math.abs(dx) > 1) motion.speed = Math.sign(dx) * .12;
            motion.fall = MathUtils.clamp(motion.fall + dy * .012, -6, 6);
            if (Math.abs(dx) + Math.abs(dy) > 2) unlockAchievement('studio_interact');
        };
        const wheel = e => {
            if (motion.busy || journey.nav?.panel) return;
            motion.fall = MathUtils.clamp(motion.fall + e.deltaY * .006, -6, 6);
            unlockAchievement('studio_interact');
        };
        window.addEventListener('pointermove', drag);
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        window.addEventListener('wheel', wheel);
        return () => {
            window.removeEventListener('pointermove', drag);
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
            window.removeEventListener('wheel', wheel);
            release();
        };
    }, [active, motion, unlockAchievement]);

    useEffect(() => {
        if (!active) return;
        return () => {
            motion.flight?.kill();
            hidePopup();
        };
    }, [active, motion]);

    useFrame((_, delta) => {
        updateRoomOrigin(group);
        if (++motion.frames === 3) onReady?.();
        if (!showRoom || isWarmup || motion.busy || journey.nav?.panel) return;
        const dt = Math.min(delta, .06);
        if (!motion.drag) {
            motion.angle += (motion.speed + motion.spin) * dt;
            motion.spin *= Math.exp(-2.1 * dt);
            motion.fall = MathUtils.damp(motion.fall, motion.fall < 0 ? -.28 : .28, 1.25, dt);
        }
        motion.y -= motion.fall * dt;
        tower.current.rotation.y = motion.angle;
        const period = 9 * 2.36;
        items.forEach(item => {
            const mesh = devices.current[item.index];
            if (mesh) mesh.position.y = MathUtils.euclideanModulo(item.baseY + motion.y + period / 2, period) - period / 2;
        });
    });

    function inspect(item) {
        if (!active || motion.busy || journey.nav?.panel) return;
        unlockAchievement('studio_interact');
        cue(item.device==='monitor'?'keys':'tap');
        motion.busy = true;
        motion.home.copy(camera.position);
        select(item);
        const mesh = devices.current[item.index];
        // Project the real screen centre into the clear space beside the paper.
        const rotation = tower.current.rotation;
        const diff = -item.rot - rotation.y;
        const end = rotation.y + Math.atan2(Math.sin(diff), Math.cos(diff));
        rotation.y = end;
        const dest = mesh.localToWorld(new Vector3(0, 0, item.depth / 2));
        rotation.y = motion.angle;
        const h = Math.max(item.height / (mobile ? .29 : .46), item.width / (camera.aspect * (mobile ? .76 : .32)));
        const forward = camera.getWorldDirection(new Vector3());
        const right = forward.clone().cross(camera.up).normalize();
        dest.addScaledVector(forward, -h * camera.projectionMatrix.elements[5] * .5);
        dest.addScaledVector(right, mobile ? 0 : .19 * h * camera.aspect);
        if (mobile) dest.y -= h * .26;
        motion.flight = gsap.timeline({ onComplete: () => {
            motion.angle = end;
            motion.spin = 0;
            motion.reading = true;
            openOverlay(item);
        }});
        motion.flight.to(rotation, { y: end, duration: .85, ease: 'sine.inOut' })
            .to(camera.position, { x: dest.x, y: dest.y, z: dest.z, duration: .96, ease: 'power2.inOut' }, .36);
    }

    useEffect(() => {
        if (!active || !motion.reading || overlayContent) return;
        motion.reading = false;
        const { x, y, z } = motion.home;
        motion.flight = gsap.to(camera.position, { x, y, z, duration: .93, ease: 'sine.inOut',
            onComplete: () => { motion.busy = false; select(null); } });
    }, [active, overlayContent, camera, motion]);

    return <group ref={group} position={[0, -1.2, 0]}>
        <group ref={tower} position={[0, 2, -10]} onPointerDown={e => {
            if (!active || motion.busy || journey.nav?.panel || e.button !== 0) return;
            e.stopPropagation();
            motion.drag = e.nativeEvent;
            document.body.style.cursor = 'grabbing';
        }}>
            <mesh visible={false}><cylinderGeometry args={[2.5, 2.5, 18, 16]} /></mesh>
            {items.map(item => <Device key={item.index} item={item} meshRef={el => { devices.current[item.index] = el; }}
                selected={selected?.index === item.index} inspect={inspect} paint={onBeforeCompile} />)}
        </group>
        <FloatingCodeParticles motion={motion} active={showRoom && !isWarmup} />
        {active && <StudioGuide monitors={items} refs={devices} selected={selected} motion={motion} />}
    </group>;
}
