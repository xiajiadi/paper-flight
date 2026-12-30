import { cue } from '../../../utils/effects';
import GardenKitten from './GardenKitten';
import { useMemo, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { Vector3, Plane, Raycaster, MathUtils, PlaneGeometry, Shape, ShapeGeometry, SRGBColorSpace } from 'three';
import GardenBee from './GardenBee';

// Bounds in the 900 x 600 botanical sheet. Each plant grows from its bottom edge.
const lavender = [0, 4, 289, 285];
const daisies = [292, 6, 602, 285];
const cherry = [605, 1, 899, 286];
const bluebells = [1, 302, 283, 592];
const gardenias = [287, 302, 598, 592];
const apricot = [600, 302, 900, 592];

// Back row, middle clumps and a low border at the rim.
const planting = [
    [lavender, -1.04, 0.60, 0.64, -1],
    [cherry, -0.63, 0.58, 0.51, 1],
    [apricot, -0.25, 0.53, 0.46, -1],
    [lavender, 0.01, 0.40, 0.54, 1],
    [bluebells, 0.63, 0.53, 0.41, 1],
    [lavender, 1.03, 0.56, 0.60, 1],
    [bluebells, -1.10, 0.47, 0.35, -1],
    [daisies, -0.83, 0.55, 0.43, 1],
    [gardenias, -0.45, 0.48, 0.36, -1],
    [cherry, -0.09, 0.51, 0.35, 1],
    [daisies, 0.81, 0.48, 0.45, -1],
    [apricot, 1.11, 0.44, 0.36, 1],
    [gardenias, -1.19, 0.31, 0.22, 1],
    [bluebells, -0.64, 0.36, 0.23, 1],
    [daisies, -0.26, 0.29, 0.21, -1],
    [cherry, 0.61, 0.34, 0.26, -1],
    [gardenias, 1.01, 0.38, 0.24, 1],
    [gardenias, 0.29, 0.52, 0.32, 1],
    [bluebells, 0.09, 0.35, 0.22, 1],
    [apricot, 0.42, 0.39, 0.23, -1],
];
const visits = [7, 2, 10, 5, 9, 0, 1, 11];

function plant([bounds, x, width, height, direction], index) {
    const [left, top, right, bottom] = bounds;
    const geometry = new PlaneGeometry(width, height, 1, 8);
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
        const u = direction > 0 ? uv.getX(i) : 1 - uv.getX(i);
        uv.setXY(i, (left + u * (right - left)) / 900, 1 - (bottom - uv.getY(i) * (bottom - top)) / 600);
    }
    return { x, width, height, geometry, phase: index * 2.4, pressure: 0, velocity: 0, tipX: x, tipY: height - 0.1 };
}

// Retain just the original wood, using the original image coordinates.
function outline(points) {
    const path = new Shape();
    points.forEach(([x, y], i) => {
        const draw = i === 0 ? 'moveTo' : 'lineTo';
        path[draw]((x - 375) / 250, (225 - y) / 250);
    });
    const geometry = new ShapeGeometry(path);
    const { uv, position } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, position.getX(i) / 3 + 0.5, position.getY(i) / 1.8 + 0.5);
    }
    return geometry;
}

export default function WindowGarden({ wind, garden, pot }) {
    const atlas = useTexture('/textures/entrance/garden.webp');
    const flowers = useMemo(() => planting.map(plant), []);
    const trough = useMemo(() => outline([[30,247],[77,216],[78,241],[684,241],[681,215],[731,247],[731,342],[30,342]]), []);
    const planter = useRef();
    const contact = useMemo(() => ({
        plane: new Plane(), ray: new Raycaster(), point: new Vector3(),
    }), []);

    useLayoutEffect(() => {
        if (atlas.colorSpace !== SRGBColorSpace) {
            atlas.colorSpace = SRGBColorSpace;
            atlas.needsUpdate = true;
        }
        return () => {
            flowers.forEach(flower => flower.geometry.dispose());
            trough.dispose();
        };
    }, [atlas, flowers, trough]);

    useFrame(({ camera }, delta) => {
        const { point, plane, ray } = contact;
        const box = planter.current;
        box.getWorldPosition(point);
        plane.setComponents(0, 0, 1, -point.z);
        ray.setFromCamera(wind.feet, camera);
        const hit = ray.ray.intersectPlane(plane, point);
        if (hit) box.worldToLocal(point);
        garden.crabX = hit ? point.x : Infinity;
        garden.crabY = hit ? point.y : Infinity;
        // Choose a landing next to the cat in planter coordinates and project
        // it back to the screen, including when the viewport changes size.
        const side = garden.catX > 0 ? -1 : 1;
        garden.destination.set(garden.catX + side * 0.61, 0.235, 0);
        box.localToWorld(garden.destination).project(camera);
        garden.visible = Math.abs(garden.destination.x) < 0.93 && Math.abs(garden.destination.y) < 0.93;
        const wasPressed=garden.disturbed;
        garden.disturbed = false;
        const dt = Math.min(delta, 1 / 30);
        const time = wind.time;
        const travel = time / 3.65;
        const perch = visits[Math.floor(travel) % visits.length];
        const load = 1 - Math.min(1, Math.max(0, (travel % 1 - 0.22) * 7));
        flowers.forEach((flower, index) => {
            const { height, width, phase, geometry, x } = flower;
            const { position } = geometry.attributes;
            const breeze = wind.tree.value + 0.14 * Math.sin(time * 2.5 + phase);
            const offset = x - garden.crabX;
            const underfoot = !wind.airborne && garden.crabY >= -0.06 && garden.crabY <= height + 0.025;
            const weight = underfoot ? 1 - MathUtils.smoothstep(Math.abs(offset), 0.05, width * 0.75) : 0;
            if (weight > 0.22 && Math.abs(x - garden.catX) < 1.25) garden.disturbed = true;
            flower.velocity += (125 * (weight - flower.pressure) - 11 * flower.velocity) * dt;
            flower.pressure += flower.velocity * dt;
            const catOffset = x - garden.catX;
            const parting = Math.exp(-Math.pow(catOffset / 0.29, 2)) * (garden.peek ?? 1);
            const target = wind.motion.matches ? 0 : breeze * height * height * 0.39
                + Math.sign(offset) * flower.pressure * 0.06 + catOffset * parting * 0.53;
            // Tall stems flex more, then trail the breeze as it moves across the box.
            flower.tipX += (x + target - flower.tipX) * (1 - Math.exp(-delta * (9 - height * 5 - x)));
            const lean = flower.tipX - x;
            const dip = (lean * lean) / (2 * height) + (index === perch ? load * 0.02 : 0)
                + height * (0.43 * flower.pressure + 0.23 * parting);
            flower.tipY = height - 0.105 - dip;
            for (let i = 0; i < position.count; i++) {
                const t = 1 - Math.floor(i / 2) / 8;
                const flex = t * t;
                position.setXYZ(i, (i % 2 - 0.5) * width + lean * flex, t * height - dip * flex, 0);
            }
            position.needsUpdate = true;
        });
        if(!wasPressed && garden.disturbed && garden.visible)cue('leaf',{volume:.53});
    }, -1);

    const pencil = <meshBasicMaterial map={pot} color="#e0e0e0" alphaTest={0.01} transparent depthWrite={false} />;
    return (
        <group ref={planter} onPointerEnter={()=>cue('leaf',{volume:.58})} onClick={event => {
            event.stopPropagation();
            cue('leaf');
            garden.nudge = wind.time;
            if (Number.isFinite(garden.visitAt)) garden.visitAt = Math.min(garden.visitAt, wind.time + 0.8);
        }}>
            {flowers.map(({ x, geometry }, index) => (
                <mesh key={index} geometry={geometry} position={[x, -0.104, index < 12 ? index * 0.001 : 0.027 + (index - 12) * 0.001]}>
                    <meshBasicMaterial map={atlas} alphaTest={0.08} transparent depthWrite={false} toneMapped={false} />
                </mesh>
            ))}
            <GardenKitten garden={garden} wind={wind} />
            <mesh geometry={trough} position-z={0.042}>{pencil}</mesh>
            <GardenBee wind={wind} flowers={flowers} visits={visits} />
        </group>
    );
}
