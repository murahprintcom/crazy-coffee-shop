// Cawan 24x32, 4 bentuk (ART-DIRECTION §4). Setiap bentuk ada 3 lapisan:
//   <bentuk>_liquid  : topeng PUTIH kawasan air  -> diwarnakan dalam game (tint putih x warna = warna tepat)
//   <bentuk>_topping : topeng PUTIH kawasan topping -> diwarnakan dalam game
//   <bentuk>_front   : cawan, outline, ais, wap, buih (warna palette tetap)
// Susunan lukis dalam game: liquid, topping, front.
import { PixelCanvas } from './canvas.ts';

export const CUP_W = 24;
export const CUP_H = 32;

interface CupLayers {
  liquid: PixelCanvas;
  topping: PixelCanvas;
  front: PixelCanvas;
}

const blank = () => new PixelCanvas(CUP_W, CUP_H);

/** Tambah outline sekeliling gabungan semua lapisan, masuk ke lapisan depan. */
function finish(l: CupLayers): CupLayers {
  const union = blank().blit(l.liquid, 0, 0).blit(l.topping, 0, 0).blit(l.front, 0, 0);
  const withOutline = new PixelCanvas(CUP_W, CUP_H).blit(union, 0, 0).outline();
  for (let y = 0; y < CUP_H; y++) for (let x = 0; x < CUP_W; x++) {
    if (!union.get(x, y) && withOutline.get(x, y) === 'outline') l.front.set(x, y, 'outline');
  }
  return l;
}

function hot(): CupLayers {
  const liquid = blank().rect(5, 15, 12, 2, 'white');
  const topping = blank().ellipse(11, 14.5, 4, 1.5, 'white');
  const front = blank();
  front.rect(3, 15, 16, 15, 'cream').rect(4, 30, 14, 1, 'beige'); // badan mug
  for (let x = 5; x < 17; x++) for (let y = 15; y < 17; y++) front.set(x, y, null); // nampak permukaan air
  front.rect(3, 14, 16, 1, 'white'); // bibir mug
  front.rect(19, 18, 3, 1, 'cream').rect(21, 19, 1, 6, 'cream').rect(19, 25, 3, 1, 'cream'); // pemegang
  front.rect(4, 18, 1, 8, 'white'); // highlight kiri
  front.rect(17, 18, 1, 11, 'beige'); // bayang kanan
  front.rect(6, 21, 10, 3, 'red2').rect(7, 22, 8, 1, 'peach'); // jalur hiasan
  // wap
  for (const x0 of [6, 10, 14]) front.pattern(x0, 4, ['.w', 'w.', '.w', 'w.', '.w'], { w: 'white' });
  return finish({ liquid, topping, front });
}

function iced(): CupLayers {
  const liquid = blank();
  for (let y = 12; y <= 29; y++) {
    const inset = Math.floor((y - 8) / 8);
    liquid.rect(6 + inset, y, 12 - inset * 2, 1, 'white');
  }
  const topping = blank().rect(6, 10, 12, 2, 'white');
  const front = blank();
  for (let y = 8; y <= 30; y++) {
    const inset = Math.floor((y - 8) / 8);
    front.set(5 + inset, y, 'lightTeal').set(18 - inset, y, 'lightTeal');
  }
  front.rect(5, 8, 14, 1, 'lightTeal').rect(7, 30, 10, 1, 'lightTeal'); // bibir & tapak
  front.rect(4, 7, 16, 1, 'white'); // penutup
  front.rect(13, 1, 2, 7, 'red2').rect(14, 0, 3, 1, 'red2'); // straw
  // ketulan ais
  for (const [x, y] of [[7, 13], [11, 16], [8, 20], [12, 23]]) front.rect(x, y, 4, 4, 'lightTeal').rect(x, y, 2, 1, 'white').set(x, y + 1, 'white');
  front.rect(6, 12, 1, 12, 'white'); // kilat kaca
  return finish({ liquid, topping, front });
}

function blended(): CupLayers {
  const liquid = blank();
  for (let y = 12; y <= 29; y++) {
    const inset = Math.floor((y - 10) / 10);
    liquid.rect(6 + inset, y, 12 - inset * 2, 1, 'white');
  }
  const topping = blank().pattern(6, 3, ['..w..w..w...', '.w..w..w..w.', 'w..w....w..w'], { w: 'white' });
  const front = blank();
  front.ellipse(12, 8, 7, 4, 'cream').rect(5, 8, 14, 3, 'cream'); // kubah krim
  front.ellipse(12, 5, 3, 2, 'white').rect(8, 6, 3, 1, 'white');
  for (const [x, y] of [[8, 4], [11, 3], [14, 4], [7, 5], [16, 5], [10, 5], [13, 5]]) front.set(x, y, null); // ruang untuk topping
  for (let y = 11; y <= 30; y++) {
    const inset = Math.floor((y - 10) / 10);
    front.set(5 + inset, y, 'lightTeal').set(18 - inset, y, 'lightTeal');
  }
  front.rect(7, 30, 10, 1, 'lightTeal');
  front.rect(6, 13, 1, 10, 'white');
  front.rect(16, 0, 2, 6, 'green2'); // straw besar
  return finish({ liquid, topping, front });
}

function sparkling(): CupLayers {
  const liquid = blank().rect(8, 10, 8, 19, 'white');
  const topping = blank().rect(8, 8, 8, 2, 'white');
  const front = blank();
  front.rect(7, 6, 1, 24, 'lightTeal').rect(16, 6, 1, 24, 'lightTeal').rect(7, 29, 10, 1, 'lightTeal');
  front.rect(6, 6, 12, 1, 'white');
  front.rect(9, 30, 6, 1, 'lightTeal').rect(11, 30, 2, 1, 'lightTeal');
  for (const [x, y] of [[10, 25], [13, 22], [9, 19], [14, 16], [11, 13], [12, 27], [14, 11]]) front.set(x, y, 'white');
  front.rect(8, 12, 1, 12, 'white');
  front.rect(15, 2, 2, 2, 'green3').rect(16, 4, 1, 2, 'green3'); // daun pudina / hiasan
  return finish({ liquid, topping, front });
}

/** Kilauan SSS: 2 frame. */
function sparkle(frame: number): PixelCanvas {
  const c = blank();
  const pts = frame === 0 ? [[3, 6], [20, 12], [4, 22], [19, 26]] : [[20, 4], [2, 14], [21, 20], [6, 28]];
  for (const [x, y] of pts) {
    c.set(x, y, 'white').set(x - 1, y, 'yellow').set(x + 1, y, 'yellow').set(x, y - 1, 'yellow').set(x, y + 1, 'yellow');
  }
  return c;
}

export const BENTUK_ORDER = ['hot', 'iced', 'blended', 'sparkling'] as const;

export function cupFrames(): { name: string; canvas: PixelCanvas }[] {
  const builders = { hot, iced, blended, sparkling };
  const frames: { name: string; canvas: PixelCanvas }[] = [];
  for (const b of BENTUK_ORDER) {
    const l = builders[b]();
    frames.push({ name: `${b}_liquid`, canvas: l.liquid }, { name: `${b}_topping`, canvas: l.topping }, { name: `${b}_front`, canvas: l.front });
  }
  frames.push({ name: 'sparkle_0', canvas: sparkle(0) }, { name: 'sparkle_1', canvas: sparkle(1) });
  return frames;
}
