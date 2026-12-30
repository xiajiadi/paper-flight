import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, MathUtils } from 'three';

function paintBee() {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#482d22';
    ctx.fillStyle = '#482d22';
    const legs = new Path2D('M64 100 Q53 127 38 119 M88 109 Q85 140 72 131 M110 109 Q117 136 129 128 M128 43 Q128 11 144 9 M146 49 Q155 19 173 27');
    ctx.stroke(legs);
    ctx.fill(new Path2D('M31 70 L2 84 L37 94Z'));
    const body = new Path2D();
    body.ellipse(86, 79, 64, 43, -0.12, 0, Math.PI * 2);
    const gold = ctx.createLinearGradient(0, 35, 0, 124);
    gold.addColorStop(0, '#fff08a');
    gold.addColorStop(0.48, '#ffce18');
    gold.addColorStop(1, '#ea9316');
    ctx.fillStyle = gold;
    ctx.fill(body);
    ctx.stroke(body);
    ctx.save();
    ctx.clip(body);
    ctx.lineWidth = 19;
    ctx.stroke(new Path2D('M54 29 Q28 72 61 134 M93 25 Q66 87 101 135'));
    ctx.restore();
    ctx.beginPath();
    ctx.arc(140, 75, 37, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#322221';
    ctx.beginPath();
    ctx.ellipse(150, 69, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.stroke(new Path2D('M150 91 Q159 96 166 86'));
    ctx.fillStyle = '#ff8659';
    ctx.beginPath();
    ctx.ellipse(130, 88, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

export default function GardenBee({ wind, flowers, visits }) {
    const bee = useRef();
    const wings = useRef();
    const texture = useMemo(paintBee, []);
    useEffect(() => () => texture.dispose(), [texture]);

    useFrame(() => {
        const time = wind.motion.matches ? 0.9 : wind.time;
        const cycle = time / 3.65;
        const index = Math.floor(cycle) % visits.length;
        const from = flowers[visits[index]];
        const to = flowers[visits[(index + 1) % visits.length]];
        const t = MathUtils.smoothstep(cycle % 1, 0.26, 0.97);
        const arc = 4 * t * (1 - t);
        const flight = Math.sin(Math.PI * t);
        const gust = wind.motion.matches ? 0 : wind.gust;
        const x = MathUtils.lerp(from.tipX, to.tipX, t) + arc * (gust * 0.14 + Math.sin(time * 5) * 0.045);
        const y = MathUtils.lerp(from.tipY, to.tipY, t) + 0.058 + arc * (0.23 + 0.045 * Math.sin(time * 6));
        bee.current.position.set(x, y, 0.075);
        bee.current.scale.x = Math.sign(to.x - from.x);
        bee.current.rotation.z = (0.26 - flight * 0.35) * -bee.current.scale.x;
        wings.current.scale.y = 0.69 + (0.12 + flight * 0.31) * Math.sin(time * 44);
    });

    return (
        <group ref={bee}>
            <group ref={wings} position={[-0.006, 0.021, 0]}>
                {[-0.25, 0.68].map(angle => (
                    <mesh key={angle} rotation-z={angle} position={[-0.045 * Math.sin(angle), 0.04, 0]} scale={[0.026, 0.052, 1]}>
                        <circleGeometry args={[1, 18]} />
                        <meshBasicMaterial color="#ddf7ff" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
                    </mesh>
                ))}
            </group>
            <mesh position={[0, 0, 0.001]}>
                <planeGeometry args={[0.178, 0.1335]} />
                <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
            </mesh>
        </group>
    );
}
