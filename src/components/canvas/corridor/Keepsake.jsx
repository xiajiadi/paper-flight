import { cue } from '../../../utils/effects';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { MathUtils, Quaternion, Euler, Vector3 } from 'three';
import { useScene } from '../../../context/SceneContext';
import { guidePoint, journey } from '../crabJourney';

const {smoothstep,lerp}=MathUtils;
export default function Keepsake({wallX,floorY,z,setCameraOverride}) {
    const group=useRef(), hover=useRef(false), age=useRef(0);
    const [open,setOpen]=useState(false);
    const {currentRoom,hasEntered}=useScene();
    const [frame,portrait]=useTexture(['/textures/corridor/ramkanazdjeciemala.webp','/textures/corridor/desk-portrait.webp']);
    const rig=useMemo(()=>({
        home:new Vector3(wallX-.35,floorY+1.258,z),
        rotation:new Quaternion().setFromEuler(new Euler(-.045,-.61,0)),
        q:new Quaternion(), tilt:new Quaternion(), axis:new Euler(), p:new Vector3(), screen:new Vector3(),
    }),[wallX,floorY,z]);
    useEffect(()=>{
        if(!open) return;
        const key=e=>{ if(e.key==='Escape') setOpen(false); };
        journey.inspecting=true;
        setCameraOverride?.(true);
        window.dispatchEvent(new CustomEvent('inspectChange',{detail:true}));
        window.addEventListener('keydown',key);
        return ()=>{
            window.removeEventListener('keydown',key);
            journey.inspecting=false;
            setCameraOverride?.(false);
            window.dispatchEvent(new CustomEvent('inspectChange',{detail:false}));
            document.body.style.cursor='';
        };
    },[open,setCameraOverride]);
    useFrame(({camera,pointer,size},dt)=>{
        const m=group.current;
        const distance=camera.position.z-z;
        if(!hasEntered || currentRoom || distance>18 || distance<-.4) { age.current=0;return; }
        const target=.82;
        const view=2*target/camera.projectionMatrix.elements[5];
        const scale=open?Math.min(view*.96,view*camera.aspect*1.27):.66;
        rig.q.copy(rig.rotation);rig.p.copy(rig.home);
        if(open){
            camera.getWorldDirection(rig.p).multiplyScalar(target).add(camera.position);
            rig.tilt.setFromEuler(rig.axis.set(-pointer.y*.065,pointer.x*.082,0));
            rig.q.copy(camera.quaternion).multiply(rig.tilt);
        }
        const a=1-Math.exp(-dt*7.8);
        m.position.lerp(rig.p,a);
        m.scale.setScalar(lerp(m.scale.x,scale,a));
        m.quaternion.slerp(rig.q,a);
        m.getWorldPosition(rig.screen).project(camera);
        if(!open && (Math.abs(rig.screen.x)>.96 || rig.screen.z>1)) return;
        if(journey.mode==='keepsake') age.current+=Math.min(dt,.07);
        else age.current=0;
        const time=age.current;
        const enter=smoothstep(time,.77,1.39);
        const walk=smoothstep(time,1.36,2.18);
        const x=.18+.037*enter-.167*walk;
        const y=.365-.35*enter-.076*walk+.06*Math.sin(Math.PI*enter);
        const width=size.height*camera.projectionMatrix.elements[5]*m.scale.x/
            (2*Math.max(.2,-rig.screen.copy(m.position).applyMatrix4(camera.matrixWorldInverse).z));
        guidePoint('keepsake',m,x,y,.026,{distance,open,hover:hover.current,
            span:MathUtils.clamp(width*(.245-.106*enter),open?40:23,open?109:58),
            action:time<.77?'look':time<2.2?'walk':time%5.5<4?'wave':'look'});
    });
    return <group ref={group} scale={.66} position={rig.home} quaternion={rig.rotation}
        onPointerOver={e=>{e.stopPropagation();hover.current=true;document.body.style.cursor=open?'zoom-out':'zoom-in';}}
        onPointerOut={()=>{hover.current=false;document.body.style.cursor='';}}
        onClick={e=>{
            e.stopPropagation();
            if(currentRoom || journey.door || !hasEntered || e.delta>6 || (journey.inspecting&&!open))return;
            cue('wood',{volume:.63});
            setOpen(!open);
        }}>
        <mesh><planeGeometry args={[.62,.79]}/><meshBasicMaterial map={frame} color="#e6e1db" transparent alphaTest={.16}/></mesh>
        <mesh position={[0,.03,.008]}><planeGeometry args={[.445,.557]}/>
            <meshBasicMaterial map={portrait} color="#f2f0ee" toneMapped={false}/>
        </mesh>
    </group>;
}
