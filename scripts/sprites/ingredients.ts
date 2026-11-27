// Ikon 36 bahan, 16x16 (ART-DIRECTION §4). Bentuk ringkas + warna betul + outline.
// Cahaya dari atas kiri: highlight di sebelah atas/kiri, bayang di bawah/kanan.
import { type Color, PixelCanvas } from './canvas.ts';

type Draw = (c: PixelCanvas) => void;

// ---- Pembantu bentuk biasa
const cup = (c: PixelCanvas, body: Color, liquid: Color) => {
  c.rect(3, 7, 9, 6, body).rect(4, 13, 7, 1, body);
  c.rect(4, 7, 7, 2, liquid);
  c.rect(12, 8, 2, 1, body).rect(13, 9, 1, 2, body).rect(12, 11, 2, 1, body); // pemegang
  c.rect(4, 10, 1, 2, 'white'); // highlight
};
const bowl = (c: PixelCanvas, body: Color, fill: Color, fillHi: Color) => {
  c.ellipse(8, 9, 6, 2.5, fill);
  c.rect(4, 8, 4, 1, fillHi);
  c.rect(2, 10, 12, 2, body).rect(3, 12, 10, 1, body).rect(5, 13, 6, 1, body);
  c.rect(3, 10, 2, 1, 'white');
};
const bottle = (c: PixelCanvas, glass: Color, cap: Color, label: Color, shine: Color = 'white') => {
  c.rect(6, 1, 4, 2, cap);
  c.rect(6, 3, 4, 2, glass);
  c.rect(4, 5, 8, 10, glass);
  c.rect(4, 8, 8, 4, label);
  c.rect(5, 5, 1, 3, shine);
};
const carton = (c: PixelCanvas, body: Color, stripe: Color, top: Color) => {
  c.rect(4, 5, 8, 10, body);
  c.rect(5, 2, 6, 3, top).rect(6, 1, 4, 1, top);
  c.rect(4, 9, 8, 3, stripe);
  c.rect(5, 6, 1, 2, 'white');
};

const ICONS: Record<string, Draw> = {
  // ---------------- BASE
  espresso: (c) => cup(c, 'cream', 'coffee1'),
  teh_hitam: (c) => {
    c.line(8, 1, 8, 5, 'beige').rect(9, 1, 3, 2, 'red2'); // tali + tag
    c.rect(4, 5, 8, 9, 'tan').rect(5, 6, 6, 7, 'coffee4');
    c.rect(5, 6, 1, 3, 'beige');
  },
  matcha: (c) => {
    c.ellipse(8, 7, 4, 3, 'green3').rect(6, 5, 2, 1, 'green4');
    bowl(c, 'brown2', 'green2', 'green3');
  },
  susu_segar: (c) => carton(c, 'white', 'blue2', 'lightTeal'),
  air_kelapa: (c) => {
    c.circle(8, 9, 6, 'coffee3');
    c.circle(8, 8.5, 4.5, 'white');
    c.circle(8, 9, 2.5, 'lightTeal');
    c.rect(3, 6, 1, 2, 'coffee4');
    c.rect(7, 1, 2, 3, 'green2'); // straw
  },
  soda: (c) => {
    bottle(c, 'lightTeal', 'red2', 'teal');
    c.set(7, 10, 'white').set(9, 7, 'white').set(10, 12, 'white');
  },
  milo: (c) => {
    c.rect(4, 3, 8, 12, 'coffee2').rect(4, 2, 8, 1, 'tan');
    c.rect(4, 6, 8, 5, 'green2').rect(6, 7, 4, 3, 'coffee1');
    c.rect(5, 3, 1, 3, 'coffee3');
  },
  susu_soya: (c) => carton(c, 'beige', 'green3', 'lightYellow'),
  santan: (c) => {
    c.circle(11, 5, 3, 'coffee3').circle(11, 5, 2, 'white'); // kelapa kecil
    bowl(c, 'coffee4', 'white', 'cream');
  },
  air_tebu: (c) => {
    for (let i = 0; i < 12; i++) c.rect(3 + i, 13 - i, 2, 2, i % 4 === 3 ? 'green2' : 'green3');
    c.rect(12, 1, 3, 2, 'green4');
    c.set(4, 12, 'green4').set(8, 8, 'green4');
  },
  susu_kambing: (c) => bottle(c, 'white', 'brown3', 'beige', 'cream'),

  // ---------------- FLAVOUR
  gula_melaka: (c) => {
    c.ellipse(8, 11, 6, 3, 'coffee2');
    c.rect(2, 7, 12, 4, 'coffee3').ellipse(8, 7, 6, 2.5, 'coffee4');
    c.rect(4, 6, 3, 1, 'peach');
  },
  pandan: (c) => {
    c.line(3, 14, 6, 2, 'green2').line(4, 14, 7, 2, 'green3');
    c.line(7, 14, 9, 3, 'green1').line(8, 14, 10, 3, 'green2');
    c.line(10, 14, 13, 4, 'green2').line(11, 14, 14, 4, 'green3');
  },
  durian: (c) => {
    c.circle(8, 9, 5.5, 'green3');
    for (const [x, y] of [[4, 6], [8, 4], [12, 6], [5, 11], [11, 11], [8, 9], [3, 9], [13, 9], [8, 14]]) c.set(x, y, 'green1');
    c.rect(8, 1, 1, 3, 'coffee3');
    c.rect(5, 6, 2, 1, 'green4');
  },
  mangga: (c) => {
    c.ellipse(8, 9, 5, 5.5, 'gold').ellipse(7, 8, 3.5, 4, 'yellow');
    c.rect(5, 5, 2, 2, 'lightYellow');
    c.rect(8, 2, 1, 2, 'coffee3').rect(9, 2, 4, 2, 'green2');
  },
  strawberry: (c) => {
    c.pattern(2, 3, ['  ggg ggg   ', ' gggggggg   '], { g: 'green2' });
    c.pattern(2, 5, ['rrrrrrrrrrrr', 'rrryrrrryrrr', ' rrrrrrrrrr ', ' rryrrrryrr ', '  rrrrrrrr  ', '   rryrrr   ', '    rrrr    ', '     rr     '], {
      r: 'red2',
      y: 'lightYellow',
    });
    c.rect(3, 5, 2, 1, 'pink');
  },
  kurma: (c) => {
    c.ellipse(6, 9, 3, 5, 'coffee2').ellipse(11, 8, 3, 5, 'coffee3');
    c.rect(10, 5, 1, 3, 'coffee4').rect(5, 6, 1, 3, 'coffee3');
  },
  cili_padi: (c) => {
    c.pattern(2, 2, ['         gg ', '        gg  ', '       rr   ', '      rrr   ', '     rrr    ', '    rrr     ', '   rrr      ', '  rrr       ', ' rrr        ', ' rr         ', 'rr          '], {
      g: 'green2',
      r: 'red2',
    });
    c.line(5, 8, 8, 5, 'orange');
  },
  belacan: (c) => {
    c.ellipse(8, 8, 5, 2.5, 'red1').rect(5, 7, 4, 1, 'red2').set(10, 8, 'purple1').set(7, 9, 'purple1');
    bowl(c, 'beige', 'red1', 'red2');
  },
  petai: (c) => {
    c.line(2, 12, 13, 4, 'green2').line(2, 13, 13, 5, 'green2').line(3, 13, 14, 5, 'green1');
    for (const [x, y] of [[4, 11], [7, 9], [10, 7], [13, 5]]) c.circle(x, y, 1.5, 'green3');
  },
  salmon: (c) => {
    c.pattern(2, 4, [' oooooooooo ', 'oowoooowoooo', 'oooowoooowoo', 'oowoooowoooo', 'oooowoooowoo', ' oooooooooo '], { o: 'orange', w: 'peach' });
    c.rect(3, 4, 3, 1, 'lightPink');
  },
  kimchi: (c) => {
    c.rect(4, 2, 8, 2, 'tan');
    c.rect(3, 4, 10, 11, 'lightTeal');
    c.rect(4, 7, 8, 7, 'red2').rect(5, 8, 2, 2, 'orange').rect(9, 10, 2, 2, 'red1').rect(6, 12, 3, 1, 'lightYellow');
    c.rect(4, 5, 1, 2, 'white');
  },
  budu: (c) => bottle(c, 'coffee1', 'red1', 'purple1', 'coffee3'),
  rempah_rendang: (c) => {
    c.ellipse(8, 8, 5, 2.5, 'coffee3').set(6, 7, 'red2').set(9, 8, 'gold').set(11, 7, 'red1').set(5, 9, 'coffee1');
    bowl(c, 'red1', 'coffee3', 'coffee4');
  },
  limau_kasturi: (c) => {
    c.circle(5.5, 9.5, 4, 'green2').rect(3, 7, 2, 1, 'green3');
    c.circle(11, 8, 4, 'green3').circle(11, 8, 3, 'green4').set(11, 8, 'lightYellow').line(11, 5, 11, 11, 'green3');
  },

  // ---------------- TOPPING
  cheese_foam: (c) => {
    c.circle(5, 10, 3.5, 'lightYellow').circle(11, 10, 3.5, 'lightYellow').circle(8, 7, 4, 'lightYellow');
    c.rect(2, 10, 12, 3, 'lightYellow').rect(2, 12, 12, 2, 'gold');
    c.rect(6, 4, 2, 1, 'white').rect(4, 8, 1, 2, 'white');
  },
  buttercream: (c) => {
    c.ellipse(8, 12, 6, 2, 'cream').ellipse(8, 9, 4.5, 2, 'cream').ellipse(8, 6, 3, 1.5, 'cream').rect(8, 3, 1, 2, 'cream');
    c.line(4, 12, 11, 11, 'beige').line(5, 9, 10, 9, 'beige');
    c.set(6, 6, 'white').set(4, 11, 'white');
  },
  brown_sugar_pearl: (c) => {
    for (const [x, y] of [[4, 11], [8, 12], [12, 11], [6, 8], [10, 8], [8, 5]]) {
      c.circle(x, y, 2, 'coffee1');
      c.set(x - 1, y - 1, 'coffee3');
    }
  },
  crystal_boba: (c) => {
    for (const [x, y] of [[4, 11], [8, 12], [12, 11], [6, 8], [10, 8], [8, 5]]) {
      c.circle(x, y, 2, 'lightTeal');
      c.set(x - 1, y - 1, 'white');
    }
  },
  jelly_kopi: (c) => {
    for (const [x, y] of [[2, 9], [8, 10], [5, 4], [10, 4]]) {
      c.rect(x, y, 5, 5, 'coffee2').rect(x, y, 5, 1, 'coffee3').set(x, y + 1, 'coffee4');
    }
  },
  keropok_lekor: (c) => {
    c.line(3, 12, 12, 3, 'tan').line(3, 13, 13, 3, 'tan').line(4, 13, 13, 4, 'brown3').line(2, 12, 12, 2, 'beige');
    c.line(6, 12, 13, 5, 'brown3');
    c.ellipse(4, 12, 2, 2, 'beige');
  },
  serunding: (c) => {
    c.ellipse(8, 10, 6, 4, 'coffee4');
    for (const [x, y] of [[4, 9], [7, 8], [10, 10], [12, 9], [6, 12], [9, 7], [5, 11], [11, 12]]) c.set(x, y, 'coffee2');
    for (const [x, y] of [[6, 9], [9, 11], [11, 8]]) c.set(x, y, 'peach');
  },
  kacang_tanah: (c) => {
    const nut = (x: number, y: number) => {
      c.ellipse(x, y, 2.5, 4, 'beige').rect(x - 2, y, 4, 1, 'tan');
      c.set(x - 1, y - 2, 'cream');
    };
    nut(5, 8);
    nut(11, 9);
    nut(8, 6);
  },
  cendol: (c) => {
    c.ellipse(8, 11, 6, 3, 'white');
    for (const [x0, y0, x1, y1] of [[3, 10, 7, 9], [6, 12, 11, 11], [9, 9, 13, 10], [4, 13, 8, 12]]) c.line(x0, y0, x1, y1, 'green3');
    c.set(5, 9, 'coffee2').set(11, 12, 'coffee2');
  },
  ais_krim: (c) => {
    c.circle(8, 6, 4.5, 'cream').rect(5, 4, 2, 1, 'white');
    c.pattern(4, 9, ['wwwwwwww', ' wbwbwb ', ' bwbwbw ', '  wbwb  ', '  bwbw  ', '   ww   '], { w: 'coffee4', b: 'peach' });
  },
  ikan_bilis: (c) => {
    const fish = (x: number, y: number) => {
      c.rect(x, y, 6, 2, 'beige').rect(x + 1, y, 3, 1, 'white');
      c.set(x + 6, y - 1, 'tan').set(x + 6, y + 2, 'tan').set(x + 6, y, 'tan').set(x + 6, y + 1, 'tan');
      c.set(x + 1, y + 1, 'outline');
    };
    fish(2, 4);
    fish(6, 8);
    fish(3, 12);
  },
};

export const INGREDIENT_SIZE = 16;

export function ingredientIcon(id: string): PixelCanvas {
  const draw = ICONS[id];
  if (!draw) throw new Error(`Tiada ikon untuk bahan: ${id}`);
  const c = new PixelCanvas(INGREDIENT_SIZE, INGREDIENT_SIZE);
  draw(c);
  return c.outline();
}

export const INGREDIENT_IDS = Object.keys(ICONS);
