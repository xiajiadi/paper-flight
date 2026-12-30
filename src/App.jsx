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

import { ENTRANCE_TEXTURES, IMAGE_ASSETS } from './config/texturePreloadList';

// Single images and atlas groups sometimes share a URL. Reuse the decoded
// HTMLImageElement, while keeping sampler and repeat settings per texture.
THREE.Cache.enabled = true;
if (import.meta.env.PROD) {
  const versions = __TEXTURE_VERSIONS__;
  THREE.DefaultLoadingManager.setURLModifier(path => versions[path] ? path + '?v=' + versions[path] : path);
}
export function prepareEntrance() {
    for (const path of new Set(ENTRANCE_TEXTURES)) useTexture.preload(path);
}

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
  useEffect(() => {
    if (!sceneReady) return;
    // Do not compete with the first view; maps are small, but still optional.
    const load = () => {
      for (const path of IMAGE_ASSETS) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = path;
      }
    };
    const id = setTimeout(load, 600);
    return () => clearTimeout(id);
  }, [sceneReady]);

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

          <LoadingNotice ready={isLoaded} />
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

function LoadingNotice({ ready }) {
  const [message, setMessage] = useState('');
  const [longWait, setLongWait] = useState(false);
  const [failed, setFailed] = useState('');
  useEffect(() => {
    const loading = event => { setMessage(event.detail || ''); setLongWait(false); };
    const failure = event => setFailed(event.detail || '3D 场景加载失败');
    window.addEventListener('portfolio-loading', loading);
    window.addEventListener('portfolio-failure', failure);
    return () => {
      window.removeEventListener('portfolio-loading', loading);
      window.removeEventListener('portfolio-failure', failure);
    };
  }, []);
  useEffect(() => {
    if (ready && !message) return;
    const timer = setTimeout(() => setLongWait(true), 12000);
    return () => { clearTimeout(timer); setLongWait(false); };
  }, [ready, message]);
  if (failed) return <div className="portfolio-load-notice" role="alert">
    <span>{failed}</span><a href={window.location.href}>重新加载</a><a href="/start/">作品索引</a>
  </div>;
  if (!message && !longWait) return null;
  return <div className="portfolio-load-notice" role="status">
    <span>{message || '正在准备完整高清场景，请稍候…'}</span>
    {longWait && <><a href={window.location.href}>重新加载</a><a href="/start/">作品索引</a></>}
  </div>;
}
export default function App() {

  return (
      <AchievementsProvider>
        <AppContent />
      </AchievementsProvider>
  );
}
