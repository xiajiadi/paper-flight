import { useEffect, useMemo } from 'react';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { PlaneGeometry, RepeatWrapping, ClampToEdgeWrapping, DoubleSide, FrontSide, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the tile transforms into the vertices and UVs. One draw per surface,
// with the original alternating grain, side strips and gaps for the hinged doors.
function panel(width, height, u = 1, v = 1, offset = 0) {
    const plane = new PlaneGeometry(width, height);
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, offset + uv.getY(i) * v);
    return plane;
}

function buildShell(start, end, origin, doors) {
    const floors = [], ceilings = [], walls = [], boards = [];
    const halfHeight = 1.75;
    for (let z = Math.floor(start / 10) * 10 - 3; z + 5 > end; z -= 10) {
        const flipped = Math.abs(Math.round(z / 10)) % 2 === 1;
        const reflect = flipped ? -1 : 1;
        const turn = flipped ? Math.PI : 0;
        for (const x of [-3, 0, 3]) {
            const width = x ? 1 : 5;
            floors.push(panel(10, width, 1, width / 5, x > 0 ? .8 : 0)
                .scale(reflect, 1, 1).rotateZ(Math.PI / 2 + turn).rotateX(-Math.PI / 2)
                .translate(x, -halfHeight, z));
        }
        ceilings.push(panel(7, 10, 3.5, 5).scale(reflect, 1, 1).rotateZ(turn)
            .rotateX(Math.PI / 2).translate(0, halfHeight, z));
    }
    for (const side of ['left', 'right']) {
        const normal = side === 'left' ? 1 : -1;
        const yaw = normal * Math.PI / 2, x = -normal * 3.5;
        let cursor = start;
        function fill(to, trimHigh, trimLow) {
            const width = cursor - to;
            if (width <= 0) return;
            const z = (cursor + to) / 2;
            walls.push(panel(width, 3.5, width / 2, 1.75).rotateY(yaw).translate(x, 0, z));
            const length = width - trimHigh - trimLow;
            boards.push(panel(length, .15, width / (1582 / 94 * .15)).rotateY(yaw)
                .translate(x + normal * .01, -halfHeight + .075, z + (trimLow - trimHigh) / 2));
        }
        const positions = doors.filter(d => d.side === side).map(d => origin + d.relativeZ).sort((a,b) => b-a);
        for (const z of positions) {
            if (z + 2 > cursor || z - 2 < end) continue;
            fill(z + 2, 0, .5);
            cursor = z - 2;
        }
        fill(end, cursor === start ? 0 : .5, 0);
    }
    return [floors, ceilings, walls, boards].map(parts => parts.length ? mergeGeometries(parts) : null);
}

export default function CorridorWalls({ zStart = 10, length = 80, doorPositions = [], zClip = 100000 }) {
    const floor = useTexture('/textures/corridor/kawalekpodlogi.webp');
    const board = useTexture('/textures/corridor/texturadoprogow.webp');
    const wall = useTexture('/textures/corridor/wall_texture.webp');
    const ceiling = useTexture('/textures/corridor/ceiling_texture.webp');
    floor.wrapS = floor.wrapT = ClampToEdgeWrapping;
    board.colorSpace = SRGBColorSpace;
    for (const map of [ceiling, wall, board]) map.wrapS = map.wrapT = RepeatWrapping;
    const start = Math.min(zStart, zClip);
    const end = zStart - length;
    const shell = useMemo(() => start > end ? buildShell(start, end, zStart, doorPositions) : [],
        [start, end, zStart, doorPositions]);
    useEffect(() => () => shell.forEach(g => g?.dispose()), [shell]);
    const textures = [floor, ceiling, wall, board];
    return <group>{shell.map((geometry, i) => geometry && <mesh key={geometry.uuid}>
        <primitive attach="geometry" object={geometry} />
        <meshBasicMaterial color="#e0e0e0" map={textures[i]} side={i === 2 ? FrontSide : DoubleSide} />
    </mesh>)}</group>;
}
