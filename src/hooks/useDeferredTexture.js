// Equivalent image/texture cache and mapping to drei's useTexture, without
// drei's eager initTexture effect. The stage controls GPU upload timing.
import { useLayoutEffect, useMemo } from 'react';
import { TextureLoader } from 'three';
import { useLoader } from '@react-three/fiber';
const isObject = input => input === Object(input) && !Array.isArray(input) && typeof input !== 'function';
export function useDeferredTexture(input, onLoad) {
  const textures = useLoader(TextureLoader, isObject(input) ? Object.values(input) : input);
  useLayoutEffect(() => { onLoad?.(textures); }, [onLoad]);
  return useMemo(() => {
    if (!isObject(input)) return textures;
    const keyed = {};
    let i = 0;
    for (const key in input) keyed[key] = textures[i++];
    return keyed;
  }, [input, textures]);
}
useDeferredTexture.preload = url => useLoader.preload(TextureLoader, url);
useDeferredTexture.clear = input => useLoader.clear(TextureLoader, input);
