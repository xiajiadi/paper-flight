import { useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function SignSystem({ wind, ...props }) {
    const sign = useRef();
    const signTexture = useTexture('/textures/entrance/sign.webp');
    const mountTexture = useTexture('/textures/entrance/belka.webp');

    useFrame(() => {
        const angle = wind.motion.matches ? 0 : wind.sign.value;
        const { position, uv } = sign.current.attributes;
        // The top third is chain. Keep both hooks fixed, and translate
        // the rigid board along the arc travelled by the lower links.
        const sin = Math.sin(angle);
        const lift = 1 - Math.cos(angle);
        for (let i = 0; i < position.count; i++) {
            const y = 1 - uv.getY(i);
            const chain = Math.min(y, 0.34);
            const x = uv.getX(i) * 2 - 1;
            position.setXYZ(i, x + chain * sin, -y + chain * lift, -y * angle * 0.42);
        }
        position.needsUpdate = true;
    });

    return (
        <group {...props}>
            <mesh position={[-0.05, 2.05, 0.65]}>
                <planeGeometry args={[2.7, 0.4]} />
                <meshBasicMaterial color="#e0e0e0" map={mountTexture} transparent side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 1.9, 0.60]}>
                <planeGeometry ref={sign} args={[2, 1, 1, 12]} />
                <meshBasicMaterial color="#e0e0e0" map={signTexture} transparent side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
        </group>
    );
}
