import { CrabDirector } from './CrabGuide';
import { useCallback, useRef, useState, Suspense } from 'react';
import { useTexture } from '@react-three/drei';
import { CORRIDOR_TEXTURES } from '../../config/texturePreloadList';
import { useFrame, useThree } from '@react-three/fiber';

import InfiniteCorridorManager from './corridor/InfiniteCorridorManager';
import EntranceDoors from './entrance/EntranceDoors';
import EmptyCorridor from './entrance/EmptyCorridor';
import TeleportRoom from './corridor/TeleportRoom';
import RoomStage from './corridor/RoomStage';
import RoomWarmup, { recording, rehearsed, prepareRoom } from './corridor/RoomWarmup';
import useInfiniteCamera from '../../hooks/useInfiniteCamera';
import SignSystem from './entrance/SignSystem';
import useEntranceWind from './entrance/useEntranceWind';
import { useScene } from '../../context/SceneContext';

// Positioning:
// - Segment -1's SegmentDoors are at Z=15
// - Entrance doors at Z=22 (in front of segment doors)
// - ITOM/Avatar at Z≈5.5
// - Camera starts at Z=28, ends at Z=8 (in front of avatar)
const ENTRANCE_DOORS_Z = 22;
function ReadyAfterFrames({ onReady, waitForRecording = false }) {
    const frames = useRef(0);
    useFrame(() => {
        if (waitForRecording && recording && rehearsed.size < 4) return;
        if (frames.current < 3 && ++frames.current === 3) onReady();
    });
    return null;
}

/**
 * Experience Component
 * 
 * Flow:
 * 1. Preloader fades out -> user sees 3D entrance doors
 * 2. Click doors -> they open + camera flies through
 * 3. Behind doors: infinite corridor with ITOM
 */
function HallContent({ hall, onReady }) {
    return <><ReadyAfterFrames onReady={onReady} />{hall}</>;
}
const Experience = ({ isLoaded, onSceneReady, guide }) => {
    // Use SceneContext for room state
    const { hasEntered, markEntered, enterRoom, isTeleporting, isInRoom, pendingDoorClick, initialRoom } = useScene();

    const { camera } = useThree();
    const wind = useEntranceWind(isLoaded && !hasEntered);

    // Camera control - both scroll and parallax only work after entering
    // Disable during teleporting to prevent scroll interference
    const { setCameraOverride } = useInfiniteCamera({
        segmentLength: 80,
        scrollSpeed: 0.025,
        parallaxIntensity: 0.4,
        smoothing: 0.06,
        scrollEnabled: hasEntered && !isTeleporting && !isInRoom,
        parallaxEnabled: hasEntered && !isTeleporting && !isInRoom
    });

    // NOTE: Camera override is now managed directly by DoorSection.jsx
    // We removed the useEffect that was calling setCameraOverride here because
    // it conflicted with DoorSection's direct control and caused camera jumps.
    // The scrollEnabled/parallaxEnabled props already handle disabling scroll when in room.


    // Handle entrance complete
    const handleEntranceComplete = useCallback(() => {
        markEntered();
    }, [markEntered]);

    // Handle door enter from inside corridor
    const handleDoorEnter = useCallback((doorId) => {
        enterRoom(doorId);
        // console.log('Entering:', doorId);
    }, [enterRoom]);

    const [entranceReady, setEntranceReady] = useState(recording);
    const [corridorReady, setCorridorReady] = useState(false);
    const enterReady = useCallback(() => {
        // Start the full corridor after the entrance genuinely rendered,
        // rather than waiting for invisible rooms on the initial page.
        for (const path of new Set(CORRIDOR_TEXTURES)) useTexture.preload(path);
        setEntranceReady(true);
        onSceneReady();
    }, [onSceneReady]);
    const hallReady = useCallback(() => {
        setCorridorReady(true);
        prepareRoom(initialRoom || 'gallery');
    }, [initialRoom]);

    const hall = <InfiniteCorridorManager
        onDoorEnter={handleDoorEnter}
        hideDoorsForSegments={hasEntered ? [] : [-1]}
        clipSegmentNeg1={!hasEntered}
        setCameraOverride={setCameraOverride}
    />;
    return (
        <>
            <RoomWarmup />
            <Suspense fallback={null}>
            <ReadyAfterFrames onReady={enterReady} waitForRecording />
            {/* === EMPTY CORRIDOR (provides context during entrance) === */}
            {!hasEntered && (
                <EmptyCorridor camera={camera} />
            )}

            {/* === ENTRANCE DOORS (visible until entered) === */}
            {!hasEntered && (
                <EntranceDoors
                    wind={wind}
                    position={[0, 0, ENTRANCE_DOORS_Z]}
                    onComplete={handleEntranceComplete}
                    canEnter={corridorReady}
                />
            )}

            {/* Separate SignSystem to avoid fragment nesting issues if any */}
            {!hasEntered && (
                <SignSystem wind={wind} position={[0, 0, ENTRANCE_DOORS_Z]} />
            )}

            </Suspense>
            {(entranceReady || hasEntered) && <Suspense fallback={null}>
            {recording ? <><ReadyAfterFrames onReady={hallReady} />{hall}</> :
                <RoomStage roomId="corridor" reveal={corridorReady} onReady={hallReady}>
                    <HallContent hall={hall} />
                </RoomStage>}

            </Suspense>}
            {/* === TELEPORT ROOM (renders room directly during teleportation) === */}
            <TeleportRoom />
            <CrabDirector target={guide} ready={isLoaded} />
        </>
    );
};

export default Experience;

