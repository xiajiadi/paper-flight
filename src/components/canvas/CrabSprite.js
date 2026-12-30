import * as THREE from 'three';

export const durations = { wave: 1.45, hop: 0.9, snack: 2.5, look: 1.2 };

export function createPet() {
    const canvas = document.createElement('canvas');
    canvas.width = 52;
    canvas.height = 42;
    const map = new THREE.CanvasTexture(canvas);
    map.magFilter = map.minFilter = THREE.NearestFilter;
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = false;
    return {
        map, ctx: canvas.getContext('2d'), x: 0.73, y: 0.23,
        stop: 0, gesture: 0, action: 'wave', time: 0, gait: 0,
        blinkAt: 1.8, age: 0, facing: -1, frame: -1,
    };
}

export function draw(pet) {
    const { ctx, action, time, gait, facing } = pet;
    const orange = '#ef773e';
    const shadow = '#af4829';
    const ink = '#351d17';
    const rect = (color, x, y, w, h) => {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    ctx.clearRect(0, 0, 52, 42);
    ctx.save();
    ctx.translate(26, 22);
    ctx.scale(facing, 1);
    const walking = action === 'walk' || action === 'dash' || action === 'visit';
    const wave = action === 'wave' ? Math.sin(Math.PI * time / durations.wave) : 0;
    const gripping = action === 'cling';
    const hanging = action === 'hang';
    const eating = action === 'snack';
    const bite = eating ? Math.max(0, Math.sin(time * 8)) : 0;
    for (let i = 0; i < 4; i++) {
        const phase = gait * Math.PI * 2 + i * Math.PI;
        const step = walking ? Math.sin(phase) * 1.8 : 0;
        const lift = walking ? Math.max(0, Math.cos(phase)) * 2 : 0;
        rect(shadow, -11 + i * 6 + step, 5 - lift, 4, 6);
    }
    rect(shadow, -13, -6, 26, 14);
    rect(orange, -13, -9, 26, 15);
    rect('#ffad69', -12, -9, 24, 2);
    const blink = pet.age >= pet.blinkAt;
    for (const side of [-1, 1]) {
        rect(ink, side * 7 - 1, blink ? 0 : -4, 3, blink ? 1 : 5);
        const raised = hanging ? (side === -1 ? 1 : .62 + .35 * Math.sin(time * 8)) :
            gripping ? 1 : (side === 1 ? wave : 0);
        const swing = walking ? Math.sin(gait * Math.PI) * side : 0;
        const armX = side * 16 + raised * Math.sin(time * 14) * 3;
        const armY = -3 - raised * 7 + swing;
        rect(orange, side === 1 ? 12 : -17, armY, 5, 4 + Math.round(raised * 6));
        rect(orange, armX - 3, armY - 2, 7, 5);
        rect(orange, armX - 3, armY - 5, 2, 4);
        rect(orange, armX + 2, armY - 5, 2, 4);
    }
    if (gripping) {
        rect(ink, -2, 2, 4, 3);
        rect('#89ccdf', 11, -14, 2, 4);
        rect('#89ccdf', 13, -12, 2, 3);
    }
    if (eating) {
        rect(ink, -2, 1, 5, bite > 0.5 ? 3 : 1);
        const y = 7 - bite * 4;
        const remaining = 8 - Math.floor(time * 1.27) * 2;
        rect('#95451d', -3, y, remaining, 5);
        rect('#ffc05b', -3, y, remaining, 4);
        rect('#733512', -2, y + 1, 1, 1);
        if (bite > 0.65) rect('#d18a39', 5, 7 + time, 2, 2);
    }
    if (action === 'wave' && wave > 0.45) {
        rect('#f46b63', -18, -17, 3, 3);
        rect('#f46b63', -14, -17, 3, 3);
        rect('#f46b63', -17, -15, 5, 3);
        rect('#f46b63', -16, -12, 3, 1);
    }
    ctx.restore();
    pet.map.needsUpdate = true;
}
