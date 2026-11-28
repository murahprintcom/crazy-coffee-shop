import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { PLAYER, type WeekResult } from '../core/league';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { setupCamera } from '../ui/view';

const W = 270;
const ROW = 30;
const Y = { header: 20, title: 38, verdict: 60, table: 82, stats: 246, bottomBar: 432 };

/** Ringkasan Minggu + naik liga (SPEC Prototype 3 §4.3). */
export class WeekScene extends Phaser.Scene {
  private ctx!: GameContext;

  constructor() {
    super('Week');
  }

  create(data: { week?: WeekResult }): void {
    this.ctx = getContext(this);
    const wk = data?.week;
    this.sys.settings.data = {};
    setupCamera(this);
    if (!wk) {
      this.scene.start('Market');
      return;
    }
    const t = this.ctx.texts;
    const names = t.data.league;
    const leagueName = names.names[wk.league];

    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    makeText(this, W / 2, Y.title, t.ui('week_title', { n: wk.week, liga: leagueName.toUpperCase() }), { fontSize: FONT.big, bold: true, color: PALETTE.yellow }).setOrigin(0.5);

    // Keputusan pemain
    const verdict =
      wk.rank === 1 ? t.ui('week_rank_1') : t.ui('week_rank_other', { rank: wk.rank, n: wk.table[0].points - wk.table[wk.rank - 1].points });
    const v = makeText(this, W / 2, Y.verdict, verdict, { fontSize: FONT.normal, bold: true, color: wk.rank === 1 ? PALETTE.limeLight : PALETTE.orangeLight, align: 'center', wordWrapWidth: W - 20 }).setOrigin(0.5);
    if (wk.rank === 1) this.tweens.add({ targets: v, scale: 1.12, duration: 400, yoyo: true, repeat: -1 });

    // Papan ranking akhir
    wk.table.forEach((row, i) => {
      const y = Y.table + i * ROW;
      const me = row.id === PLAYER;
      const bg = this.add.rectangle(4, y, W - 8, ROW - 3, hex(me ? PALETTE.green1 : PALETTE.brown1)).setOrigin(0, 0).setStrokeStyle(me ? 2 : 0, hex(PALETTE.yellow));
      const medal = ['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`;
      const parts = [
        bg,
        makeText(this, 12, y + ROW / 2 - 1, medal, { fontSize: FONT.normal }).setOrigin(0, 0.5),
        this.add.image(44, y + ROW / 2 - 1, 'logos', frame(this, 'logos', me ? 'player' : row.id)),
        makeText(this, 58, y + ROW / 2 - 1, me ? names.player : names.rivals[row.id], { fontSize: FONT.normal, bold: me, color: me ? PALETTE.yellowLight : PALETTE.cream }).setOrigin(0, 0.5),
        makeText(this, W - 12, y + ROW / 2 - 1, t.ui('ranking_points', { n: row.points }), { fontSize: FONT.normal, color: PALETTE.cream }).setOrigin(1, 0.5),
      ];
      // Masuk satu-satu dari kanan
      parts.forEach((p) => {
        const o = p as unknown as { x: number; alpha: number };
        const x0 = o.x;
        o.x = x0 + W;
        this.tweens.add({ targets: p, x: x0, duration: 300, delay: 150 * i, ease: 'Cubic.easeOut' });
      });
    });

    // Statistik minggu
    const lines: [string, string][] = [[t.ui('week_net', { n: wk.net.toFixed(2) }), wk.net >= 0 ? PALETTE.green3 : PALETTE.red2]];
    if (wk.bestSeller) lines.push([t.ui('week_best', { nama: this.ctx.drinkName(wk.bestSeller), n: wk.bestSellerCups }), PALETTE.cream]);
    if (wk.rank === 1 && !wk.promotedTo) lines.push([t.ui('week_final_no1', { liga: leagueName }), PALETTE.yellow]);
    if (wk.rank > 1) lines.push([t.ui('week_encourage'), PALETTE.beige]);
    let y = Y.stats;
    for (const [text, color] of lines) {
      const o = makeText(this, 10, y, text, { fontSize: FONT.normal, color, wordWrapWidth: W - 20 });
      y += o.height + 5;
    }

    // Bar bawah: naik liga atau minggu seterusnya
    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    const label = wk.promotedTo ? t.ui('promo_button', { liga: names.names[wk.promotedTo] }) : t.ui('week_next');
    new Button(this, 30, Y.bottomBar + 6, W - 60, 36, label, () => this.scene.start('Market'), { fill: PALETTE.green2, fontSize: FONT.big });

    if (wk.rank === 1) {
      playSfx('discovery');
      this.confetti();
    }
    if (wk.promotedTo) this.time.delayedCall(1300, () => this.showPromotion(wk.promotedTo!));
  }

  /** Banner besar "LIGA DAERAH DIBUKA!". */
  private showPromotion(to: string): void {
    const t = this.ctx.texts;
    const names = t.data.league;
    const prevRivals = new Set(Object.values(this.ctx.league.leagues).flatMap((l) => (l.next === to ? l.rivals : [])));
    const fresh = this.ctx.league.leagues[to].rivals.filter((r) => !prevRivals.has(r)).map((r) => names.rivals[r]);
    const mult = this.ctx.economy.leagueMult[to] ?? 1;

    const shade = this.add.rectangle(0, 0, W, 480, hex(PALETTE.uiDark), 0.75).setOrigin(0, 0).setDepth(20).setInteractive();
    const box = this.add.rectangle(W / 2, 200, W - 24, 150, hex(PALETTE.purple1)).setStrokeStyle(3, hex(PALETTE.yellow)).setDepth(21);
    const title = makeText(this, W / 2, 160, t.ui('promo_title', { liga: names.names[to].toUpperCase() }), { fontSize: FONT.big, bold: true, color: PALETTE.yellow, align: 'center', wordWrapWidth: W - 40 })
      .setOrigin(0.5)
      .setDepth(22);
    const body = makeText(this, W / 2, 205, t.ui('promo_body', { mult, senarai: fresh.join(', ') }), { fontSize: FONT.normal, color: PALETTE.cream, align: 'center', wordWrapWidth: W - 44 })
      .setOrigin(0.5)
      .setDepth(22);
    const ok = new Button(this, W / 2 - 60, 240, 120, 32, t.ui('close'), () => [shade, box, title, body, ok.bg, ok.label].forEach((o) => o.destroy()), {
      fill: PALETTE.green2,
      fontSize: FONT.normal,
    });
    ok.bg.setDepth(22);
    ok.label.setDepth(23);
    [box, title, body].forEach((o) => o.setScale(0.2));
    this.tweens.add({ targets: [box, title, body], scale: 1, duration: 350, ease: 'Back.easeOut' });
    this.cameras.main.flash(300, 255, 255, 255);
    playSfx('good');
    this.confetti();
  }

  /** Confetti piksel jatuh dari atas. */
  private confetti(): void {
    const colors = [PALETTE.red, PALETTE.yellow, PALETTE.lime, PALETTE.teal, PALETTE.pink, PALETTE.purple, PALETTE.orange, PALETTE.blue];
    for (let i = 0; i < 48; i++) {
      const bit = this.add.rectangle(Math.random() * W, -10 - Math.random() * 60, 3, 3, hex(colors[i % colors.length])).setDepth(30);
      this.tweens.add({
        targets: bit,
        y: 200 + Math.random() * 240,
        x: bit.x + (Math.random() - 0.5) * 80,
        angle: Math.random() * 720,
        duration: 1200 + Math.random() * 900,
        ease: 'Quad.easeIn',
        onComplete: () => bit.destroy(),
      });
    }
  }
}
