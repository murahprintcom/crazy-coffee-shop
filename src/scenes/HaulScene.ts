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

    items.slice(0, MAX_ROWS).forEach((it, i) => {
      const y = Y.rows + i * (ROW + 2);
      const ing = this.ctx.ingredientById.get(it.id);
      const row = stickerPanel(this, 8, y, W - 16, ROW, PALETTE.brown, { selected: it.grade === 'S' });
      row.setAlpha(0);
      const icon = this.add.image(24, y + ROW / 2 - 1, 'ingredients', frame(this, 'ingredients', it.id)).setAlpha(0);
      const name = makeText(this, 40, y + ROW / 2 - 1, `${ing?.name ?? it.id}  ${fmt(F.haul.units, { n: it.units })}`, { fontSize: FONT.normal, color: PALETTE.cream }).setOrigin(0, 0.5).setAlpha(0);
      const grade = makeText(this, W - 22, y + ROW / 2 - 1, F.grades[it.grade] ?? it.grade, { fontSize: FONT.normal, bold: true, color: PALETTE[ING_GRADE_COLOR[it.grade]] })
        .setOrigin(1, 0.5)
        .setStroke(PALETTE.outline, 3)
        .setAlpha(0);
      this.tweens.add({ targets: [row, icon, name, grade], alpha: 1, delay: 120 * i, duration: 180 });
    });

    const value = haulValue(items, this.ctx.ingredientById);
    stickerPanel(this, 8, Y.summary, W - 16, data?.lost ? 50 : 34, PALETTE.purpleDark);
    makeText(this, W / 2, Y.summary + 16, fmt(F.haul.value, { a: value.toFixed(2), b: L?.cost ?? 0 }), {
      fontSize: FONT.small,
      color: value >= (L?.cost ?? 0) ? PALETTE.lime : PALETTE.orangeLight,
    }).setOrigin(0.5);
    if (data?.lost) makeText(this, W / 2, Y.summary + 32, fmt(F.haul.lost, { n: data.lost }), { fontSize: FONT.small, color: PALETTE.redLight }).setOrigin(0.5);

    stickerBottomBar(this, Y.bottomBar);
    new Button(this, 8, Y.bottomBar + 6, W - 16, 38, F.haul.ok, () => this.scene.start('Market'), { fill: PALETTE.green, fontSize: FONT.big });
  }
}
