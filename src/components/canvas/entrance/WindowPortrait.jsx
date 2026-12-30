import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Shape, ShapeGeometry } from 'three';

// Coordinates in the supplied portrait. Divide the waving arm at the
// shoulder and elbow, keeping the original pencil lines on both sides.
function cutout(points, originX, originY) {
    const outline = new Shape();
    points.forEach(([x, y], i) => {
        const draw = i === 0 ? 'moveTo' : 'lineTo';
        outline[draw](x - originX, originY - y);
    });
    const geometry = new ShapeGeometry(outline);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        uv.setXY(i, (position.getX(i) + originX - 455) / 576, 1 - (originY - position.getY(i) - 225) / 1200);
    }
    return geometry;
}

export default function WindowPortrait({ texture, hovering }) {
    const forearm = useRef();
    const parts = useMemo(() => ({
        torso: cutout([[455,225],[720,225],[720,487],[710,598],[723,890],[455,890]], 606, 339),
        sleeve: cutout([[694,474],[735,474],[841,579],[835,646],[708,613],[696,578]], 718, 544),
        hand: cutout([[826,581],[1030,456],[1030,561],[826,644]], 833, 614),
    }), []);
    useEffect(() => () => Object.values(parts).forEach(part => part.dispose()), [parts]);

    useFrame(({ clock }) => {
        const elapsed = clock.elapsedTime - hovering.current;
        const wave = elapsed > 0 && elapsed < 1.9
            ? Math.sin(elapsed * 11) * Math.sin(elapsed * Math.PI / 1.9) : 0;
        forearm.current.rotation.z = 0.35 + 0.21 * wave;
    });

    const ink = <meshBasicMaterial map={texture} transparent alphaTest={0.03} depthWrite={false} toneMapped={false} />;
    return (
        <group position={[0.237, 0.222, 0]} rotation={[0, 0, 0.08]} scale={0.0017}>
            <mesh geometry={parts.torso}>{ink}</mesh>
            <group position={[112, -205, 0.5]} rotation={[0, 0, 0.82]}>
                <mesh geometry={parts.sleeve}>{ink}</mesh>
                <mesh ref={forearm} position={[115, -70, 0.5]} geometry={parts.hand}>{ink}</mesh>
            </group>
        </group>
    );
}
