import { CanvasTexture, LinearFilter, MathUtils, Vector2 } from 'three';

// A low-resolution wetness field, independent of the resolution of the line art.
// Each dab blooms outwards before drying. Green records the travelling rim.
export function createWash() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 448;
    canvas.height = 224;
    const texture = new CanvasTexture(canvas);
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    const resolution = new Vector2(1, 1);
    let marks = [];
    let lastPaint = -1;
    return {
        texture, resolution,
        reset() {
            marks.length = 0;
            lastPaint = -1;
            ctx.resetTransform();
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            texture.needsUpdate = true;
        },
        dab(x, y, time, radius = 0.16, life = 3.8) {
            marks.push({ x, y, time, radius, life });
        },
        paint(time, aspect) {
            if (!marks.length || time - lastPaint < 1 / 30) return;
            lastPaint = time;
            marks = marks.filter(m => time - m.time < m.life);
            ctx.setTransform(canvas.width / aspect, 0, 0, -canvas.height, 0, canvas.height);
            ctx.clearRect(0, 0, aspect, 1);
            ctx.globalCompositeOperation = 'lighten';
            for (const m of marks) {
                const age = time - m.time;
                const r = m.radius * (0.13 + 0.87 * (1 - Math.exp(-age * 2.5)));
                const alpha = MathUtils.smoothstep(age, 0, 0.34) * (1 - MathUtils.smoothstep(age / m.life, 0.32, 1));
                const x = m.x * aspect;
                const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, r);
                g.addColorStop(0, 'red');
                g.addColorStop(0.57, '#eb0000');
                g.addColorStop(0.76, '#bc3400');
                g.addColorStop(0.81, '#86ce00');
                g.addColorStop(0.86, '#713300');
                g.addColorStop(1, 'transparent');
                ctx.globalAlpha = alpha;
                ctx.fillStyle = g;
                ctx.fillRect(x - r, m.y - r, r * 2, r * 2);
            }
            texture.needsUpdate = true;
        },
    };
}

export const inkGLSL = `
uniform sampler2D uWash;
uniform vec2 uWashResolution;
vec2 wetInk(vec2 uv) {
    vec2 pos = uv * vec2(180., 136.);
    float fibre = sin(pos.y * 2.1 + sin(pos.x * 0.4)) + sin(pos.x * 1.73 + pos.y * 1.2);
    vec2 paper = vec2(sin(pos.y * .28) + fibre * .42, cos(pos.x * .32) + fibre * .58);
    vec2 ink = texture2D(uWash, uv + paper * .0034).rg;
    return vec2(smoothstep(0.04, .91, ink.r), ink.g * (1. - smoothstep(.6, .95, ink.r)));
}
`;

export function injectWash(shader, wash) {
    shader.uniforms.uWash = { value: wash.texture };
    shader.uniforms.uWashResolution = { value: wash.resolution };
    shader.fragmentShader = inkGLSL + shader.fragmentShader;
}

// Semi-implicit damping with small substeps so impacts feel similar at low fps.
export function spring(body, target, dt, stiffness, damping) {
    while (dt > 0) {
        const h = Math.min(dt, 1 / 100);
        body.v += ((target - body.x) * stiffness - body.v * damping) * h;
        body.x += body.v * h;
        dt -= h;
    }
    return body.x;
}
