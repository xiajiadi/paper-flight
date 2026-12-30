import { ImageLoader } from 'three';

// Generate expensive illustrative canvases well before the room is mounted.
// The returned promise is part of the room readiness contract, preventing
// the React commit from building every sheet synchronously on a door click.
export function idleSheets(paths, jobs, paint) {
    const loader = new ImageLoader();
    return Promise.all(paths.map(path => loader.loadAsync(path))).then(images => new Promise((resolve, reject) => {
        let index = 0;
        function next(deadline) {
            try {
                if (deadline && !deadline.didTimeout && deadline.timeRemaining() < 4) {
                    schedule();
                    return;
                }
                if (index < jobs.length) paint(jobs[index++], images);
                if (index < jobs.length) schedule();
                else resolve();
            } catch (error) { reject(error); }
        }
        function schedule() {
            if (window.requestIdleCallback) window.requestIdleCallback(next, { timeout: 480 });
            else setTimeout(next, 32);
        }
        if (jobs.length) schedule();
        else resolve();
    }));
}
