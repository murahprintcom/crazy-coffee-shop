// Logo kedai (rival & pemain) dan ikon upgrade, 16x16. Semua reka bentuk original.
import { PixelCanvas } from './canvas.ts';

export const LOGO_SIZE = 16;

const LOGOS: Record<string, (c: PixelCanvas) => void> = {
  // Kopi Sudut: cawan kopi coklat di sudut petak krim
  kopi_sudut: (c) => {
    c.rect(1, 1, 14, 14, 'cream').rect(1, 1, 3, 14, 'brownDark').rect(1, 12, 14, 3, 'brownDark');
    c.rect(6, 4, 6, 6, 'brown').rect(6, 4, 6, 1, 'brownLight').rect(12, 5, 2, 3, 'brown');
    c.set(8, 2, 'grey').set(9, 1, 'grey').set(10, 2, 'grey');
  },
  // Teh Bang Long: gelas teh tarik oren dengan aliran "tarik"
  teh_bang_long: (c) => {
    c.rect(2, 1, 5, 4, 'orangeLight').rect(3, 2, 3, 2, 'orange');
    c.line(5, 5, 7, 9, 'orange');
    c.rect(6, 8, 7, 7, 'creamDark').rect(7, 10, 5, 5, 'orange').rect(7, 9, 5, 1, 'cream');
  },
  // Kafe Kucing Oren: muka kucing oren
  kafe_kucing_oren: (c) => {
    c.circle(8, 9, 6, 'orange');
    c.rect(2, 2, 3, 4, 'orange').rect(11, 2, 3, 4, 'orange').set(3, 3, 'pink').set(12, 3, 'pink');
    c.rect(5, 8, 2, 2, 'outline').rect(10, 8, 2, 2, 'outline').set(8, 11, 'pink');
    c.line(1, 11, 5, 11, 'cream').line(11, 11, 15, 11, 'cream');
  },
  // Warung Kak Yah: gerai kecil dengan kanopi hijau berjalur
  warung_kak_yah: (c) => {
    for (let x = 1; x < 15; x++) c.rect(x, 2, 1, 4, Math.floor((x - 1) / 2) % 2 ? 'white' : 'green');
    c.rect(2, 6, 12, 8, 'tan').rect(3, 7, 10, 3, 'brownDark').rect(5, 10, 3, 4, 'brown');
    c.set(10, 11, 'yellow').set(11, 11, 'red');
  },
  // BobaBomb: bom ungu bulat dengan boba & sumbu berapi
  bobabomb: (c) => {
    c.circle(7, 9, 6, 'purple').circle(5, 7, 2, 'purpleLight');
    c.set(5, 11, 'outline').set(8, 12, 'outline').set(10, 9, 'outline').set(7, 10, 'outline');
    c.line(11, 4, 13, 2, 'tan').set(14, 1, 'yellow').set(13, 1, 'orange').set(14, 2, 'red');
  },
  // Lepak Corner: sofa teal
  lepak_corner: (c) => {
    c.rect(2, 5, 12, 5, 'teal').rect(1, 8, 3, 5, 'tealDark').rect(12, 8, 3, 5, 'tealDark');
    c.rect(3, 9, 10, 4, 'tealLight').rect(2, 13, 1, 2, 'brown').rect(13, 13, 1, 2, 'brown');
  },
  // Kedai pemain: cawan merah dengan bintang
  player: (c) => {
    c.rect(3, 5, 9, 9, 'red').rect(3, 5, 9, 1, 'redLight').rect(12, 7, 2, 4, 'red');
    c.pattern(5, 7, ['..y..', '.yyy.', 'yyyyy', '.y.y.'], { y: 'yellow' });
    c.set(6, 2, 'grey').set(7, 1, 'grey').set(9, 2, 'grey').set(10, 1, 'grey');
  },
};

const ICONS: Record<string, (c: PixelCanvas) => void> = {
  // Stor: kotak bertindan
  stor: (c) => {
    c.rect(1, 8, 7, 7, 'tan').rect(8, 8, 7, 7, 'tan').rect(4, 2, 7, 6, 'tanLight');
    c.rect(4, 8, 1, 7, 'brown').rect(11, 8, 1, 7, 'brown').rect(7, 2, 1, 6, 'tan');
  },
  // Peti sejuk: peti biru dua pintu
  peti_sejuk: (c) => {
    c.rect(3, 1, 10, 14, 'blueLight').rect(4, 2, 8, 12, 'blue').rect(4, 6, 8, 1, 'blueDark');
    c.rect(10, 3, 1, 2, 'white').rect(10, 8, 1, 3, 'white').set(6, 3, 'white');
  },
  // Kerusi: kerusi kayu
  kerusi: (c) => {
    c.rect(4, 1, 2, 13, 'brown').rect(4, 1, 8, 2, 'brownLight').rect(4, 4, 8, 1, 'brown');
    c.rect(4, 8, 9, 2, 'brownLight').rect(11, 10, 2, 5, 'brown').rect(4, 10, 2, 5, 'brown');
  },
  // Papan tanda: papan kuning atas tiang
  papan_tanda: (c) => {
    c.rect(7, 8, 2, 7, 'brown').rect(1, 2, 14, 7, 'yellow').rect(1, 2, 14, 1, 'yellowLight');
    c.rect(3, 4, 6, 1, 'red').rect(3, 6, 9, 1, 'redDark');
  },
};

function frames(defs: Record<string, (c: PixelCanvas) => void>): { name: string; canvas: PixelCanvas }[] {
  return Object.entries(defs).map(([name, draw]) => {
    const c = new PixelCanvas(LOGO_SIZE, LOGO_SIZE);
    draw(c);
    c.outline();
    return { name, canvas: c };
  });
}

export const logoFrames = () => frames(LOGOS);
export const upgradeIconFrames = () => frames(ICONS);
