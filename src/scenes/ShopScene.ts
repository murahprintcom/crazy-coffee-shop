import Phaser from 'phaser';
import { type DayResult, type MenuDrink, type Visit, applyDayEnd, buildMenuDrinks, simulateDay } from '../core/daySim';
import { pick } from '../core/text';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { CUSTOMER_COLOR, PALETTE, hex } from '../ui/palette';
import { FONT, makeText } from '../ui/text';

const W = 270;
const Y = { header: 20, speed: 24, event: 40, floor: 200, comment: 236, board: 290, bottomBar: 432 };
const DOOR_X = 14;
const COUNTER_X = 190;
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
    });

    this.cameras.main.setBackgroundColor(PALETTE.uiDark);

    // Bar atas
    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.headerText = makeText(this, 4, Y.header / 2, '', { fontSize: FONT.small }).setOrigin(0, 0.5);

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
    this.add.rectangle(0, 64, W, Y.floor - 64 + 20, hex(PALETTE.coffee2)).setOrigin(0, 0); // dinding
    this.add.rectangle(0, Y.floor + 4, W, 16, hex(PALETTE.coffee3)).setOrigin(0, 0); // lantai
    this.add.rectangle(DOOR_X - 10, Y.floor - 46, 22, 50, hex(PALETTE.coffee1)).setOrigin(0, 0).setStrokeStyle(1, hex(PALETTE.outline)); // pintu
    this.add.rectangle(COUNTER_X + 20, Y.floor - 18, 60, 22, hex(PALETTE.coffee4)).setOrigin(0, 0).setStrokeStyle(1, hex(PALETTE.outline)); // kaunter
    const g = this.add.graphics(); // barista
    g.fillStyle(hex(PALETTE.peach)).fillRect(COUNTER_X + 44, Y.floor - 44, 10, 10);
    g.fillStyle(hex(PALETTE.green2)).fillRect(COUNTER_X + 42, Y.floor - 34, 14, 16);

    // Komen
    this.add.rectangle(4, Y.comment - 12, W - 8, 44, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.comment = makeText(this, 10, Y.comment - 6, '...', { fontSize: FONT.small, color: PALETTE.lightYellow, wordWrapWidth: W - 20 });

    // Papan menu
    makeText(this, 6, Y.board - 14, `📋 ${t.ui('menu')}`, { fontSize: FONT.small, color: PALETTE.beige });
    this.menu.forEach((d, i) => {
      const line = makeText(this, 10, Y.board + i * 20, '', { fontSize: FONT.small, color: PALETTE.cream, wordWrapWidth: W - 20 });
      this.boardLines.push(line);
      this.refreshBoardLine(d, i);
    });

    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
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
    const color = hex(PALETTE[CUSTOMER_COLOR[v.customerId] ?? 'tan']);
    const people: Phaser.GameObjects.Rectangle[] = [];
    for (let k = 0; k < v.groupSize; k++) {
      people.push(this.add.rectangle(DOOR_X + k * 8, Y.floor - 24, 10, 24, color).setOrigin(0, 0).setStrokeStyle(1, hex(PALETTE.outline)));
    }
    const walk = WALK_MS / this.speed;
    const stay = STAY_MS / this.speed;
    const targetX = COUNTER_X - 10 - Math.random() * 40;

    this.tweens.add({
      targets: people,
      x: (_t: unknown, _k: unknown, _v: unknown, idx: number) => targetX - idx * 9,
      duration: walk,
      onComplete: () => {
        // Sampai kaunter: bubble + komen
        const bubble = makeText(this, targetX, Y.floor - 40, t.data.day_summary.bubble[v.bubble] ?? '', { fontSize: FONT.big }).setOrigin(0.5);
        const name = this.ctx.customers.customers.find((c) => c.id === v.customerId)?.name ?? v.customerId;
        const lines = t.data.customer_comment[v.commentGroup] ?? [];
        if (lines.length) this.comment.setText(`${name}: "${pick(lines).replace('{n}', v.price.toFixed(2))}"`);

        if (v.outcome === 'bought' && v.drinkId) {
          this.shownSold += v.groupSize;
          this.shownProfit += v.revenue - v.cost;
          this.soldSoFar[v.drinkId] = (this.soldSoFar[v.drinkId] ?? 0) + v.groupSize;
          const i = this.menu.findIndex((d) => d.id === v.drinkId);
          if (i >= 0) this.refreshBoardLine(this.menu[i], i);
          // Syiling melantun
          const coin = this.add.circle(targetX, Y.floor - 30, 3, hex(PALETTE.yellow));
          this.tweens.add({ targets: coin, y: Y.floor - 60, alpha: 0, duration: stay, ease: 'Quad.easeOut', onComplete: () => coin.destroy() });
        }
        this.tweens.add({ targets: bubble, y: bubble.y - 10, alpha: 0, delay: stay * 0.5, duration: stay * 0.5, onComplete: () => bubble.destroy() });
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
    const summary = applyDayEnd(this.ctx.state, this.result, this.ctx.economy, Math.random);
    this.ctx.save();
    // Tunggu customer terakhir keluar sekejap, kemudian ringkasan
    this.time.delayedCall((WALK_MS + STAY_MS) / this.speed, () => this.scene.start('Summary', { summary }));
  }
}
