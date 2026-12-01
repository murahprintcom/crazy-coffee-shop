import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { type HaulItem, haulValue, mergeHaul } from '../core/forage';
import { fmt } from '../core/text';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { ING_GRADE_COLOR, PALETTE } from '../ui/palette';
import { frame } from '../ui/sprites';
import { TOPBAR_TEXT, stickerBottomBar, stickerPanel, stickerTopBar } from '../ui/sticker';
import { FONT, makeText } from '../ui/text';
import { VIEW, setupCamera } from '../ui/view';
import { type HaulData, forageText } from './forageCommon';

const W = VIEW.W;
const ROW = 30;
const MAX_ROWS = 10;
const Y = { header: 20, rows: 34, summary: 366, bottomBar: 432 };

/** Skrin Hasil selepas mini-game (SPEC P5 §5). Bahan dah masuk stor masa ditangkap. */
export class HaulScene extends Phaser.Scene {
  private ctx!: GameContext;

  constructor() {
    super('Haul');
  }

  create(data: HaulData): void {
    this.ctx = getContext(this);
    this.sys.settings.data = {};
    const F = forageText(this.ctx);
    const items: HaulItem[] = mergeHaul(data?.items ?? [], this.ctx.forage);
    const loc = data?.loc ?? 'jeti';
    const L = this.ctx.forage.locations[loc];
    setupCamera(this);

    stickerTopBar(this, Y.header);
    makeText(this, W / 2, Y.header / 2, F.haul.title, { fontSize: FONT.normal, bold: true, color: TOPBAR_TEXT }).setOrigin(0.5);

    if (!items.length) {
      makeText(this, W / 2, 180, F.haul.empty, { fontSize: FONT.big, color: PALETTE.cream, align: 'center', wordWrapWidth: W - 40 }).setOrigin(0.5);
      playSfx('sad');
    } else {
      playSfx(items.some((i) => i.grade === 'S') ? 'fanfare' : 'good');
    }

    // Satu baris setiap bahan (gred tertinggi dulu), kiraan unit setiap gred di kanan
    const rows = new Map<string, HaulItem[]>();
    for (const it of items) rows.set(it.id, [...(rows.get(it.id) ?? []), it]);
    [...rows.entries()].slice(0, MAX_ROWS).forEach(([id, list], i) => {
      const y = Y.rows + i * (ROW + 2);
      const ing = this.ctx.ingredientById.get(id);
      const total = list.reduce((a, it) => a + it.units, 0);
      const row = stickerPanel(this, 8, y, W - 16, ROW, PALETTE.brown, { selected: list[0].grade === 'S' }).setAlpha(0);
      const icon = this.add.image(24, y + ROW / 2 - 1, 'ingredients', frame(this, 'ingredients', id)).setAlpha(0);
      const name = makeText(this, 40, y + ROW / 2 - 1, `${ing?.name ?? id} ${fmt(F.haul.units, { n: total })}`, { fontSize: FONT.normal, color: PALETTE.cream }).setOrigin(0, 0.5).setAlpha(0);
      const objs: Phaser.GameObjects.GameObject[] = [row, icon, name];
      let x = W - 16;
      for (const it of [...list].reverse()) {
        const chip = makeText(this, x, y + ROW / 2 - 1, `${it.grade}×${it.units}`, { fontSize: FONT.normal, bold: true, color: PALETTE[ING_GRADE_COLOR[it.grade]] })
          .setOrigin(1, 0.5)
          .setStroke(PALETTE.outline, 3)
          .setAlpha(0);
        x -= chip.width + 5;
        objs.push(chip);
      }
      this.tweens.add({ targets: objs, alpha: 1, delay: 120 * i, duration: 180 });
    });

    const value = haulValue(items, this.ctx.ingredientById);
    stickerPanel(this, 8, Y.summary, W - 16, data?.lost ? 50 : 34, PALETTE.purpleDark);
    const valueText = makeText(this, W / 2, Y.summary + 16, fmt(F.haul.value, { a: (0).toFixed(2), b: L?.cost ?? 0 }), {
      fontSize: FONT.small,
      color: value >= (L?.cost ?? 0) ? PALETTE.lime : PALETTE.orangeLight,
    }).setOrigin(0.5);
    // Nilai naik sikit-sikit lepas semua baris keluar, bunyi duit di hujung
    if (value > 0) {
      this.tweens.addCounter({
        from: 0,
        to: value,
        delay: 120 * Math.min(rows.size, MAX_ROWS),
        duration: 600,
        onUpdate: (tw) => valueText.setText(fmt(F.haul.value, { a: (tw.getValue() ?? 0).toFixed(2), b: L?.cost ?? 0 })),
        onComplete: () => {
          valueText.setText(fmt(F.haul.value, { a: value.toFixed(2), b: L?.cost ?? 0 }));
          playSfx('cash');
        },
      });
    }
    if (data?.lost) makeText(this, W / 2, Y.summary + 32, fmt(F.haul.lost, { n: data.lost }), { fontSize: FONT.small, color: PALETTE.redLight }).setOrigin(0.5);

    stickerBottomBar(this, Y.bottomBar);
    new Button(this, 8, Y.bottomBar + 6, W - 16, 38, F.haul.ok, () => this.scene.start('Market'), { fill: PALETTE.green, fontSize: FONT.big });
  }
}
