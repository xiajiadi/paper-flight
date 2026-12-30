import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useDeferredTexture as useTexture } from '../../../hooks/useDeferredTexture';
import { useScene } from '../../../context/SceneContext';
import { CONTACT_TEXTURES, ABOUT_TEXTURES } from '../../../config/texturePreloadList';
import { journey } from '../crabJourney';

export const roomImports = {
    gallery: () => import('../rooms/Gallery/GalleryRoom'),
    studio: () => import('../rooms/Studio/StudioRoom'),
    about: () => import('../rooms/About/AboutRoom'),
    contact: () => import('../rooms/Contact/ContactRoom'),
};
// Opt-in local recording build. Keep the public startup path lazy.
export const recording = import.meta.env.MODE === 'recording';
export const rehearsed = new Set();
const prepared = new Set();
const preparation = new Map();
export function prepareRoom(room) {
    if (!room || !roomImports[room]) return null;
    if (preparation.has(room)) return preparation.get(room);
    const stage = { done: false, promise: null };
    preparation.set(room, stage);
    prepared.add(room);
    if (room === 'contact') {
        for (const path of new Set([...CONTACT_TEXTURES, ...ABOUT_TEXTURES.slice(4)])) useTexture.preload(path);
    }
    stage.promise = roomImports[room]().then(module => module.prepare?.()).catch(error => {
        // Actual asset loading in the room still has its own error path.
        // Do not leave the readiness promise indefinitely pending after a failure.
        console.warn('Room preload failed', room, error);
    }).finally(() => {
        stage.done = true;
        performance.mark('paper:room:' + room + ':cpu-ready');
    });
    return stage;
}
const prepare = prepareRoom;
export function readRoomPreparation(room) {
    const stage = prepareRoom(room);
    if (stage && !stage.done) throw stage.promise;
}

// Load only the next exhibit. The real door still waits for its mounted
// scene to finish rendering. Teleportation gets a head start as the map folds.
export default function RoomWarmup() {
    const { hasEntered, currentRoom, teleportTarget, initialRoom } = useScene();
    useEffect(() => {
        if (recording) Object.keys(roomImports).forEach(prepare);
        else prepare(teleportTarget);
    }, [teleportTarget]);
    useEffect(() => {
        if (recording || !hasEntered) return;
        // Use the walk itself to get the remaining room assets off the network
        // early, without mounting all rooms or lowering their art resolution.
        const link = navigator.connection;
        if (link?.saveData || /(^|-)2g$/.test(link?.effectiveType || '')) return;
        const ids = [initialRoom || 'gallery', ...Object.keys(roomImports)].filter((id, index, a) => a.indexOf(id) === index);
        prepare(ids.shift());
        const timer = setInterval(() => {
            if (document.hidden) return;
            while (ids.length && prepared.has(ids[0])) ids.shift();
            if (ids.length) prepare(ids.shift());
            else clearInterval(timer);
        }, 1800);
        return () => clearInterval(timer);
    }, [hasEntered, initialRoom]);
    useFrame(({ camera }) => {
        if (currentRoom || teleportTarget || prepared.size === 4) return;
        if (!hasEntered) {
            if (journey.departure) prepare(initialRoom || 'gallery');
            return;
        }
        const z = ((10 - camera.position.z) % 80 + 80) % 80;
        if (z < 17 || z > 74) prepare('gallery');
        if (z >= 14 && z < 32) prepare('studio');
        if (z >= 30 && z < 48) prepare('about');
        if (z >= 45 && z < 62) prepare('contact');
    });
    return null;
}
