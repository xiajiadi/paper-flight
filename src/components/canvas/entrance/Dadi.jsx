import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

const width = 0.94;
const height = width * 1.2;
const eyeY = height * (0.5 - 0.31);
const eyeX = [0.335, 0.665];

// The eye-free artwork has a gap along the inner eyelids. Only the
// outline and nose bridge are sampled from the complete drawing.
function prepareBody(lineArt, blank) {
    const canvas = document.createElement('canvas');
    canvas.width = lineArt.width;
    canvas.height = lineArt.height;
    const ctx = canvas.getContext('2d');
    // The transparent drawing consists of ink strokes only. Add paper
    // inside its silhouette so the brickwork stays behind the character.
    const silhouette = new Path2D([
        'M105 196Q121 84 224 51 Q232 5 249 43 Q291 -25 277 43 Q304 12 299 49',
        'Q398 78 419 196 Q444 203 462 260 Q499 332 485 381 L471 381',
        'Q495 398 469 437 Q454 451 440 437 L428 467 430 481 404 470',
        'Q390 468 368 444 L390 518 385 534 402 565 Q379 618 301 598',
        'Q280 586 282 549 L242 549 Q242 603 185 603 Q138 603 124 566',
        'L140 535 132 516 155 444 Q127 476 108 474 L95 482 84 436',
        'Q62 461 43 417 Q34 397 52 381 L35 380 Q23 341 65 261 Q84 207 105 196Z',
        'M125 350 L114 255 Q125 290 176 309 Q144 322 125 350Z',
        'M400 350 L411 255 Q390 294 347 309 Q380 322 400 350Z',
    ].join(' '));
    ctx.scale(2, 2);
    ctx.fillStyle = '#e3e2df';
    ctx.fill(silhouette, 'evenodd');
    ctx.resetTransform();
    ctx.drawImage(blank, 0, 0);
    // Use the line art outside the two eye openings, never its pupils.
    ctx.save();
    const openings = [
        'M263 376 C273 265 321 215 367 259 C406 303 427 421 409 465 C369 520 251 470 263 376Z',
        'M787 376 C777 265 729 215 683 259 C644 303 623 421 641 465 C681 520 799 470 787 376Z',
    ].join(' ');
    ctx.clip(new Path2D('M237 166H817V520H237Z ' + openings), 'evenodd');
    ctx.save();
    ctx.scale(2, 2);
    ctx.fill(silhouette, 'evenodd');
    ctx.restore();
    ctx.drawImage(lineArt, 0, 0);
    ctx.restore();
    ctx.fill(new Path2D(openings));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

export default function Dadi({ position }) {
    const [drawing, blank, pupil] = useLoader(THREE.TextureLoader, [
        '/textures/entrance/dadi_sitting_lineart_transparent.webp',
        '/textures/entrance/dadi_sitting_no_pupils_transparent.webp',
        '/textures/entrance/dadi_pupil.png',
    ]);
    const body = useMemo(() => prepareBody(drawing.image, blank.image), [drawing, blank]);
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
