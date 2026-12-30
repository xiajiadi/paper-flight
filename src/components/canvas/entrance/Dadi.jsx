import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

const width = 0.94;
const height = width * 1.2;
const eyeY = height * (0.5 - 0.31);
const eyeX = [0.335, 0.665];

// The former canvas combination of both body drawings is static. Its
// original-resolution pixels are now served as one lossless texture. The
// two pupils remain separate geometry and retain the live pointer tracking.
export default function Dadi({ position }) {
    const [drawing, pupil] = useLoader(THREE.TextureLoader, [
        '/textures/entrance/dadi-composed.webp',
        '/textures/entrance/dadi_pupil.png',
    ]);
    const body = useMemo(() => {
        const canvas = document.createElement('canvas');
        canvas.width = drawing.image.width;
        canvas.height = drawing.image.height;
        canvas.getContext('2d').drawImage(drawing.image, 0, 0);
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        return map;
    }, [drawing]);
    useEffect(() => () => body.dispose(), [body]);
    const head = useRef();
    const gaze = useRef();
    const center = useMemo(() => new THREE.Vector3(), []);
    const motion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)'), []);
    const hasPointer = useRef(false);

    useEffect(() => {
        const track = e => { hasPointer.current = e.pointerType !== 'touch'; };
        window.addEventListener('pointermove', track);
        return () => window.removeEventListener('pointermove', track);
    }, []);

    useFrame(({ camera, pointer, size }, delta) => {
        const eyes = gaze.current.position;
        if (!hasPointer.current || motion.matches) {
            eyes.set(0, 0, 0);
            return;
        }
        head.current.getWorldPosition(center).project(camera);
        const dx = (pointer.x - center.x) * size.width / 2;
        const dy = (pointer.y - center.y) * size.height / 2;
        const pixelsPerUnit = camera.projectionMatrix.elements[5] * size.height /
            (2 * Math.max(0.1, camera.position.z - head.current.matrixWorld.elements[14]));
        const gain = Math.min(1 / (8 * pixelsPerUnit), width * 0.022 / (Math.hypot(dx, dy) || 1));
        eyes.x = THREE.MathUtils.damp(eyes.x, dx * gain, 7.7, delta);
        eyes.y = THREE.MathUtils.damp(eyes.y, dy * gain * 0.8, 7.7, delta);
    });

    return (
        <group position={position}>
            <mesh>
                <planeGeometry args={[width, height]} />
                <meshBasicMaterial map={body} transparent depthWrite={false} toneMapped={false} />
            </mesh>
            <group ref={head} position={[0, eyeY, 0.002]}>
                <group ref={gaze}>
                    {eyeX.map(x => (
                        <mesh key={x} position={[(x - 0.5) * width, 0, 0]} renderOrder={2}>
                            <planeGeometry args={[width * 0.128, width * 0.153]} />
                            <meshBasicMaterial map={pupil} transparent depthWrite={false} toneMapped={false} />
                        </mesh>
                    ))}
                </group>
            </group>
        </group>
    );
}
