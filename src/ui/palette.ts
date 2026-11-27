// Palette 32 warna dari docs/ART-DIRECTION.md (guna INI SAHAJA)
export const PALETTE = {
  outline: '#2b1d1a',
  brown1: '#4a3228',
  brown2: '#6b4a3a',
  brown3: '#8f6b55',
  tan: '#b8937a',
  beige: '#e0c4a8',
  cream: '#f6eadb',
  white: '#ffffff',
  coffee1: '#3d2416',
  coffee2: '#5c3a21',
  coffee3: '#7d5230',
  coffee4: '#a8723f',
  red1: '#8c2a2a',
  red2: '#c94a3a',
  orange: '#f07a4a',
  peach: '#ffb470',
  gold: '#e0a82e',
  yellow: '#ffd75e',
  lightYellow: '#fff1a8',
  green1: '#2f5a3a',
  green2: '#4f8a4a',
  green3: '#8cc45a',
  green4: '#cfe88a',
  blue1: '#1f3d5c',
  blue2: '#2f6a8a',
  teal: '#4fa8b8',
  lightTeal: '#a8e0e0',
  purple1: '#5a2f6a',
  purple2: '#9a4a8a',
  pink: '#e07aa8',
  lightPink: '#ffc4d8',
  uiDark: '#1a1424',
} as const;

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
