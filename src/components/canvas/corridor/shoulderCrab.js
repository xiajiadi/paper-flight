import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { createPet, draw, durations } from '../CrabSprite';

export const width = 0.225;
const { smoothstep, randFloat } = MathUtils;

// Follow the upper edge of the waving sleeve, elbow, wrist and palm.
// Coordinates are in the portrait's original pixel grid, before posing.
const arm = new CatmullRomCurve3([
    [699, 489], [732, 505], [770, 543], [790, 575],
    [834, 600], [880, 575], [927, 544], [949, 530], [970, 519],
].map(([x, y]) => new Vector3(x, y, 0)));
const strideCount = arm.getLength() / 34;
const outbound = 3.15;
const greeting = 3.8;
const returning = 2.85;

export function createCompanion() {
    return {
        ...createPet(), anchor: arm.getPointAt(0), facing: 1,
        perch: 11, greetingAt: 0, wave: 0, swing: 0, tilt: 0,
    };
}

export function greet(pet) {
    // Let the crab finish its trip before accepting another hover greeting.
    if (pet.time + greeting < pet.perch && pet.time - pet.greetingAt > greeting) {
        pet.greetingAt = pet.time;
    }
}

export function advanceCompanion(pet, dt) {
    pet.age += dt;
    pet.time += dt;
    if (pet.age > pet.blinkAt + 0.14) pet.blinkAt = pet.age + randFloat(2, 4.5);
    const cycle = pet.perch + outbound + greeting + returning;
    if (pet.time >= cycle) {
        pet.time -= cycle;
        pet.perch = randFloat(14, 20);
        pet.greetingAt = randFloat(3, 5);
    }

    const trip = pet.time - pet.perch;
    const onPalm = trip >= outbound && trip < outbound + greeting;
    const walking = trip >= 0 && !onPalm;
    const waveTime = onPalm ? trip - outbound : pet.time - pet.greetingAt;
    pet.wave = smoothstep(waveTime, 0.26, 1.04) * (1 - smoothstep(waveTime, 2.65, 3.52));
    pet.swing = Math.sin((waveTime - 1) * Math.PI * 2.25);

    let action = 'look';
    let actionTime = 0;
    if (walking) {
        const back = trip >= outbound + greeting;
        const t = back ? (trip - outbound - greeting) / returning : trip / outbound;
        // Ease into each run and slow down slightly at the bend of the elbow.
        const progress = smoothstep(t, 0, 1) + 0.035 * Math.sin(t * Math.PI * 2);
        arm.getPointAt(back ? 1 - progress : progress, pet.anchor);
        pet.facing = back ? -1 : 1;
        pet.gait = strideCount * progress;
        action = 'walk';
    } else {
        arm.getPointAt(onPalm ? 1 : 0, pet.anchor);
        pet.facing = 1;
        if (waveTime >= 1.06 && waveTime < 2.55) {
            action = 'wave';
            actionTime = (waveTime - 1.06) * durations.wave / 1.49;
        } else if (trip >= -4.2 && trip < -4.2 + durations.snack) {
            action = 'snack';
            actionTime = trip + 4.2;
        }
    }
    const tilt = walking ? -pet.facing * 0.08 : 0.025 * Math.sin(pet.age * 3)
        + (onPalm ? pet.wave * (0.10 + 0.18 * pet.swing) : 0);
    pet.tilt = MathUtils.damp(pet.tilt, tilt, 11, dt);
    const frame = Math.floor(pet.age * 20);
    if (frame !== pet.frame || action !== pet.action) {
        draw({ ...pet, action, time: actionTime });
        pet.action = action;
        pet.frame = frame;
    }
}

// Pivot around the feet so the crab stays planted when the wrist turns.
export function placeCompanion(mesh, pet, foot) {
    const bounce = pet.action === 'walk' ? 0.004 * Math.abs(Math.sin(pet.gait * Math.PI * 2)) : 0;
    const offset = width * 12 / 52;
    mesh.position.set(foot.x - offset * Math.sin(pet.tilt),
        foot.y + offset * Math.cos(pet.tilt) + bounce, foot.z + 0.006);
    mesh.rotation.z = pet.tilt;
}
