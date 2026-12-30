import { journey, guidePoint } from '../crabJourney';
import { useScene } from '../../../context/SceneContext';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { DoubleSide, MathUtils, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';

import { advanceCompanion, createCompanion, greet, placeCompanion, width as crabWidth } from './shoulderCrab';

const { smoothstep, damp } = MathUtils;

// Joint positions are measured in the portrait's original 1504 x 1424 grid.
// Rotating from wrist back to shoulder keeps the hand attached at every pose.
const wrist = [946, 542];
const elbow = [834, 615];
const shoulder = [706, 540];
const neck = [612, 439];

function rotate(point, [cx, cy], radians) {
    const x = point.x - cx;
    const y = point.y - cy;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    point.x = cx + x * cos + y * sin;
    point.y = cy - x * sin + y * cos;
}

function setJoint(joint, x, y) {
    const arm = smoothstep(x, 706, 764) * (1 - smoothstep(y, 645, 695));
    joint.x = x;
    joint.y = y;
    joint.arm = arm;
    joint.hand = arm * smoothstep(x, 924, 960);
    joint.forearm = arm * smoothstep(x, 810, 853);
    joint.head = 1 - smoothstep(y, 413, 475);
    joint.chest = smoothstep(1410 - y, 0, 650);
    return joint;
}

function createPortrait() {
    const geometry = new PlaneGeometry(1, 1, 48, 88);
    const { uv } = geometry.attributes;
    const joints = [];
    for (let i = 0; i < uv.count; i++) {
        const x = 455 + uv.getX(i) * 576;
        const y = 225 + (1 - uv.getY(i)) * 1200;
        joints.push(setJoint({}, x, y));
    }
    return { geometry, joints, point: new Vector3(), anchorJoint: {}, lastPose: [NaN, NaN, NaN, NaN, NaN] };
}

function pose({ geometry, joints, point, anchorJoint, lastPose }, { age: time, wave, swing, anchor }) {
    // Do not upload or recompute thousands of identical vertices while the
    // portrait is outside its animation range. The full rig is still used
    // for every actual animation frame and on the first visible frame.
    if (lastPose[0]===time && lastPose[1]===wave && lastPose[2]===swing && lastPose[3]===anchor.x && lastPose[4]===anchor.y) return point;
    lastPose[0]=time; lastPose[1]=wave; lastPose[2]=swing; lastPose[3]=anchor.x; lastPose[4]=anchor.y;
    setJoint(anchorJoint, anchor.x, anchor.y);
    const { position } = geometry.attributes;
    const breath = Math.sin(time * 2.15);
    const lean = Math.sin(time * 1.35) * 0.011;
    const nod = -0.045 * wave + 0.025 * Math.sin(time * 1.8);
    // Apply the exact same arm and breathing motion to the crab's foothold.
    for (let i = 0; i <= joints.length; i++) {
        const joint = i === joints.length ? anchorJoint : joints[i];
        point.set(joint.x, joint.y, 0);
        if (joint.arm) {
            rotate(point, wrist, joint.hand * wave * (0.27 + 0.27 * swing));
            rotate(point, elbow, joint.forearm * wave * (0.57 + 0.21 * swing));
            rotate(point, shoulder, joint.arm * (wave * 0.31 + 0.03 * breath));
        }
        if (joint.head) rotate(point, neck, nod * joint.head);
        const x = (point.x - 609) / 576 + lean * joint.chest;
        const y = (825 - point.y) / 576 + 0.009 * breath * joint.chest;
        const z = joint.arm * wave * 0.065 + joint.head * 0.016;
        if (joint === anchorJoint) point.set(x, y, z);
        else position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    return point;
}

export default function Avatar({ position }) {
    const { hasEntered, isInRoom } = useScene();
    const landing = useMemo(() => new Vector3(), []);
    const group = useRef();
    const crab = useRef();
    const companion = useMemo(createCompanion, []);
    useEffect(() => () => companion.map.dispose(), [companion]);
    const origin = useMemo(() => new Vector3(), []);
    const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
    const portrait = useMemo(createPortrait, []);
    const initialized = useRef(false);
    const texture = useTexture('/textures/common/jiadi.svg');
    useLayoutEffect(() => {
        if (texture.colorSpace !== SRGBColorSpace) {
            texture.colorSpace = SRGBColorSpace;
            texture.needsUpdate = true;
        }
        return () => portrait.geometry.dispose();
    }, [portrait, texture]);

    useFrame(({ camera }, delta) => {
        const rig = group.current;
        const distance = camera.position.z - rig.getWorldPosition(origin).z;
        // The open doors reveal the portrait before the camera is in animation range.
        // Pose the unit plane once at full proportions even at the far end of the hall.
        const from = journey.departure;
        const flight = !hasEntered && from && distance > 0 && distance < 24;
        crab.current.visible = ((hasEntered && (!journey.mode || journey.mode === 'shoulder')) || !!flight) && !isInRoom && !journey.inspecting && distance > 0 && distance < 24;
        const distant = distance > 15 || distance < -2;
        if (distant && initialized.current && !flight) return;
        const proximity = Math.max(0, 1 - (distance / (distance > 0 ? 3 : 2)) ** 2);
        rig.position.x = damp(rig.position.x, position[0] - 1.5 * proximity, 6, delta);
        rig.rotation.y = -0.38 * proximity;
        const scale = camera.aspect < 1.05 ? 0.85 : 1;
        rig.scale.setScalar(scale);
        const dt = !distant && distance < 4.7 && !reduced.matches ? Math.min(delta, 0.1) : 0;
        advanceCompanion(companion, dt);
        const foot = pose(portrait, companion);
        placeCompanion(crab.current, companion, foot);
        const sprite = crab.current;
        sprite.scale.setScalar(1);
        sprite.material.depthTest = !flight;
        if (flight && !reduced.matches) {
            const t = (performance.now() - from.start) / 1000;
            const run = smoothstep(t, 0, 0.92);
            const jump = smoothstep(t, 0.92, 1.94);
            landing.copy(sprite.position);
            rig.localToWorld(landing).project(camera);
            landing.x = MathUtils.lerp(MathUtils.lerp(from.x, 0.04, run), landing.x, jump);
            landing.y = MathUtils.lerp(MathUtils.lerp(from.y, -0.48, run) + 0.16 * Math.sin(Math.PI * run),
                landing.y, jump) + 0.41 * Math.sin(Math.PI * jump);
            rig.worldToLocal(landing.unproject(camera));
            sprite.position.copy(landing);
            sprite.scale.setScalar(MathUtils.lerp(distance * 0.41 / scale, 1, jump));
            sprite.rotation.z = (from.x > 0 ? 1 : -1) * Math.sin(Math.PI * run) * 0.32;
        }
        if (distance > .2 && distance < 18) guidePoint('shoulder', sprite);
        initialized.current = true;
    });

    return (
        <group ref={group} position={position}>
            <mesh geometry={portrait.geometry} onPointerEnter={() => greet(companion)}>
                <meshBasicMaterial map={texture} transparent side={DoubleSide} alphaTest={0.38}
                    depthWrite={false} toneMapped={false} color="#e6e6e6" />
            </mesh>
            <mesh ref={crab} renderOrder={1}>
                <planeGeometry args={[crabWidth, crabWidth * 42 / 52]} />
                <meshBasicMaterial map={companion.map} transparent depthWrite={false} toneMapped={false} />
            </mesh>
        </group>
    );
}
