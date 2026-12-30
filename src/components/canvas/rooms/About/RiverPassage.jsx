import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { injectWash } from '../../inkWash';

const river = `
    uniform float uTravel, uBloom;
    uniform vec2 uRegion;
    void main() {
        vec2 uv = gl_FragCoord.xy / uWashResolution;
        vec2 wet = wetInk(uv);
        vec2 world = vec2((vMapUv.x-.5)*100., vMapUv.y*56.);
        float depth = world.y;
        float along = depth+uTravel;
        float drift = 1.55*sin(along*.136) - 1.55*sin(uTravel*.136);
        float flow = world.x-drift;
        // World-space pigment washes follow the bend. Filter the fine ripples
        // as they approach the horizon instead of drawing high-contrast stripes.
        float phase = along*16.+2.4*sin(flow*1.85+along*.65);
        float scratch = sin(phase)*exp(-fwidth(phase)*.72);
        float bend = .67*cos(along*.35)+.22*sin(along*.86);
        float bank = abs(flow)-4.45-bend+.04*scratch;
        float pool = .5+.22*sin(flow*1.6+along*.32)+.19*sin(along*.7-flow*.67);
        vec3 water = mix(vec3(.21,.46,.51),vec3(.59,.75,.72),pool);
        water = mix(water,vec3(.50,.41,.46),uRegion.x*uRegion.y*.67);
        water += scratch*.065+vec3(.17,.145,.10)*exp(-abs(flow+.9)*.73);
        float wash = .06*sin(world.x*1.06+along*.34)+.038*cos(flow*2.7-along*.45);
        vec3 grass = mix(vec3(.45,.55,.39),vec3(.75,.54,.29),uRegion.x*.75);
        grass += wash + .06*sin(along*.64-flow*.3);
        vec3 rgb = mix(water,grass,smoothstep(-.42,.49,bank));
        rgb += vec3(.22,.19,.14)*exp(-abs(bank)*2.);
        rgb = mix(rgb,vec3(.89,.82,.72),smoothstep(5.,29.,depth)*.53);
        float gray = dot(rgb,vec3(.299,.587,.114));
        float trail = smoothstep(.0,.9,uBloom*1.55-.24*abs(flow)/5.-depth*.016);
        vec3 col = mix(vec3(.32+gray*.73),rgb,max(wet.x,trail));
        float fade = (1.-smoothstep(12.,35.,depth))*(1.-smoothstep(.35,8.,bank));
        gl_FragColor = vec4(col,fade*.65*opacity);
        #include <colorspace_fragment>
    }
`;

// A single continuous surface below the flight path.
export default function RiverPassage({flight,life,paper}) {
    const water=useRef();
    const compile=useMemo(()=>shader=>{
        injectWash(shader,life.wash);
        shader.uniforms.uTravel=life.distance;
        shader.uniforms.uBloom=life.wash.progress;
        shader.uniforms.uRegion=life.wash.view;
        shader.fragmentShader=shader.fragmentShader.split('void main()')[0]+river;
    },[life]);
    useFrame(()=>{
        life.distance.value=flight.travel;
        water.current.visible=flight.scenery>.015;
        water.current.material.opacity=flight.scenery;
    });
    return <mesh ref={water} renderOrder={-5} rotation={[-Math.PI/2,0,0]} position={[0,-3.75,-22]}>
        <planeGeometry args={[100,56]}/>
        <meshBasicMaterial transparent depthWrite={false} fog={false} onBeforeCompile={compile}
            customProgramCacheKey={()=> 'river-ink'} map={paper} toneMapped={false}/>
    </mesh>;
}
