import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector2 } from 'three';

function spring() {
    return { value: 0, speed: 0 };
}

// Semi-implicit integration. Bound the step when a tab resumes or WebGL stalls.
function respond(body, target, frequency, damping, dt) {
    body.speed += ((target - body.value) * frequency ** 2 - damping * body.speed) * dt;
    body.value += body.speed * dt;
}

function airflow(t, duration) {
    const surge = MathUtils.smoothstep(t, 0, 0.78);
    const decay = 1 - MathUtils.smoothstep(t, duration * 0.37, duration);
    return surge * decay * (0.92 + 0.08 * Math.sin(t * 5.3));
}

export default function useEntranceWind(ready) {
    const wind = useMemo(() => ({
        motion: window.matchMedia('(prefers-reduced-motion: reduce)'),
        time: 0, next: 3, duration: 3.4, gust: 0, gustId: 0,
        tree: spring(), chime: spring(), sign: spring(), branch: spring(),
        feet: new Vector2(), onTree: false, step: 0, drop: null,
    }), []);

    useFrame((_, delta) => {
        if (!ready || wind.motion.matches) return;
        const dt = Math.min(delta, 0.1);
        wind.time += dt;
        if (wind.time > wind.next + wind.duration + 1.5) {
            wind.next = wind.time + MathUtils.randFloat(6, 12);
            wind.duration = MathUtils.randFloat(2.8, 4.2);
        }
        const t = wind.time - wind.next;
        const breeze = 0.16 * Math.sin(wind.time * 1.57) + 0.085 * Math.sin(wind.time * 2.32);
        const gust = airflow(t, wind.duration);
        if (gust > 0.44 && wind.gust <= 0.44) wind.gustId++;
        wind.gust = gust;
        const steps = Math.ceil(dt * 90);
        for (let i = 0; i < steps; i++) {
            const h = dt / steps;
            respond(wind.tree, breeze + gust, 4.9, 4.1, h);
            respond(wind.chime, breeze * 0.15 + 0.2 * airflow(t - 0.12, wind.duration), 3.7, 1.25, h);
            respond(wind.sign, breeze * 0.12 + 0.18 * airflow(t - 0.34, wind.duration), 3.2, 2.45, h);
            respond(wind.branch, wind.onTree ? 0.04 : 0, 13, 6.5, h);
        }
    }, -3);
    return wind;
}
