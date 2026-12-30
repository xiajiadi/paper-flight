import { cue } from '../../../utils/effects';
import { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { DoubleSide, MathUtils, Vector3 } from 'three';
import { useScene } from '../../../context/SceneContext';
import { guidePoint, journey } from '../crabJourney';
import { spring } from '../inkWash';

const {smoothstep,clamp}=MathUtils;
const perch=[.34,.42];
// Points on the original 472 × 782 sketch, measured from the upper left.
// One hinge per blossom or leaf. The stem attachment stays still.
const joints=[
    [318,309,24,321,330],[353,284,24,334,304],[397,268,26,375,287],
    [382,313,17,365,307],[373,245,17,359,268],[344,341,16,331,326],
    [311,264,15,315,286],[271,319,24,288,340],[301,350,15,310,337],
    [367,371,24,351,389],[243,350,22,250,372],[402,342,18,387,351],
    [289,287,14,297,305],[234,225,25,249,250],[415,298,15,404,312],
    [235,58,24,236,80],[302,105,25,296,129],[145,152,24,164,168],
    [116,275,24,123,296],[48,271,23,65,284],[350,197,23,333,212],
    [427,211,20,417,228],[63,386,16,79,389],[342,427,13,338,413],
    [89,118,23,80,132],[155,325,17,165,339],[233,263,18,243,246],
];
// Only the few pixels surrounding a hinge follow its spring. Each joint
// has its own inertia, rest angle and phase. No force is applied to the trunk.
function rigCanopy(geometry){
    const pos=geometry.attributes.position;
    const blades=joints.map(([cx,cy,r,px,py],i)=>({
        x:0,v:0,points:[],phase:i*2.399,rate:84+i%5*19,
        load:Math.max(0,1-Math.hypot(cx-325,cy-280)/84)**1.4,
        cx,cy,r,px,py
    }));
    for(let i=0;i<pos.count;i++){
        const x=(pos.getX(i)/1.8+.5)*472, y=(.5-pos.getY(i)/2.98)*782;
        if(y>460) continue;
        let best=1, joint;
        for(const b of blades){
            const cost=((x-b.cx)**2+(y-b.cy)**2)/(b.r*b.r);
            if(cost<best){best=cost;joint=b;}
        }
        if(!joint)continue;
        const w=(1-smoothstep(best,.22,1))*.00381;
        joint.points.push([i,pos.getX(i),pos.getY(i),(y-joint.py)*w,(x-joint.px)*w]);
    }
    return blades;
}
// The vertex-to-hinge table is identical in every repeated corridor.
// Prepare it while the corridor is still hidden, not on the first scroll
// reaching the tree. Only the spring state belongs to each individual tree.
let sharedCanopy;
const newCanopy = geometry => (sharedCanopy ??= rigCanopy(geometry)).map(blade => ({ ...blade, x:0, v:0 }));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const sprays=[[.34,.42],[-.45,.58],[.62,.18],[-.65,.2],[.08,1.1],[.54,.94],[-.19,.76]];
const colours=['#ec738c','#ffb0b5','#f4acaf','#fff0de','#ed6887'];
function makeTree(){
    return {
        clock:0, next:2, age:0, stage:0, cursor:0, point:new Vector3(),
        twig:{x:0,v:0}, petals:Array.from({length:21},()=>({age:100})),
    };
}

function release(s,index,count) {
    for(let i=0;i<count;i++){
        const [x,y]=sprays[index];
        const p=s.petals[s.cursor++%s.petals.length];
        Object.assign(p,{age:0,x:x+(Math.random()-.5)*.16,y:y+(Math.random()-.5)*.15,
            z:.045+Math.random()*.04,vx:(Math.random()-.48)*.44,vy:Math.random()*.2,
            flutter:3.5+Math.random()*2.1,phase:6.28*Math.random(),size:.023+Math.random()*.019});
    }
}

export default function Crabapple({x,y,z}) {
    const {hasEntered,currentRoom}=useScene();
    const tree=useTexture('/textures/corridor/crabapple.webp');
    const root=useRef(), twigs=useRef(), geometry=useRef(), loose=useRef([]), hover=useRef(false);
    const s=useMemo(makeTree,[]);
    useLayoutEffect(() => { s.blades = newCanopy(geometry.current); }, [s]);
    const shade=useMemo(()=>shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            float pot=1.-smoothstep(.247,.271,vMapUv.y);
            float grey=dot(diffuseColor.rgb,vec3(.299,.587,.114));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(grey*.66+.014),pot);
        `);
    },[]);
    useFrame(({camera,pointer},delta)=>{
        const d=camera.position.z-z, dt=Math.min(.065,delta);
        if(currentRoom || !hasEntered || d<.25 || d>21) {
            s.age=0;s.stage=0;return;
        }
        if(journey.inspecting) {
            hover.current=false;
            if(journey.visitedTree===twigs.current)journey.visitedTree=null;
        }
        const blades=d<12 ? s.blades : [];
        const t=s.clock+=dt, carrying=journey.mode==='blossom';
        s.age=carrying?s.age+dt:0;
        const age=s.age;
        const stage=age>3.85?4:age>2.48?3:age>1.38?2:age>.64?1:0;
        if(stage!==s.stage){
            s.stage=stage;
            if(stage===1||stage===3)cue('leaf',{volume:stage===3?.85:.5});
            const kick=[0,-1,-1.35,1.6,-.6][stage];
            s.twig.v+=kick*.37;
            for(const b of blades) b.v+=kick*b.load*(5+3*Math.sin(b.phase));
            if(stage && !reduced.matches) release(s,0,[0,2,2,5,2][stage]);
        }
        if(t>s.next && !reduced.matches){
            release(s,Math.floor(Math.random()*sprays.length),1);
            s.next=t+1.55+Math.random()*1.9;
        }
        const wind=reduced.matches?0:.009*Math.sin(t*1.62)+.004*Math.sin(t*2.31);
        const tip=spring(s.twig,stage?-.012:0,dt,90,10);
        twigs.current.position.set(perch[0]+.3*tip,perch[1]+tip,.07);
        if(!reduced.matches && d<12){
            const pos=geometry.current.attributes.position;
            for(const b of blades){
                const air=wind+.023*Math.sin(t*(1.9+.38*Math.sin(b.phase))+b.phase);
                const a=spring(b,air-(stage?.11:0)*b.load,dt,b.rate,9.6);
                for(const [i,x,y,dx,dy] of b.points)pos.setXY(i,x+a*dx,y+a*dy);
            }
            pos.needsUpdate=true;
        }
        loose.current.forEach((m,i)=>{
            const p=s.petals[i];
            m.visible=p.age<8 && p.y>-1.47;
            if(!m.visible)return;
            const a=p.age+=dt;
            const wave=Math.sin(a*p.flutter+p.phase);
            p.vy+=(-1.75-3.93*p.vy)*dt;
            p.vx+=((wind*3.3+.14*wave)-p.vx)*dt*2.8;
            p.x+=p.vx*dt;p.y+=p.vy*dt;
            m.position.set(p.x,p.y,p.z+.05*a+.05*wave);
            m.rotation.set(wave*1.12,a*1.83,p.phase+a*1.42);
            m.scale.set(p.size*.71,p.size,.005);
            m.material.opacity=smoothstep(p.y,-1.47,-1.19);
        });
        root.current.getWorldPosition(s.point).project(camera);
        if(Math.abs(s.point.x)>1.18 || s.point.z>1)return;
        // Scrolling moves the tree out from under a stationary pointer.
        const radius = camera.projectionMatrix.elements[0] * 1.2 / d;
        if (Math.abs(pointer.x - s.point.x) > radius ||
            Math.abs(pointer.y - s.point.y) > camera.projectionMatrix.elements[5]*1.65/d) {
            hover.current = false;
        }
        const hide=smoothstep(age,1.27,1.68)*(1-smoothstep(age,2.32,2.94));
        const peek=smoothstep(age,2.48,3.1)*(1-smoothstep(age,3.48,4.2));
        guidePoint('blossom',twigs.current,-.025+.08*peek,.075+.084*peek-.11*hide,.04,
            {distance:d,hover:hover.current,age,hide,peek,span:clamp(213/d,33,72)});
    });
    return <group ref={root} position={[x,y,z]} rotation={[0,.77,0]}>
        <mesh onPointerOver={()=>{if(!journey.inspecting)hover.current=true;}} onPointerOut={()=>{hover.current=false;}}
            onClick={e=>{
                if(currentRoom || journey.inspecting || journey.door || e.delta>6)return;
                e.stopPropagation();
                cue('leaf');
                s.twig.v=-.35; for(const b of s.blades||[])b.v-=4*b.load; s.age=0; journey.visitedTree=null;
                if(!reduced.matches)release(s,0,4);
            }}>
            <planeGeometry ref={geometry} args={[1.8,2.98,150,248]}/>
            <meshBasicMaterial map={tree} transparent alphaTest={.12} side={DoubleSide}
                onBeforeCompile={shade} toneMapped={false}/>
        </mesh>
        <group ref={twigs}/>
        {s.petals.map((_,i)=><mesh key={i} ref={el=>{loose.current[i]=el;}} visible={false}>
            <sphereGeometry args={[1,7,4]}/><meshBasicMaterial transparent color={colours[i%5]} depthWrite={false} />
        </mesh>)}
    </group>;
}
