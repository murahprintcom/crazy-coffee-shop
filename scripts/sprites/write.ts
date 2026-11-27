// Tulis kanvas ke PNG dengan skala integer (nearest-neighbour).
import { writeFileSync } from 'node:fs';
import { type PixelCanvas, assertPaletteOnly } from './canvas.ts';
import { encodePNG } from './png.ts';

export function writeScaledPNG(c: PixelCanvas, scale: number, file: string): void {
  const src = c.toRGBA();
  assertPaletteOnly(src, file);
  const w = c.w * scale;
  const h = c.h * scale;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const si = (Math.floor(y / scale) * c.w + Math.floor(x / scale)) * 4;
      out.set(src.subarray(si, si + 4), (y * w + x) * 4);
    }
  writeFileSync(file, encodePNG(w, h, out));
}
