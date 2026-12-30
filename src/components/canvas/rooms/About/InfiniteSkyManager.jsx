import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { MathUtils, Vector3, TextureLoader } from 'three';
import { ABOUT_TEXTURES } from '../../../../config/texturePreloadList';
import { createWash, injectWash, spring } from '../../inkWash';
import { journey } from '../../crabJourney';
import { brands } from '../Studio/screenTexture';
import { souvenirs } from './skyArt';
import RiverPassage from './RiverPassage';
import { pilot, passenger } from './flightGuide';

const { smoothstep, euclideanModulo: wrap, damp } = MathUtils;
export const paths = [...ABOUT_TEXTURES, '/textures/about/landscapes.webp', '/textures/paper-texture.webp', ...brands,
    '/textures/gallery/tech/python.svg','/textures/gallery/tech/react.svg',
    '/textures/about/java.svg','/textures/gallery/tech/cplusplus.svg','/textures/about/deepseek.svg'];
const chapters=['XIAJIADI','AWARDS','JOURNEY','JOURNEY','SKILLS'];
const spacing=72;
// x, height, depth, size: a loose flotilla with a different sightline on mobile.
const fleet=[
    [-10,2.83,3,3.75],[-3.8,.98,-1,3.35],[5.7,2.92,4,3.9],
    [.34,-.99,-2,3.25],[11,-1.45,1,3.55],[-7.25,-3.02,1,3.22],
    [-.58,5.02,9,3.5],[5.1,-2.92,2,3.2],[16.1,5.78,11,3.42],[-16.9,-1.43,9,3.75],
];
const compactFleet=[[-4,4],[-.4,3.2],[4.3,4.1],[1.1,-.1],[-4.7,-2.6],[4,-3.7],[-2.2,-.2],[-.5,-4.3],[6,0],[-7,1]];
const count=18;
// The aligned door camera ends about six world units behind the plane.
const eye=6;
const brush = (wash, kind) => shader => {
    injectWash(shader,wash);
    shader.uniforms.uFlight=wash.progress;
    if(kind==='sky'){
        shader.uniforms.uView=wash.view;
        shader.uniforms.uHills=wash.hills;
        shader.uniforms.uValleys=wash.valleys;
        shader.fragmentShader='uniform vec2 uHills,uView; uniform sampler2D uValleys;\n'+shader.fragmentShader;
    }
    shader.fragmentShader='uniform float uFlight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 uv = gl_FragCoord.xy / uWashResolution;
        vec2 ink = wetInk(uv);
        vec3 col = diffuseColor.rgb;
        float gray = dot(col,vec3(.299,.587,.114));
        float edge = min(.27, fwidth(gray)*.72);
        vec3 line = vec3(clamp(gray*.86+.13-edge,.03,.99));
        float wet = ink.x;
        vec2 fibre = vMapUv*vec2(64.,39.);
        float dye = .025*sin(fibre.x+sin(fibre.y*1.7))+.016*sin(fibre.y*3.+fibre.x)
            +.04*sin(fibre.y*.29+cos(fibre.x*.47));
        ${kind==='sky' ? `
            vec2 atlas = vec2(vMapUv.x, .005 + .49 * vMapUv.y);
            vec3 north = texture2D(uValleys, atlas + vec2(0.,.5)).rgb;
            vec3 south = texture2D(uValleys, atlas).rgb;
            vec3 scene = mix(north,south,uView.y);
            float mist = smoothstep(.55,.84,uv.y);
            col = mix(col,scene,uView.x*(.92-.78*mist));
            // The same paper grain runs through both ridges. The nearer
            // folds move a little faster, staying below the sightline.
            float lateral=uv.x-.5;
            float haze=uHills.y*(1.-.86*uView.x);
            for(int i=0;i<2;i++){
                float layer=float(i);
                float x=lateral*10.+sin(uHills.x*.051)*(.52+.68*layer)+layer*4.;
                float ridge=.336+.119*abs(lateral)-.048*layer
                    +.022*sin(x*1.74)+.009*sin(x*4.54)+.005*sin(x*10.8)+.08*dye;
                float band=1.-smoothstep(ridge-.014,ridge+.006,uv.y);
                band*=smoothstep(ridge-.205,ridge-.038,uv.y);
                col=mix(col,col*vec3(.53,.74,.79)+vec3(.04,.028,.014),band*haze*.64);
            }
            float luma = dot(col,vec3(.299,.587,.114));
            line = vec3(clamp(.21+.82*luma-fwidth(luma)*.5,0.,1.));
            float route = uv.x-.5+.032*sin(uv.y*13.+uFlight*2.);
            float cost = .84*abs(route)+.62*abs(uv.y-.24)+dye;
            wet=max(wet,1.-smoothstep(uFlight-.16,uFlight+.025,cost));
            line=mix(vec3(.99,.98,.96),line,.69);
        ` : kind==='cloud' ? `
            wet=max(wet,smoothstep(.38,.89,uFlight));
            col *= mix(vec3(.52,.78,.97),vec3(1.,.98,.9),smoothstep(.05,.8,vMapUv.y));
        ` : kind==='story' ? `
            float d = length((vMapUv-vec2(.42,.13))*vec2(1.,.87)) + dye;
            wet = max(ink.x,1.-smoothstep(uFlight-.19,uFlight+.035,d));
        ` : ''}
        diffuseColor.rgb=mix(line,col,wet)+vec3(.095,.07,.04)*ink.y;
    `);
};

function Sheet({map,ink,anchor,order=2,...props}) {
    return <mesh ref={anchor} renderOrder={order} {...props}>
        <planeGeometry/>
        <meshBasicMaterial map={map} fog={false} transparent depthWrite={false} toneMapped={false}
            onBeforeCompile={ink} customProgramCacheKey={()=> 'flight-'+order}/>
    </mesh>;
}

function Station({index,art,portrait,flight,ink}) {
    const root=useRef(), title=useRef(), pieces=useRef([]);
    const wash=useMemo(()=>({...ink,progress:{value:0}}),[ink]);
    const compile=useMemo(()=>brush(wash,'story'),[wash]);
    const maps = [[portrait,art.hint],art.medals,[art.cards[0]],[art.cards[1]],art.balloons][index];
    const bodies=useMemo(()=>maps.map(()=>({x:0,v:0})),[art,index]);
    useFrame(({camera},delta)=>{
        const t=flight.clock, dt=Math.min(delta,.065);
        const mobile=camera.aspect<1.08, g=root.current;
        // Approach from the horizon, glide alongside, then pass overhead.
        const offset=wrap(flight.travel-index*spacing+spacing/2,spacing*chapters.length)-spacing/2;
        g.visible=offset>-28 && offset<18;
        if(offset>=-9 && offset<=10) flight.station=index;
        else if(flight.station===index) flight.station=null;
        if(!g.visible){wash.progress.value=-.1;return;}
        const opacity=smoothstep(offset,-28,-13)*(1-smoothstep(offset,9,18));
        const lift=smoothstep(offset,7,19);
        const d=18+Math.max(0,-offset)*.83-Math.max(0,offset)*.32;
        const progress=index===0 ? smoothstep(offset,0,13) : smoothstep(offset,-14,10);
        wash.progress.value=damp(wash.progress.value,progress*1.29-.11,2.3,dt);
        const k=mobile ? Math.min(.84,camera.aspect*1.27) : Math.min(1,camera.aspect*.71);
        const pass=lift;
        g.position.set(.12,1.1+lift*6,eye-d);
        g.scale.setScalar(k*(1+.012*(d-18)));
        title.current.position.y=mobile ? (index===4?9.1:8.1) : index===4?6.55:5.53;
        title.current.fillOpacity=opacity;
        title.current.visible = opacity > .02;
        title.current.material.opacity=title.current.fillOpacity;
        pieces.current.forEach((m,i)=>{
            m.material.opacity=opacity;
            const size = bodies[i];
            const target = m.userData.hot ? 1 : 0;
            spring(size,target,dt,70,11);
            const phase=t*.82+2.3*i;
            const bob=flight.reduced?0:Math.sin(phase);
            let x=0,y=0,w=0,h=0,a=0,depth=0;
            if(index===0){
                w=i?9.9:10.1; h=i?.99:5.04;
                y=i?-3.22:.5+bob*.14;
                if (i && flight.started) m.material.opacity*=1-smoothstep(t-flight.started,0,.67);
                if (!i) {flight.portrait=m; x=.12*bob;}
            } else if(index===1){
                w=mobile?6.0:7.2; h=w*.712;
                x=mobile?(i-1)*.83:(i-1)*7.98;
                y=(mobile?4.6-i*4.87:i===1?1.02:-.37)+.25*bob;
                a=(1-i)*.078+.02*bob;
            } else if(index===4){
                const [bx,by,bz,size]=fleet[i];
                depth=-bz;
                w=(mobile?.75:1)*size; h=w*1.475;
                x=(mobile?compactFleet[i][0]:bx)+.31*Math.sin(phase*.53);
                y=(mobile?compactFleet[i][1]:by)+.34*bob;
                a=.075*Math.cos(phase);
                const dip=smoothstep(offset,-10+bz*.35,6+bz*.4);
                m.material.opacity*=.75+.25*dip;
            } else {
                w=mobile?11.2:14.5;h=w*.597;
                a=(index===2?.048:-.043)+.013*bob; y=.07+.13*bob;
            }
            m.position.set(x*(1+pass*.43),y+size.x*.32,depth+.03*i);
            m.scale.set(w*(1+.053*size.x),h*(1+.053*size.x),1);
            m.rotation.z=a*(1-size.x*.8);
        });
    });
    return <group ref={root}>
        <Text ref={title} font="/fonts/RubikScribble-Regular.woff" fontSize={1.36} color="#302d32"
            renderOrder={4} material-fog={false} material-depthWrite={false}>{chapters[index]}</Text>
        {maps.map((m,i)=><Sheet key={i} map={m} ink={compile} anchor={el=>{pieces.current[i]=el;}}
            onPointerOver={e=>{if(root.current.visible)e.object.userData.hot=true;}}
            onPointerOut={e=>{e.object.userData.hot=false;}}/>)}
    </group>;
}

export default function InfiniteSkyManager({flight,plane,active,showRoom}) {
    const maps=useLoader(TextureLoader, paths);
    const [portrait,travel,valley]=maps;
    const clouds=useRef([]), valleyRef=useRef(), birds=useRef();
    const art=useMemo(()=>souvenirs([travel.image,...maps.slice(ABOUT_TEXTURES.length+1).map(m=>m.image)]),[maps]);
    const life=useMemo(()=>{
        const wash=createWash();
        wash.progress={value:-.1};
        wash.view={value:[0,0]};
        wash.hills={value:[0,0]};
        wash.valleys={value:maps[ABOUT_TEXTURES.length]};
        return {wash, distance:{value:0}, point:new Vector3(), passenger:pilot(), next:0,
            sky:brush(wash,'sky'), cloud:brush(wash,'cloud'), plain:brush(wash,'plain')};
    },[maps]);
    const puffs=useMemo(()=>Array.from({length:count},(_,i)=>({
        map:maps[4+(i*5%8)], side:i%2?1:-1, phase:i*2.39996+i*.07, scale:2.8+1.85*(.5+.5*Math.sin(i*71)),
        state:{load:{x:0,v:0},depth:0},
    })),[maps]);
    useEffect(()=>()=>{life.wash.texture.dispose();},[life]);
    useEffect(()=>()=>Object.values(art).flat().forEach(m=>m.dispose()),[art]);
    useEffect(()=>{
        if(!active)return;
        const move=e=>{life.pointer={x:e.clientX/innerWidth,y:1-e.clientY/innerHeight,at:flight.clock};};
        window.addEventListener('pointermove',move);
        return ()=>{window.removeEventListener('pointermove',move);journey.sky=null;journey.skyPosition=null;};
    },[active]);
    useFrame(({camera,gl},delta)=>{
        if(!showRoom) return;
        const t=flight.clock, dt=Math.min(delta,.065), aspect=camera.aspect, wash=life.wash;
        const v=valleyRef.current;
        const phase=wrap(flight.travel,spacing*chapters.length);
        wash.view.value[0]=smoothstep(phase,spacing+7,spacing*2-8)*(1-smoothstep(phase,spacing*3+10,spacing*4-7));
        wash.view.value[1]=smoothstep(phase,spacing*2+9,spacing*3-10);
        const leg=wrap(phase,spacing);
        flight.scenery=smoothstep(leg,5,21)*(1-smoothstep(leg,spacing-22,spacing-5));
        wash.hills.value[0]=flight.travel;
        wash.hills.value[1]=flight.scenery;
        const size=Math.max(78,aspect*80/2.2)*(1+.055*Math.sin(flight.travel*.058));
        v.scale.set(size*2.2,size,1);
        v.position.set(-4.3*Math.sin(flight.travel*.032),1.1+Math.sin(flight.travel*.073)*1.2,-51);
        // Each landscape receives its own travelling front. Colour arrives at
        // the river first, climbs the shore, then breaks into the cloud cover.
        const along=wrap(phase+25,spacing);
        const colour=.24+.76*smoothstep(along,0,37)*(1-smoothstep(along,45,72));
        const first=smoothstep(Math.abs(flight.travel),0,45);
        const bloom=flight.started?-.1+1.22*colour*first:-.1;
        wash.progress.value=damp(wash.progress.value,bloom,1.75,dt);
        birds.current.position.set(wrap(t*.83+flight.travel*.17+7,55)-27,9+Math.sin(t*.73),-24);
        birds.current.scale.set(4,1.09+.26*Math.sin(t*3.1),1);
        clouds.current.forEach((m,i)=>{
            const puff=puffs[i], s=m.userData, phase=puff.phase;
            const d=s.depth=wrap(5+i*47/count-flight.travel,47);
            m.visible=d>2.7 && d<46;
            if(!m.visible) return;
            spring(s.load,s.occupied?-.12:0,dt,63,7.5);
            const drift=flight.reduced?0:t*(.24+.067*Math.sin(phase))+.45*Math.sin(t*.31+phase);
            const lane=wrap(phase+drift,8);
            const edge=smoothstep(lane,0,.85)*(1-smoothstep(lane,7.15,8));
            const k=Math.min(1,aspect*1.17);
            const x=puff.side*(4.4+10.4*(.5+.5*Math.sin(i*53)))*k+(lane-4)*k*.64;
            const y=6.6*Math.sin(i*4.328+1.52)+.19*Math.sin(t*.57+phase);
            const w=Math.min(d*.315,puff.scale*.89)*k, h=w*puff.map.image.height/puff.map.image.width;
            m.scale.set(w,h*(1+s.load.x*.6),1);
            m.position.set(x,1.1+y+s.load.x*h,eye-d);
            const middle=1-smoothstep(Math.abs(x)/d,aspect*.14,aspect*.35);
            m.material.opacity=edge*smoothstep(d,4,12)*(1-smoothstep(d,28,46))*(.58-.38*middle);
        });
        if(!active || !flight.portrait || journey.nav?.panel) return;
        const pet=passenger(life.passenger,flight,plane.current,flight.portrait,clouds.current,camera,dt);
        gl.getDrawingBufferSize(wash.resolution);
        if(t>life.next){
            life.next=t+.083;
            const cursor=life.pointer;
            if(cursor && t-cursor.at<1.45) wash.dab(cursor.x,cursor.y,t,.18,4.9);
            if(!journey.onTour) {
                const spot=journey.skyPosition;
                wash.dab(spot?.x ?? pet.x*.5+.5,spot?.y ?? pet.y*.5+.5,t,.118,4.6);
            }
            if(flight.started){
                const nose=plane.current.localToWorld(life.point.set(0,0,-1.18)).project(camera);
                wash.dab(nose.x*.5+.5,nose.y*.5+.5,t,.149,5.4);
            }
        }
        wash.paint(t,aspect);
    });
    return <>
        <Sheet anchor={valleyRef} map={valley} ink={life.sky} order={-6}/>
        <RiverPassage flight={flight} life={life} paper={valley}/>
        <Sheet anchor={birds} map={art.birds} ink={life.plain} order={-2}/>
        {puffs.map((p,i)=><Sheet key={i} map={p.map} userData={p.state} order={-1} ink={life.cloud}
            anchor={el=>{clouds.current[i]=el;}}/>)}
        {chapters.map((_,i)=><Station index={i} key={i} ink={life.wash} art={art} portrait={portrait} flight={flight}/>)}
    </>;
}
