import { cue } from '../../../../utils/effects';
import { useRef, useState } from 'react';
import { useLoader, useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import '../../shaders/RevealMaterial';
import { isTouchDevice } from '../../../../utils/deviceDetect';

// Reusable Vector3 to avoid allocations in useFrame
const _tempScale = new THREE.Vector3();

const SocialBarrel = ({ index, handle, harbour, compact, position, rotation = [0, 0, 0], texturePath, label, onClick, scale = [2.12, 2.3], paintOnBeforeCompile, paintUniforms }) => {
    const meshRef = useRef();
    const materialRef = useRef();
    const paintedRef = useRef();
    const alias=useRef();

    // Load texture based on prop. 
    // Note: If you change the texture on the fly, this might suspend. 
    // Ideally textures are preloaded or consistent.
    const texture = useLoader(THREE.TextureLoader, texturePath);
    // Determine the painted texture path from the base texture path
    const isTouch = isTouchDevice();
    const paintedTexturePath = texturePath.replace('.png', '_painted.png').replace('.webp', '_painted.webp');
    const texturePainted = useLoader(THREE.TextureLoader, paintedTexturePath);
    const textRef = useRef();

    const [hovered, setHovered] = useState(false);

    useFrame((state,delta) => {
        if (meshRef.current) {
            const time = state.clock.elapsedTime;
            const here=harbour.aboard&&harbour.index===index;
            const m=meshRef.current;
            harbour.barrel[index]=m;
            m.userData.top=scale[1]*.39;
            m.userData.load=THREE.MathUtils.damp(m.userData.load||0,here?1:0,8,delta);
            if(materialRef.current){
                const progress=THREE.MathUtils.damp(materialRef.current.uProgress,here||hovered?1:0,6,delta);
                materialRef.current.uProgress=progress;
                paintedRef.current.visible=progress>.005;
                alias.current.visible=hovered||here;
            }

            // Synced with sea waves (speed ~0.8, amp ~0.15)
            // Added random phase offset based on x position to prevent them continuously bobbing in perfect unison
            const phaseOffset = position[0] * 0.5;
            meshRef.current.position.y = position[1] + Math.sin(time * 0.8 + phaseOffset) * (compact?.045:.096)-m.userData.load*.096;

            // Horizontal drift (gentle left/right)
            meshRef.current.position.x = position[0] + Math.sin(time * 0.4 + phaseOffset) * (compact?.041:.13);

            // Gentle rotation drift
            meshRef.current.rotation.z = rotation[2] + Math.sin(time * 0.6 + phaseOffset) * 0.05;

            // Hover scale
            const targetScale = hovered ? 1.1 : 1;
            // Apply base scale * hover factor
            meshRef.current.scale.lerp(_tempScale.set(targetScale, targetScale, 1), 0.1);

            // Paint Transition for Text
            if (paintUniforms && textRef.current) {
                const localPos = meshRef.current.position;
                const revealDir = _tempScale.set(1.0, 0.0, -0.1).normalize();
                
                const pStartDist = -5.0;
                const pEndDist = 55.0;
                const pTargetDist = THREE.MathUtils.lerp(pStartDist, pEndDist, paintUniforms.uPaintProgress.value);
                const pDistFromPlane = pTargetDist - localPos.dot(revealDir);
                
                textRef.current.fillOpacity = THREE.MathUtils.clamp(pDistFromPlane, 0, 1);
            }
        }
    });

    const handlePointerOver = e => {
        e.stopPropagation();
        if (isTouch) return;
        document.body.style.cursor = 'pointer';
        cue('hover');
        harbour.hover=index;
        setHovered(true);
    };
    const handlePointerOut = () => {
        if (isTouch) return;
        document.body.style.cursor = '';
        if(harbour.hover===index) harbour.hover=-1;
        setHovered(false);
    };
    return (
        <group
            ref={meshRef}
            position={position}
            rotation={rotation}
            onClick={(e) => {
                e.stopPropagation();
                if(e.delta<6)onClick();
            }}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
        >
            {/* Painted Layer (Behind) */}
            <mesh ref={paintedRef} position={[0, 0, -0.001]} visible={false}>
                <planeGeometry args={scale} />
                <meshBasicMaterial color="#e0e0e0"
                    map={texturePainted}
                    transparent={true}
                    alphaTest={0.5}
                    side={THREE.DoubleSide}
                    onBeforeCompile={paintOnBeforeCompile}
                    needsUpdate={!!paintOnBeforeCompile}
                />
            </mesh>

            {/* Sketch overlay (Front) - brush-stroke discard reveals painted beneath */}
            <mesh position={[0, 0, 0]}>
                <planeGeometry args={scale} />
                <revealMaterial color="#e0e0e0"
                    ref={materialRef}
                    map={texture}
                    transparent={true}
                    alphaTest={0.1}
                    uProgress={0.0}
                    paintUniforms={paintUniforms}
                    paintConfig={{dirX: 1.0, dirY: 0.0, dirZ: -0.1, startDist: -5.0, endDist: 55.0, noiseAxes: 'yz'}}
                />
            </mesh>

            {label && (
                <Text
                    ref={textRef}
                    position={[0, scale[1] * 0.26, 0.05]} // Adjust Y position to hit the wooden board on top of the barrel
                    rotation={[0, 0, 0.03]} // Slight tilt to match a drawn wooden board
                    fontSize={scale[0] * (label.length>7?.122:.14)}
                    font="/fonts/CabinSketch-Bold.woff"
                    color="#111111"
                    fillOpacity={paintUniforms ? 0 : 1}
                    anchorX="center"
                    anchorY="middle"
                >
                    {label==='X'?'X / Twitter':label}
                </Text>
            )
            }
            <Text ref={alias} visible={false} position={[0,scale[1]*.047,.073]}
                font="/fonts/CabinSketch-Bold.woff" fontSize={scale[0]*.112} color="#362620"
                outlineWidth={.022} outlineColor="#fff8ee" anchorX="center" anchorY="middle">
                {handle}
            </Text>
        </group >
    );
};

export default SocialBarrel;
