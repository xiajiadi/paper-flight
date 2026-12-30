// Animated meshes supply the actual landing points. There is only one guide
// on screen, even while the gallery and corridor are both mounted.
export const journey = {
    departure: null, inspecting: false, viewed: false, door: null, pressed: 0,
    outdoor: null, shoulder: null, picture: null, handle: null, walker: null,
    card: null, mode: null, nav: null, onTour: false, steppingStone: -1,
};

export function enterWithCrab(feet) {
    journey.departure = { x: feet.x, y: feet.y, start: performance.now() };
    journey.viewed = false;
    journey.door = null;
}

export function guidePoint(name, object, x = 0, y = 0, z = 0, data = null) {
    const a = journey[name] ??= {};
    a.object = object;
    a.x = x;
    a.y = y;
    a.z = z;
    a.data = data;
    a.updated = performance.now();
}
