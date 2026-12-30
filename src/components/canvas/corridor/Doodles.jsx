import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { PlaneGeometry, SRGBColorSpace, MathUtils } from 'three';

// Atlas order, X and Y at the resting camera, depth, size and pencil tilt.
// The wider gaps around the centre leave room for the greeting and waving hand.
const drawings = [
    ['Claude', -1.60, 1.17, 0.08, 0.30, -10],
    ['Java', 1.43, 0.55, -0.30, 0.31, -8],
    ['GPT', 1.52, -0.16, 0.36, 0.32, -16],
    ['Gemini', -1.25, -0.16, 0.28, 0.22, 9],
    ['Python', -1.64, 0.59, -0.26, 0.28, 12],
    ['VS Code', -0.98, -0.87, 0.38, 0.29, 15],
    ['Figma', 1.63, -0.86, -0.25, 0.26, -14],
    ['Codex', 2.06, 1.08, -0.39, 0.28, 12],
    ['GitHub', -2.11, -0.48, -0.56, 0.24, -12],
    ['DeepSeek', 2.17, 0.28, -0.58, 0.27, 16],
    ['Cursor', -2.20, 0.93, -1.06, 0.17, 17],
    ['Obsidian', -1.89, -0.94, -0.72, 0.21, -13],
    ['Notion', 2.38, -0.80, -0.35, 0.22, -12],
    ['Grok', -2.45, 0.06, -0.32, 0.21, 9],
    ['Grok Bot', 0.83, -0.50, -1.30, 0.165, -13],
    ['Antigravity', 0.84, -0.99, 0.33, 0.24, -12],
    ['Muse', 1.89, -0.60, -1.38, 0.17, 11],
    ['Google', -1.60, -0.57, -1.15, 0.16, -8],
    ['Anthropic', 1.24, -1.13, -0.24, 0.16, 12],
    ['Hugging Face', -0.66, -0.44, -1.41, 0.20, 8],
    ['OpenAI', -2.15, 0.33, -0.83, 0.43, 10],
    ['Airplane', 1.40, 1.40, 0.25, 0.48, -13],
    ['HUNNU', -0.83, 0.06, -1.63, 0.38, -8],
];

// Portrait screens have room above and below the title instead of beside it.
// Coordinates are fractions of the viewport at the end of the entrance move.
const portrait = {
    Claude: [0.15, 0.125], Java: [0.85, 0.445], GPT: [0.855, 0.683],
    Gemini: [0.125, 0.49], Python: [0.30, 0.411], 'VS Code': [0.225, 0.77],
    Figma: [0.74, 0.82], Codex: [0.72, 0.139], GitHub: [0.14, 0.63],
    DeepSeek: [0.93, 0.56], Cursor: [0.32, 0.153], Obsidian: [0.095, 0.846],
    Notion: [0.89, 0.765], Grok: [0.075, 0.722], 'Grok Bot': [0.68, 0.653],
    Antigravity: [0.295, 0.842], Muse: [0.87, 0.864], Google: [0.29, 0.688],
    Anthropic: [0.647, 0.752], 'Hugging Face': [0.276, 0.575], OpenAI: [0.133, 0.393],
    Airplane: [0.52, 0.135], HUNNU: [0.60, 0.397],
};

function tile(index) {
    const geometry = new PlaneGeometry(1, 1);
    const uv = geometry.attributes.uv;
    if (index < 21) {
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, (index % 5 + uv.getX(i)) / 5, (4 - Math.floor(index / 5) + uv.getY(i)) / 5);
        }
    }
    return geometry;
}

export default function Doodles() {
    const group = useRef();
    const aspect = useThree(state => state.size.width / state.size.height);
    const [graphite, airplane, crest] = useTexture([
        '/textures/corridor/decorations/pencil-marks.webp',
        '/textures/corridor/decorations/paper_airplane.webp',
        '/textures/corridor/decorations/hunnu.webp',
    ]);
    const tiles = useMemo(() => drawings.map((_, index) => tile(index)), []);
    const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
    useLayoutEffect(() => {
        for (const map of [graphite, airplane, crest]) {
            if (map.colorSpace !== SRGBColorSpace) {
                map.colorSpace = SRGBColorSpace;
                map.needsUpdate = true;
            }
        }
        return () => tiles.forEach(geometry => geometry.dispose());
    }, [graphite, airplane, crest, tiles]);

    useFrame(({ clock, camera }) => {
        const distance = camera.position.z - group.current.matrixWorld.elements[14];
        group.current.visible = distance <= 14 && distance >= -2;
        if (!group.current.visible) return;
        const time = reduced.matches ? 0 : clock.elapsedTime;
        const narrow = aspect < 1.05;
        const spread = Math.min(1, aspect / 1.58);
        const height = 6 / camera.projectionMatrix.elements[5];
        group.current.children.forEach((mesh, index) => {
            const [name, x, y, z, size, tilt] = drawings[index];
            const perspective = (3 - z) / 3;
            const phase = time * (0.54 + index % 5 * 0.07) + index * 2.39;
            const [screenX, screenY] = portrait[name];
            const offsetX = narrow ? (screenX - 0.5) * aspect * height : x * spread;
            const offsetY = narrow ? 0.18 + (0.5 - screenY) * height : y;
            const scale = perspective * size * MathUtils.clamp(spread, 0.49, 1);
            mesh.position.set(offsetX * perspective, 0.2 + (offsetY - 0.2) * perspective + 0.035 * Math.sin(phase), z);
            mesh.rotation.z = MathUtils.degToRad(tilt) + Math.cos(phase * 0.73) * 0.068;
            mesh.scale.setScalar(scale);
            const fade = MathUtils.smoothstep(distance - z, 0.35, 1.65);
            mesh.material.opacity = (name === 'HUNNU' ? 0.96 : 0.94 + Math.min(z, 0) * 0.135) * fade;
        });
    });

    return (
        <group ref={group}>
            {drawings.map(([name], index) => (
                <mesh key={name} name={name} geometry={tiles[index]}>
                    <meshBasicMaterial map={name === 'Airplane' ? airplane : name === 'HUNNU' ? crest : graphite}
                        transparent depthWrite={false} toneMapped={false} />
                </mesh>
            ))}
        </group>
    );
}
