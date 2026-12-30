import { guidePoint } from '../crabJourney';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPet, draw, durations } from '../CrabSprite';

// Waypoints are fractions of the visible entrance, including the canopy,
// the path and the two outer edges. Vary the stops on each pass.
const stops = [
    [0.73, 0.23], [0.52, 0.15], [0.27, 0.19], [0.08, 0.35],
    [0.21, 0.65], [0.42, 0.85], [0.68, 0.76], [0.91, 0.52],
    [0.87, 0.12], [0.55, 0.41], [0.32, 0.48], [0.1, 0.86],
    [0.45, 0.68], [0.78, 0.88], [0.94, 0.29],
];
const gestures = ['wave', 'hop', 'snack', 'look', 'hop', 'wave', 'snack'];
function dash(pet, size) {
    pet.fromX = pet.x;
    pet.fromY = pet.y;
    pet.facing = pet.x < 0.79 ? 1 : -1;
    pet.dx = pet.facing * Math.min(0.19, 185 / size.width);
    pet.dy = 0;
    pet.distance = Math.abs(pet.dx) * size.width;
    pet.duration = 0.82;
    pet.time = 0;
    pet.action = 'dash';
}

function startWalk(pet, size) {
    pet.stop = (pet.stop + 1) % stops.length;
    const [x, y] = stops[pet.stop];
    pet.fromX = pet.x;
    pet.fromY = pet.y;
    pet.dx = x + THREE.MathUtils.randFloat(-0.035, 0.035) - pet.x;
    pet.dy = y + THREE.MathUtils.randFloat(-0.05, 0.05) - pet.y;
    pet.facing = Math.sign(pet.dx);
    pet.distance = Math.hypot(pet.dx * size.width, pet.dy * size.height);
    pet.duration = pet.distance / THREE.MathUtils.randFloat(34, 52);
    pet.action = 'walk';
    pet.time = 0;
}

function visitGarden(pet, garden, size) {
    const target = garden.destination;
    pet.fromX = pet.x;
    pet.fromY = pet.y;
    pet.dx = (target.x + 1) / 2 - pet.x;
    pet.dy = (1 - target.y) / 2 - pet.y;
    pet.facing = Math.sign(pet.dx) || 1;
    pet.distance = Math.hypot(pet.dx * size.width, pet.dy * size.height);
    pet.duration = Math.max(0.6, pet.distance / 98);
    pet.time = 0;
    pet.action = 'visit';
    garden.visitAt = Infinity;
}

function advance(pet, dt, size, garden, time) {
    pet.time += dt;
    pet.age += dt;
    if (pet.age > pet.blinkAt + 0.16) pet.blinkAt = pet.age + THREE.MathUtils.randFloat(2, 5);
    if (pet.action !== 'walk' && pet.action !== 'dash' && pet.action !== 'visit') {
        if (pet.time >= durations[pet.action]) {
            if (pet.action === 'wave' && time - garden.meeting < 1.7) {
                pet.action = garden.count % 2 ? 'hop' : 'snack';
                pet.time = 0;
            } else startWalk(pet, size);
        }
        return;
    }
    const t = Math.min(pet.time / pet.duration, 1);
    // Short acceleration at each end, with a steady pace between.
    const ramp = Math.min(0.18, 0.38 / pet.duration);
    const progress = t < ramp ? t * t / (2 * ramp)
        : t > 1 - ramp ? 1 - ramp - (1 - t) ** 2 / (2 * ramp)
        : t - ramp / 2;
    const distance = progress / (1 - ramp);
    pet.x = pet.fromX + pet.dx * distance;
    pet.y = pet.fromY + pet.dy * distance + 0.018 * Math.sin(distance * Math.PI * 2);
    pet.gait = pet.distance * distance / 15;
    if (t === 1 && pet.action === 'visit') {
        pet.action = 'wave';
        pet.time = 0;
        pet.facing = garden.catX > garden.crabX ? 1 : -1;
        garden.meeting = time;
        garden.count++;
        // Leave on the same side as the landing so we don't cross the kitten's face.
        pet.stop = garden.crabX < garden.catX ? 0 : 7;
        garden.visitAt = time + THREE.MathUtils.randFloat(33, 49);
        return;
    }
    if (t === 1 && pet.action === 'dash') {
        pet.action = 'look';
        pet.time = 0;
        return;
    }
    if (t === 1) {
        pet.gesture = (pet.gesture + 1) % gestures.length;
        pet.action = gestures[pet.gesture];
        pet.time = 0;
    }
}

export default function WallCrab({ wind, garden }) {
    const pet = useMemo(createPet, []);
    const mesh = useRef();
    const center = useMemo(() => new THREE.Vector3(), []);
    const lastGust = useRef(wind.gustId);
    useEffect(() => () => pet.map.dispose(), [pet]);

    useFrame(({ camera, size }, delta) => {
        if (!wind.motion.matches) {
            if (lastGust.current !== wind.gustId) {
                lastGust.current = wind.gustId;
                if (pet.action === 'visit') garden.visitAt = wind.time + 2;
                dash(pet, size);
            }
            if (garden.visible && wind.time >= garden.visitAt && pet.action !== 'dash') {
                visitGarden(pet, garden, size);
            }
            advance(pet, Math.min(delta, 0.1), size, garden, wind.time);
        }
        const frame = Math.floor(pet.age * 20);
        if (frame !== pet.frame) {
            draw(pet);
            pet.frame = frame;
        }
        const jump = pet.action === 'hop' ? Math.max(0, Math.sin((pet.time - 0.12) * Math.PI / 0.63)) : 0;
        const width = THREE.MathUtils.clamp(size.height * 0.085, 43, 84);
        const elapsed = wind.time - garden.meeting;
        const recoil = Math.sin(Math.PI * THREE.MathUtils.smoothstep(elapsed, 0.66, 1.45));
        const x = THREE.MathUtils.clamp(pet.x * size.width - pet.facing * recoil * width * 0.26,
            width / 2, size.width - width / 2);
        const y = Math.max(width / 2, pet.y * size.height - (jump * 0.65 + recoil * 0.23) * width);
        wind.feet.set(2 * x / size.width - 1, 1 - 2 * (y + width * 0.22) / size.height);
        wind.step = Math.floor(pet.gait * 2);
        wind.airborne = jump > 0 || recoil > 0.35;
        const distance = 4;
        center.set(2 * x / size.width - 1, 1 - 2 * y / size.height, 0).unproject(camera);
        center.sub(camera.position).multiplyScalar(distance / -center.z).add(camera.position);
        mesh.current.position.copy(mesh.current.parent.worldToLocal(center));
        const scale = 2 * distance * width / (camera.projectionMatrix.elements[5] * size.height);
        mesh.current.scale.set(scale, scale * 42 / 52, 1);
        guidePoint('outdoor', mesh.current, 0, 0, 0, { gust: wind.gustId, visiting: pet.action === 'visit' });
    }, -2);

    return (
        <mesh ref={mesh} renderOrder={30} onClick={event => {
            event.stopPropagation();
            if (pet.action === 'visit') garden.visitAt = wind.time + 3;
            pet.action = pet.action === 'wave' ? 'hop' : 'wave';
            pet.time = 0;
            pet.frame = -1;
        }}>
            <planeGeometry />
            <meshBasicMaterial map={pet.map} transparent depthTest={false} depthWrite={false} toneMapped={false} />
        </mesh>
    );
}
