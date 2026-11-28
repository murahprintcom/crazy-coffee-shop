// Bubble emoji 8x8, syiling, dan latar Lab & Kedai.
import { type Color, PixelCanvas } from './canvas.ts';

export const UI_SIZE = 8;

const face = (c: PixelCanvas, skin: Color) => c.circle(4, 4, 3.5, skin);

const UI: Record<string, (c: PixelCanvas) => void> = {
  love: (c) => c.pattern(0, 1, ['.rr.rr..', 'rwrrrrr.', 'rrrrrrr.', '.rrrrr..', '..rrr...', '...r....'], { r: 'red2', w: 'white' }),
  yum: (c) => {
    face(c, 'yellow');
    c.set(2, 3, 'outline').set(5, 3, 'outline').set(2, 5, 'outline').rect(3, 6, 2, 1, 'outline').set(5, 5, 'outline').set(4, 5, 'red2');
  },
  meh: (c) => {
    face(c, 'beige');
    c.set(2, 3, 'outline').set(5, 3, 'outline').rect(2, 5, 4, 1, 'outline');
  },
  sick: (c) => {
    face(c, 'green3');
    c.set(2, 3, 'outline').set(5, 3, 'outline').rect(2, 5, 4, 1, 'green1').set(3, 6, 'green1');
  },
  money: (c) => {
    c.circle(4, 4.5, 3, 'gold').rect(3, 2, 2, 5, 'yellow').set(4, 3, 'gold').set(4, 5, 'gold');
    c.set(0, 2, 'white').set(1, 3, 'white').set(7, 2, 'white').set(6, 3, 'white'); // sayap
  },
  blown: (c) => {
    face(c, 'yellow');
    c.rect(2, 0, 4, 2, 'orange').set(1, 1, 'red2').set(6, 1, 'red2');
    c.set(2, 4, 'outline').set(5, 4, 'outline').rect(3, 6, 2, 1, 'outline');
  },
  laugh: (c) => {
    face(c, 'yellow');
    c.set(2, 3, 'outline').set(5, 3, 'outline').rect(2, 5, 4, 1, 'red1').set(0, 4, 'teal').set(7, 4, 'teal');
  },
  sad: (c) => {
    face(c, 'beige');
    c.set(2, 3, 'outline').set(5, 3, 'outline').rect(3, 5, 2, 1, 'outline').set(2, 6, 'outline').set(5, 6, 'outline');
    c.set(2, 4, 'teal').set(1, 5, 'teal'); // air mata
  },
  warn: (c) => c.pattern(0, 0, ['...o....', '..oyo...', '..oyo...', '.oyoyo..', '.oyyyo..', 'oyyoyyo.', 'ooooooo.'], { o: 'orangeDark', y: 'yellow' }),
  deal: (c) => c.pattern(0, 0, ['...w....', '...y....', '.yyyyy..', '..yyy...', '.y.y.y..', 'y.....y.', '......w.'], { y: 'yellow', w: 'white' }),
  box: (c) => {
    c.rect(0, 2, 7, 5, 'tan').rect(0, 2, 7, 1, 'tanLight').rect(3, 2, 1, 5, 'brown').rect(0, 6, 7, 1, 'brownDark');
  },
  rot: (c) => {
    c.circle(3.5, 4, 3, 'lime').set(1, 2, 'green').set(4, 5, 'green').set(5, 3, 'greenDark').set(2, 5, 'greenDark');
    c.set(3, 0, 'brown').set(6, 1, 'lime').set(7, 0, 'lime'); // tangkai + lalat
  },
  coin: (c) => {
    c.circle(4, 4, 3, 'gold').circle(3.5, 3.5, 2, 'yellow').set(2, 2, 'white');
  },
  star: (c) => c.pattern(0, 0, ['...y....', '...y....', '.yyyyy..', '..yyy...', '..y.y...', '.y...y..'], { y: 'yellow' }),
};

export function uiFrames(): { name: string; canvas: PixelCanvas }[] {
  return Object.entries(UI).map(([name, draw]) => {
    const c = new PixelCanvas(UI_SIZE, UI_SIZE);
    draw(c);
    return { name, canvas: c };
  });
}

// ---------------- Ikon app (Home Screen / favicon): cawan ais atas latar ungu, 36x36

export function appIcon(cupLiquid: PixelCanvas, cupTopping: PixelCanvas, cupFront: PixelCanvas): PixelCanvas {
  const c = new PixelCanvas(36, 36);
  c.rect(0, 0, 36, 36, 'purpleDark');
  c.circle(18, 19, 15, 'purple');
  c.circle(14, 14, 6, 'purpleLight');
  for (const [x, y] of [[4, 6], [30, 9], [6, 29], [31, 28]]) c.set(x, y, 'yellowLight');
  // topeng putih -> warna tetap
  const recolor = (src: PixelCanvas, to: Color) => {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.get(x, y)) c.set(6 + x, 2 + y, to);
  };
  recolor(cupLiquid, 'pink');
  recolor(cupTopping, 'cream');
  c.blit(cupFront, 6, 2);
  return c;
}

// ---------------- Latar

/** Latar atas Pasar Borong: 270x40. Kanopi berjalur + mentol, dinding gerai, papan kapur, peti ais. */
export function marketBackground(): PixelCanvas {
  const c = new PixelCanvas(270, 40);
  // dinding gerai
  c.rect(0, 0, 270, 40, 'brownDark');
  for (let x = 0; x < 270; x += 18) c.line(x, 10, x, 39, 'outline');
  // kanopi kanvas berjalur + tepi beralun
  for (let x = 0; x < 270; x++) {
    const stripe = Math.floor(x / 9) % 2 ? 'cream' : 'red';
    for (let y = 0; y < 7; y++) c.set(x, y, stripe);
    if (x % 9 > 1 && x % 9 < 7) c.set(x, 7, stripe);
    if (x % 9 > 2 && x % 9 < 6) c.set(x, 8, stripe);
    c.set(x, 0, Math.floor(x / 9) % 2 ? 'creamDark' : 'redDark');
  }
  // mentol tergantung
  for (let x = 4; x < 270; x += 18) {
    c.line(x, 9, x, 10, 'outline');
    c.set(x, 11, 'yellow').set(x - 1, 11, 'yellowLight').set(x, 12, 'yellow');
  }
  // papan harga kapur (kanan)
  c.rect(150, 11, 96, 17, 'brown').rect(151, 12, 94, 15, 'greenDark');
  c.rect(152, 13, 2, 1, 'creamDark').rect(241, 25, 3, 1, 'creamDark'); // kesan kapur
  // peti ais
  c.rect(250, 16, 18, 24, 'blueLight').rect(251, 17, 16, 22, 'blue').rect(251, 26, 16, 1, 'blueDark').rect(264, 20, 1, 4, 'white').rect(264, 29, 1, 5, 'white');
  // peti kayu bahan
  c.rect(232, 30, 16, 10, 'tan').rect(232, 30, 16, 2, 'tanLight').rect(239, 30, 1, 10, 'brown');
  c.circle(236, 29, 2, 'orange').circle(242, 29, 2, 'lime');
  return c;
}

/** Dinding papan kayu + lantai. */
function planks(c: PixelCanvas, y0: number, y1: number) {
  for (let y = y0; y < y1; y++) for (let x = 0; x < c.w; x++) c.set(x, y, 'coffee2');
  for (let y = y0; y < y1; y += 8) for (let x = 0; x < c.w; x++) c.set(x, y, 'coffee1');
  for (let y = y0; y < y1; y += 8) for (let x = (y / 8) % 2 ? 12 : 30; x < c.w; x += 37) c.line(x, y + 1, x, Math.min(y + 7, y1 - 1), 'coffee1');
  for (let x = 0; x < c.w; x += 5) c.set(x, y0 + 3, 'coffee3');
}

/** Latar atas Lab Rasa: 270x60. Meja di y 54. */
export function labBackground(): PixelCanvas {
  const c = new PixelCanvas(270, 60);
  planks(c, 0, 54);
  // rak & balang
  c.rect(4, 22, 70, 3, 'coffee4').rect(4, 25, 70, 1, 'coffee1');
  const jars: [number, Color][] = [[8, 'red2'], [20, 'green3'], [32, 'gold'], [44, 'purple2'], [56, 'orange']];
  for (const [x, col] of jars) c.rect(x, 12, 8, 10, 'lightTeal').rect(x + 1, 15, 6, 7, col).rect(x, 10, 8, 2, 'coffee3').set(x + 1, 13, 'white');
  // papan kapur
  c.rect(150, 6, 48, 30, 'coffee4').rect(152, 8, 44, 26, 'green1');
  c.line(156, 14, 170, 14, 'cream').line(156, 19, 180, 19, 'cream').line(156, 24, 166, 24, 'cream').line(172, 24, 190, 30, 'yellow');
  c.set(186, 12, 'pink').set(187, 11, 'pink').set(188, 12, 'pink');
  // lampu
  c.line(110, 0, 110, 6, 'outline').rect(105, 6, 11, 4, 'gold').rect(107, 10, 7, 1, 'lightYellow');
  // meja kerja
  c.rect(0, 54, 270, 6, 'coffee3').rect(0, 54, 270, 1, 'coffee4').rect(0, 59, 270, 1, 'coffee1');
  return c;
}

/** Latar Kedai: 270x156. Lantai y 140, pintu kiri, kaunter kanan, tingkap & papan menu. */
export function shopBackground(): PixelCanvas {
  const c = new PixelCanvas(270, 156);
  planks(c, 0, 140);
  // tingkap jalan
  c.rect(58, 18, 86, 50, 'coffee4').rect(61, 21, 80, 44, 'lightTeal');
  c.rect(61, 45, 80, 20, 'tan').rect(70, 32, 16, 13, 'beige').rect(95, 28, 22, 17, 'brown3').rect(122, 36, 14, 9, 'beige');
  c.rect(74, 36, 3, 3, 'blue2').rect(100, 32, 3, 3, 'blue2').rect(108, 32, 3, 3, 'blue2');
  c.rect(61, 58, 80, 7, 'brown2').line(61, 61, 141, 61, 'lightYellow');
  c.rect(100, 21, 2, 44, 'coffee4').rect(61, 42, 80, 2, 'coffee4');
  // papan menu
  c.rect(162, 12, 50, 36, 'coffee4').rect(164, 14, 46, 32, 'green1');
  for (let i = 0; i < 4; i++) c.line(168, 19 + i * 7, 190 + (i % 2) * 8, 19 + i * 7, 'cream');
  // pintu
  c.rect(2, 86, 26, 54, 'coffee4').rect(4, 88, 22, 52, 'coffee1').rect(7, 92, 16, 20, 'lightTeal').rect(21, 116, 2, 3, 'gold');
  // tumbuhan
  c.rect(36, 126, 10, 14, 'red1').circle(41, 120, 7, 'green2').circle(38, 117, 3, 'green3');
  // kaunter
  c.rect(204, 116, 66, 24, 'coffee4').rect(204, 116, 66, 3, 'beige').rect(204, 119, 66, 1, 'coffee1');
  c.rect(208, 124, 58, 12, 'coffee3').rect(230, 104, 14, 12, 'tan').rect(232, 106, 10, 6, 'blue1'); // mesin tunai
  // lantai jubin
  for (let y = 140; y < 156; y++) for (let x = 0; x < 270; x++) c.set(x, y, ((x >> 3) + (y >> 3)) % 2 ? 'beige' : 'tan');
  c.rect(0, 140, 270, 1, 'coffee1');
  return c;
}
