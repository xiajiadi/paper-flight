import { CanvasTexture, SRGBColorSpace } from 'three';

// Reuse the rasterized sheets from warmup. The room still releases its GPU
// textures on exit, but revisiting no longer runs 24 canvas filters in a row.
const covers = new WeakMap();

// Use the same hand-drawn paper borders as the reverse side of the sheet.
// Each project owns one square in the atlas, shared by both reveal states.
export function makeCover(art, paper, tile, painted, gate) {
    if (!covers.has(art)) covers.set(art, new Map());
    const cache = covers.get(art);
    const key = tile + ':' + painted + ':' + paper.src;
    if (cache.has(key)) return cache.get(key).clone();
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#faf8f3';
    ctx.fillRect(0, 0, 600, 800);
    const w = paper.width;
    const h = paper.height;
    ctx.drawImage(paper, 0, 0, w, h * 0.52, 0, 0, 600, 196);
    ctx.drawImage(paper, 0, 0, w, h * 0.52, 0, 196, 600, 604);
    const cell = art.width / 4;
    ctx.globalCompositeOperation = 'multiply';
    if (!painted) {
        ctx.filter = 'grayscale(1) contrast(1.12) brightness(1.17)';
        ctx.globalAlpha = .59;
    }
    const sx = tile % 4 * cell;
    const sy = Math.floor(tile / 4) * cell;
    if (tile === 4 && gate) {
        // The campus edition uses the same real school gate as the corridor.
        ctx.drawImage(art, sx + 1, sy + 1, cell - 2, 83, 70, 253, 460, 111);
        ctx.drawImage(gate, 70, 364, 460, 263);
        ctx.drawImage(art, sx + 1, sy + 286, cell - 2, 75, 70, 627, 460, 108);
    } else {
        ctx.drawImage(art, sx + 1, sy + 1, cell - 2, cell - 2, 70, 253, 460, 482);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    cache.set(key, texture);
    return texture.clone();
}
