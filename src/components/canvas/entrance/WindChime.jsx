import { cue } from '../../../utils/effects';
import { useMemo, useRef, useEffect } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, TextureLoader } from 'three';

// Each tag has its own tilt and printable area in the supplied drawing.
// Keep the original </>, / and {} tags, lettering only the four duplicates.
function letterTags(image) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    // The source is transparent even inside the charms. Give the metal
    // and the hanging tags a paper backing so the ink stays legible.
    ctx.save();
    ctx.scale(image.width / 242, image.height / 450);
    ctx.fillStyle = '#ffafc3';
    for (const [x, y, size] of [[62,109,16],[158,108,10],[45,182,13],[155,182,15],
        [33,265,13],[108,285,11],[110,389,18]]) {
        for (let i = 0; i < 5; i++) {
            const angle = i * Math.PI * 0.4 - Math.PI / 2;
            ctx.beginPath();
            ctx.ellipse(x + size * 0.51 * Math.cos(angle), y + size * 0.51 * Math.sin(angle),
                size * 0.51, size * 0.36, angle, 0, 2 * Math.PI);
            ctx.fill();
        }
    }
    ctx.fillStyle = '#e5e4e0';
    ctx.fill(new Path2D('M38 128 Q63 103 164 120 L162 132 L38 141Z'));
    for (const [x,y,rx,ry] of [[80,231,21,23],[130,237,18,21],[57,302,11,16],
        [84,331,17,15],[149,326,14,17],[183,290,15,19],[213,354,13,16]]) {
        ctx.beginPath();
        ctx.ellipse(x,y,rx,ry,-0.15,0,Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    ctx.filter = 'contrast(1.22) saturate(1.6)';
    ctx.drawImage(image, -1, 0);
    ctx.drawImage(image, 1, 0);
    ctx.drawImage(image, 0, 0);
    ctx.filter = 'none';
    ctx.scale(image.width / 242, image.height / 450);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [x, y, tilt, w, h, symbol, size] of [
        [130, 239, 0.1, 26, 24, '#', 20],
        [184, 292, -0.34, 21, 20, '&', 17],
        [85, 331, -0.1, 27, 20, '=>', 16],
        [214, 355, -0.33, 16, 21, '*', 21],
    ]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.fillStyle = '#e5e4e0';
        ctx.fillRect(-w/2, -h/2, w, h);
        ctx.fillStyle = '#171615';
        ctx.font = 'bold ' + size + 'px monospace';
        ctx.fillText(symbol, 0, 1);
        ctx.restore();
    }
    // Reinforce fine pencil strokes when downsampled to the doorway.
    ctx.resetTransform();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(canvas, 0, 0);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
}

export default function WindChime({ wind }) {
    const source = useLoader(TextureLoader, '/textures/entrance/wind_chime_transparent.webp');
    const texture = useMemo(() => letterTags(source.image), [source]);
    useEffect(() => () => texture.dispose(), [texture]);
    const hook = useRef();
    const gust=useRef(wind.gustId);
    useFrame(() => {
        if (wind.gustId!==gust.current){
            gust.current=wind.gustId;
            cue('chime',{volume:.63});
        }
        hook.current.rotation.z = wind.motion.matches ? 0 : wind.chime.value;
        hook.current.position.x = 0.52 + wind.tree.value * 0.009;
    });
    return (
        <group ref={hook} position={[0.52, -0.51, 0.012]}>
            <mesh position={[0.081, -0.722, 0]} onPointerEnter={()=>cue('chime',{volume:.65})}
                onClick={e=>{e.stopPropagation();wind.chime.speed+=.35;cue('chime');}}>
                <planeGeometry args={[0.82, 1.52]} />
                <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} color="#fafafa" />
            </mesh>
        </group>
    );
}
