import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import type { DayEndSummary } from '../core/daySim';
import type { LeagueDaySummary } from '../core/league';
import type { RiuhDaySummary } from '../core/riuh';
import { playSfx } from '../audio/sfx';
import { weekdayName } from '../core/market';
import { fmt, pick } from '../core/text';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { TOPBAR_TEXT, stickerBottomBar, stickerTopBar, stickerPanel } from '../ui/sticker';

const W = 270;
const COMMENT_PRIORITY = ['JACKPOT', 'Steady', 'Viral Roast', 'Flop'];
const Y = { header: 20, mood: 36, body: 54, teaser: 340, bottomBar: 432 };

/** Ringkasan Hari (SPEC P1 §9.5, P2 §6.4) + teaser esok. */
export class SummaryScene extends Phaser.Scene {
  private ctx!: GameContext;
  private y = 0;

  constructor() {
    super('Summary');
  }

  create(data: { summary?: DayEndSummary; league?: LeagueDaySummary; riuh?: RiuhDaySummary }): void {
    this.ctx = getContext(this);
    const t = this.ctx.texts;
    const sum = data.summary;
    setupCamera(this);
    if (!sum) {
      this.scene.start('Lab');
      return;
    }
    const r = sum.result;
    const m = sum.money;
    const ds = t.data.day_summary;
    const rm = (n: number) => `${t.ui('currency')} ${n.toFixed(2)}`;

    stickerTopBar(this, Y.header);
    makeText(this, W / 2, Y.header / 2, t.day('title', { n: sum.day }).toUpperCase(), { fontSize: FONT.normal, bold: true, color: TOPBAR_TEXT }).setOrigin(0.5);

    const mood = pick(m.net > 0 ? ds.good : ds.bad);
    makeText(this, W / 2, Y.mood, mood, { fontSize: FONT.big, color: PALETTE.yellow, align: 'center', wordWrapWidth: W - 20 }).setOrigin(0.5);

    this.y = Y.body;
    this.line(t.day('visitors_sold', { a: r.visitors, b: r.sold }), PALETTE.cream);
    // Kedudukan liga hari ni
    const lg = data.league;
    if (lg && !lg.week) {
      const gap = lg.gapAbove > 0 ? t.ui('summary_league_gap', { n: lg.gapAbove }) : '';
      this.line(t.ui('summary_league', { liga: t.data.league.names[this.ctx.state.league.league], rank: lg.rank, gap }), PALETTE.yellow);
    } else if (lg?.week) {
      // Hari Ahad: minggu tamat, keputusan di skrin seterusnya
      this.line(t.ui('summary_week_end'), PALETTE.yellow);
    }
    // App Riuh hari ni
    const rh = data.riuh;
    if (rh && rh.posts.length) {
      const viralGood = rh.viral && rh.viral.kind !== 'influencer_bad';
      this.line(t.ui('summary_riuh', { n: rh.posts.length }) + (viralGood ? t.ui('summary_riuh_viral', { h: rh.hypeGain }) : ''), viralGood ? PALETTE.pinkLight : PALETTE.lightYellow);
      if (rh.influencer) {
        const nama = this.ctx.drinkName(rh.influencer.drinkId);
        const good = rh.influencer.kind === 'influencer_good';
        this.line(good ? t.ui('summary_influencer_good', { nama }) : t.ui('summary_influencer_bad', { nama, n: rh.reputationDelta }), good ? PALETTE.limeLight : PALETTE.redLight);
      }
      if (viralGood) playSfx('discovery');
    }
    this.gap();

    // Perakaunan: jualan − belanja pasar − kos test = untung bersih
    this.money(t.day('revenue'), rm(m.revenue), PALETTE.cream);
    // P5: bahagian hasil jualan dari gred bahan (dah termasuk dalam hasil jualan)
    const gb = sum.result.gradeBonus ?? 0;
    if (gb !== 0) this.money(t.day(gb > 0 ? 'grade_bonus' : 'grade_penalty'), (gb < 0 ? '−' : '+') + rm(Math.abs(gb)), gb > 0 ? PALETTE.yellow : PALETTE.orangeLight);
    this.money(t.day('spend'), `−${rm(m.spend)}`, PALETTE.redLight);
    if (m.labCost > 0) this.money(t.day('lab_cost'), `−${rm(m.labCost)}`, PALETTE.redLight);
    this.add.rectangle(14, this.y - 1, W - 28, 1, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.y += 2;
    this.money(t.day('net'), (m.net < 0 ? '−' : '') + rm(Math.abs(m.net)), m.net >= 0 ? PALETTE.green3 : PALETTE.red2, true);
    if (m.waste > 0) {
      // Bahan "reput" bergoyang sikit
      const rot = this.add.image(18, this.y + 5, 'ui', frame(this, 'ui', 'rot'));
      this.tweens.add({ targets: rot, angle: 12, duration: 300, yoyo: true, repeat: -1 });
      this.line(t.day('waste', { n: m.waste.toFixed(2) }), PALETTE.redLight, 26);
    }

    // Jualan terlepas sebab HABIS
    if (r.missed > 0) {
      const worst = Object.entries(r.missedBy).sort((a, b) => b[1] - a[1])[0][0];
      const at = r.soldOutAt[worst];
      if (at !== undefined) {
        const secs = Math.round(at * this.ctx.economy.dayLengthSeconds);
        const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
        this.line(t.day('missed', { n: r.missed, nama: this.ctx.drinkName(worst), t: time }), PALETTE.orange);
      } else {
        this.line(t.day('missed_plain', { n: r.missed }), PALETTE.orange);
      }
    }
    this.gap();

    this.line(
      sum.bestSellerId
        ? t.day('best_seller', { nama: this.ctx.drinkName(sum.bestSellerId), n: r.soldBy[sum.bestSellerId] })
        : t.day('best_seller_none'),
      PALETTE.cream,
    );
    this.line(t.day('hype_change', { a: Math.round(sum.hypeBefore), b: Math.round(sum.hypeAfter) }), PALETTE.orange);
    this.line(t.day('rep_change', { a: Math.round(sum.repBefore), b: Math.round(sum.repAfter) }), PALETTE.yellow);
    if (sum.roastHitApplied) this.line(t.day('rep_roast_hit', { n: sum.roastHitApplied }), PALETTE.red2);
    this.line(t.day('mi_change', { n: m.mi }), PALETTE.teal);

    // Komen terbaik dari customer yang beli
    const groups = new Set(r.visits.filter((v) => v.outcome === 'bought').map((v) => v.commentGroup));
    const bestGroup = COMMENT_PRIORITY.find((g) => groups.has(g));
    if (bestGroup) {
      this.gap();
      this.line(t.day('best_comment', { komen: pick(t.data.customer_comment[bestGroup]) }), PALETTE.lightYellow);
    }
    for (const a of sum.newAchievements) this.line(t.ui('achievement_unlocked', { nama: t.achievement(a).name }), PALETTE.yellow);

    // Teaser esok: event pelanggan + event pasar (pasar esok dah dijana, jadi mesti berlaku)
    const tomorrow = sum.day + 1;
    const md = this.ctx.state.market;
    const marketEv = md && md.day === tomorrow && md.event ? ds.market_teaser[md.event] : '';
    const rivalEv = data.league?.newsTomorrow ? t.data.league.rival_news.replace('{nama}', t.data.league.rivals[data.league.newsTomorrow]) : '';
    const parts = [ds.teaser[sum.nextEvent], marketEv, rivalEv].filter(Boolean).map((s) => fmt(s));
    if (parts.length) {
      const head = t.day('teaser_head', { hari: weekdayName(tomorrow, this.ctx.market) });
      const text = makeText(this, W / 2, 0, [head, ...parts].join('\n'), {
        fontSize: FONT.normal,
        color: PALETTE.cream,
        align: 'center',
        wordWrapWidth: W - 30,
      }).setOrigin(0.5, 0);
      const h = text.height + 12;
      const top = Math.max(this.y + 6, Y.bottomBar - 8 - h);
      stickerPanel(this, 8, top, W - 16, h, PALETTE.purple1);
      text.setY(top + 6).setDepth(1);
    }

    stickerBottomBar(this, Y.bottomBar);
    const weekEnd = data.league?.week ?? null;
    const nextLabel = weekEnd ? t.ui('week_results_button') : `${t.ui('next_day')} ▶`;
    new Button(this, 30, Y.bottomBar + 6, W - 60, 36, nextLabel, () => (weekEnd ? this.scene.start('Week', { week: weekEnd }) : this.scene.start('Market')), {
      fill: PALETTE.green2,
      fontSize: FONT.big,
    });
  }

  private line(text: string, color: string, x = 14): void {
    const obj = makeText(this, x, this.y, text, { fontSize: FONT.normal, color, wordWrapWidth: W - 28 });
    this.y += obj.height + 3;
  }

  private money(label: string, amount: string, color: string, bold = false): void {
    makeText(this, 14, this.y, label, { fontSize: FONT.normal, color, bold });
    const obj = makeText(this, W - 14, this.y, amount, { fontSize: FONT.normal, color, bold }).setOrigin(1, 0);
    this.y += obj.height + 3;
  }

  private gap(): void {
    this.y += 6;
  }
}
