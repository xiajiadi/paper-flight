import { cloneElement, useCallback, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector4 } from 'three';
import { recording, rehearsed } from './RoomWarmup';
import { journey } from '../crabJourney';
import { reportFailure } from '../../../utils/loadingStatus';

// One staging operation per visible frame, shared by all nearby doors.
let frameSlot = -1;
const reserveFrame = clock => {
    if (clock.elapsedTime === frameSlot) return false;
    frameSlot = clock.elapsedTime;
    return true;
};

function collect(root, renderer) {
    const textures = new Set(), objects = [], compileObjects = [], keys = new Set();
    const add = value => {
        if (value?.isTexture && value.image) textures.add(value);
        else if (Array.isArray(value)) value.forEach(add);
    };
    root.traverse(object => {
        if (!object.material) return;
        objects.push(object);
        const materialKey = (Array.isArray(object.material) ? object.material : [object.material]).map(m => m.uuid).join(',');
        const geometryKey = Object.keys(object.geometry?.attributes || {}).sort().join(',');
        const key = [object.type, materialKey, geometryKey, Boolean(object.geometry?.morphAttributes?.position?.length)].join('|');
        if (!keys.has(key)) {
            keys.add(key);
            compileObjects.push(object);
        }
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            for (const value of Object.values(material)) add(value);
            for (const uniform of Object.values(material.uniforms || {})) add(uniform?.value);
            // onBeforeCompile shaders store their final uniforms on Three's
            // renderer properties. Upload these too before any visible draw.
            const compiled = renderer?.properties.get(material)?.uniforms;
            for (const uniform of Object.values(compiled || {})) add(uniform?.value);
        }
    });
    return { textures: Array.from(textures), objects, compileObjects };
}

// Draw actual room geometry and shaders on the same GPU/framebuffer in small
// batches. The visible scene is rendered normally afterwards. Private layers
// keep the unrevealed room out of pointer raycasts and the real camera.
function rehearse(gl, root, camera, scene, batch) {
    const eye = camera.clone();
    const scissor = gl.getScissor(new Vector4());
    const enabled = gl.getScissorTest();
    const changed = [], visible = new Map();
    root.updateWorldMatrix(true, false);
    eye.position.set(0, .8, 3).applyMatrix4(root.matrixWorld);
    root.getWorldQuaternion(eye.quaternion);
    eye.layers.set(31);
    root.fog = scene.fog;
    try {
        for (const object of batch) {
            changed.push([object, object.layers.mask, object.frustumCulled]);
            object.layers.set(31);
            object.frustumCulled = false;
            // The entrance corridor is deliberately invisible before entry.
            // Show ancestors only during this single scissored rehearsal.
            for (let ancestor = object; ancestor; ancestor = ancestor.parent) {
                if (!visible.has(ancestor)) visible.set(ancestor, ancestor.visible);
                ancestor.visible = true;
                if (ancestor === root) break;
            }
        }
        gl.setScissor(0, 0, 1, 1);
        gl.setScissorTest(true);
        gl.render(root, eye);
    } finally {
        for (const [object, mask, culled] of changed) {
            object.layers.mask = mask;
            object.frustumCulled = culled;
        }
        visible.forEach((value, object) => { object.visible = value; });
        gl.setScissor(scissor);
        gl.setScissorTest(enabled);
    }
}

export default function RoomStage({ roomId, reveal, onReady, children }) {
    const root = useRef();
    const childReady = useRef(false);
    const progress = useRef(null);
    const mounted = useRef(true);
    const notified = useRef(false);
    const markChildReady = useCallback(() => { childReady.current = true; }, []);

    useLayoutEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    useLayoutEffect(() => {
        if (reveal) return;
        const layers = new Map();
        root.current.traverse(object => {
            layers.set(object, object.layers.mask);
            object.layers.set(30);
        });
        notified.current = false;
        return () => layers.forEach((mask, object) => { object.layers.mask = mask; });
    }, [reveal]);

    useFrame(({ gl, camera, scene, clock }, delta) => {
        if (reveal || !root.current || !childReady.current) return;
        // A clicked room gets priority over speculative work.
        if (!recording && journey.door && journey.door !== roomId) return;
        // Speculative work must yield when the visible renderer is already
        // over its frame budget. Never slow down the active input just to
        // complete an unrelated hidden room sooner.
        if (!recording && !journey.door && delta > .020 && roomId !== 'corridor') return;
        if (!progress.current) {
            if (!reserveFrame(clock)) return;
            const own = root.current;
            progress.current = { ...collect(own), compiling: new Set(), done: false };
            performance.mark('paper:stage:' + roomId + ':start');
            return;
        }
        const state = progress.current;
        if (state.done) {
            if (!notified.current) {
                notified.current = true;
                onReady?.();
            }
            return;
        }
        if (!reserveFrame(clock)) return;
        // Three r179's compileAsync polls materialProperties.currentProgram
        // in an uncancellable setTimeout. A room can disappear before that
        // timer fires when the user scrolls or jumps back. Poll on our own
        // mounted frame instead; disposed materials no longer block or throw.
        for (const material of state.compiling) {
            const program = gl.properties.get(material).currentProgram;
            if (!program?.program || program.isReady()) state.compiling.delete(material);
        }
        if (state.compileObjects.length) {
            if (state.compiling.size >= 12) return;
            const deadline = performance.now() + 2;
            let count = 0;
            do {
                const object = state.compileObjects.shift();
                let ancestor = object;
                while (ancestor && ancestor !== root.current) ancestor = ancestor.parent;
                if (ancestor) {
                    try {
                        for (const material of gl.compile(object, camera, scene)) {
                            const program = gl.properties.get(material).currentProgram;
                            if (program?.program && !program.isReady()) state.compiling.add(material);
                        }
                    } catch {
                        if (mounted.current) reportFailure('图形程序未能完成准备，请重新加载。');
                    }
                }
                count++;
            } while (state.compileObjects.length && count < 12 && state.compiling.size < 12 && performance.now() < deadline);
            return;
        }
        if (!state.uniformPass) {
            if (state.compiling.size) return;
            state.uniformPass = true;
            const textures = collect(root.current, gl).textures;
            state.textures = textures.filter(texture => !gl.properties.get(texture).__webglTexture);
            return;
        }
        if (state.textures.length) {
            // Stop submitting new work once a small CPU/pixel budget is used.
            // A single large texture cannot be preempted mid-upload.
            const end = performance.now() + 2;
            let budget = 720000;
            do {
                const texture = state.textures.shift();
                gl.initTexture(texture);
                budget -= texture.image.width * texture.image.height;
            } while (state.textures.length && budget > 0 && performance.now() < end);
            return;
        }
        if (state.objects.length) {
            // Actual draw warm-up, not merely a count of JavaScript frames.
            if (state.compiling.size) return;
            const batch = state.objects.splice(0, delta > .020 ? 3 : 8).filter(object => {
                let ancestor = object;
                while (ancestor && ancestor !== root.current) ancestor = ancestor.parent;
                return ancestor === root.current;
            });
            if (batch.length) rehearse(gl, root.current, camera, scene, batch);
            return;
        }
        // Include textures created during the staged draw (e.g. SDF text).
        if (!state.finalPass) {
            state.finalPass = true;
            const extra = collect(root.current, gl).textures;
            state.textures = extra.filter(texture => !gl.properties.get(texture).__webglTexture);
            return;
        }
        state.done = true;
        if (roomId !== 'corridor') rehearsed.add(roomId);
        performance.mark('paper:room:' + roomId + ':gpu-ready');
        notified.current = true;
        onReady?.();
    });
    return <scene ref={root}>{cloneElement(children, { onReady: markChildReady })}</scene>;
}
