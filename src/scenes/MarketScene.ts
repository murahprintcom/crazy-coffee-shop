import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { expiringToday, freeSpace, totalUnits, unitsOf } from '../core/inventory';
import { type BuyFail, type MarketDay, applyPlan, buy, isSupplied, marketPrice, planTotal, priceTrend, refillPlan, supplyDays, weekdayName } from '../core/market';
import { roundTo } from '../core/recipe';
import type { Ingredient, Slot } from '../data/types';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { showDialog } from '../ui/Dialog';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';
import { VIEW, setupCamera } from '../ui/view';

const W = VIEW.W;
const ROW = 42;
const PER_PAGE = 6;
const Y = { header: 20, title: 37, deal: 49, waste: 58, tabs: 64, rows: 98, pager: 351, cart: 386, toast: 424, bottomBar: 432 };
const SLOTS: Slot[] = ['base', 'flavour', 'topping'];

/** Pasar Borong (SPEC Prototype 2 §4, §8). */
export class MarketScene extends Phaser.Scene {
  private ctx!: GameContext;
  private slot: Slot = 'base';
  private page = 0;
  private cart = new Map<string, number>();
  /** Hari troli dibuat: troli kekal bila balik dari Buku pada hari sama. */
  private cartDay = 0;
  private dynamic: Phaser.GameObjects.GameObject[] = [];
  private topBar!: Phaser.GameObjects.Text;
  private tabBtns = new Map<Slot, Button>();
  private pageText!: Phaser.GameObjects.Text;
  private prevBtn!: Button;
  private nextBtn!: Button;
  private cartText!: Phaser.GameObjects.Text;
  private payBtn!: Button;
  private clearBtn!: Button;

  constructor() {
    super('Market');
  }

  private get md(): MarketDay {
    return this.ctx.state.market!;
  }

  create(): void {
    this.ctx = getContext(this);
    this.ctx.openToday();
    const wantRefill = (this.sys.settings.data as { refill?: boolean } | undefined)?.refill === true;
    this.sys.settings.data = {};
    if (this.cartDay !== this.ctx.state.day) this.cart = new Map();
    this.cartDay = this.ctx.state.day;
    this.dynamic = [];
    this.tabBtns = new Map();
    this.page = 0;
    const t = this.ctx.texts;
    setupCamera(this);

    // Bar atas & tajuk
    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.topBar = makeText(this, 4, Y.header / 2, '', { fontSize: FONT.small }).setOrigin(0, 0.5);
    this.add.image(0, Y.header, 'bg_market', 0).setOrigin(0, 0);
    new Button(this, W - 70, 0, 34, 32, t.ui('go_ranking'), () => this.scene.start('Ranking', { from: 'Market' }), { fill: PALETTE.coffee2, fontSize: FONT.big });
    new Button(this, W - 34, 0, 34, 32, t.ui('go_upgrade'), () => this.scene.start('Upgrade', { from: 'Market' }), { fill: PALETTE.coffee2, fontSize: FONT.big });
    makeText(this, 4, Y.title, t.ui('market_title'), { fontSize: FONT.big, bold: true, color: PALETTE.cream }).setOrigin(0, 0.5);
    // Event pasar hari ni (teaser semalam)
    const evText = this.md.event ? t.data.day_summary.market_today[this.md.event] : '';
    if (evText) {
      // Ditulis atas papan kapur, berkelip sikit supaya perasan
      const ev = makeText(this, 198, Y.header + 19, evText, { fontSize: FONT.small, color: PALETTE.yellowLight, bold: true }).setOrigin(0.5);
      this.tweens.add({ targets: ev, alpha: 0.55, duration: 600, yoyo: true, repeat: -1 });
    }
    const deal = this.md.deals[0];
    if (deal) {
      const ing = this.ctx.ingredientById.get(deal)!;
      this.add.image(8, Y.deal, 'ui', frame(this, 'ui', 'deal'));
      makeText(this, 15, Y.deal, t.ui('market_deal', { nama: ing.name, pct: Math.round(this.ctx.market.dailyDeal.discount * 100) }), {
        fontSize: FONT.small,
        color: PALETTE.yellow,
      }).setOrigin(0, 0.5);
    }
    if (this.ctx.wasteToday.length) {
      const list = this.ctx.wasteToday.map((w) => `${w.units} ${this.ctx.ingredientById.get(w.ingredientId)?.name}`).join(', ');
      const total = roundTo(
        this.ctx.wasteToday.reduce((a, w) => a + w.value, 0),
        2,
      );
      makeText(this, 4, Y.waste, t.ui('market_waste', { senarai: list, n: total.toFixed(2) }), {
        fontSize: FONT.small,
        color: PALETTE.redLight,
        wordWrapWidth: W - 8,
      }).setOrigin(0, 0.5);
    }

    // Tab slot
    const tabW = (W - 16) / 3;
    SLOTS.forEach((slot, i) => {
      const key = slot === 'base' ? 'slot_base' : slot === 'flavour' ? 'slot_flavour' : 'slot_topping';
      const btn = new Button(this, 4 + i * (tabW + 4), Y.tabs, tabW, 32, t.ui(key), () => {
        this.slot = slot;
        this.page = 0;
        this.render();
      }, { fill: PALETTE.brown2, fontSize: FONT.small });
      this.tabBtns.set(slot, btn);
    });

    // Pager
    this.prevBtn = new Button(this, 60, Y.pager, 40, 32, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    this.pageText = makeText(this, W / 2, Y.pager + 16, '', { fontSize: FONT.small }).setOrigin(0.5);
    this.nextBtn = new Button(this, W - 100, Y.pager, 40, 32, '▶', () => this.turn(1), { fill: PALETTE.brown1 });

    // Troli
    this.add.rectangle(4, Y.cart, W - 8, 34, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.cartText = makeText(this, 10, Y.cart + 17, '', { fontSize: FONT.small, color: PALETTE.cream, wordWrapWidth: 130 }).setOrigin(0, 0.5);
    this.clearBtn = new Button(this, W - 128, Y.cart + 1, 56, 32, t.ui('market_clear'), () => {
      this.cart.clear();
      this.render();
    }, { fill: PALETTE.brown2, fontSize: FONT.small });
    this.payBtn = new Button(this, W - 68, Y.cart + 1, 62, 32, t.ui('market_pay'), () => this.pay(), { fill: PALETTE.green, fontSize: FONT.normal });

    // Bar bawah
    this.add.rectangle(0, Y.bottomBar, W, VIEW.H - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    new Button(this, 4, Y.bottomBar + 6, 136, 36, t.ui('refill_button'), () => this.refill(), { fill: PALETTE.blue2, fontSize: FONT.small });
    new Button(this, 144, Y.bottomBar + 6, 40, 36, t.ui('go_book'), () => this.scene.start('Book', { from: 'Market' }), { fill: PALETTE.purple1, fontSize: FONT.big });
    new Button(this, 188, Y.bottomBar + 6, 78, 36, t.ui('go_lab'), () => this.scene.start('Lab'), { fill: PALETTE.coffee3, fontSize: FONT.normal });

    this.render();
    if (wantRefill) this.refill();
  }

  // ---------------------------------------------------------------- data

  private get list(): Ingredient[] {
    return this.ctx.ingredients.ingredients.filter((i) => i.slot === this.slot);
  }

  private cartUnits(): number {
    let n = 0;
    for (const v of this.cart.values()) n += v;
    return n;
  }

  private cartCost(): number {
    let c = 0;
    for (const [id, n] of this.cart) c += marketPrice(this.ctx.ingredientById.get(id)!, this.md, this.ctx.market) * n;
    return roundTo(c, 2);
  }

  /** Tambah ke troli, dihad oleh stok pasar, ruang stor & duit. */
  private addToCart(ing: Ingredient, n: number): void {
    const t = this.ctx.texts;
    const mkt = this.ctx.market;
    const inCart = this.cart.get(ing.id) ?? 0;
    const price = marketPrice(ing, this.md, mkt);
    const limits: [BuyFail, number][] = [
      ['sold_out', (this.md.stock[ing.id] ?? 0) - inCart],
      ['no_space', freeSpace(this.ctx.state.inventory, mkt) - this.cartUnits()],
      ['no_money', Math.floor((this.ctx.state.money - this.cartCost() + 1e-9) / price)],
    ];
    let add = n;
    let why: BuyFail | null = null;
    for (const [w, max] of limits) {
      if (max < add) {
        add = Math.max(0, max);
        why = w;
      }
    }
    if (add > 0) {
      this.cart.set(ing.id, inCart + add);
      // Troli melantun
      this.tweens.add({ targets: this.cartText, y: this.cartText.y - 4, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    }
    if (why) toast(this, W / 2, Y.toast, t.ui(`market_limit_${why}`, { max: mkt.storageCapacity }), PALETTE.red);
    this.render();
  }

  private pay(): void {
    const t = this.ctx.texts;
    if (this.cart.size === 0) return;
    let units = 0;
    let total = 0;
    for (const [id, n] of this.cart) {
      const r = buy(this.ctx.state, this.md, this.ctx.ingredientById.get(id)!, n, this.ctx.market);
      if (r.ok) {
        units += r.units;
        total += r.cost;
      }
    }
    this.cart.clear();
    this.ctx.save();
    if (units > 0) {
      playSfx('cash');
      this.coinBurst();
      toast(this, W / 2, Y.toast, t.ui('market_paid', { n: units, total: roundTo(total, 2).toFixed(2) }), PALETTE.lime);
    }
    this.render();
  }

  /** Syiling melantun bila bayar. */
  private coinBurst(): void {
    for (let i = 0; i < 5; i++) {
      const coin = this.add.image(W - 60 + i * 8, Y.cart, 'ui', frame(this, 'ui', 'coin')).setDepth(20);
      this.tweens.add({
        targets: coin,
        y: Y.cart - 24 - (i % 3) * 6,
        duration: 220 + i * 30,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => coin.destroy(),
      });
    }
  }

  private reasonText(why: BuyFail): string {
    return this.ctx.texts.ui(`market_limit_${why}`, { max: this.ctx.market.storageCapacity });
  }

  /** Isi semula menu: pilih bilangan cawan → semak rancangan → beli. */
  private refill(): void {
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const recipes = s.menu.map((id) => s.tested[id]?.recipe).filter((r) => r !== undefined);
    if (!recipes.length) {
      toast(this, W / 2, Y.toast, t.ui('refill_menu_empty'), PALETTE.red);
      return;
    }
    this.cart.clear();
    this.render();
    showDialog(this, t.ui('refill_choose'), [
      ...this.ctx.market.refillOptions.map((cups) => ({
        label: t.ui('refill_option', { n: cups }),
        fill: PALETTE.blue2,
        onClick: () => this.confirmRefill(cups),
      })),
      { label: t.ui('cancel'), onClick: () => {} },
    ]);
  }

  private confirmRefill(cups: number): void {
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const recipes = s.menu.map((id) => s.tested[id]?.recipe).filter((r) => r !== undefined);
    const plan = refillPlan(s, this.md, recipes, cups, this.ctx.ingredientById, this.ctx.market);
    if (!plan.length) {
      toast(this, W / 2, Y.toast, t.ui('refill_nothing', { n: cups }), PALETTE.lime);
      return;
    }
    const units = plan.reduce((a, l) => a + l.units, 0);
    const total = planTotal(plan);
    const shortList = plan
      .filter((l) => l.short)
      .map((l) => `${this.ctx.ingredientById.get(l.ingredientId)?.name} (${this.reasonText(l.short!)})`)
      .join(', ');
    if (units === 0) {
      toast(this, W / 2, Y.toast, t.ui('refill_cannot', { senarai: shortList }), PALETTE.red);
      return;
    }
    const msg = [t.ui('refill_confirm', { units, total: total.toFixed(2) }), shortList ? t.ui('refill_short', { senarai: shortList }) : '']
      .filter(Boolean)
      .join('\n\n');
    showDialog(this, msg, [
      {
        label: t.ui('refill_buy', { total: total.toFixed(2) }),
        fill: PALETTE.green,
        onClick: () => {
          const spent = applyPlan(s, this.md, plan, this.ctx.ingredientById, this.ctx.market);
          this.ctx.save();
          playSfx('cash');
          toast(this, W / 2, Y.toast, t.ui('market_paid', { n: units, total: spent.toFixed(2) }), PALETTE.lime);
          this.render();
        },
      },
      { label: t.ui('cancel'), onClick: () => {} },
    ]);
  }

  private turn(dir: number): void {
    const pages = Math.max(1, Math.ceil(this.list.length / PER_PAGE));
    this.page = (this.page + dir + pages) % pages;
    this.render();
  }

  // ---------------------------------------------------------------- paparan

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const mkt = this.ctx.market;
    const md = this.md;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };

    this.topBar.setText(
      t.ui('market_topbar', {
        hari: t.ui('day'),
        n: s.day,
        minggu: weekdayName(s.day, mkt),
        duit: s.money.toFixed(2),
        stor: totalUnits(s.inventory) + this.cartUnits(),
        max: mkt.storageCapacity,
      }),
    );
    this.tabBtns.forEach((b, slot) => b.setSelected(slot === this.slot));

    const list = this.list;
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    list.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((ing, i) => {
      const y = Y.rows + i * ROW;
      const supplied = isSupplied(ing, md.weekday, mkt);
      const stock = md.stock[ing.id] ?? 0;
      const owned = unitsOf(s.inventory, ing.id);
      const inCart = this.cart.get(ing.id) ?? 0;
      const isDeal = md.deals.includes(ing.id);
      const alpha = supplied ? 1 : 0.5;

      add(this.add.rectangle(4, y, W - 8, ROW - 2, hex(isDeal ? PALETTE.purpleDark : PALETTE.brown1)).setOrigin(0, 0));
      add(this.add.image(18, y + ROW / 2 - 1, 'ingredients', frame(this, 'ingredients', ing.id)).setAlpha(alpha));
      if (isDeal) add(this.add.image(36, y + 7, 'ui', frame(this, 'ui', 'deal')));
      add(makeText(this, isDeal ? 42 : 32, y + 3, ing.name, { fontSize: FONT.small, color: PALETTE.cream }).setAlpha(alpha));

      if (supplied) {
        const trend = priceTrend(ing, md, mkt);
        const trendColor = trend > 0 ? PALETTE.redLight : trend < 0 ? PALETTE.limeLight : PALETTE.yellow;
        let price = add(makeText(this, 32, y + 14, t.ui('market_price', { harga: marketPrice(ing, md, mkt).toFixed(2) }), { fontSize: FONT.small, color: trendColor }));
        if (trend !== 0) {
          // Anak panah harga berkelip
          const arrow = add(makeText(this, price.x + price.width + 2, y + 14, trend > 0 ? '▲' : '▼', { fontSize: FONT.small, color: trendColor }));
          this.tweens.add({ targets: arrow, alpha: 0.2, duration: 450, yoyo: true, repeat: -1 });
          price = arrow;
        }
        add(
          makeText(this, price.x + price.width + 6, y + 14, stock - inCart > 0 ? t.ui('market_stock', { n: stock - inCart }) : t.ui('market_sold_out'), {
            fontSize: FONT.small,
            color: PALETTE.beige,
          }),
        );
      } else {
        const days = supplyDays(ing, mkt)
          .map((d) => mkt.weekdays[d])
          .join(', ');
        add(makeText(this, 32, y + 14, t.ui('market_closed', { hari: days }), { fontSize: FONT.small, color: PALETTE.beige }).setAlpha(0.8));
      }

      // Stor + amaran + troli
      const exp = expiringToday(s.inventory, ing.id, s.day);
      const ownedText = add(makeText(this, 32, y + 25, t.ui('market_owned', { n: owned }), { fontSize: FONT.small, color: exp > 0 ? PALETTE.orangeLight : PALETTE.tanLight }).setAlpha(alpha));
      if (exp > 0) {
        const wx = ownedText.x + ownedText.width + 8;
        add(this.add.image(wx, y + 29, 'ui', frame(this, 'ui', 'warn')));
        add(makeText(this, wx + 6, y + 25, t.ui('market_expiring', { n: exp }), { fontSize: FONT.small, color: PALETTE.orangeLight }));
      }
      if (inCart > 0) {
        add(makeText(this, 190, y + 3, t.ui('market_in_cart', { n: inCart }), { fontSize: FONT.small, color: PALETTE.yellow }).setOrigin(1, 0));
      }

      if (supplied) {
        for (const [k, n] of [
          [0, 1],
          [1, 5],
        ] as const) {
          const b = new Button(this, 196 + k * 36, y + 4, 32, 32, `+${n}`, () => this.addToCart(ing, n), {
            fill: PALETTE.green,
            fontSize: FONT.small,
            sound: true,
          });
          b.setEnabled(stock - inCart > 0);
          this.dynamic.push(b.bg, b.label);
        }
      }
    });

    this.pageText.setText(t.ui('page', { a: this.page + 1, b: pages }));
    this.prevBtn.setEnabled(pages > 1);
    this.nextBtn.setEnabled(pages > 1);

    const units = this.cartUnits();
    this.cartText.setText(units ? t.ui('market_cart', { n: units, total: this.cartCost().toFixed(2) }) : t.ui('market_cart_empty'));
    this.payBtn.setEnabled(units > 0);
    this.clearBtn.setEnabled(units > 0);
  }
}
