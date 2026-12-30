import { GuideOverlay } from './components/canvas/CrabGuide';
import { useRef, useState, Suspense, useEffect, useCallback, lazy } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

import Preloader from './components/dom/Preloader';
import PaperTransition from './components/dom/PaperTransition';
import { AudioProvider, useAudio } from './context/AudioManager';
import { initAudio } from './utils/audioManager';

import { SceneProvider, useScene } from './context/SceneContext';
import DeskSession from './components/ui/DeskSession';
import NavigationUI from './components/ui/NavigationUI';
import GlobalOverlay from './components/ui/GlobalOverlay';
import ScreenReaderOverlay from './components/ui/ScreenReaderOverlay';
import { useDocumentMeta } from './hooks/useDocumentMeta';


// Lazy load the heavy 3D experience
const Experience = lazy(() => import('./components/canvas/Experience'));

import './styles/main.scss';

import { ENTRANCE_TEXTURES, CORRIDOR_TEXTURES, IMAGE_ASSETS } from './config/texturePreloadList';

// Single images and atlas groups sometimes share a URL. Reuse the decoded
// HTMLImageElement, while keeping sampler and repeat settings per texture.
THREE.Cache.enabled = true;
if (import.meta.env.PROD) {
  const versions = __TEXTURE_VERSIONS__;
  THREE.DefaultLoadingManager.setURLModifier(path => versions[path] ? path + '?v=' + versions[path] : path);
}
for (const path of new Set([...ENTRANCE_TEXTURES, ...CORRIDOR_TEXTURES])) useTexture.preload(path);

// Helper component to handle global audio enable on interaction
const GlobalAudioEnabler = () => {
  const { enableAudio } = useAudio();
  useEffect(() => {
    const handleInteraction = e => { if (!e.target.closest?.('.inline-sound-toggle')) enableAudio(); };
    window.addEventListener('click', handleInteraction, { once: true });
    window.addEventListener('touchend', handleInteraction, { once: true });
    window.addEventListener('keydown', handleInteraction, { once: true });
    return () => {
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('touchend', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
  }, [enableAudio]);
  return null;
};

// Bridge component to use hooks inside SceneProvider
// Handles dynamic meta tags + deep link auto-teleport
function DocumentMetaBridge() {
  useDocumentMeta();

  const { initialRoom, deeplinkHandled, hasEntered, teleportTo } = useScene();

  // Deep linking: if user lands on e.g. /gallery, auto-teleport after scene loads
  useEffect(() => {
    if (initialRoom && hasEntered && !deeplinkHandled.current) {
      deeplinkHandled.current = true;
      teleportTo(initialRoom);
    }
  }, [initialRoom, hasEntered, teleportTo, deeplinkHandled]);

  return null;
}

function AppContent() {
  const guide = useRef(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);


  useEffect(initAudio, []);

  const handleSceneReady = useCallback(() => {
    requestAnimationFrame(() => {
      setSceneReady(true);
    });
  }, []);

  return (
    <AudioProvider>
      <SceneProvider>
        <DocumentMetaBridge />
        <GlobalAudioEnabler />
        <div className="app">
          {/* Full screen 3D Canvas */}
          <div className="canvas-wrapper">
            <Canvas
              camera={{
                position: [0, 0.2, 28],
                fov: 60,
                near: 0.1,
                far: 150
              }}
              gl={{
                antialias: true,
                alpha: false,
                powerPreference: 'high-performance',
                localClippingEnabled: true,
                failIfMajorPerformanceCaveat: true
              }}
              dpr={[1, 2]}
              shadows
            >
              <color attach="background" args={['#fafafa']} />
              <fog attach="fog" args={['#fafafa', 15, 50]} />

              <Suspense fallback={null}>
                <Experience
                  guide={guide}
                  isLoaded={isLoaded}
                  onSceneReady={handleSceneReady}
                />
              </Suspense>
            </Canvas>
          </div>

          <GuideOverlay target={guide} />
          {/* Navigation UI - Hamburger, Map, Back, Audio */}
          {isLoaded && (
            <>
              <NavigationUI />
              <DeskSession />
              <GlobalOverlay />
              <PaperTransition />
              <ScreenReaderOverlay />
            </>
          )}

          {/* 2D Preloader */}
          <Preloader
            ready={sceneReady}
            onComplete={() => setIsLoaded(true)}
          />
        </div>
      </SceneProvider>
    </AudioProvider>
  );
}

import { AchievementsProvider } from './context/AchievementsContext';

export default function App() {
  useEffect(() => {
    for (const path of IMAGE_ASSETS) {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = path;
    }
  }, []);

  return (
      <AchievementsProvider>
        <AppContent />
      </AchievementsProvider>
  );
}
