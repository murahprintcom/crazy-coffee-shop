// Jana semua sprite ke public/assets/ (ART-DIRECTION §6).
// Jalankan: npm run sprites
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE } from '../src/ui/palette.ts';
import { buildAllSheets } from './sprites/build.ts';
import { assertPaletteOnly, composeSheet } from './sprites/canvas.ts';
import { encodePNG } from './sprites/png.ts';
import { cupFrames } from './sprites/cups.ts';
import { appIcon } from './sprites/ui.ts';
import { writeScaledPNG } from './sprites/write.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'assets');
mkdirSync(outDir, { recursive: true });

const manifest: Record<string, { file: string; frameW: number; frameH: number; frames: string[] }> = {};
for (const sheet of buildAllSheets()) {
  const img = composeSheet(sheet);
  const rgba = img.toRGBA();
  assertPaletteOnly(rgba, sheet.key);
  const file = `${sheet.key}.png`;
  writeFileSync(join(outDir, file), encodePNG(img.w, img.h, rgba));
  manifest[sheet.key] = { file, frameW: sheet.frameW, frameH: sheet.frameH, frames: sheet.frames.map((f) => f.name) };
  console.log(`  ${file.padEnd(28)} ${String(sheet.frames.length).padStart(3)} frame  ${img.w}x${img.h}`);
}
// Gambar pratonton besar (skala x4) untuk semak dengan mata: docs/sprite-preview.png
{
  const sheets = buildAllSheets().map(composeSheet);
  const pad = 4;
  const w = Math.max(...sheets.map((s) => s.w)) + pad * 2;
  const h = sheets.reduce((a, s) => a + s.h + pad, pad);
  const scale = 4;
  const rgba = new Uint8Array(w * scale * h * scale * 4);
  const bg = [0x8b, 0x93, 0xad];
  for (let i = 0; i < rgba.length; i += 4) rgba.set([...bg, 255], i);
  let oy = pad;
  for (const s of sheets) {
    const src = s.toRGBA();
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++) {
        const si = (y * s.w + x) * 4;
        if (!src[si + 3]) continue;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const di = (((oy + y) * scale + dy) * w * scale + (pad + x) * scale + dx) * 4;
            rgba.set(src.subarray(si, si + 4), di);
          }
      }
    oy += s.h + pad;
  }
  writeFileSync(join(root, 'docs', 'sprite-preview.png'), encodePNG(w * scale, h * scale, rgba));
}

writeFileSync(join(outDir, 'sprites.json'), JSON.stringify({ note: 'Dijana oleh scripts/gen-sprites.ts. Jangan ubah dengan tangan.', sheets: manifest }, null, 2) + '\n');
// Ikon app untuk Home Screen & favicon (public/ supaya ada di root build)
{
  const cups = Object.fromEntries(cupFrames().map((f) => [f.name, f.canvas]));
  const icon = appIcon(cups.iced_liquid, cups.iced_topping, cups.iced_front);
  const pub = join(root, 'public');
  writeScaledPNG(icon, 1, join(pub, 'icon-36.png'));
  writeScaledPNG(icon, 5, join(pub, 'icon-180.png'));
  writeScaledPNG(icon, 14, join(pub, 'icon-504.png'));
}
writeFileSync(join(outDir, 'palette.json'), JSON.stringify(PALETTE, null, 2) + '\n');
console.log(`Siap: ${Object.keys(manifest).length} sheet -> public/assets/`);
