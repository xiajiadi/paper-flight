import { cue } from '../../../utils/effects';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, MathUtils, DoubleSide, Vector3 } from 'three';
import { guidePoint, journey } from '../crabJourney';
import { useScene } from '../../../context/SceneContext';

function drawTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw?.(canvas.getContext('2d'));
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
}

function plant(seed) {
    return drawTexture(300, 400, c => {
        c.strokeStyle = '#56504a';
        c.lineWidth = 2;
        const ink = colour => { c.fillStyle = colour; c.fill(); c.stroke(); };
        const oval = (x,y,w,h,a,colour) => { c.beginPath(); c.ellipse(x,y,w,h,a,0,Math.PI*2); ink(colour); };
        for (let i=0;i<12;i++) {
            const a = (i-5.5) * .19;
            const len = 150 + 77 * Math.sin(i*1.78+seed);
            const x = 150 + Math.sin(a) * (91 + 30 * Math.sin(i+seed));
            const y = 283 - len * Math.cos(a);
            c.beginPath(); c.moveTo(150,305); c.quadraticCurveTo(145,y+38,x,y); c.stroke();
            for (let j=0;j<4;j++) {
                const side = j%2 ? 1 : -1;
                const u = j/5;
                oval(150+(x-150)*(1-u)**2+side*13,y+u*len,12,28,a+side*.72,
                    ['#9eaf87','#b6c59e','#879e8f'][(i+j)%3]);
            }
            if (i%2 === 0 && seed !== 3) {
                for (let j=0;j<6;j++) {
                    const turn = j*Math.PI/3;
                    oval(x+Math.sin(turn)*13,y+Math.cos(turn)*13,8,12,-turn,seed===1?'#edb1ab':'#fff8dc');
                }
                oval(x,y,7,7,0,'#f4bd58');
            }
        }
        c.beginPath(); c.moveTo(73,292); c.lineTo(88,378); c.quadraticCurveTo(150,401,212,378);
        c.lineTo(227,292); ink(['','#dca88a','#b3cbc5','#efe4c7'][seed]);
        c.beginPath(); c.roundRect(63,279,174,28,7); ink('#fcf2de');
        for (let i=0;i<16;i++) { c.beginPath(); c.moveTo(82+2*i,310); c.lineTo(95+2*i,372+i*.55); c.stroke(); }
    });
}

const spark = new Image();
spark.src = '/textures/studio/carry-0.svg';
function terminal(c,t) {
    c.fillStyle='#252636'; c.fillRect(0,0,640,360);
    c.fillStyle='#37394c'; c.fillRect(0,0,640,38);
    ['#ed927e','#f5d598','#9fcdb9'].forEach((v,i) => {
        c.fillStyle=v; c.beginPath(); c.arc(21+i*23,19,6,0,6.29); c.fill();
    });
    c.fillStyle='#eabab0'; c.font='18px monospace'; c.fillText('~/studio  ·  claude',210,25);
    c.fillStyle='#ef9973'; c.font='bold 40px monospace'; c.fillText('Claude Code',86,104);
    if (spark.naturalWidth) c.drawImage(spark,37,70,38,38);
    c.fillStyle='#f7f2e4'; c.font='24px monospace'; c.fillText('❯ 画一阵吹过桃子湖的风',38,158);
    const step = t % 8;
    const lines=['Read   Lake.jsx','Edit   Willow.jsx','Render ripples…'];
    for(let i=0;i<3;i++){
        if (step < i*2) break;
        c.fillStyle=step>i*2+1.7?'#98d6b4':'#f7cb7d';
        c.fillText((step>i*2+1.7?'✓ ':'· ')+lines[i],44,210+i*39);
    }
    c.fillStyle='#e39b6c'; c.fillRect(40,320,550*Math.min(1,step/6.5),5);
}

export default function Desk({ z, setCameraOverride }) {
    const projected = useMemo(() => new Vector3(), []);
    const screen = useRef(), hover = useRef(false), start = useRef(0), tick = useRef(-1);
    const { currentRoom, hasEntered } = useScene();
    const [map, ...pots] = useMemo(() => [drawTexture(640,360),plant(1),plant(2),plant(3)], []);
    useEffect(() => () => { map.dispose(); pots.forEach(p => p.dispose()); }, [map]);
    useFrame(({camera, clock}) => {
        const distance = camera.position.z - z;
        if (currentRoom || !hasEntered || distance < -.6 || distance > 18) { start.current = 0; return; }
        const now = clock.elapsedTime;
        if (Math.floor(now*9) !== tick.current) {
            tick.current = Math.floor(now*9);
            terminal(map.image.getContext('2d'),now);
            map.needsUpdate = true;
        }
        screen.current.getWorldPosition(projected).project(camera);
        if (Math.abs(projected.x) > .94 || projected.z > 1) return;
        if (journey.mode !== 'desk') start.current = now;
        const u = MathUtils.smoothstep(now-start.current, .88, 1.67);
        guidePoint('desk',screen.current,.25-.08*u,.34-.26*u,.015, {distance,hover:hover.current,inside:u});
    });
    const open = e => {
        e.stopPropagation();
        if (journey.door || journey.inspecting || currentRoom || !hasEntered || e.delta > 7) return;
        cue('keys');
        journey.inspecting = true;
        setCameraOverride?.(true);
        document.body.style.cursor = '';
        window.dispatchEvent(new CustomEvent('inspectChange',{detail:true}));
        window.dispatchEvent(new CustomEvent('deskOpen',{ detail: () => {
            journey.inspecting = false;
            setCameraOverride?.(false);
            window.dispatchEvent(new CustomEvent('inspectChange',{detail:false}));
        }}));
    };
    return <>
        <group rotation={[0,-.51,0]} position={[0,0,.025]} onClick={open}
            onPointerOver={e => {e.stopPropagation(); hover.current=true; cue('hover'); document.body.style.cursor='zoom-in';}}
            onPointerOut={() => {hover.current=false; document.body.style.cursor='';}}>
            <mesh position={[0,.16,0]}><boxGeometry args={[.105,.30,.07]} /><meshBasicMaterial color="#757571" /></mesh>
            <mesh position={[0,.018,0]}><boxGeometry args={[.46,.033,.23]} /><meshBasicMaterial color="#595955" /></mesh>
            <mesh position={[0,.50,0]}><boxGeometry args={[1.08,.66,.065]} /><meshBasicMaterial color="#37383b" /></mesh>
            <mesh position={[0,.5,.035]}><planeGeometry args={[1.065,.645]} /><meshBasicMaterial color="#dfded9" /></mesh>
            <mesh ref={screen} position={[0,.517,.039]}>
                <planeGeometry args={[1,.558]} /><meshBasicMaterial map={map} toneMapped={false} />
            </mesh>
            <mesh position={[0,.022,.253]}><boxGeometry args={[.61,.04,.158]} /><meshBasicMaterial color="#686866" /></mesh>
            {Array.from({length:4},(_,i)=><mesh key={i} position={[0,.045,.197+i*.037]}>
                <boxGeometry args={[.586,.008,.028]} /><meshBasicMaterial color="#e8e4db" /></mesh>)}
        </group>
        {pots.map((tex,i) => {
            const h=[.61,.46,.34][i];
            return <mesh key={i} rotation={[0,-.49,0]} position={[[ -.82, .78, .56 ][i], h / 2, i === 1 ? -.16 : .22]}>
                <planeGeometry args={[h*.75,h]} /><meshBasicMaterial map={tex} transparent alphaTest={.1} side={DoubleSide} />
            </mesh>;
        })}
        {['#b57f67','#adc2c8','#dfcda8'].map((v,i)=><mesh key={v} rotation={[0,.11*i,0]} position={[-.55,.037+.075*i,-.1]}>
            <boxGeometry args={[.38,.07,.29]} /><meshBasicMaterial color={v} />
        </mesh>)}
    </>;
}
