import { useRef, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import PaperAirplane from './PaperAirplane';
import InfiniteSkyManager, { paths } from './InfiniteSkyManager';
import { useDeferredTexture as useTexture } from '../../../../hooks/useDeferredTexture';
export const prepare = () => useTexture.preload(paths);
import { useScene } from '../../../../context/SceneContext';
import { useAchievements } from '../../../../context/AchievementsContext';
import { cue } from '../../../../utils/effects';
import { journey } from '../../crabJourney';
import { spring } from '../../inkWash';


export default function AboutRoom({ showRoom, onReady, isExiting, isWarmup }) {
    const { isTeleporting, currentRoom, overlayContent } = useScene();
    const { unlockAchievement, hidePopup } = useAchievements();
    const active = showRoom && !isWarmup && !isExiting && !isTeleporting && currentRoom === 'about';
    const plane = useRef();
    const flight = useMemo(() => ({
        speed:0, impulse:0, travel:0, frames:0, bank:{x:0,v:0}, pitch:{x:0,v:0}, clock:0,
        reduced:matchMedia('(prefers-reduced-motion: reduce)').matches, touch:matchMedia('(pointer: coarse)').matches,
    }), []);
    useEffect(()=>{
        if (!active || overlayContent) return;
        let y;
        const thrust = amount => {
            if (journey.nav?.panel) return;
            if(Math.abs(flight.impulse)<7 && Math.abs(flight.impulse+amount)>=7)cue('air');
            flight.impulse = MathUtils.clamp(flight.impulse + amount, -15, 15);
        };
        const wheel = e => thrust(e.deltaY * (e.deltaMode===1 ?  .46 : e.deltaMode===2 ? 9 : .029));
        const start = e => { y = e.touches[0].clientY; };
        const swipe = e => {
            if (e.touches.length!==1) return;
            const next = e.touches[0].clientY;
            if(y!=null) thrust((y-next)*.058);
            y = next;
        };
        const key = e => {
            if (['ArrowDown','PageDown','ArrowUp','PageUp'].includes(e.key)) {
                e.preventDefault();
                thrust(e.key.endsWith('Down')?7:-7);
            }
        };
        const events = {wheel,touchstart:start,touchmove:swipe,keydown:key};
        for(const [name,fn] of Object.entries(events)) window.addEventListener(name,fn,{passive:name!=='keydown'});
        return ()=>{for(const [name,fn] of Object.entries(events)) window.removeEventListener(name,fn);};
    },[active,overlayContent,flight]);
    useEffect(()=>{ if(active) hidePopup(); },[active]);

    useFrame(({camera},delta)=>{
        if(++flight.frames===3) onReady?.();
        if(!showRoom || isWarmup) return;
        const dt = Math.min(.065,delta);
        flight.clock+=dt;
        if(!active || overlayContent || journey.nav?.panel) flight.speed=flight.impulse=0;
        // Smooth sudden wheel impulses before integrating the glide. Keep the
        // camera level even during a sprint so only the wing catches the gust.
        flight.speed=MathUtils.damp(flight.speed,flight.impulse,5.6,dt);
        flight.impulse*=Math.exp(-1.22*dt);
        flight.travel+=flight.speed*dt;
        if(Math.abs(flight.speed)<.02) flight.speed=0;
        if(!flight.started && Math.abs(flight.travel)>.045) flight.started=flight.clock;
        if(!flight.earned && Math.abs(flight.travel)>12) {
            flight.earned=true;
            unlockAchievement('about_fly');
        }
        const tilt=flight.reduced ? 0 : Math.min(1,Math.abs(flight.speed)*.11);
        const bank=spring(flight.bank,tilt*.096*Math.sin(flight.travel*.093),dt,16,7.8);
        const pitch=spring(flight.pitch,tilt*.034*Math.cos(flight.travel*.14),dt,18,8);
        const scale=Math.min(1,camera.aspect*1.26);
        const p=plane.current;
        p.scale.setScalar(scale);
        p.rotation.set(.12+pitch,bank*.3,-bank);
        p.position.x=.12+bank*1.65*scale;
        p.position.y=-.39+pitch*1.4+(flight.reduced?0:.05*Math.sin(flight.clock*1.8));
    });
    return <group position={[0,0,-25]}>
        <group ref={plane} position={[.12,-.39,1]}>
            <PaperAirplane flight={flight} scale={.8} color="#fff8e7" />
        </group>
        <InfiniteSkyManager flight={flight} plane={plane} active={active} showRoom={showRoom && !isWarmup}/>
    </group>;
}
