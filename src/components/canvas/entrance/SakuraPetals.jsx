import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const capacity = 110;

function spawn(x, y) {
    return {
        x, y, age: 0, speed: 0.35 + Math.random() * 0.4,
        vx: 0.18 + Math.random() * 0.16, vy: 0,
        depth: 0.08 + Math.random() * 0.68,
        phase: Math.random() * Math.PI * 2,
        size: 0.035 + Math.random() * 0.052,
    };
}

export default function SakuraPetals({ wind }) {
    const petals = useRef();
    const next = useRef(0);
    const transform = useMemo(() => new THREE.Object3D(), []);
    const shape = useMemo(() => {
        const petal = new THREE.Shape();
        petal.moveTo(0, -0.6);
        petal.bezierCurveTo(-0.8, 0.1, -0.4, 0.8, 0, 0.39);
        petal.bezierCurveTo(0.45, 0.8, 0.68, 0.05, 0, -0.6);
        return petal;
    }, []);
    const active = useMemo(() => Array.from({ length: 39 }, () => ({
        ...spawn(Math.random() * 4.2 - 1.8, 1.9 - Math.random() * 4.4), age: 1,
    })), []);

    useFrame((_, delta) => {
        const mesh = petals.current;
        mesh.visible = !wind.motion.matches;
        if (!mesh.visible) return;
        const dt = Math.min(delta, 0.1);
        next.current += dt * (5 + 19 * wind.gust);
        while (next.current >= 1 && active.length < capacity) {
            active.push(spawn(Math.random() * 4.1 - 2.35, Math.random() * 1.65 + 0.12));
            next.current--;
        }
        next.current %= 1;
        if (wind.drop) {
            for (let i = 0; i < 2 && active.length < capacity; i++) {
                active.push(spawn(wind.drop.x + Math.random() * 0.42 - 0.21, wind.drop.y));
            }
            wind.drop = null;
        }

        for (let i = active.length - 1; i >= 0; i--) {
            const petal = active[i];
            petal.age += dt;
            const angle = petal.age * 2 + petal.phase;
            // Drag accelerates airborne petals gradually, including after a gust ends.
            petal.vx = THREE.MathUtils.damp(petal.vx, 0.23 + wind.gust * 1.52 + Math.sin(angle) * 0.45, 3.8, dt);
            petal.vy = THREE.MathUtils.damp(petal.vy, petal.speed + 0.14 * Math.cos(angle * 1.6), 4, dt);
            petal.x += petal.vx * dt;
            petal.y -= petal.vy * dt;
            if (petal.y < -2.72) active.splice(i, 1);
        }
        mesh.count = active.length;
        active.forEach((petal, i) => {
            const angle = petal.age * 2 + petal.phase;
            transform.position.set(petal.x, petal.y, petal.depth + Math.cos(angle) * 0.08);
            transform.rotation.set(angle * 1.6, Math.cos(angle), angle + petal.vx);
            transform.scale.setScalar(petal.size * Math.min(1, petal.age * 6, (petal.y + 2.72) * 4));
            transform.updateMatrix();
            mesh.setMatrixAt(i, transform.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
    });

    return (
        <instancedMesh ref={petals} args={[null, null, capacity]} frustumCulled={false} raycast={() => null}>
            <shapeGeometry args={[shape, 5]} />
            <meshBasicMaterial color="#ff93ba" side={THREE.DoubleSide} toneMapped={false} />
        </instancedMesh>
    );
}
