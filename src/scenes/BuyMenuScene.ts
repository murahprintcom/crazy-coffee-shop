import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { canMake, totalUnits } from '../core/inventory';
import type { TestedEntry } from '../core/lab';
import { type MarketDay, addRecipeToCart, cartCost, cartUnits, payCart, recipeCartLimit, supplyDays, weekdayName } from '../core/market';
import { type Grade, recipeId, recipeIngredients } from '../core/recipe';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { showDialog } from '../ui/Dialog';
import { GRADE_COLOR, PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';
import { VIEW, setupCamera } from '../ui/view';

const W = VIEW.W;
const ROW = 50;
const PER_PAGE = 5;
const Y = { header: 20, title: 32, hint: 46, filter: 56, rows: 92, pager: 346, cart: 382, toast: 424, bottomBar: 432 };
const GRADE_ORDER: Grade[] = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F'];
type Source = 'all' | 'menu';

/** "Beli bahan ikut menu": senarai resepi yang dah dibuka; +1/+5 masukkan bahan untuk N cawan ke troli. */
export class BuyMenuScene extends Phaser.Scene {
  private ctx!: GameContext;
  private backTo = 'Market';
  // Tapisan kekal bila buka semula (scene diguna semula)
  private grade: Grade | null = null;
  private source: Source = 'all';
  private page = 0;
  private dynamic: Phaser.GameObjects.GameObject[] = [];
  private topBar!: Phaser.GameObjects.Text;
  private gradeBtn!: Button;
  private srcBtn!: Button;
  private prevBtn!: Button;
  private nextBtn!: Button;
  private pageText!: Phaser.GameObjects.Text;
  private cartText!: Phaser.GameObjects.Text;
  private payBtn!: Button;
  private clearBtn!: Button;

  constructor() {
    super('BuyMenu');
  }

  private get md(): MarketDay {
    return this.ctx.state.market!;
  }

  create(data: { from?: string }): void {
    this.ctx = getContext(this);
    this.backTo = data?.from ?? 'Market';
    this.sys.settings.data = {};
    this.ctx.openToday();
    if (this.ctx.cartDay !== this.ctx.state.day) this.ctx.cart.clear();
    this.ctx.cartDay = this.ctx.state.day;
    this.dynamic = [];
    const t = this.ctx.texts;
    setupCamera(this);

    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.topBar = makeText(this, 4, Y.header / 2, '', { fontSize: FONT.small }).setOrigin(0, 0.5);
    makeText(this, W / 2, Y.title, t.ui('buymenu_title'), { fontSize: FONT.normal, bold: true, color: PALETTE.yellow }).setOrigin(0.5);
    makeText(this, W / 2, Y.hint, t.ui('buymenu_hint'), { fontSize: FONT.small, color: PALETTE.tan }).setOrigin(0.5);

    // Tapisan: gred & sumber (semua resepi / menu kedai)
    this.gradeBtn = new Button(this, 4, Y.filter, 130, 30, '', () => this.chooseGrade(), { fill: PALETTE.purple1, fontSize: FONT.small });
    this.srcBtn = new Button(this, 136, Y.filter, 130, 30, '', () => {
      this.source = this.source === 'all' ? 'menu' : 'all';
      this.page = 0;
      this.render();
    }, { fill: PALETTE.blue1, fontSize: FONT.small });

    this.prevBtn = new Button(this, 60, Y.pager, 40, 30, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    this.pageText = makeText(this, W / 2, Y.pager + 15, '', { fontSize: FONT.small }).setOrigin(0.5);
    this.nextBtn = new Button(this, W - 100, Y.pager, 40, 30, '▶', () => this.turn(1), { fill: PALETTE.brown1 });

    // Troli (sama dengan Pasar)
    this.add.rectangle(4, Y.cart, W - 8, 34, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.cartText = makeText(this, 10, Y.cart + 17, '', { fontSize: FONT.small, color: PALETTE.cream, wordWrapWidth: 130 }).setOrigin(0, 0.5);
    this.clearBtn = new Button(this, W - 128, Y.cart + 1, 56, 32, t.ui('market_clear'), () => {
      this.ctx.cart.clear();
      this.render();
    }, { fill: PALETTE.brown2, fontSize: FONT.small });
    this.payBtn = new Button(this, W - 68, Y.cart + 1, 62, 32, t.ui('market_pay'), () => this.pay(), { fill: PALETTE.green, fontSize: FONT.normal });

    this.add.rectangle(0, Y.bottomBar, W, VIEW.H - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    const backLabel = this.backTo === 'Menu' ? t.ui('back') : t.ui('buymenu_back');
    new Button(this, 4, Y.bottomBar + 6, W - 8, 36, backLabel, () => this.scene.start(this.backTo), { fill: PALETTE.brown2, fontSize: FONT.small });
    this.render();
  }

  /** Semua resepi yang dah ditest (dibuka), ikut tapisan, gred tinggi dulu. */
  private get list(): TestedEntry[] {
    const s = this.ctx.state;
    return Object.values(s.tested)
      .filter((e) => !this.grade || e.gred === this.grade)
      .filter((e) => this.source === 'all' || s.menu.includes(recipeId(e.recipe)))
      .sort((a, b) => GRADE_ORDER.indexOf(a.gred) - GRADE_ORDER.indexOf(b.gred) || b.sedap - a.sedap);
  }

  private turn(dir: number): void {
    const pages = Math.max(1, Math.ceil(this.list.length / PER_PAGE));
    this.page = (this.page + dir + pages) % pages;
    this.render();
  }

  private chooseGrade(): void {
    const t = this.ctx.texts;
    const all = Object.values(this.ctx.state.tested);
    const pick = (g: Grade | null) => {
      this.grade = g;
      this.page = 0;
      this.render();
    };
    showDialog(this, t.ui('menu_filter_grade_title'), [
      { label: t.ui('menu_filter_grade_option', { g: t.ui('menu_filter_all'), n: all.length }), fill: PALETTE.purple1, onClick: () => pick(null) },
      ...GRADE_ORDER.filter((g) => all.some((e) => e.gred === g)).map((g) => ({
        label: t.ui('menu_filter_grade_option', { g, n: all.filter((e) => e.gred === g).length }),
        fill: PALETTE.purple1,
        onClick: () => pick(g),
      })),
    ]);
  }

  private addCups(e: TestedEntry, cups: number): void {
    const t = this.ctx.texts;
    const lim = recipeCartLimit(this.ctx.state, this.md, this.ctx.market, this.ctx.cart, e.recipe, this.ctx.ingredientById);
    const n = Math.min(cups, lim.cups);
    if (n > 0) {
      addRecipeToCart(this.ctx.cart, e.recipe, n);
      playSfx('click');
      toast(this, W / 2, Y.toast, t.ui('buymenu_added', { n, nama: this.ctx.drinkName(recipeId(e.recipe)) }), PALETTE.lime);
      this.tweens.add({ targets: this.cartText, y: this.cartText.y - 4, duration: 90, yoyo: true });
    }
    if (n < cups && lim.why) toast(this, W / 2, Y.toast - 6, t.ui(`market_limit_${lim.why}`, { max: this.ctx.market.storageCapacity }), PALETTE.red);
    this.render();
  }

  private pay(): void {
    const t = this.ctx.texts;
    if (!this.ctx.cart.size) return;
    const { units, total } = payCart(this.ctx.state, this.md, this.ctx.market, this.ctx.cart, this.ctx.ingredientById);
    this.ctx.save();
    if (units > 0) {
      playSfx('cash');
      toast(this, W / 2, Y.toast, t.ui('market_paid', { n: units, total: total.toFixed(2) }), PALETTE.lime);
    }
    this.render();
  }

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const mkt = this.ctx.market;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };

    this.topBar.setText(
      t.ui('market_topbar', { hari: t.ui('day'), n: s.day, minggu: weekdayName(s.day, mkt), duit: s.money.toFixed(2), stor: totalUnits(s.inventory) + cartUnits(this.ctx.cart), max: mkt.storageCapacity }),
    );
    this.gradeBtn.setText(t.ui('menu_filter_grade', { g: this.grade ?? t.ui('menu_filter_all') })).setSelected(this.grade !== null);
    this.srcBtn.setText(t.ui(this.source === 'all' ? 'buymenu_src_all' : 'buymenu_src_menu')).setSelected(this.source === 'menu');

    const list = this.list;
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.pageText.setText(t.ui('page', { a: this.page + 1, b: pages }));
    this.prevBtn.setEnabled(pages > 1);
    this.nextBtn.setEnabled(pages > 1);
    if (!list.length) {
      const msg = Object.keys(s.tested).length ? t.ui('menu_filter_empty') : t.ui('buymenu_empty');
      keep(makeText(this, W / 2, Y.rows + 60, msg, { fontSize: FONT.normal, color: PALETTE.lightYellow, align: 'center', wordWrapWidth: W - 20 }).setOrigin(0.5));
    }

    list.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((e, i) => {
      const y = Y.rows + i * ROW;
      const r = e.recipe;
      const lim = recipeCartLimit(s, this.md, mkt, this.ctx.cart, r, this.ctx.ingredientById);
      const ok = lim.cups > 0;
      const inMenu = s.menu.includes(recipeId(r));
      const alpha = ok ? 1 : 0.45;
      keep(this.add.rectangle(4, y, W - 8, ROW - 3, hex(inMenu ? PALETTE.green1 : PALETTE.brown1)).setOrigin(0, 0).setAlpha(ok ? 1 : 0.7));
      // Baris 1: gred + nama
      keep(makeText(this, 8, y + 3, e.gred, { fontSize: FONT.small, bold: true, color: PALETTE[GRADE_COLOR[e.gred]] }).setAlpha(alpha));
      keep(makeText(this, 30, y + 3, this.ctx.drinkName(recipeId(r)), { fontSize: FONT.small, color: PALETTE.cream, wordWrapWidth: 150 }).setAlpha(alpha));
      // Baris 2: ikon bahan
      recipeIngredients(r).forEach((id, k) => {
        const img = keep(this.add.image(16 + k * 14, y + 22, 'ingredients', frame(this, 'ingredients', id)).setScale(0.5));
        img.setAlpha(lim.blocked.includes(id) ? 0.25 : alpha);
      });
      // Baris 3: harga & stor, atau sebab tak boleh beli
      let info: string;
      let infoColor: string = PALETTE.beige;
      if (ok) {
        info = `${t.ui('buymenu_price', { n: lim.pricePerCup.toFixed(2) })} · ${t.ui('buymenu_stock', { n: canMake(s.inventory, r) })}`;
      } else {
        const names = (ids: string[]) => ids.map((id) => this.ctx.ingredientById.get(id)?.name ?? id).join(', ');
        const closed = lim.blocked.filter((id) => !supplyDays(this.ctx.ingredientById.get(id)!, mkt).includes(this.md.weekday));
        const sold = lim.blocked.filter((id) => !closed.includes(id));
        info = closed.length
          ? t.ui('buymenu_closed', { senarai: names(closed) })
          : sold.length
            ? t.ui('buymenu_soldout', { senarai: names(sold) })
            : t.ui(lim.why === 'no_space' ? 'buymenu_no_space' : 'buymenu_no_money');
        infoColor = PALETTE.redLight;
      }
      keep(makeText(this, 8, y + 33, info, { fontSize: FONT.small, color: infoColor, wordWrapWidth: 180 }));
      // +1 / +5
      for (const [k, n] of [
        [0, 1],
        [1, 5],
      ] as const) {
        const b = new Button(this, 196 + k * 36, y + 8, 32, 32, `+${n}`, () => this.addCups(e, n), { fill: PALETTE.green, fontSize: FONT.small, sound: false });
        b.setEnabled(ok);
        this.dynamic.push(b.bg, b.label);
      }
    });

    const units = cartUnits(this.ctx.cart);
    this.cartText.setText(units ? t.ui('market_cart', { n: units, total: cartCost(this.ctx.cart, this.md, this.ctx.ingredientById, mkt).toFixed(2) }) : t.ui('market_cart_empty'));
    this.payBtn.setEnabled(units > 0);
    this.clearBtn.setEnabled(units > 0);
  }
}
