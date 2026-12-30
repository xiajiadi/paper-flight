import { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

const RUBIK_SCRIBBLE_URL = '/fonts/RubikScribble-Regular.woff';
const CABIN_SKETCH_URL = '/fonts/CabinSketch-Regular.woff';

const HeroText = ({ position = [0, 0.3, 0] }) => {
    const groupRef = useRef();
    const letterRefs = useRef([]);
    const taglineRefs = useRef([]);
    const { camera } = useThree();
    const [scale, setScale] = useState(1);

    useEffect(() => {
        const updateScale = () => {
            const width = Math.max(320, Math.min(1200, window.innerWidth));
            const heightLimit = window.innerWidth / window.innerHeight * 1.28;
            setScale(Math.min(heightLimit, 0.65 + ((width - 320) / 880) * 0.35));
        };
        updateScale();
        window.addEventListener('resize', updateScale);
        return () => window.removeEventListener('resize', updateScale);
    }, []);

    const splitAmount = useRef(0);
    const targetSplit = useRef(0);
    const floatY = useRef(0);
    const worldPosVec = useRef(new THREE.Vector3());

    const letters = useMemo(() => [
        { char: 'C', baseX: -1.04, splitDir: -1.6 },
        { char: 'O', baseX: -0.35, splitDir: -0.6 },
        { char: 'D', baseX: 0.35, splitDir: 0.6 },
        { char: 'E', baseX: 1.04, splitDir: 1.8 },
    ], []);

    const taglineWords = useMemo(() => [
        { text: '<', baseX: -0.85, splitDir: -1.5 },
        { text: 'xiajiadi', baseX: -0.4, splitDir: -0.8 },
        { text: 'portfolio', baseX: 0.4, splitDir: 0.8 },
        { text: '/>', baseX: 0.85, splitDir: 1.5 },
    ], []);

    useFrame((state) => {
        if (!groupRef.current) return;
        const time = state.clock.elapsedTime;
        groupRef.current.getWorldPosition(worldPosVec.current);
        const distance = camera.position.z - worldPosVec.current.z;
        const amount = distance > 0 && distance < 3
            ? 0.9 * (1 - (distance / 3) ** 2)
            : distance <= 0 && distance > -2
                ? 0.9 * (1 - ((distance + 2) / 2) ** 2)
                : 0;
        targetSplit.current = amount;
        splitAmount.current = THREE.MathUtils.lerp(splitAmount.current, targetSplit.current, 0.08);

        letterRefs.current.forEach((ref, i) => {
            if (!ref) return;
            const letter = letters[i];
            ref.position.x = letter.baseX + letter.splitDir * splitAmount.current;
            ref.position.y = 0.2 + Math.sin(time * 0.7 + i * 0.5) * 0.015;
            ref.rotation.z = Math.sin(time * 0.5 + i) * 0.02 * (1 + splitAmount.current);
        });

        taglineRefs.current.forEach((ref, i) => {
            if (!ref) return;
            const word = taglineWords[i];
            ref.position.x = word.baseX + word.splitDir * splitAmount.current * 0.6;
            ref.position.y = -0.45 + Math.sin(time * 0.6 + i * 0.3) * 0.008;
        });

        floatY.current = Math.sin(time * 0.5) * 0.02;
        groupRef.current.position.y = position[1] + floatY.current;
    });

    return (
        <group ref={groupRef} position={position} scale={[scale, scale, 1]}>
            {letters.map((letter, i) => (
                <Text key={letter.char} ref={(el) => (letterRefs.current[i] = el)}
                    position={[letter.baseX, 0.2, 0]} fontSize={0.81}
                    font={RUBIK_SCRIBBLE_URL} color="#ffffff"
                    outlineWidth={0.012} outlineColor="#1a1a1a"
                    anchorX="center" anchorY="middle">
                    {letter.char}
                </Text>
            ))}
            {taglineWords.map((word, i) => (
                <Text key={word.text} ref={(el) => (taglineRefs.current[i] = el)}
                    position={[word.baseX, -0.55, 0.3]} fontSize={0.16}
                    font={CABIN_SKETCH_URL} color="#555555"
                    anchorX="center" anchorY="middle" letterSpacing={0.04}>
                    {word.text}
                </Text>
            ))}
        </group>
    );
};

export default HeroText;
