import { useMemo, useRef, useState, useEffect } from 'react';
import { useLoader, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

import { journey } from '../../crabJourney';
import { channels, layout, dockScale } from './channels';
import { makeHarbour, tickHarbour } from './harbour';
import MessagePaper from './MessagePaper';
import SocialBarrel from './SocialBarrel';
import { useScene } from '../../../../context/SceneContext';
import GalleryClouds from '../Gallery/GalleryClouds';
import { useAchievements } from '../../../../context/AchievementsContext';
import { cue } from '../../../../utils/effects';

// ============================================
// ============================================
// 🌊 CONTACT ROOM v2 - MESSAGE IN A BOTTLE
// Immersive experience: write message, roll into bottle, throw
// ============================================
import { usePaintMaterial } from '../Gallery/usePaintMaterial';

const WAVE_LAYERS = 4;


// ============================================
// ⚙️ LATARNIA SETTINGS - TWEAK HERE
// Edytuj te wartości, aby zmienić pozycję, obrót i wielkość latarni
// ============================================
export const LATARNIA_SETTINGS = {
    // Pozycja: [lewo/prawo (X), góra/dół (Y), tył/przód (Z)]
    position: [-10, 5, -20],

    // Rotacja: [przechył w przód/tył (X), obrót w lewo/prawo (Y), obrót na boki (Z)]
    rotation: [0, 0.1, 0],

    // Wielkość: [szerokość, wysokość]
    scale: [4.49, 5] // Legacy ratio 1102/1225
};

// ============================================
// ⚙️ STATEK SETTINGS - TWEAK HERE
// Edytuj te wartości, aby zmienić pozycję, obrót i wielkość statku
// ============================================
export const STATEK_SETTINGS = {
    // Pozycja: [lewo/prawo (X), góra/dół (Y), tył/przód (Z)]
    position: [0, 1.6, -15],

    // Rotacja: [przechył w przód/tył (X), obrót w lewo/prawo (Y), obrót na boki (Z)]
    rotation: [0, -0.2, 0],

    // Wielkość: [szerokość, wysokość]
    scale: [3.35, 1.3] // Legacy ratio 2525/978
};

// ============================================
// ⚙️ CAMERA SETTINGS - TWEAK HERE
// ============================================
const CAMERA_SETTINGS = {
    // Rotation X: How much to look down (radians)
    // -1.5 is straight down (-90 deg), -1.2 is ~70 deg
    lookDownAngle: -1.2,

    // Rotation Y: Left/Right turn
    // Set to 0 to force center, or null to keep current direction
    forceCenterY: -1.05, // FORCE CENTER to align paper straight

    // Rotation Z: Tilt/Roll
    // Set to 0 to straighten the camera
    forceStraightZ: 0,

    // Animation speed
    lerpSpeed: 2.5
};

// Experience phases
const PHASE = {
    ENTERING: 'entering',      // Camera entering room, looking at menu
    LOOKING_DOWN: 'looking_down', // Camera animating to look at dock
    WRITING: 'writing',        // User writing on paper
    ROLLING: 'rolling',        // Paper rolling into bottle
    HOLDING: 'holding',        // Camera holding bottle, looking at sea
    THROWING: 'throwing',      // Bottle being thrown
    DONE: 'done'               // Bottle floating away
};

const ContactRoom = ({ showRoom, onReady, isExiting, isWarmup }) => {
    const { camera, size } = useThree();
    const { isTeleporting, currentRoom } = useScene();
    const { unlockAchievement, hidePopup, activePopup } = useAchievements();


    useEffect(() => {
        if (!isWarmup && (isExiting || isTeleporting || (showRoom && activePopup?.id === 'corridor_explore'))) {
            hidePopup();
        }
    }, [isExiting, isTeleporting, hidePopup, isWarmup, showRoom, activePopup?.id]);

    // Load Sea Texture
    const seaTexture = useLoader(THREE.TextureLoader, "/textures/contact/faletopdown.webp");
    // Load Molo Texture
    const moloTexture = useLoader(THREE.TextureLoader, "/textures/contact/molo.webp");
    // Load Latarnia Texture
    const latarniaTexture = useLoader(THREE.TextureLoader, "/textures/contact/latarnia.webp");
    // Load Statek Texture
    const statekTexture = useLoader(THREE.TextureLoader, "/textures/contact/statek.webp");


    // Configure texture repeating (1:1 scale)
    useEffect(() => {
        if (seaTexture) {
            seaTexture.wrapS = seaTexture.wrapT = THREE.MirroredRepeatWrapping;
            seaTexture.repeat.set(6, 4);
            seaTexture.needsUpdate = true;
        }

        if (moloTexture) {
            moloTexture.wrapS = moloTexture.wrapT = THREE.RepeatWrapping;
            moloTexture.center.set(0.5, 0.5);
            moloTexture.rotation = Math.PI / 2;
            moloTexture.repeat.set(1, 1);
            moloTexture.needsUpdate = true;
        }
    }, [seaTexture, moloTexture]);

    useEffect(() => {
        if (!showRoom) return;
        // Change to YXZ smoothly on mount for proper head nodding, 
        // avoiding mathematical snapping of the Euler angles.
        camera.rotation.reorder('YXZ');

        return () => {
            // Restore default XYZ on unmount so other rooms/corridors don't break
            camera.rotation.reorder('XYZ');
        };
    }, [camera, showRoom]);

    // ===== PAINT TRANSITION =====
    // Contact is on the RIGHT side of the corridor, so reveal goes from right (+X) into the room
    const groupRef = useRef();
    const { onBeforeCompile, animatePaint, resetPaint, uniformsData, updateRoomOrigin } = usePaintMaterial({
        dirX: 1.0,    // Opposite to Gallery (right side door)
        dirY: 0.0,
        dirZ: -0.1,   // Slight angle matching mirrored direction
        startDist: -5.0,
        endDist: 55.0,
        noiseAxes: 'yz'
    });

    const [isTransitioning, setIsTransitioning] = useState(false);

    const wasTeleportedRef = useRef(false);
    useEffect(() => {
        if (showRoom && isTeleporting) wasTeleportedRef.current = true;
    }, [showRoom, isTeleporting]);

    useEffect(() => {
        if (showRoom && !isWarmup) {
            if (wasTeleportedRef.current || isTeleporting) {
                uniformsData.uPaintProgress.value = 1.0;
                setIsTransitioning(false);
            } else {
                setIsTransitioning(true);
                resetPaint();
                animatePaint(0, 1.85);
                const timer = setTimeout(() => setIsTransitioning(false), 1850);
                return () => clearTimeout(timer);
            }
        } else {
            uniformsData.uPaintProgress.value = 1.0;
        }
    }, [showRoom, isWarmup, isTeleporting]);

    // Track if we've signaled ready
    const hasSignaledReady = useRef(false);
    const frameCount = useRef(0);
    const FRAMES_TO_WAIT = 5;

    // Phase state
    const [currentPhase, setCurrentPhase] = useState(PHASE.ENTERING);
    const [showSelection, setShowSelection] = useState(true);

    const hasAnimatedDown = useRef(false);
    // Latch exit state to prevent glitch
    const hasExitTriggered = useRef(false);
    if (isExiting && !hasExitTriggered.current) {
        hasExitTriggered.current = true;
        // Do NOT reorder to XYZ here. Let DoorSection's GSAP animate camera back to the door
        // while remaining in YXZ order. This prevents "neck snapping" because interpolating 
        // to X=0 in YXZ order naturally lifts the head up without twisting the neck.
    }

    // Refs for animations
    const waveRefs = useRef([]);
    const statekRef = useRef(); // Ref for ship animation

    // Target rotation values
    const targetRotX = useRef(0);
    const targetRotY = useRef(0);
    const targetRotZ = useRef(0);

    // Reset camera rotation when teleporting starts
    useEffect(() => {
        if (isTeleporting) {
            hasAnimatedDown.current = false;
            hasExitTriggered.current = false;
            targetRotX.current = 0;
            targetRotY.current = 0;
            targetRotZ.current = 0;
            setCurrentPhase(PHASE.ENTERING);
            setShowSelection(true); // Reset selection menu
        }
    }, [isTeleporting]);

    // This effect now initializes the room but DOES NOT trigger look down
    useEffect(() => {
        if (hasSignaledReady.current && !hasAnimatedDown.current && showRoom) {
            // Just ensure we are in entering phase
            // We wait for user selection to trigger the rest
        }

        // EXIT ANIMATION CLEANUP
        if (!showRoom) {
            hasExitTriggered.current = false;
            if (hasAnimatedDown.current) {
                hasAnimatedDown.current = false;
                setCurrentPhase(PHASE.ENTERING);
                targetRotX.current = 0;
                targetRotZ.current = 0;
                setShowSelection(true);
            }
        }
    }, [hasSignaledReady.current, showRoom, camera]);

    const harbour=useMemo(()=>makeHarbour(onBeforeCompile),[onBeforeCompile]);
    const tower=useRef(), puff=useRef();
    const cloud=useLoader(THREE.TextureLoader, '/textures/clouds/254b8ec8-d6f7-4275-956f-7bab65b2ce2d.webp');
    useEffect(()=>()=> {
        harbour.wash.texture.dispose();
        if(journey.pier?.data?.lineId?.startsWith('bay-') && !isWarmup)journey.pier=null;
    },[harbour,isWarmup]);
    const invite=kind=>({
        onPointerOver:e=>{e.stopPropagation();document.body.style.cursor='pointer';},
        onPointerOut:()=>{document.body.style.cursor='';},
        onClick:e=>{
            e.stopPropagation();
            if(currentRoom==='contact'&&!isExiting&&e.delta<6)harbour.request=kind;
        },
    });

    // Frame Loop
    useFrame((state, delta) => {
        // Update room origin for paint shader
        updateRoomOrigin(groupRef);
        if (!hasSignaledReady.current) {
            frameCount.current++;
            if (frameCount.current >= FRAMES_TO_WAIT) {
                hasSignaledReady.current = true;
                onReady?.();
            }
        }

        // 1. Camera Animation (Simple Lerp)
        if (hasAnimatedDown.current && !isExiting && !hasExitTriggered.current) {
            // Only animate if we started the 'look down' sequence AND we are NOT exiting.
            // When exiting, DoorSection.jsx takes full control of the camera with GSAP.

            // Clamp delta to prevent massive jumps when React re-renders lag the frame rate
            const safeDelta = Math.min(delta, 0.033);
            const lerpSpeed = safeDelta * CAMERA_SETTINGS.lerpSpeed;

            // NORMAL MODE (Look Down)
            camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, targetRotX.current, lerpSpeed);
            camera.rotation.y = THREE.MathUtils.lerp(camera.rotation.y, targetRotY.current, lerpSpeed);
            camera.rotation.z = THREE.MathUtils.lerp(camera.rotation.z, targetRotZ.current, lerpSpeed);
        }

        // 2. Wave Animation
        const time = state.clock.getElapsedTime();
        waveRefs.current.forEach((ref, i) => {
            if (ref) {
                const speed = 0.8 + i * 0.15;
                const amplitude = 0.15 - i * 0.02;
                const offset = i * 0.5;
                ref.position.y = Math.sin(time * speed + offset) * amplitude;
            }
        });

        if(showRoom && !isWarmup)tickHarbour(harbour,state,delta,groupRef.current,statekRef.current,puff.current,tower.current,
            currentRoom==='contact' && !isTeleporting && !isExiting);
    });

    return (
        <group ref={groupRef} position={[0, -0.7, -5]}>

            {/* ☁️ CLOUDS */}
            <GalleryClouds count={31} seed={88} rotationOffset={[0, 1, 0]} />
            <mesh ref={puff} position={[1.8,5.2,-14]} {...invite('puff')}>
                <planeGeometry args={[3.55,1.45]}/>
                <meshBasicMaterial map={cloud} color="#eee" transparent depthWrite={false}
                    onBeforeCompile={harbour.paint.puff} customProgramCacheKey={()=> 'harbour-cloud'} />
            </mesh>

            {/* 🌊 OCEAN WAVE LAYERS */}
            <group position={[0, -1, -8]}>
                {Array.from({ length: WAVE_LAYERS }).map((_, i) => (
                    <mesh
                        key={i}
                        ref={el => waveRefs.current[i] = el}
                        position={[0, -i * 0.1, -i * 8]}
                        rotation={[-Math.PI / 2.5, 0, 0]}
                    >
                        <planeGeometry args={[80, 30]} />
                        <meshBasicMaterial
                            map={seaTexture}
                            color="#ffffff"
                            transparent={true}
                            opacity={1 - i * 0.1}
                            side={THREE.DoubleSide}
                            toneMapped={false}
                            onBeforeCompile={harbour.paint.water} customProgramCacheKey={()=> 'harbour-wave'}
                        />
                    </mesh>
                ))}
            </group>

            {channels.map(([label,handle,url],index)=>{
                const {position,size:k,compact}=layout(index,size.width/size.height);
                return <SocialBarrel key={label} label={label} handle={handle} index={index} harbour={harbour}
                    position={position} rotation={[0,-position[0]*.04,0]} scale={[2.12*k,2.3*k]} compact={compact}
                    texturePath="/textures/contact/beczka.webp"
                    onClick={()=>{
                        if(currentRoom!=='contact'||isExiting||isTeleporting||isWarmup)return;
                        cue('wood',{volume:.76});
                        window.open(url,'_blank','noopener,noreferrer');
                        unlockAchievement('contact_choose');
                    }} paintOnBeforeCompile={onBeforeCompile} paintUniforms={uniformsData}/>;
            })}

            {/* 🏖️ DOCK / MOLO */}
            <mesh
                position={[0, 0.05, 1.8]} scale-x={dockScale(size.width/size.height)}
                rotation={[-Math.PI / 2, 0, 0]}
            >
                <planeGeometry args={[2.5, 7]} />
                <meshBasicMaterial
                    map={moloTexture}
                    color="#e0e0e0"
                    roughness={0.8}
                    side={THREE.DoubleSide}
                    transparent
                    onBeforeCompile={harbour.paint.dock} customProgramCacheKey={()=> 'harbour-dock'}
                />
            </mesh>

            {/* 🗼 LATARNIA (LIGHTHOUSE) */}
            <mesh
                ref={tower} {...invite('tower')} position={LATARNIA_SETTINGS.position}
                rotation={LATARNIA_SETTINGS.rotation}
            >
                <planeGeometry args={LATARNIA_SETTINGS.scale} />
                <meshBasicMaterial color="#e0e0e0"
                    map={latarniaTexture}
                    transparent
                    alphaTest={0.5}
                    side={THREE.DoubleSide}
                    onBeforeCompile={harbour.paint.tower} customProgramCacheKey={()=> 'harbour-tower'}
                />
            </mesh>

            {/* 🚢 STATEK (SHIP) */}
            <mesh
                ref={statekRef} {...invite('boat')}
                position={STATEK_SETTINGS.position}
                rotation={STATEK_SETTINGS.rotation}
            >
                <planeGeometry args={STATEK_SETTINGS.scale} />
                <meshBasicMaterial color="#e0e0e0"
                    map={statekTexture}
                    transparent
                    alphaTest={0.5}
                    side={THREE.DoubleSide}
                    onBeforeCompile={harbour.paint.boat} customProgramCacheKey={()=> 'harbour-boat'}
                />
            </mesh>

            {/* 📜 INTERACTIVE MESSAGE PAPER */}
            {/* Only show when not selecting or when diving in? 
                Actually we want it there but enabled only after selection
            */}
            <group visible={!showSelection}>
                <MessagePaper
                    position={[0, 0.07, 2]}
                    onSend={() => unlockAchievement('contact_submit')}
                />
            </group>


        </group>
    );
};

export default ContactRoom;
