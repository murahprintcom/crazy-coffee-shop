// Proposal 3 gaya seni (watak + item) untuk Hemsem pilih.
// Jalankan: node scripts/style-proposal.ts  -> docs/style-proposal/
// Semua watak ORIGINAL CCS; cuma GAYA (chibi, outline tebal, warna meriah) yang dirujuk.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePNG } from './sprites/png.ts';

// ---------------------------------------------------------------- Palette "Pasar Malam" (32 warna)
// Setiap hue ada 3 tona: [bayang, asas, terang]
const HUES = {
  red: ['#b0122f', '#ff2e4c', '#ff8a8a'],
  orange: ['#c8500e', '#ff8a1f', '#ffc06b'],
  yellow: ['#d49a00', '#ffd81f', '#fff38a'],
  lime: ['#3d9a1c', '#7be33a', '#c6ff7a'],
  green: ['#0d6b3a', '#1fae4f', '#5fe08a'],
  teal: ['#0a7f86', '#18c6c0', '#8af2ea'],
  blue: ['#1a33a8', '#2f6bff', '#8ab4ff'],
  purple: ['#4b1a9c', '#8a3cf0', '#c79bff'],
  pink: ['#c21f77', '#ff5fb4', '#ffc0e3'],
  skin: ['#d9814f', '#ffc08a', '#ffe3c4'],
  tan: ['#8a4a22', '#c27a3c', '#e8aa6a'],
  brown: ['#3a1a0c', '#6b3418', '#9a5a2c'],
  cream: ['#e0b87a', '#fff1c9', '#ffffff'],
  grey: ['#4a4f66', '#8b93ad', '#c9cfe0'],
} as const;
type Hue = keyof typeof HUES;
const OUTLINE = '#1a1024';
const WHITE = '#ffffff';
const BG = '#7e8a92';

type Tone = -1 | 0 | 1;

interface Style {
  id: string;
  /** Peta tona: gaya flat tukar semua tona ke asas. */
  tone: (h: Hue, t: Tone) => string;
  /** Sempadan putih "sticker" di luar outline. */
  sticker: boolean;
  /** Bentuk badan. */
  body: 'chibi' | 'slim';
  bigEyes: boolean;
}

const STYLES: Style[] = [
  { id: 'A', tone: (h, t) => HUES[h][t === -1 ? 0 : 1], sticker: false, body: 'chibi', bigEyes: false },
  { id: 'B', tone: (h) => HUES[h][1], sticker: true, body: 'chibi', bigEyes: true },
  { id: 'C', tone: (h, t) => HUES[h][t + 1], sticker: false, body: 'slim', bigEyes: false },
];

// ---------------------------------------------------------------- Kanvas hex ringkas
class Px {
  w: number;
  h: number;
  d: (string | null)[];
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Array(w * h).fill(null);
  }
  get(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.d[y * this.w + x];
  }
  set(x: number, y: number, c: string | null) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
    return this;
  }
  ring(c: string, skip: string[] = []) {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        const n = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
        if (n.some((v) => v && !skip.includes(v))) add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, c);
    return this;
  }
  blit(s: Px, ox: number, oy: number) {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.get(x, y)) this.set(ox + x, oy + y, s.get(x, y));
    return this;
  }
  /** Siapkan sprite: outline gelap (+ sempadan putih untuk gaya sticker). */
  finish(st: Style) {
    this.ring(OUTLINE, [OUTLINE]);
    if (st.sticker) this.ring(WHITE, [WHITE]);
    return this;
  }
}

// ---------------------------------------------------------------- Watak chibi / slim
interface Char {
  name: string;
  skin: Hue;
  shirt: Hue;
  pants: Hue;
  shoes: Hue;
  hair?: (p: Px, st: Style, g: Geo) => void;
  extra?: (p: Px, st: Style, g: Geo) => void;
  dress?: boolean;
}
interface Geo {
  W: number;
  H: number;
  cx: number;
  headY: number;
  headRx: number;
  headRy: number;
  bodyTop: number;
  bodyH: number;
  bodyW: number;
  legH: number;
}

function geo(st: Style): Geo {
  return st.body === 'chibi'
    ? { W: 28, H: 34, cx: 14, headY: 11, headRx: 8.5, headRy: 8, bodyTop: 19, bodyH: 8, bodyW: 10, legH: 4 }
    : { W: 20, H: 36, cx: 10, headY: 8, headRx: 5, headRy: 5, bodyTop: 13, bodyH: 12, bodyW: 8, legH: 8 };
}

function drawChar(ch: Char, st: Style): Px {
  const g = geo(st);
  const p = new Px(g.W, g.H);
  const T = st.tone;
  const bx = Math.round(g.cx - g.bodyW / 2);
  const legY = g.bodyTop + g.bodyH;
  // kaki & kasut
  if (!ch.dress) {
    p.rect(bx + 1, legY, 3, g.legH, T(ch.pants, 0)).rect(bx + g.bodyW - 4, legY, 3, g.legH, T(ch.pants, -1));
  } else {
    p.rect(bx - 1, legY, g.bodyW + 2, g.legH, T(ch.shirt, 0)).rect(bx + g.bodyW - 2, legY, 3, g.legH, T(ch.shirt, -1));
  }
  p.rect(bx, legY + g.legH, 4, 2, T(ch.shoes, 0)).rect(bx + g.bodyW - 4, legY + g.legH, 4, 2, T(ch.shoes, 0));
  // badan
  p.rect(bx, g.bodyTop, g.bodyW, g.bodyH, T(ch.shirt, 0));
  p.rect(bx + g.bodyW - 2, g.bodyTop, 2, g.bodyH, T(ch.shirt, -1));
  p.rect(bx + 1, g.bodyTop + 1, 1, g.bodyH - 3, T(ch.shirt, 1));
  // tangan
  p.rect(bx - 2, g.bodyTop + 1, 2, g.bodyH - 3, T(ch.shirt, 0)).rect(bx - 2, g.bodyTop + g.bodyH - 2, 2, 2, T(ch.skin, 0));
  p.rect(bx + g.bodyW, g.bodyTop + 1, 2, g.bodyH - 3, T(ch.shirt, -1)).rect(bx + g.bodyW, g.bodyTop + g.bodyH - 2, 2, 2, T(ch.skin, -1));
  // kepala
  p.ellipse(g.cx, g.headY, g.headRx, g.headRy, T(ch.skin, 0));
  p.ellipse(g.cx + 2, g.headY + 1.5, g.headRx - 2, g.headRy - 1.5, T(ch.skin, 0));
  for (let y = 0; y < g.H; y++) for (let x = Math.ceil(g.cx + g.headRx - 2); x < g.W; x++) if (p.get(x, y) === T(ch.skin, 0) && y < g.bodyTop) p.set(x, y, T(ch.skin, -1));
  ch.hair?.(p, st, g);
  // muka
  const ey = Math.round(g.headY + (st.body === 'chibi' ? 1 : 0));
  const ex = [Math.round(g.cx - g.headRx / 2.4) - 1, Math.round(g.cx + g.headRx / 2.4)];
  for (const x of ex) {
    if (st.body === 'chibi') {
      const ew = st.bigEyes ? 3 : 2;
      p.rect(x - (st.bigEyes && x < g.cx ? 1 : 0), ey - 1, ew, 3, OUTLINE).set(x - (st.bigEyes && x < g.cx ? 1 : 0), ey - 1, WHITE);
    } else p.rect(x, ey, 1, 2, OUTLINE);
  }
  p.set(ex[0] - 1, ey + 3, T('pink', 1)).set(ex[1] + 2, ey + 3, T('pink', 1));
  if (st.body === 'chibi') {
    // senyum terbuka
    p.set(g.cx - 2, ey + 3, OUTLINE).set(g.cx + 2, ey + 3, OUTLINE);
    p.rect(g.cx - 1, ey + 3, 3, 1, T('red', -1)).set(g.cx, ey + 3, T('red', 0));
    p.rect(g.cx - 1, ey + 4, 3, 1, OUTLINE);
  }
  else p.rect(g.cx - 1, ey + 3, 2, 1, OUTLINE);
  ch.extra?.(p, st, g);
  return p.finish(st);
}

const hairCap = (hue: Hue, fringe = true) => (p: Px, st: Style, g: Geo) => {
  const T = st.tone;
  p.ellipse(g.cx, g.headY - g.headRy * 0.45, g.headRx + 0.5, g.headRy * 0.65, T(hue, 0));
  p.rect(Math.round(g.cx - g.headRx), Math.round(g.headY - g.headRy * 0.3), 2, Math.round(g.headRy * 0.7), T(hue, 0));
  p.rect(Math.round(g.cx + g.headRx - 2), Math.round(g.headY - g.headRy * 0.3), 2, Math.round(g.headRy * 0.5), T(hue, -1));
  if (fringe) p.line(Math.round(g.cx - 3), Math.round(g.headY - g.headRy * 0.2), Math.round(g.cx + 1), Math.round(g.headY - g.headRy * 0.35), T(hue, 0));
  p.set(Math.round(g.cx - 3), Math.round(g.headY - g.headRy * 0.8), T(hue, 1));
};

const CHARS: Char[] = [
  {
    name: 'Barista',
    skin: 'skin',
    shirt: 'cream',
    pants: 'brown',
    shoes: 'brown',
    hair: (p, st, g) => {
      hairCap('brown')(p, st, g);
      const T = st.tone; // topi merah
      p.ellipse(g.cx, g.headY - g.headRy * 0.7, g.headRx - 1, g.headRy * 0.4, T('red', 0)).rect(g.cx, Math.round(g.headY - g.headRy * 0.55), Math.round(g.headRx + 3), 2, T('red', -1));
      p.set(g.cx - 2, Math.round(g.headY - g.headRy * 0.9), T('red', 1));
    },
    extra: (p, st, g) => {
      const T = st.tone; // apron hijau + logo cawan
      const bx = Math.round(g.cx - g.bodyW / 2);
      p.rect(bx + 2, g.bodyTop + 2, g.bodyW - 4, g.bodyH - 1, T('green', 0)).rect(bx + 2, g.bodyTop + 2, g.bodyW - 4, 1, T('green', 1));
      p.rect(g.cx - 1, g.bodyTop + 4, 2, 2, T('yellow', 0));
    },
  },
  {
    name: 'Budak Office',
    skin: 'skin',
    shirt: 'teal',
    pants: 'blue',
    shoes: 'grey',
    hair: hairCap('brown'),
    extra: (p, st, g) => {
      const T = st.tone;
      p.line(g.cx - 3, g.bodyTop, g.cx, g.bodyTop + 4, T('red', 0)).line(g.cx + 3, g.bodyTop, g.cx, g.bodyTop + 4, T('red', 0));
      p.rect(g.cx - 1, g.bodyTop + 4, 3, 3, WHITE).set(g.cx, g.bodyTop + 5, T('blue', 0));
      const hx = Math.round(g.cx + g.bodyW / 2) + 1; // phone
      p.rect(hx, g.bodyTop + g.bodyH - 5, 3, 4, T('purple', -1)).set(hx + 1, g.bodyTop + g.bodyH - 4, T('teal', 2 as Tone));
    },
  },
  {
    name: 'Student U',
    skin: 'tan',
    shirt: 'purple',
    pants: 'blue',
    shoes: 'cream',
    hair: (p, st, g) => {
      const T = st.tone; // hud hoodie + earphone
      p.ellipse(g.cx, g.headY - 1, g.headRx + 1.5, g.headRy + 0.5, T('purple', 0));
      p.ellipse(g.cx + 0.5, g.headY + 1.5, g.headRx - 1.5, g.headRy - 2, T('tan', 0));
      p.rect(Math.round(g.cx - g.headRx / 2), Math.round(g.headY - g.headRy * 0.45), Math.round(g.headRx), 2, T('brown', 0));
      p.set(Math.round(g.cx - g.headRx) + 1, g.headY + 2, WHITE).set(Math.round(g.cx - g.headRx) + 1, g.headY + 3, WHITE);
    },
    extra: (p, st, g) => {
      const T = st.tone;
      const bx = Math.round(g.cx - g.bodyW / 2);
      p.rect(bx - 4, g.bodyTop + 1, 3, g.bodyH - 2, T('orange', 0)).rect(bx - 4, g.bodyTop + 1, 3, 1, T('orange', 1)); // beg galas
      p.line(g.cx - 1, g.bodyTop, g.cx - 1, g.bodyTop + 3, WHITE).line(g.cx + 1, g.bodyTop, g.cx + 1, g.bodyTop + 3, WHITE); // tali hoodie
    },
  },
  {
    name: 'Makcik',
    skin: 'skin',
    shirt: 'pink',
    pants: 'pink',
    shoes: 'brown',
    dress: true,
    hair: (p, st, g) => {
      const T = st.tone; // tudung bercorak
      p.ellipse(g.cx, g.headY, g.headRx + 1.5, g.headRy + 1, T('teal', 0));
      p.rect(Math.round(g.cx - g.headRx - 1), g.headY, Math.round(2 * g.headRx + 3), g.bodyTop - g.headY + 2, T('teal', 0));
      p.ellipse(g.cx + 0.5, g.headY + 1.5, g.headRx - 2, g.headRy - 2.5, T('skin', 0));
      for (const [dx, dy] of [[-6, -5], [5, -6], [-7, 4], [7, 5], [0, -8], [-3, 7], [4, 8]]) p.set(g.cx + dx * (g.headRx / 8), g.headY + dy * (g.headRy / 8), T('yellow', 1));
    },
    extra: (p, st, g) => {
      const T = st.tone; // beg tangan besar
      const hx = Math.round(g.cx + g.bodyW / 2) + 1;
      p.rect(hx, g.bodyTop + g.bodyH - 4, 5, 5, T('orange', -1)).line(hx, g.bodyTop + g.bodyH - 5, hx + 4, g.bodyTop + g.bodyH - 5, T('brown', 0));
      p.set(hx + 2, g.bodyTop + g.bodyH - 2, T('yellow', 0));
    },
  },
  {
    name: 'Mat Motor',
    skin: 'tan',
    shirt: 'red',
    pants: 'blue',
    shoes: 'brown',
    hair: (p, st, g) => {
      hairCap('brown', false)(p, st, g);
      const T = st.tone; // spek hitam
      const ey = Math.round(g.headY + (st.body === 'chibi' ? 1 : 0));
      p.rect(Math.round(g.cx - g.headRx / 1.4), ey - 1, Math.round(g.headRx * 1.45), 1, OUTLINE);
      p.set(g.cx - 2, ey + (st.body === 'chibi' ? 6 : 4), T('brown', -1));
    },
    extra: (p, st, g) => {
      const T = st.tone;
      p.rect(g.cx, g.bodyTop, 1, g.bodyH, T('yellow', 0)); // zip
      const hx = Math.round(g.cx + g.bodyW / 2) + 2; // helmet di tangan
      p.ellipse(hx + 2, g.bodyTop + g.bodyH - 2, 3.5, 3, T('blue', 0)).rect(hx, g.bodyTop + g.bodyH - 2, 4, 1, T('teal', 1));
    },
  },
];

// ---------------------------------------------------------------- Item 16x16
type ItemDraw = (p: Px, T: Style['tone']) => void;
const ITEMS: [string, ItemDraw][] = [
  [
    'Drink Ais',
    (p, T) => {
      for (let y = 4; y <= 14; y++) {
        const i = Math.floor((y - 4) / 5);
        p.rect(4 + i, y, 9 - i * 2, 1, y < 8 ? T('pink', 0) : T('purple', 0));
      }
      p.rect(4, 4, 9, 2, T('cream', 0)).rect(5, 9, 2, 2, T('teal', 2 as Tone)).rect(8, 11, 2, 2, T('teal', 2 as Tone));
      p.rect(10, 0, 2, 5, T('yellow', 0)).rect(3, 3, 11, 1, WHITE);
      p.rect(11, 6, 1, 7, T('purple', -1));
    },
  ],
  [
    'Durian',
    (p, T) => {
      p.ellipse(8, 9, 5.5, 5, T('lime', 0)).ellipse(6.5, 7.5, 3, 2.5, T('lime', 1));
      for (const [x, y] of [[8, 3], [3, 5], [13, 5], [2, 9], [14, 9], [3, 13], [13, 13], [8, 15], [5, 3], [11, 3]]) p.set(x, y, T('lime', -1)); // duri
      for (const [x, y] of [[3, 6], [8, 4], [12, 6], [4, 11], [12, 11], [8, 14], [2, 9], [14, 9], [9, 9]]) p.set(x, y, T('green', -1));
      p.rect(8, 1, 1, 3, T('brown', 0)).ellipse(11, 10, 2, 2, T('yellow', 0));
    },
  ],
  [
    'Cili Padi',
    (p, T) => {
      p.line(3, 13, 11, 5, T('red', 0)).line(3, 14, 12, 5, T('red', 0)).line(4, 14, 12, 6, T('red', -1)).line(4, 12, 10, 6, T('red', 1));
      p.rect(11, 3, 2, 2, T('green', 0)).line(12, 3, 14, 1, T('green', 0));
      p.line(9, 11, 13, 9, T('orange', 0)).line(9, 12, 14, 9, T('orange', -1));
    },
  ],
  [
    'Budu',
    (p, T) => {
      p.rect(6, 1, 4, 2, T('red', 0)).rect(6, 3, 4, 2, T('brown', 0)).rect(4, 5, 8, 10, T('brown', 0));
      p.rect(4, 8, 8, 4, T('yellow', 0)).rect(6, 9, 4, 2, T('red', 0)).rect(10, 5, 2, 10, T('brown', -1)).rect(5, 5, 1, 3, T('brown', 1));
    },
  ],
  [
    'Cendol',
    (p, T) => {
      p.ellipse(8, 8, 6.5, 3, T('cream', 0));
      for (const [a, b, c2, d] of [[3, 8, 7, 7], [6, 9, 11, 8], [9, 7, 13, 8]]) p.line(a, b, c2, d, T('lime', 0));
      p.set(5, 7, T('brown', 0)).set(10, 9, T('brown', 0)).rect(4, 6, 2, 1, T('cream', 1));
      p.rect(2, 10, 12, 2, T('blue', 0)).rect(3, 12, 10, 1, T('blue', -1)).rect(5, 13, 6, 1, T('blue', -1)).rect(3, 10, 2, 1, T('blue', 1));
    },
  ],
];

function drawItem(draw: ItemDraw, st: Style): Px {
  const p = new Px(18, 18);
  const inner = new Px(16, 16);
  draw(inner, st.tone);
  return p.blit(inner, 1, 1).finish(st);
}

// ---------------------------------------------------------------- Susun sheet & tulis PNG
const SCALE = 5;

function sheetFor(st: Style): Px {
  const chars = CHARS.map((c) => drawChar(c, st));
  const items = ITEMS.map(([, d]) => drawItem(d, st));
  const cellW = 36;
  const cellH = 40;
  const sheet = new Px(cellW * 5, cellH + 26);
  for (let y = 0; y < sheet.h; y++) for (let x = 0; x < sheet.w; x++) sheet.set(x, y, BG);
  chars.forEach((c, i) => sheet.blit(c, i * cellW + Math.floor((cellW - c.w) / 2), cellH - c.h - 2));
  items.forEach((it, i) => sheet.blit(it, i * cellW + Math.floor((cellW - it.w) / 2), cellH + 4));
  return sheet;
}

function writePNG(p: Px, file: string, scale: number) {
  const w = p.w * scale;
  const h = p.h * scale;
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = p.get(Math.floor(x / scale), Math.floor(y / scale));
      if (!c) continue;
      const n = parseInt(c.slice(1), 16);
      const o = (y * w + x) * 4;
      rgba[o] = (n >> 16) & 255;
      rgba[o + 1] = (n >> 8) & 255;
      rgba[o + 2] = n & 255;
      rgba[o + 3] = 255;
    }
  writeFileSync(file, encodePNG(w, h, rgba));
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'style-proposal');
mkdirSync(out, { recursive: true });
for (const st of STYLES) writePNG(sheetFor(st), join(out, `style-${st.id}.png`), SCALE);

// Swatch palette
const sw = new Px(14 * 3 + 2, 1);
const swatch = new Px(Object.keys(HUES).length * 3 + 2, 1);
void sw;
const hues = Object.values(HUES).flat();
const pal = new Px(hues.length + 2, 1);
[OUTLINE, WHITE, ...hues].forEach((c, i) => pal.set(i, 0, c));
writePNG(pal, join(out, 'palette.png'), 20);
void swatch;
writeFileSync(join(out, 'palette.json'), JSON.stringify({ outline: OUTLINE, white: WHITE, ...HUES }, null, 2) + '\n');
console.log('Siap -> docs/style-proposal/');
