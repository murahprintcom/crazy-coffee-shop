import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import type { DayEndSummary } from '../core/daySim';
import { fmt, pick } from '../core/text';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE, hex } from '../ui/palette';
import { FONT, makeText } from '../ui/text';

const W = 270;
const COMMENT_PRIORITY = ['JACKPOT', 'Steady', 'Viral Roast', 'Flop'];

/** Ringkasan Hari (SPEC §9.5) + teaser esok. */
export class SummaryScene extends Phaser.Scene {
  private ctx!: GameContext;

  constructor() {
    super('Summary');
  }

  create(data: { summary?: DayEndSummary }): void {
    this.ctx = getContext(this);
    const t = this.ctx.texts;
    const sum = data.summary;
    setupCamera(this);
    if (!sum) {
      this.scene.start('Lab');
      return;
    }
    const r = sum.result;
    const ds = t.data.day_summary;

    this.add.rectangle(0, 0, W, 20, hex(PALETTE.coffee1)).setOrigin(0, 0);
    makeText(this, W / 2, 10, t.day('title', { n: sum.day }).toUpperCase(), { fontSize: FONT.normal, bold: true }).setOrigin(0.5);

    const mood = pick(r.profit > 0 ? ds.good : ds.bad);
    makeText(this, W / 2, 40, mood, { fontSize: FONT.big, color: PALETTE.yellow, align: 'center', wordWrapWidth: W - 20 }).setOrigin(0.5);

    const lines: [string, string][] = [
      [t.day('visitors', { n: r.visitors }), PALETTE.cream],
      [t.day('sold', { n: r.sold }), PALETTE.cream],
      [t.day('profit', { n: r.profit.toFixed(2) }), r.profit >= 0 ? PALETTE.green3 : PALETTE.red2],
      ['', PALETTE.cream],
      [
        sum.bestSellerId
          ? t.day('best_seller', { nama: this.ctx.drinkName(sum.bestSellerId), n: r.soldBy[sum.bestSellerId] })
          : t.day('best_seller_none'),
        PALETTE.cream,
      ],
      ['', PALETTE.cream],
      [t.day('hype_change', { a: Math.round(sum.hypeBefore), b: Math.round(sum.hypeAfter) }), PALETTE.orange],
      [t.day('rep_change', { a: Math.round(sum.repBefore), b: Math.round(sum.repAfter) }), PALETTE.yellow],
    ];
    if (sum.roastHitApplied) lines.push([t.day('rep_roast_hit', { n: sum.roastHitApplied }), PALETTE.red2]);
    lines.push([t.day('mi_change', { n: 0 }), PALETTE.teal]);

    // Komen terbaik dari customer yang beli
    const groups = new Set(r.visits.filter((v) => v.outcome === 'bought').map((v) => v.commentGroup));
    const bestGroup = COMMENT_PRIORITY.find((g) => groups.has(g));
    if (bestGroup) {
      lines.push(['', PALETTE.cream]);
      lines.push([t.day('best_comment', { komen: pick(t.data.customer_comment[bestGroup]) }), PALETTE.lightYellow]);
    }
    for (const a of sum.newAchievements) lines.push([t.ui('achievement_unlocked', { nama: t.achievement(a).name }), PALETTE.yellow]);

    let y = 66;
    for (const [text, color] of lines) {
      if (!text) {
        y += 6;
        continue;
      }
      const obj = makeText(this, 14, y, text, { fontSize: FONT.normal, color, wordWrapWidth: W - 28 });
      y += obj.height + 4;
    }

    // Teaser esok
    const teaser = ds.teaser[sum.nextEvent];
    if (teaser) {
      this.add.rectangle(8, 352, W - 16, 52, hex(PALETTE.purple1)).setOrigin(0, 0).setStrokeStyle(1, hex(PALETTE.pink));
      makeText(this, W / 2, 378, `📣 ${fmt(teaser)}`, { fontSize: FONT.normal, color: PALETTE.cream, align: 'center', wordWrapWidth: W - 30 }).setOrigin(0.5);
    }

    this.add.rectangle(0, 432, W, 48, hex(PALETTE.coffee1)).setOrigin(0, 0);
    new Button(this, 30, 438, W - 60, 36, `${t.ui('next_day')} ▶`, () => this.scene.start('Market'), { fill: PALETTE.green2, fontSize: FONT.big });
  }
}
