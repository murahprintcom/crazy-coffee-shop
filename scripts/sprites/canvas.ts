// Kanvas piksel kecil: setiap piksel ialah NAMA warna palette (atau kosong).
// Mustahil guna warna luar palette sebab hanya nama palette diterima.
import { PALETTE, type PaletteName } from '../../src/ui/palette.ts';

export type Color = PaletteName;

export class PixelCanvas {
  readonly data: (Color | null)[];
  readonly w: number;
  readonly h: number;

  // (Node jalankan .ts tanpa compile: "parameter property" tak disokong, jadi tulis penuh)
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Array(w * h).fill(null);
  }

  get(x: number, y: number): Color | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.data[y * this.w + x];
  }

  set(x: number, y: number, c: Color | null): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.data[y * this.w + x] = c;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: Color): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }

  /** Bulatan penuh, pusat (cx, cy) boleh pecahan (cth 7.5 untuk pusat 16px). */
  circle(cx: number, cy: number, r: number, c: Color): this {
    return this.ellipse(cx, cy, r, r, c);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color): this {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: Color): this {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  /** Lukis piksel dari peta huruf. `map` tukar huruf ke warna; '.' atau ' ' = kosong. */
  pattern(x: number, y: number, rows: string[], map: Record<string, Color>): this {
    rows.forEach((row, j) => {
      [...row].forEach((ch, i) => {
        const c = map[ch];
        if (c) this.set(x + i, y + j, c);
      });
    });
    return this;
  }

  /** Garis luar 1px di sekeliling semua piksel berwarna (ART-DIRECTION §1). */
  outline(c: Color = 'outline'): this {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        const n = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
        if (n.some((v) => v && v !== c)) add.push([x, y]);
      }
    }
    for (const [x, y] of add) this.set(x, y, c);
    return this;
  }

  /** Salin kanvas lain ke dalam kanvas ini (piksel kosong tak ditimpa). */
  blit(src: PixelCanvas, ox: number, oy: number): this {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.get(x, y);
      if (c) this.set(ox + x, oy + y, c);
    }
    return this;
  }

  /** Cermin mendatar. */
  flipX(): PixelCanvas {
    const out = new PixelCanvas(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) out.set(this.w - 1 - x, y, this.get(x, y));
    return out;
  }

  /** Tukar ke bait RGBA untuk PNG. */
  toRGBA(): Uint8Array {
    const out = new Uint8Array(this.w * this.h * 4);
    this.data.forEach((c, i) => {
      if (!c) return;
      const n = parseInt(PALETTE[c].slice(1), 16);
      out[i * 4] = (n >> 16) & 255;
      out[i * 4 + 1] = (n >> 8) & 255;
      out[i * 4 + 2] = n & 255;
      out[i * 4 + 3] = 255;
    });
    return out;
  }
}

/** Satu sprite sheet: beberapa frame sama saiz disusun mendatar. */
export interface Sheet {
  key: string;
  frameW: number;
  frameH: number;
  frames: { name: string; canvas: PixelCanvas }[];
}

export function composeSheet(sheet: Sheet): PixelCanvas {
  const out = new PixelCanvas(sheet.frameW * sheet.frames.length, sheet.frameH);
  sheet.frames.forEach((f, i) => {
    if (f.canvas.w !== sheet.frameW || f.canvas.h !== sheet.frameH) {
      throw new Error(`${sheet.key}/${f.name}: saiz ${f.canvas.w}x${f.canvas.h}, patut ${sheet.frameW}x${sheet.frameH}`);
    }
    out.blit(f.canvas, i * sheet.frameW, 0);
  });
  return out;
}

/** Pastikan setiap piksel RGBA ialah warna palette (lapisan keselamatan kedua). */
export function assertPaletteOnly(rgba: Uint8Array, label: string): void {
  const allowed = new Set(Object.values(PALETTE).map((h) => parseInt(h.slice(1), 16)));
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    if (rgba[i + 3] !== 255) throw new Error(`${label}: piksel separa lutsinar (alpha ${rgba[i + 3]})`);
    const n = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
    if (!allowed.has(n)) throw new Error(`${label}: warna #${n.toString(16).padStart(6, '0')} bukan dari palette`);
  }
}
