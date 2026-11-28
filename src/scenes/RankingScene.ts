import Phaser from 'phaser';
import { PLAYER, standings } from '../core/league';
import { weekdayOf } from '../core/market';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { setupCamera } from '../ui/view';

const W = 270;
const ROW = 44;
const Y = { header: 20, title: 36, days: 52, table: 66, info: 296, bottomBar: 432 };

/** Ranking liga minggu ni (SPEC Prototype 3 §4.4). */
export class RankingScene extends Phaser.Scene {
  private ctx!: GameContext;
  private backTo = 'Lab';

  constructor() {
    super('Ranking');
  }

  create(data: { from?: string }): void {
    this.ctx = getContext(this);
    this.backTo = data?.from ?? 'Lab';
    this.sys.settings.data = {};
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const ls = s.league;
    const L = this.ctx.league;
    setupCamera(this);

    // Bar atas
    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    makeText(this, 4, Y.header / 2, `${t.ui('day')} ${s.day}  ${t.ui('currency')}${s.money.toFixed(2)}`, { fontSize: FONT.small }).setOrigin(0, 0.5);

    const leagueName = t.data.league.names[ls.league];
    makeText(this, W / 2, Y.title, t.ui('ranking_title', { liga: leagueName, n: ls.week }), { fontSize: FONT.big, bold: true, color: PALETTE.yellow }).setOrigin(0.5);
    // Hari tinggal termasuk hari ni (kedai belum buka)
    const left = L.weekEndWeekday - weekdayOf(s.day, this.ctx.market) + 1;
    makeText(this, W / 2, Y.days, left <= 1 ? t.ui('ranking_last_day') : t.ui('ranking_days_left', { n: left }), {
      fontSize: FONT.small,
      color: left <= 1 ? PALETTE.orangeLight : PALETTE.beige,
    }).setOrigin(0.5);

    // Jadual ranking
    const table = standings(ls, L);
    const rank = table.findIndex((r) => r.id === PLAYER) + 1;
    table.forEach((row, i) => {
      const y = Y.table + i * ROW;
      const me = row.id === PLAYER;
      this.add.rectangle(4, y, W - 8, ROW - 4, hex(me ? PALETTE.green1 : PALETTE.brown1)).setOrigin(0, 0).setStrokeStyle(me ? 2 : 0, hex(PALETTE.yellow));
      const medal = ['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`;
      makeText(this, 14, y + ROW / 2 - 2, medal, { fontSize: FONT.big }).setOrigin(0, 0.5);
      // Logo kedai 16x16
      this.add.image(48, y + ROW / 2 - 2, 'logos', frame(this, 'logos', me ? 'player' : row.id));
      const name = me ? t.data.league.player : t.data.league.rivals[row.id];
      makeText(this, 62, y + 8, name, { fontSize: FONT.normal, bold: me, color: me ? PALETTE.yellowLight : PALETTE.cream });
      // Petunjuk kecil di bawah nama
      let sub = '';
      if (me && ls.lastRank > 0) sub = ls.lastRank > rank ? '▲' : ls.lastRank < rank ? '▼' : '';
      if (!me && (ls.rivalBoost[row.id] ?? 0) > 0) sub = t.ui('ranking_new_drink');
      if (sub) makeText(this, 62, y + 22, sub, { fontSize: FONT.small, color: sub === '▼' ? PALETTE.redLight : sub === '▲' ? PALETTE.limeLight : PALETTE.pinkLight });
      makeText(this, W - 14, y + ROW / 2 - 2, t.ui('ranking_points', { n: row.points }), { fontSize: FONT.normal, bold: true, color: PALETTE.cream }).setOrigin(1, 0.5);
    });

    // Maklumat: beza mata, syarat naik liga, berita rival, cara kira mata
    const lines: [string, string][] = [];
    if (rank === 1) lines.push([t.ui('ranking_top'), PALETTE.limeLight]);
    else {
      const above = table[rank - 2];
      lines.push([t.ui('ranking_gap', { n: above.points - table[rank - 1].points, nama: t.data.league.rivals[above.id] }), PALETTE.orangeLight]);
    }
    const next = L.leagues[ls.league].next;
    lines.push([next ? t.ui('ranking_promo', { liga: t.data.league.names[next] }) : t.ui('ranking_last_league'), PALETTE.yellow]);
    if (ls.rivalNews) lines.push([t.ui('ranking_news', { nama: t.data.league.rivals[ls.rivalNews] }), PALETTE.pinkLight]);
    lines.push([t.ui('ranking_rule'), PALETTE.tan]);
    let y = Y.info;
    for (const [text, color] of lines) {
      const o = makeText(this, 8, y, text, { fontSize: FONT.small, color, wordWrapWidth: W - 16 });
      y += o.height + 4;
    }

    // Bar bawah
    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    new Button(this, 4, Y.bottomBar + 6, 110, 36, t.ui('back'), () => this.scene.start(this.backTo), { fill: PALETTE.brown2, fontSize: FONT.small });
    new Button(this, 118, Y.bottomBar + 6, W - 122, 36, t.ui('go_upgrade_label'), () => this.scene.start('Upgrade', { from: this.backTo }), {
      fill: PALETTE.purple1,
      fontSize: FONT.small,
    });
  }
}
