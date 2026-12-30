import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

// Baked once from the original full-resolution canvas composition. The
// separate 1-bit hit map is generated from the original getImageData pixels,
// preserving exactly which points bend a branch and trigger falling flowers.
export default function BlossomTree({ wind }) {
    const [art, hits] = useLoader(THREE.TextureLoader, [
        '/textures/entrance/tree-composed.webp',
        '/textures/entrance/tree-hit-mask.png',
    ]);
    const { texture, pixels } = useMemo(() => {
        const canvas = document.createElement('canvas');
        canvas.width = art.image.width;
        canvas.height = art.image.height;
        canvas.getContext('2d').drawImage(art.image, 0, 0);
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        const hitCanvas = document.createElement('canvas');
        hitCanvas.width = hits.image.width;
        hitCanvas.height = hits.image.height;
        const hitCtx = hitCanvas.getContext('2d');
        hitCtx.drawImage(hits.image, 0, 0);
        return { texture: map, pixels: hitCtx.getImageData(0, 0, hitCanvas.width, hitCanvas.height) };
    }, [art, hits]);

    useEffect(() => () => texture.dispose(), [texture]);
    const tree = useRef();
    const contact = useMemo(() => ({
        ray: new THREE.Raycaster(), point: new THREE.Vector3(), plane: new THREE.Plane(),
        last: new THREE.Vector2(), step: -1, lastDrop: 0,
    }), []);

    useFrame(({ camera }) => {
        const mesh = tree.current;
        const moving = !wind.motion.matches;
        const { position, uv } = mesh.geometry.attributes;
        const { ray, plane, point, last } = contact;
        // Project the crab's feet onto this plane, accounting for the camera
        // and the tree's parallax. Empty pixels between branches do not bend.
        mesh.getWorldPosition(point);
        plane.normal.set(0, 0, 1);
        plane.constant = -point.z;
        ray.setFromCamera(wind.feet, camera);
        const hit = ray.ray.intersectPlane(plane, point);
        if (hit) mesh.worldToLocal(point);
        const px = Math.floor((point.x / 6 + 0.5) * pixels.width);
        const py = Math.floor((0.5 - point.y / 8) * pixels.height);
        const index = (py * pixels.width + px) * 4;
        const inCrown = moving && hit && !wind.airborne && px >= 0 && px < pixels.width &&
            py >= 0 && py < pixels.height && pixels.data[index] > 127;

        if (inCrown) {
            last.set(point.x, point.y);
            if (!wind.onTree || contact.step !== wind.step) {
                wind.branch.speed += wind.onTree ? 0.095 : 0.54;
                contact.step = wind.step;
                if (wind.time > contact.lastDrop + 0.24) {
                    wind.drop = { x: point.x, y: point.y };
                    contact.lastDrop = wind.time;
                }
            }
        }
        wind.onTree = Boolean(inCrown);

        const bend = moving ? wind.tree.value : 0;
        const weight = moving ? wind.branch.value : 0;
        for (let i = 0; i < position.count; i++) {
            const x = (uv.getX(i) - 0.5) * 6;
            const y = (uv.getY(i) - 0.5) * 8;
            const reach = THREE.MathUtils.smoothstep(y, -0.8, 1.9);
            const twig = THREE.MathUtils.smoothstep(Math.abs(x + 0.4), 0.25, 2.1);
            const flexibility = reach * 0.088 + twig * THREE.MathUtils.smoothstep(y, -0.63, 0.15) * 0.065;
            const ripple = Math.sin(wind.time * 3.2 - x * 1.7 + y * 2.6) * 0.15;
            const local = weight * Math.exp(-((x - last.x) ** 2 + (y - last.y) ** 2) * 2.8);
            const trunk = THREE.MathUtils.smoothstep(y, -2.8, -0.45);
            const dx = bend * (0.009 * trunk + flexibility * (1 + ripple)) + weight * trunk * 0.18;
            position.setXYZ(i, x + dx, y - local - dx * dx * 0.85, 0);
        }
        position.needsUpdate = true;
    }, -1);

    return (
        <mesh ref={tree}>
            <planeGeometry args={[6, 8, 38, 52]} />
            <meshBasicMaterial map={texture} color="#e0e0e0" transparent alphaTest={0.01} depthWrite={false} />
        </mesh>
    );
}
