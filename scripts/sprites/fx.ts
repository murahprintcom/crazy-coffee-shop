// Efek keputusan test Lab (16x16): belon, reben, bintang, awan hujan, titis hujan, muka.
// Belon & reben dilukis putih supaya boleh diwarnakan (tint) ikut palette masa main.
import { PixelCanvas } from './canvas.ts';

export const FX_SIZE = 16;

const FX: Record<string, (c: PixelCanvas) => void> = {
  // Belon putih (tint) + kilat + tali
  balloon: (c) => {
    c.circle(7.5, 6, 5.5, 'white').set(5, 3, 'cream').set(5, 4, 'cream').set(6, 3, 'cream');
    c.rect(7, 12, 2, 1, 'white').line(8, 13, 7, 15, 'grey');
  },
  // Reben berliku putih (tint)
  ribbon: (c) => {
    c.pattern(4, 1, ['ww...', '.ww..', '..ww.', '..ww.', '.ww..', 'ww...', 'ww...', '.ww..', '..ww.', '..ww.', '.ww..', 'ww...', 'ww...', '.ww..'], { w: 'white' });
  },
  star: (c) => {
    c.pattern(1, 1, ['......y......', '.....yyy.....', '.....yyy.....', 'yyyyyyyyyyyyy', '.yyyyyyyyyyy.', '...yyyyyyy...', '...yyyyyyy...', '..yyyy.yyyy..', '..yyy...yyy..', '.yy.......yy.'], { y: 'yellow' });
    c.set(6, 4, 'yellowLight').set(5, 5, 'yellowLight');
  },
  cloud: (c) => {
    c.circle(5, 8, 4, 'grey').circle(10, 7, 5, 'grey').rect(2, 9, 12, 4, 'grey').circle(8, 6, 3, 'greyLight');
    c.rect(2, 12, 12, 1, 'greyDark');
  },
  drop: (c) => {
    c.pattern(6, 4, ['.b.', 'bbb', 'bbb', '.b.'], { b: 'blueLight' });
  },
  // Muka besar: gembira, biasa, sedih
  face_happy: (c) => {
    c.circle(7.5, 7.5, 7, 'yellow').circle(5.5, 5, 2, 'yellowLight');
    c.rect(4, 5, 2, 2, 'outline').rect(10, 5, 2, 2, 'outline');
    c.pattern(3, 9, ['o........o', '.oooooooo.', '..rrrrrr..'], { o: 'outline', r: 'red' });
    c.set(2, 8, 'pink').set(13, 8, 'pink');
  },
  face_meh: (c) => {
    c.circle(7.5, 7.5, 7, 'yellow');
    c.rect(4, 6, 2, 1, 'outline').rect(10, 6, 2, 1, 'outline').rect(5, 11, 6, 1, 'outline');
  },
  face_sad: (c) => {
    c.circle(7.5, 7.5, 7, 'blueLight').circle(5.5, 5, 2, 'white');
    c.rect(4, 5, 2, 2, 'outline').rect(10, 5, 2, 2, 'outline');
    c.pattern(4, 10, ['.oooooo.', 'o......o'], { o: 'outline' });
    c.rect(4, 7, 1, 3, 'blue').rect(11, 7, 1, 3, 'blue');
  },
};

export function fxFrames(): { name: string; canvas: PixelCanvas }[] {
  return Object.entries(FX).map(([name, draw]) => {
    const c = new PixelCanvas(FX_SIZE, FX_SIZE);
    draw(c);
    // Belon, reben, titis tak perlu garis luar (nampak ringan); lain-lain ada
    if (!['ribbon', 'drop'].includes(name)) c.outline();
    return { name, canvas: c };
  });
}
