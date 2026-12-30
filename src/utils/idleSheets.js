import { ImageLoader } from 'three';

// Use the same Three image cache as TextureLoader. Build at most one sheet
// per idle slice. Both painters check their caches if a visitor gets there first.
export function idleSheets(paths, jobs, paint) {
    const loader = new ImageLoader();
    Promise.all(paths.map(path => loader.loadAsync(path))).then(images => {
        const schedule = window.requestIdleCallback
            ? fn => window.requestIdleCallback(fn, { timeout: 160 })
            : fn => setTimeout(fn, 32);
        let index = 0;
        function next() {
            paint(jobs[index++], images);
            if (index < jobs.length) schedule(next);
        }
        if (jobs.length) schedule(next);
    }).catch(error => console.warn('Sheet preload failed', error));
}
