import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';

/**
 * PaperAirplane Component
 * 
 * A low-poly origami-style paper airplane.
 * Built with BufferGeometry for full control over the shape.
 */
const PaperAirplane = ({ flight, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, color = '#f5f5f5' }) => {
    const meshRef = useRef();
    const tint = useMemo(() => ({value:0}),[]);
    useFrame((_,dt)=>{
        const goal = flight?.started ? .72 + Math.min(.28,Math.abs(flight.speed)*.012) : 0;
        tint.value = THREE.MathUtils.damp(tint.value,goal,2.8,dt);
    });
    const fold = useMemo(()=>shader=>{
        shader.uniforms.uTint=tint;
        shader.vertexShader='varying vec3 vPaper;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            vPaper=position;
        `);
        shader.fragmentShader='varying vec3 vPaper; uniform float uTint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            float grain = fract(sin(dot(floor(vPaper.xz*170.),vec2(17.17,95.4)))*317.132);
            float seam = smoothstep(-.01,.01,vPaper.x);
            vec3 left = mix(vec3(.20,.60,.76),vec3(.99,.86,.56),smoothstep(-1.2,-.03,vPaper.x));
            vec3 right = mix(vec3(.98,.53,.23),vec3(.90,.25,.24),smoothstep(.02,1.2,vPaper.x));
            float front = -1.51+2.7*uTint;
            float wet = 1.-smoothstep(front-.28,front+.12,vPaper.z+.07*grain+.08*sin(vPaper.x*9.));
            diffuseColor.rgb = mix(vec3(.98-seam*.17),mix(left,right,seam),wet*.79);
            diffuseColor.rgb *= .95+.05*grain;
        `);
    },[tint]);

    // Create paper airplane geometry
    const geometry = useMemo(() => {
        const geo = new THREE.BufferGeometry();

        // Classic paper airplane shape - seen from above pointing forward (-Z)
        // All measurements in local space, centered at origin
        const vertices = new Float32Array([
            // === MAIN BODY (Top surface) ===
            // Nose tip
            0, 0, -1.5,           // 0: Front tip

            // Wing tips (wide)
            -1.2, 0.05, 0.3,      // 1: Left wing tip
            1.2, 0.05, 0.3,       // 2: Right wing tip

            // Body fold line (center crease, slightly raised)
            0, 0.15, -0.5,        // 3: Front of fold
            0, 0.12, 0.5,         // 4: Back of fold

            // Tail
            -0.3, 0.08, 0.8,      // 5: Left tail
            0.3, 0.08, 0.8,       // 6: Right tail
            0, 0.1, 0.6,          // 7: Tail center (top)

            // === UNDERSIDE (Bottom vertices - mirror but slightly lower) ===
            0, -0.02, -1.5,       // 8: Nose bottom
            -1.2, -0.02, 0.3,     // 9: Left wing bottom
            1.2, -0.02, 0.3,      // 10: Right wing bottom
            0, 0, 0.5,            // 11: Tail center bottom
        ]);

        // Triangle indices for faces
        const indices = [
            // === TOP SURFACE ===
            // Left wing (nose to wing tip to fold)
            0, 1, 3,
            1, 4, 3,
            1, 5, 4,
            5, 7, 4,

            // Right wing (nose to fold to wing tip)
            0, 3, 2,
            3, 4, 2,
            4, 6, 2,
            4, 7, 6,

            // === BOTTOM SURFACE ===
            // Left underside
            8, 11, 9,

            // Right underside  
            8, 10, 11,

            // === SIDE CONNECTIONS (edges) ===
            // Left edge
            0, 8, 1,
            8, 9, 1,
            1, 9, 5,

            // Right edge
            0, 2, 8,
            8, 2, 10,
            2, 6, 10,

            // Back edge
            5, 9, 11,
            5, 11, 7,
            6, 7, 11,
            6, 11, 10,
        ];

        geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();

        return geo;
    }, []);

    return (
        <group position={position} rotation={rotation} scale={scale}>
            <mesh ref={meshRef} geometry={geometry}>
                <meshBasicMaterial
                    color={color} onBeforeCompile={fold} toneMapped={false}
                    side={THREE.DoubleSide}
                />
                <Edges
                    linewidth={2}
                    threshold={15}
                    color="#888888"
                />
            </mesh>

            {/* Explicitly draw the top ridge line since Edges threshold misses it due to shallow angles */}
            <line>
                <bufferGeometry>
                    <bufferAttribute
                        attach="attributes-position"
                        count={4}
                        itemSize={3}
                        array={new Float32Array([
                            0, 0, -1.5,
                            0, 0.15, -0.5,
                            0, 0.12, 0.5,
                            0, 0.1, 0.6
                        ])}
                    />
                </bufferGeometry>
                <lineBasicMaterial color="#888888" linewidth={2} />
            </line>
        </group>
    );
};

export default PaperAirplane;
