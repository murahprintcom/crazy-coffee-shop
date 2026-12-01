// Palette "Pasar Malam" (docs/ART-DIRECTION.md) — guna INI SAHAJA.
// 14 hue × 3 tona (<hue>Dark = bayang, <hue> = asas, <hue>Light = terang) + outline + putih.
export const PALETTE = {
  outline: '#1a1024',
  white: '#ffffff',
  redDark: '#b0122f', red: '#ff2e4c', redLight: '#ff8a8a',
  orangeDark: '#c8500e', orange: '#ff8a1f', orangeLight: '#ffc06b',
  yellowDark: '#d49a00', yellow: '#ffd81f', yellowLight: '#fff38a',
  limeDark: '#3d9a1c', lime: '#7be33a', limeLight: '#c6ff7a',
  greenDark: '#0d6b3a', green: '#1fae4f', greenLight: '#5fe08a',
  tealDark: '#0a7f86', teal: '#18c6c0', tealLight: '#8af2ea',
  blueDark: '#1a33a8', blue: '#2f6bff', blueLight: '#8ab4ff',
  purpleDark: '#4b1a9c', purple: '#8a3cf0', purpleLight: '#c79bff',
  pinkDark: '#c21f77', pink: '#ff5fb4', pinkLight: '#ffc0e3',
  skinDark: '#d9814f', skin: '#ffc08a', skinLight: '#ffe3c4',
  tanDark: '#8a4a22', tan: '#c27a3c', tanLight: '#e8aa6a',
  brownDark: '#3a1a0c', brown: '#6b3418', brownLight: '#9a5a2c',
  creamDark: '#e0b87a', cream: '#fff1c9', creamLight: '#ffffff',
  greyDark: '#4a4f66', grey: '#8b93ad', greyLight: '#c9cfe0',

  // ---- Nama samaran dari palette lama (nilai MESTI salah satu warna di atas).
  // Supaya code lama terus jalan; code baru guna nama di atas.
  uiDark: '#1a1024', // = outline
  brown1: '#3a1a0c', // brownDark
  brown2: '#6b3418', // brown
  brown3: '#9a5a2c', // brownLight
  beige: '#e0b87a', // creamDark
  coffee1: '#3a1a0c', // brownDark
  coffee2: '#6b3418', // brown
  coffee3: '#8a4a22', // tanDark
  coffee4: '#c27a3c', // tan
  red1: '#b0122f', // redDark
  red2: '#ff2e4c', // red
  peach: '#ffc06b', // orangeLight
  gold: '#d49a00', // yellowDark
  lightYellow: '#fff38a', // yellowLight
  green1: '#0d6b3a', // greenDark
  green2: '#1fae4f', // green
  green3: '#7be33a', // lime
  green4: '#c6ff7a', // limeLight
  blue1: '#1a33a8', // blueDark
  blue2: '#2f6bff', // blue
  lightTeal: '#8af2ea', // tealLight
  purple1: '#4b1a9c', // purpleDark
  purple2: '#8a3cf0', // purple
  lightPink: '#ffc0e3', // pinkLight
} as const;

/** 14 hue palette, setiap satu ada Dark / asas / Light. */
export const HUES = ['red', 'orange', 'yellow', 'lime', 'green', 'teal', 'blue', 'purple', 'pink', 'skin', 'tan', 'brown', 'cream', 'grey'] as const;
export type Hue = (typeof HUES)[number];
export type Tone = -1 | 0 | 1;

/** Nama warna untuk hue + tona (-1 bayang, 0 asas, 1 terang). */
export function tone(h: Hue, t: Tone = 0): PaletteName {
  return (t === -1 ? `${h}Dark` : t === 1 ? `${h}Light` : h) as PaletteName;
}

export type PaletteName = keyof typeof PALETTE;

/** Tukar '#rrggbb' ke nombor 0xrrggbb untuk Phaser. */
export const hex = (c: string): number => parseInt(c.slice(1), 16);

const rgb = (c: string): [number, number, number] => {
  const n = hex(c);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Campur beberapa warna, kemudian ambil warna palette yang paling dekat. */
export function mixToPalette(colors: string[]): string {
  const sum = [0, 0, 0];
  for (const c of colors) rgb(c).forEach((v, i) => (sum[i] += v));
  const avg = sum.map((v) => v / colors.length);
  let best: string = PALETTE.tan;
  let bestD = Infinity;
  for (const p of Object.values(PALETTE)) {
    const [r, g, b] = rgb(p);
    const d = (r - avg[0]) ** 2 + (g - avg[1]) ** 2 + (b - avg[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Nama lama yang dipakai TitleScene
export const COLORS = {
  uiDark: PALETTE.uiDark,
  cream: PALETTE.cream,
  yellow: PALETTE.yellow,
} as const;

/** Warna placeholder ikon bahan ikut `family` (sebelum sprite sebenar di M5). */
export const FAMILY_COLOR: Record<string, PaletteName> = {
  kopi: 'coffee2',
  teh: 'coffee4',
  tenusu: 'cream',
  tropika: 'green4',
  soda: 'lightTeal',
  malt: 'coffee3',
  kekacang: 'beige',
  manisan: 'gold',
  herba: 'green2',
  buah_kuat: 'lightYellow',
  buah: 'peach',
  pedas: 'red2',
  fermentasi_laut: 'purple1',
  sayur_busuk: 'green1',
  laut: 'orange',
  fermentasi: 'red1',
  rempah: 'coffee4',
  buah_masam: 'green3',
  jeli: 'teal',
};

/** Warna placeholder customer (sebelum sprite di M5). */
export const CUSTOMER_COLOR: Record<string, PaletteName> = {
  budak_office: 'blue2',
  student: 'purple2',
  makcik: 'pink',
  mat_motor: 'red1',
};

/** Warna gred (SSS emas, SS perak, S gangsa). */
export const GRADE_COLOR: Record<string, PaletteName> = {
  SSS: 'yellow',
  SS: 'lightTeal',
  S: 'coffee4',
  A: 'green3',
  B: 'green4',
  C: 'peach',
  D: 'orange',
  F: 'red2',
};

/** Warna lencana gred bahan (SPEC P5). */
export const ING_GRADE_COLOR: Record<string, PaletteName> = {
  S: 'yellow',
  A: 'lime',
  B: 'tealLight',
  C: 'grey',
};
