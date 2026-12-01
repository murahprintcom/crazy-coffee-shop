import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import { type DayResult, type MenuDrink, type Visit, applyDayEnd, buildMenuDrinks, simulateDay } from '../core/daySim';
import { pick } from '../core/text';
import { dayPoints, leagueDayEnd } from '../core/league';
import { hypeDecayMult, visitorMult } from '../core/upgrades';
import { type PostKind, addRivalPosts, riuhDayEnd, riuhVisitorMult } from '../core/riuh';
import { weekdayOf } from '../core/market';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { playSfx } from '../audio/sfx';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { TOPBAR_TEXT, stickerBottomBar, stickerPanel, stickerTopBar } from '../ui/sticker';

const W = 270;
const Y = { header: 20, speed: 24, event: 40, bg: 64, floor: 204, comment: 236, board: 290, bottomBar: 432 };
const DOOR_X = 15;
const COUNTER_X = 204;
const BARISTA_X = 254;
/** Bubble atas kepala ikut keputusan (frame dalam sheet 'ui'). */
const BUBBLE: Record<string, string> = { JACKPOT: 'blown', Steady: 'yum', 'Viral Roast': 'laugh', Flop: 'meh', budget: 'money', no_buy: 'meh', habis: 'sad' };
/** Masa jalan customer (ms pada laju 1×). */
const WALK_MS = 1600;
const STAY_MS = 1200;

/** Kedai: satu hari jualan auto (SPEC §6, §9.4). Hari dikira dulu, kemudian dimainkan semula. */
export class ShopScene extends Phaser.Scene {
  private ctx!: GameContext;
  private result!: DayResult;
  private menu: MenuDrink[] = [];
  private elapsed = 0;
  private speed = 1;
  private nextVisit = 0;
  private done = false;
  private shownProfit = 0;
  private shownSold = 0;
  private soldSoFar: Record<string, number> = {};
  private headerText!: Phaser.GameObjects.Text;
  private comment!: Phaser.GameObjects.Text;
  private boardLines: Phaser.GameObjects.Text[] = [];
  private habisStamps: Phaser.GameObjects.Text[] = [];
  private visitIndex = new Map<Visit, number>();
  private speedBtns: Button[] = [];

  constructor() {
    super('Shop');
  }

  create(): void {
    this.ctx = getContext(this);
    const { state, economy: econ, texts: t } = this.ctx;
    this.elapsed = 0;
    this.speed = econ.daySpeedOptions[0];
    this.nextVisit = 0;
    this.done = false;
    this.shownProfit = 0;
    this.shownSold = 0;
    this.soldSoFar = {};
    this.boardLines = [];
    this.habisStamps = [];
    this.speedBtns = [];

    this.menu = buildMenuDrinks(state, this.ctx.scorer, econ);
    this.result = simulateDay({
      menu: this.menu,
      customers: this.ctx.customers,
      econ,
      hype: state.hype,
      reputation: state.reputation,
      event: state.todayEvent ? econ.dayEvents[state.todayEvent] ?? null : null,
      rng: Math.random,
      inventory: state.inventory,
      league: state.league.league,
      visitorMult: visitorMult(state, this.ctx.upgrades) * riuhVisitorMult(state.riuh, this.ctx.riuh),
      forage: this.ctx.forage,
    });
    this.visitIndex = new Map(this.result.visits.map((v, i) => [v, i]));

    setupCamera(this);

    // Bar atas
    stickerTopBar(this, Y.header);
    this.headerText = makeText(this, 4, Y.header / 2, '', { fontSize: FONT.small, color: TOPBAR_TEXT }).setOrigin(0, 0.5);

    // Butang laju
    econ.daySpeedOptions.forEach((sp, i) => {
      const btn = new Button(this, W - 4 - (econ.daySpeedOptions.length - i) * 38, Y.speed, 36, 32, t.ui('speed', { n: sp }), () => this.setSpeed(sp), {
        fill: PALETTE.blue1,
        fontSize: FONT.small,
      });
      this.speedBtns.push(btn.setSelected(sp === this.speed));
    });
    const ev = state.todayEvent ? t.data.day_summary.today_event[state.todayEvent] : '';
    makeText(this, 4, Y.event, ev ?? '', { fontSize: FONT.small, color: PALETTE.yellow, wordWrapWidth: 140 }).setOrigin(0, 0.5);

    // Latar kedai (placeholder)
    this.add.image(0, Y.bg, 'bg_shop', 0).setOrigin(0, 0);
    this.add.sprite(BARISTA_X, Y.floor - 12, 'barista', frame(this, 'barista', 'idle')).setOrigin(0.5, 1);
    // Depan kaunter dilukis semula supaya barista nampak di belakang kaunter
    this.add.rectangle(COUNTER_X, Y.floor - 24, W - COUNTER_X, 24, hex(PALETTE.coffee4)).setOrigin(0, 0);
    this.add.rectangle(COUNTER_X, Y.floor - 24, W - COUNTER_X, 3, hex(PALETTE.beige)).setOrigin(0, 0);
    this.add.rectangle(COUNTER_X, Y.floor - 21, W - COUNTER_X, 1, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.add.rectangle(COUNTER_X + 4, Y.floor - 16, W - COUNTER_X - 8, 12, hex(PALETTE.coffee3)).setOrigin(0, 0);

    // Komen
    stickerPanel(this, 4, Y.comment - 12, W - 8, 44, PALETTE.brown1);
    this.comment = makeText(this, 10, Y.comment - 6, '...', { fontSize: FONT.small, color: PALETTE.lightYellow, wordWrapWidth: W - 20 });

    // Papan menu
    makeText(this, 6, Y.board - 14, `📋 ${t.ui('menu')}`, { fontSize: FONT.small, color: PALETTE.beige });
    this.menu.forEach((d, i) => {
      const line = makeText(this, 10, Y.board + i * 20, '', { fontSize: FONT.small, color: PALETTE.cream, wordWrapWidth: W - 20 });
      this.boardLines.push(line);
      const stamp = makeText(this, W - 8, Y.board + i * 20, t.ui('shop_habis'), { fontSize: FONT.small, bold: true, color: PALETTE.cream })
        .setOrigin(1, 0)
        .setBackgroundColor(PALETTE.red2)
        .setPadding(2, 0, 2, 0)
        .setAngle(-6)
        .setVisible(this.result.soldOutAtVisit[d.id] === -1);
      this.habisStamps.push(stamp);
      this.refreshBoardLine(d, i);
    });

    stickerBottomBar(this, Y.bottomBar);
    this.refreshHeader();
  }

  private setSpeed(sp: number): void {
    this.speed = sp;
    this.speedBtns.forEach((b, i) => b.setSelected(this.ctx.economy.daySpeedOptions[i] === sp));
  }

  private refreshHeader(): void {
    const t = this.ctx.texts;
    const len = this.ctx.economy.dayLengthSeconds;
    const left = Math.max(0, Math.ceil(len - this.elapsed));
    const timer = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const sign = this.shownProfit >= 0 ? '+' : '';
    this.headerText.setText(
      `${t.ui('day')} ${this.ctx.state.day}  ${t.ui('shop_timer', { t: timer })}  ${t.ui('shop_money', { n: sign + this.shownProfit.toFixed(2) })}  ${t.ui('shop_sold', { n: this.shownSold })}`,
    );
  }

  private refreshBoardLine(d: MenuDrink, i: number): void {
    const name = this.ctx.drinkName(d.id);
    this.boardLines[i]?.setText(`${d.gred}  ${this.ctx.texts.ui('menu_board_line', { nama: name, n: this.soldSoFar[d.id] ?? 0 })}  RM${d.price.toFixed(2)}`);
  }

  update(_time: number, delta: number): void {
    if (this.done) return;
    const len = this.ctx.economy.dayLengthSeconds;
    this.elapsed += (delta / 1000) * this.speed;
    const visits = this.result.visits;
    while (this.nextVisit < visits.length && visits[this.nextVisit].t * len <= this.elapsed) {
      this.spawn(visits[this.nextVisit]);
      this.nextVisit++;
    }
    this.refreshHeader();
    if (this.elapsed >= len && this.nextVisit >= visits.length) this.endDay();
  }

  private spawn(v: Visit): void {
    const t = this.ctx.texts;
    const sheet = 'customer_' + v.customerId;
    const people: Phaser.GameObjects.Sprite[] = [];
    for (let k = 0; k < v.groupSize; k++) {
      people.push(this.add.sprite(DOOR_X - k * 12, Y.floor, sheet, frame(this, sheet, 'idle')).setOrigin(0.5, 1).play(sheet + '_walk'));
    }
    const walk = WALK_MS / this.speed;
    const stay = STAY_MS / this.speed;
    const targetX = COUNTER_X - 14 - Math.random() * 50;

    this.tweens.add({
      targets: people,
      x: (_t: unknown, _k: unknown, _v: unknown, idx: number) => targetX - idx * 12,
      duration: walk,
      onComplete: () => {
        // Sampai kaunter: berhenti, bubble + komen
        const happy = v.outcome === 'bought' && (v.commentGroup === 'JACKPOT' || v.commentGroup === 'Steady');
        people.forEach((p) => p.stop().setFrame(frame(this, sheet, happy ? 'react' : 'idle')));
        const bubbleKey = v.outcome === 'bought' ? BUBBLE[v.commentGroup] : BUBBLE[v.bubble];
        const bubble = this.add.image(targetX, Y.floor - 42, 'ui', frame(this, 'ui', bubbleKey ?? 'meh')).setDepth(5);
        const name = this.ctx.customers.customers.find((c) => c.id === v.customerId)?.name ?? v.customerId;
        const lines = t.data.customer_comment[v.commentGroup] ?? [];
        if (lines.length) this.comment.setText(name + ': "' + pick(lines).replace('{n}', v.price.toFixed(2)) + '"');

        // Cop HABIS bila stok drink tamat pada lawatan ni
        const vi = this.visitIndex.get(v);
        this.menu.forEach((d, i) => {
          if (this.result.soldOutAtVisit[d.id] === vi) {
            this.habisStamps[i]?.setVisible(true).setScale(1.6);
            this.tweens.add({ targets: this.habisStamps[i], scale: 1, duration: 250, ease: 'Back.easeOut' });
          }
        });
        if (v.outcome === 'habis') playSfx('bad');
        if (v.outcome === 'bought' && v.drinkId) {
          this.shownSold += v.cups;
          this.shownProfit += v.revenue - v.cost;
          this.soldSoFar[v.drinkId] = (this.soldSoFar[v.drinkId] ?? 0) + v.cups;
          const i = this.menu.findIndex((d) => d.id === v.drinkId);
          if (i >= 0) this.refreshBoardLine(this.menu[i], i);
          playSfx('cash');
          // Syiling melantun
          const coin = this.add.image(targetX + 10, Y.floor - 30, 'ui', frame(this, 'ui', 'coin')).setDepth(6);
          this.tweens.add({ targets: coin, y: Y.floor - 62, duration: stay * 0.4, yoyo: true, ease: 'Quad.easeOut', onComplete: () => coin.destroy() });
        }
        this.tweens.add({ targets: bubble, y: bubble.y - 8, alpha: 0, delay: stay * 0.5, duration: stay * 0.5, onComplete: () => bubble.destroy() });
        this.time.delayedCall(stay, () => people.forEach((p) => p.setFlipX(true).play(sheet + '_walk')));
        this.tweens.add({
          targets: people,
          x: -20,
          delay: stay,
          duration: walk,
          onComplete: () => people.forEach((p) => p.destroy()),
        });
      },
    });
  }

  private endDay(): void {
    this.done = true;
    const s = this.ctx.state;
    // Liga: mata hari ni (gred dikira sebelum hari berubah)
    const gained = dayPoints(this.result, s.tested, this.ctx.league);
    const summary = applyDayEnd(s, this.result, this.ctx.economy, Math.random, { hypeDecayMult: hypeDecayMult(s, this.ctx.upgrades) });
    // Riuh: post hari ni, viral, kesan hype/reputasi/pengunjung esok
    const R = this.ctx.texts.data.riuh;
    const riuh = riuhDayEnd(
      s,
      this.result,
      summary.day,
      this.ctx.riuh,
      Object.fromEntries(Object.entries(R.handles).map(([k, v]) => [k, v.length])),
      Object.fromEntries(Object.entries(R.posts).map(([k, v]) => [k, v.length])) as Record<PostKind, number>,
      this.ctx.economy,
    );
    const league = leagueDayEnd(s.league, gained, summary.day, weekdayOf(summary.day, this.ctx.market), s.marketSeed, this.ctx.league, {
      net: summary.money.net,
      soldBy: this.result.soldBy,
    });
    // Riuh: post rival (drink baru esok & sindiran), ikut liga semasa
    riuh.posts.push(
      ...addRivalPosts(
        s,
        summary.day,
        this.ctx.league.leagues[s.league.league].rivals,
        league.newsTomorrow,
        this.ctx.riuh,
        Object.fromEntries(Object.entries(R.posts).map(([k, v]) => [k, v.length])) as Record<PostKind, number>,
      ),
    );
    // Hari baru: buang bahan luput & buka pasar esok (SPEC P2 §5)
    this.ctx.wasteToday = [];
    this.ctx.openToday();
    this.ctx.save();
    // Tunggu customer terakhir keluar sekejap, kemudian ringkasan
    this.time.delayedCall((WALK_MS + STAY_MS) / this.speed, () => this.scene.start('Summary', { summary, league, riuh }));
  }
}
