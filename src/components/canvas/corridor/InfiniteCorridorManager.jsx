import { useState, useRef, startTransition } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

import { journey } from '../crabJourney';
import CorridorSegment, { SEGMENT_LENGTH } from './CorridorSegment';

/**
 * Wrapper to toggle segment visibility based on camera position.
 * Massively reduces Draw Calls by hiding segments fully behind the camera.
 */
const SegmentVisibilityWrapper = ({ children, segmentIndex, outdoor }) => {
    const groupRef = useRef();
    const frames = useRef(0);
    const { camera } = useThree();

    // Z bounds for this segment
    // Segment 0: Z=10 to Z=-70
    // Segment 1: Z=-70 to Z=-150
    const startZ = 10 - (segmentIndex * SEGMENT_LENGTH);
    const endZ = startZ - SEGMENT_LENGTH;

    useFrame(() => {
        if (!groupRef.current) return;
        // Camera looks towards -Z. 
        // If camera is significantly "in front" of the segment (e.g., camera Z is much less than endZ), hide it.
        // We reduce the buffer from 20 to 5. Once we pass the segment by 5 units, it disappears, freeing CPU.
        const isBehindCamera = camera.position.z < endZ - 5;
        // If camera is significantly "behind" the segment (e.g., camera Z is much greater than startZ + buffer), hide it.
        const isFarAhead = camera.position.z > startZ + 30;

        // Render once under the paper, then skip geometry hidden by the closed entrance.
        const covered = outdoor && !journey.departure && frames.current >= 3;
        if (frames.current < 3) frames.current++;
        const isVisible = !(isBehindCamera || isFarAhead || covered);

        if (groupRef.current.visible !== isVisible) {
            groupRef.current.visible = isVisible;
        }
    });

    return (
        <group ref={groupRef}>
            {children}
        </group>
    );
};

/**
 * InfiniteCorridorManager Component
 * 
 * Manages dynamic generation/removal of corridor segments.
 * 
 * hideDoorsForSegments: Array of segment indices that should hide their SegmentDoors
 * (used during entrance to avoid duplicate doors while keeping content preloaded)
 */
const InfiniteCorridorManager = ({
    onDoorEnter,
    hideDoorsForSegments = [], // Segments that should hide their SegmentDoors
    clipSegmentNeg1 = false, // Whether to clip segment -1 at EntranceDoors
    setCameraOverride // Function to take over camera control
}) => {
    const { camera } = useThree();
    // Keep the current segment and only neighbours close enough to enter the
    // visibility window. Hysteresis avoids remounts when reversing a scroll.
    const [activeSegments, setActiveSegments] = useState([-1, 0]);
    const [fullBack, setFullBack] = useState(false);
    useFrame(() => {
        if (!clipSegmentNeg1 && !fullBack && camera.position.z > 12) startTransition(() => setFullBack(true));
        const offset = 10 - camera.position.z;
        const current = Math.floor(offset / SEGMENT_LENGTH);
        const along = offset - current * SEGMENT_LENGTH;
        const first = along < (activeSegments.includes(current - 1) ? 28 : 17) ? current - 1 : current;
        const last = SEGMENT_LENGTH - along < (activeSegments.includes(current + 1) ? 54 : 42) ? current + 1 : current;
        if (first !== activeSegments[0] || last !== activeSegments.at(-1)) {
            setActiveSegments(Array.from({ length: last - first + 1 }, (_, i) => first + i));
        }
    });

    return (
        <group>
            {activeSegments.map((segmentIndex) => (
                <SegmentVisibilityWrapper key={`seg-wrap-${segmentIndex}`} segmentIndex={segmentIndex} outdoor={clipSegmentNeg1}>
                    <CorridorSegment
                        key={`segment-${segmentIndex}`}
                        segmentIndex={segmentIndex}
                        onDoorEnter={onDoorEnter}
                        hideSegmentDoors={hideDoorsForSegments.includes(segmentIndex)}
                        zClip={segmentIndex === -1 && (clipSegmentNeg1 || !fullBack) ? 22 : 100000}
                        setCameraOverride={setCameraOverride}
                    />
                </SegmentVisibilityWrapper>
            ))}
        </group>
    );
};

export default InfiniteCorridorManager;
