import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { useScene } from '../../../context/SceneContext';
import { CONTACT_TEXTURES, ABOUT_TEXTURES } from '../../../config/texturePreloadList';
import { journey } from '../crabJourney';

export const roomImports = {
    gallery: () => import('../rooms/Gallery/GalleryRoom'),
    studio: () => import('../rooms/Studio/StudioRoom'),
    about: () => import('../rooms/About/AboutRoom'),
    contact: () => import('../rooms/Contact/ContactRoom'),
};
const prepared = new Set();
function prepare(room) {
    if (!room || prepared.has(room)) return;
    prepared.add(room);
    if (room === 'contact') {
        for (const path of new Set([...CONTACT_TEXTURES, ...ABOUT_TEXTURES.slice(4)])) useTexture.preload(path);
    }
    roomImports[room]().then(module => module.prepare?.()).catch(error => {
        prepared.delete(room);
        console.warn('Room preload failed', room, error);
    });
}

// Load only the next exhibit. The real door still waits for its mounted
// scene to finish rendering. Teleportation gets a head start as the map folds.
export default function RoomWarmup() {
    const { hasEntered, currentRoom, teleportTarget, initialRoom } = useScene();
    useEffect(() => { prepare(teleportTarget); }, [teleportTarget]);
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
