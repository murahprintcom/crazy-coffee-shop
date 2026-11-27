// Watak Gaya C "Retro Hangat" (dipilih Hemsem): badan langsing 20x36, 3 tona, outline gelap.
// Customer: idle, walk_0..3, react. Barista: idle, stir_0..3, drink, react_<mood>.
// Semua menghadap ke depan (macam proposal), sedikit condong ke kanan bila jalan.
import { type Hue, type Tone, tone } from '../../src/ui/palette.ts';
import { type Color, PixelCanvas } from './canvas.ts';

export const CHAR_W = 20;
export const CHAR_H = 36;

// Geometri gaya C (sama dengan proposal)
const G = { cx: 10, headY: 8, headRx: 5, headRy: 5, bodyTop: 13, bodyH: 12, bodyW: 8, legH: 8 };
const T = (h: Hue, t: Tone = 0): Color => tone(h, t);

type Pose = 'idle' | 'walk_0' | 'walk_1' | 'walk_2' | 'walk_3' | 'react';
type Face = 'normal' | 'happy' | 'wow' | 'confused' | 'sick' | 'ok';

interface Look {
  skin: Hue;
  shirt: Hue;
  pants: Hue;
  shoes: Hue;
  dress?: boolean;
  hair?: (c: PixelCanvas) => void;
  extra?: (c: PixelCanvas, pose: Pose) => void;
}

const bx = Math.round(G.cx - G.bodyW / 2); // 6
const legY = G.bodyTop + G.bodyH; // 25

function drawFace(c: PixelCanvas, face: Face, look: Look) {
  const ey = G.headY;
  const ex = [Math.round(G.cx - G.headRx / 2.4) - 1, Math.round(G.cx + G.headRx / 2.4)]; // [7, 12]
  if (face === 'wow') {
    for (const x of ex) c.set(x, ey, T('yellow', 1)).set(x, ey + 1, T('yellow'));
    c.rect(G.cx - 1, ey + 3, 2, 2, T('red', -1));
  } else if (face === 'confused') {
    c.rect(ex[0], ey, 1, 2, 'outline').set(ex[1], ey + 1, 'outline');
    c.set(G.cx - 1, ey + 3, 'outline').set(G.cx, ey + 4, 'outline').set(G.cx + 1, ey + 3, 'outline');
  } else if (face === 'sick') {
    c.set(ex[0], ey, 'outline').set(ex[0] + 1, ey + 1, 'outline').set(ex[1], ey, 'outline').set(ex[1] - 1, ey + 1, 'outline');
    c.rect(G.cx - 1, ey + 3, 3, 1, T('green', -1));
  } else {
    for (const x of ex) c.rect(x, ey, 1, 2, 'outline');
    if (face === 'happy') c.set(G.cx - 2, ey + 3, 'outline').rect(G.cx - 1, ey + 4, 2, 1, 'outline').set(G.cx + 1, ey + 3, 'outline');
    else if (face === 'ok') c.rect(G.cx - 1, ey + 3, 2, 1, 'outline');
    else c.rect(G.cx - 1, ey + 3, 2, 1, 'outline');
  }
  c.set(ex[0] - 1, ey + 2, T('pink', 1)).set(ex[1] + 1, ey + 2, T('pink', 1)); // pipi
  void look;
}

function body(look: Look, pose: Pose, face: Face = 'normal'): PixelCanvas {
  const c = new PixelCanvas(CHAR_W, CHAR_H);
  // Langkah: satu kaki diangkat 1px, tangan berayun
  const lift: Record<Pose, [number, number]> = { idle: [0, 0], walk_0: [1, 0], walk_1: [0, 0], walk_2: [0, 1], walk_3: [0, 0], react: [0, 0] };
  const [ll, rl] = lift[pose];
  const swing = pose === 'walk_0' ? 1 : pose === 'walk_2' ? -1 : 0;

  // kaki & kasut
  if (!look.dress) {
    c.rect(bx + 1, legY, 3, G.legH - ll, T(look.pants)).rect(bx + 1, legY, 1, G.legH - ll, T(look.pants, 1));
    c.rect(bx + G.bodyW - 4, legY, 3, G.legH - rl, T(look.pants, -1));
  } else {
    c.rect(bx - 1, legY, G.bodyW + 2, G.legH, T(look.shirt)).rect(bx + G.bodyW - 2, legY, 3, G.legH, T(look.shirt, -1)).rect(bx, legY, 1, G.legH, T(look.shirt, 1));
  }
  c.rect(bx, legY + G.legH - ll, 4, 2, T(look.shoes)).rect(bx + G.bodyW - 4, legY + G.legH - rl, 4, 2, T(look.shoes, -1));

  // badan (3 tona: terang kiri, asas, bayang kanan)
  c.rect(bx, G.bodyTop, G.bodyW, G.bodyH, T(look.shirt));
  c.rect(bx + G.bodyW - 2, G.bodyTop, 2, G.bodyH, T(look.shirt, -1));
  c.rect(bx + 1, G.bodyTop + 1, 1, G.bodyH - 3, T(look.shirt, 1));

  // tangan
  if (pose === 'react') {
    c.rect(bx - 2, G.bodyTop - 5, 2, 7, T(look.shirt)).rect(bx - 2, G.bodyTop - 7, 2, 2, T(look.skin));
    c.rect(bx + G.bodyW, G.bodyTop - 5, 2, 7, T(look.shirt, -1)).rect(bx + G.bodyW, G.bodyTop - 7, 2, 2, T(look.skin, -1));
  } else {
    c.rect(bx - 2, G.bodyTop + 1 + swing, 2, G.bodyH - 3, T(look.shirt)).rect(bx - 2, G.bodyTop + G.bodyH - 2 + swing, 2, 2, T(look.skin));
    c.rect(bx + G.bodyW, G.bodyTop + 1 - swing, 2, G.bodyH - 3, T(look.shirt, -1)).rect(bx + G.bodyW, G.bodyTop + G.bodyH - 2 - swing, 2, 2, T(look.skin, -1));
  }

  // kepala (bayang di kanan, terang di atas kiri)
  c.ellipse(G.cx, G.headY, G.headRx, G.headRy, T(look.skin));
  for (let y = 0; y < G.bodyTop; y++) for (let x = Math.ceil(G.cx + G.headRx - 2); x < CHAR_W; x++) if (c.get(x, y) === T(look.skin)) c.set(x, y, T(look.skin, -1));
  c.set(G.cx - 3, G.headY - 2, T(look.skin, 1));
  look.hair?.(c);
  drawFace(c, face, look);
  look.extra?.(c, pose);
  return c.outline();
}

const hairCap = (hue: Hue, fringe = true) => (c: PixelCanvas) => {
  c.ellipse(G.cx, G.headY - G.headRy * 0.45, G.headRx + 0.5, G.headRy * 0.65, T(hue));
  c.rect(Math.round(G.cx - G.headRx), Math.round(G.headY - G.headRy * 0.3), 2, Math.round(G.headRy * 0.7), T(hue));
  c.rect(Math.round(G.cx + G.headRx - 2), Math.round(G.headY - G.headRy * 0.3), 2, Math.round(G.headRy * 0.5), T(hue, -1));
  if (fringe) c.line(G.cx - 3, Math.round(G.headY - G.headRy * 0.2), G.cx + 1, Math.round(G.headY - G.headRy * 0.35), T(hue));
  c.set(G.cx - 3, Math.round(G.headY - G.headRy * 0.8), T(hue, 1));
};

const handX = bx + G.bodyW + 1;

export const CUSTOMERS: Record<string, Look> = {
  budak_office: {
    skin: 'skin',
    shirt: 'teal',
    pants: 'blue',
    shoes: 'grey',
    hair: hairCap('brown'),
    extra: (c, pose) => {
      c.line(G.cx - 3, G.bodyTop, G.cx, G.bodyTop + 4, T('red')).line(G.cx + 3, G.bodyTop, G.cx, G.bodyTop + 4, T('red'));
      c.rect(G.cx - 1, G.bodyTop + 4, 3, 3, 'white').set(G.cx, G.bodyTop + 5, T('blue'));
      if (pose !== 'react') c.rect(handX, G.bodyTop + G.bodyH - 5, 3, 4, T('purple', -1)).set(handX + 1, G.bodyTop + G.bodyH - 4, T('teal', 1)); // phone
    },
  },
  student: {
    skin: 'tan',
    shirt: 'purple',
    pants: 'blue',
    shoes: 'cream',
    hair: (c) => {
      c.ellipse(G.cx, G.headY - 1, G.headRx + 1.5, G.headRy + 0.5, T('purple'));
      c.ellipse(G.cx + 0.5, G.headY + 1.5, G.headRx - 1.5, G.headRy - 2, T('tan'));
      c.rect(Math.round(G.cx - G.headRx / 2), Math.round(G.headY - G.headRy * 0.45), Math.round(G.headRx), 2, T('brown'));
      c.set(Math.round(G.cx - G.headRx) + 1, G.headY + 2, 'white').set(Math.round(G.cx - G.headRx) + 1, G.headY + 3, 'white'); // earphone
    },
    extra: (c) => {
      c.rect(bx - 4, G.bodyTop + 1, 3, G.bodyH - 2, T('orange')).rect(bx - 4, G.bodyTop + 1, 3, 1, T('orange', 1)).rect(bx - 2, G.bodyTop + 2, 1, G.bodyH - 4, T('orange', -1)); // beg galas
      c.line(G.cx - 1, G.bodyTop, G.cx - 1, G.bodyTop + 3, 'white').line(G.cx + 1, G.bodyTop, G.cx + 1, G.bodyTop + 3, 'white');
    },
  },
  makcik: {
    skin: 'skin',
    shirt: 'pink',
    pants: 'pink',
    shoes: 'brown',
    dress: true,
    hair: (c) => {
      c.ellipse(G.cx, G.headY, G.headRx + 1.5, G.headRy + 1, T('teal'));
      c.rect(Math.round(G.cx - G.headRx - 1), G.headY, Math.round(2 * G.headRx + 3), G.bodyTop - G.headY + 2, T('teal'));
      c.rect(Math.round(G.cx + G.headRx - 1), G.headY, 2, G.bodyTop - G.headY + 2, T('teal', -1));
      c.ellipse(G.cx + 0.5, G.headY + 1.5, G.headRx - 2, G.headRy - 2.5, T('skin'));
      for (const [dx, dy] of [[-6, -5], [5, -6], [-7, 4], [7, 5], [0, -8], [-3, 7], [4, 8]]) c.set(G.cx + dx * (G.headRx / 8), G.headY + dy * (G.headRy / 8), T('yellow', 1));
    },
    extra: (c, pose) => {
      if (pose === 'react') return;
      c.rect(handX, G.bodyTop + G.bodyH - 4, 5, 5, T('orange', -1)).line(handX, G.bodyTop + G.bodyH - 5, handX + 4, G.bodyTop + G.bodyH - 5, T('brown'));
      c.set(handX + 2, G.bodyTop + G.bodyH - 2, T('yellow')); // beg tangan
    },
  },
  mat_motor: {
    skin: 'tan',
    shirt: 'red',
    pants: 'blue',
    shoes: 'brown',
    hair: (c) => {
      hairCap('brown', false)(c);
      c.rect(Math.round(G.cx - G.headRx / 1.4), G.headY - 1, Math.round(G.headRx * 1.45), 1, 'outline'); // spek hitam
    },
    extra: (c, pose) => {
      c.rect(G.cx, G.bodyTop, 1, G.bodyH, T('yellow')); // zip
      if (pose !== 'react') c.ellipse(handX + 3, G.bodyTop + G.bodyH - 2, 3.5, 3, T('blue')).rect(handX + 1, G.bodyTop + G.bodyH - 2, 4, 1, T('teal', 1)); // helmet
    },
  },
};

export const CUSTOMER_POSES: Pose[] = ['idle', 'walk_0', 'walk_1', 'walk_2', 'walk_3', 'react'];

export function customerFrames(id: string): { name: string; canvas: PixelCanvas }[] {
  const look = CUSTOMERS[id];
  return CUSTOMER_POSES.map((p) => ({ name: p, canvas: body(look, p, p === 'react' ? 'happy' : 'normal') }));
}

// ---------------- Barista
const BARISTA: Look = {
  skin: 'skin',
  shirt: 'cream',
  pants: 'brown',
  shoes: 'brown',
  hair: (c) => {
    hairCap('brown')(c);
    c.ellipse(G.cx, G.headY - G.headRy * 0.7, G.headRx - 1, G.headRy * 0.4, T('red')).rect(G.cx, Math.round(G.headY - G.headRy * 0.55), Math.round(G.headRx + 3), 2, T('red', -1));
    c.set(G.cx - 2, Math.round(G.headY - G.headRy * 0.9), T('red', 1)); // topi
  },
  extra: (c) => {
    c.rect(bx + 2, G.bodyTop + 2, G.bodyW - 4, G.bodyH - 1, T('green')).rect(bx + 2, G.bodyTop + 2, G.bodyW - 4, 1, T('green', 1)).rect(bx + G.bodyW - 3, G.bodyTop + 3, 1, G.bodyH - 2, T('green', -1));
    c.rect(G.cx - 1, G.bodyTop + 4, 2, 2, T('yellow')); // logo apron
  },
};

/** Kacau: tangan kanan dengan sudu bergerak bulat. */
function baristaStir(frame: number): PixelCanvas {
  const c = body(BARISTA, 'idle', 'normal');
  const [dx, dy] = [[0, 0], [1, 1], [0, 2], [-1, 1]][frame];
  const hx = bx + G.bodyW + 1 + dx;
  const hy = G.bodyTop + G.bodyH - 4 + dy;
  c.rect(hx, hy, 2, 2, T('skin', -1)).line(hx + 1, hy - 4, hx + 1, hy - 1, T('grey', 1));
  return c;
}

function baristaDrink(): PixelCanvas {
  const c = body(BARISTA, 'idle', 'normal');
  c.rect(G.cx + 2, G.headY + 2, 4, 4, 'white').rect(G.cx + 2, G.headY + 2, 4, 1, T('brown')).set(G.cx + 6, G.headY + 3, 'outline');
  c.rect(bx + G.bodyW, G.headY + 6, 2, G.bodyTop - G.headY - 2, T('cream', -1));
  return c;
}

export const BARISTA_MOODS: Record<string, Face> = { sss: 'wow', good: 'happy', ok: 'ok', confused: 'confused', sick: 'sick' };

export function baristaFrames(): { name: string; canvas: PixelCanvas }[] {
  const frames = [{ name: 'idle', canvas: body(BARISTA, 'idle', 'normal') }];
  for (let i = 0; i < 4; i++) frames.push({ name: `stir_${i}`, canvas: baristaStir(i) });
  frames.push({ name: 'drink', canvas: baristaDrink() });
  for (const [mood, face] of Object.entries(BARISTA_MOODS)) {
    const c = body(BARISTA, mood === 'sss' || mood === 'good' ? 'react' : 'idle', face);
    if (mood === 'sick') c.rect(G.cx - 1, G.headY + 4, 2, 5, T('lime')).rect(G.cx - 2, G.headY + 8, 4, 1, T('lime', -1)); // muntah hijau
    if (mood === 'confused') c.pattern(15, 0, ['yy.', '..y', '.y.', '...', '.y.'], { y: T('yellow') }); // tanda soal
    if (mood === 'sss') for (const [x, y] of [[1, 2], [18, 4], [2, 14]]) c.set(x, y, T('yellow', 1));
    frames.push({ name: `react_${mood}`, canvas: c });
  }
  return frames;
}
