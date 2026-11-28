import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import { addToMenu, noveltyOf, removeFromMenu, sellPrice } from '../core/economy';
import { canMake, expiringToday } from '../core/inventory';
import { type TestedEntry, missingStock } from '../core/lab';
import { recipeId, recipeIngredients } from '../core/recipe';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { GRADE_COLOR, PALETTE, hex } from '../ui/palette';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';
import { showDialog } from '../ui/Dialog';

const W = 270;
const ROW = 34;
const PER_PAGE = 3;
const Y = { header: 20, menu: 24, filter: 232, tested: 268, pager: 388, toast: 420, bottomBar: 432 };
const GRADE_ORDER = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F'];
/** Tapisan stok: semua / boleh buat sekurang-kurangnya 1 cawan / tak boleh buat langsung. */
type StockFilter = 'all' | 'can' | 'cannot';
const STOCK_NEXT: Record<StockFilter, StockFilter> = { all: 'can', can: 'cannot', cannot: 'all' };

/** Menu Kedai (SPEC §9.3): pilih sehingga 6 drink yang dah ditest. */
export class MenuScene extends Phaser.Scene {
  private ctx!: GameContext;
  private page = 0;
  private dynamic: Phaser.GameObjects.GameObject[] = [];
  private header!: Phaser.GameObjects.Text;
  private testedHeader!: Phaser.GameObjects.Text;
  private gradeBtn!: Button;
  private stockBtn!: Button;
  // Tapisan kekal bila balik ke skrin Menu (scene diguna semula)
  private gradeFilter: string | null = null;
  private stockFilter: StockFilter = 'all';
  private pageText!: Phaser.GameObjects.Text;
  private prevBtn!: Button;
  private nextBtn!: Button;
  private openBtn!: Button;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.ctx = getContext(this);
    this.dynamic = [];
    const t = this.ctx.texts;
    setupCamera(this);

    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.header = makeText(this, 4, Y.header / 2, '', { fontSize: FONT.normal, bold: true }).setOrigin(0, 0.5);

    // Baris tapisan: [Ditest a/b] [Gred: Semua ▾] [Stok: Semua]
    this.add.rectangle(4, Y.filter - 3, W - 8, 1, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.testedHeader = makeText(this, 4, Y.filter + 16, '', { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
    this.gradeBtn = new Button(this, 64, Y.filter, 100, 32, '', () => this.chooseGrade(), { fill: PALETTE.purple1, fontSize: FONT.small });
    this.stockBtn = new Button(this, 166, Y.filter, 100, 32, '', () => {
      this.stockFilter = STOCK_NEXT[this.stockFilter];
      this.page = 0;
      this.render();
    }, { fill: PALETTE.blue1, fontSize: FONT.small });

    this.prevBtn = new Button(this, 60, Y.pager, 40, 32, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    this.pageText = makeText(this, W / 2, Y.pager + 16, '', { fontSize: FONT.small }).setOrigin(0.5);
    this.nextBtn = new Button(this, W - 100, Y.pager, 40, 32, '▶', () => this.turn(1), { fill: PALETTE.brown1 });
    new Button(this, W - 54, Y.pager, 50, 32, t.ui('buymenu_short'), () => this.scene.start('BuyMenu', { from: 'Menu' }), { fill: PALETTE.blue2, fontSize: FONT.small });

    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    new Button(this, 4, Y.bottomBar + 6, 80, 36, t.ui('back_to_lab'), () => this.scene.start('Lab'), {
      fill: PALETTE.brown2,
      fontSize: FONT.small,
    });
    this.openBtn = new Button(this, 88, Y.bottomBar + 6, W - 92, 36, t.ui('open_shop_big'), () => this.openShop(), {
      fill: PALETTE.green2,
      fontSize: FONT.big,
    });

    this.render();
  }

  private get testedSorted(): TestedEntry[] {
    const list = Object.values(this.ctx.state.tested);
    return list.sort((a, b) => GRADE_ORDER.indexOf(a.gred) - GRADE_ORDER.indexOf(b.gred) || b.sedap - a.sedap);
  }

  /** Senarai drink yang dah ditest selepas tapisan gred & stok. */
  private get testedFiltered(): TestedEntry[] {
    const inv = this.ctx.state.inventory;
    return this.testedSorted.filter((e) => {
      if (this.gradeFilter && e.gred !== this.gradeFilter) return false;
      const cups = canMake(inv, e.recipe);
      if (this.stockFilter === 'can' && cups === 0) return false;
      if (this.stockFilter === 'cannot' && cups > 0) return false;
      return true;
    });
  }

  /** Pilih gred: hanya gred yang ada dalam senarai (dengan bilangan). */
  private chooseGrade(): void {
    const t = this.ctx.texts;
    const all = this.testedSorted;
    const pick = (g: string | null) => {
      this.gradeFilter = g;
      this.page = 0;
      this.render();
    };
    const grades = GRADE_ORDER.filter((g) => all.some((e) => e.gred === g));
    showDialog(this, t.ui('menu_filter_grade_title'), [
      { label: t.ui('menu_filter_grade_option', { g: t.ui('menu_filter_all'), n: all.length }), fill: PALETTE.purple1, onClick: () => pick(null) },
      ...grades.map((g) => ({
        label: t.ui('menu_filter_grade_option', { g, n: all.filter((e) => e.gred === g).length }),
        fill: PALETTE.purple1,
        onClick: () => pick(g),
      })),
    ]);
  }

  private turn(dir: number): void {
    const pages = Math.max(1, Math.ceil(this.testedFiltered.length / PER_PAGE));
    this.page = (this.page + dir + pages) % pages;
    this.render();
  }

  /** Baris info drink: gred, harga, novelty, berapa cawan boleh buat (+ ⚠️ kalau bahan nak luput). */
  private drinkLine(id: string): string {
    const s = this.ctx.state;
    const e = s.tested[id];
    const r = e.recipe;
    const expiring = recipeIngredients(r).some((x) => expiringToday(s.inventory, x, s.day) > 0);
    return (
      this.ctx.texts.ui('menu_line_stock', {
        gred: e.gred,
        harga: sellPrice(e.kos, e.gred, this.ctx.economy).toFixed(2),
        nov: Math.round(noveltyOf(s, id) * 100),
        n: canMake(s.inventory, r),
      }) + (expiring ? this.ctx.texts.ui('menu_expiring') : '')
    );
  }

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const econ = this.ctx.economy;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };
    const addBtn = (b: Button) => {
      this.dynamic.push(b.bg, b.label);
      return b;
    };

    this.header.setText(t.ui('menu_title', { n: s.day, max: econ.menuMaxDrinks }));

    // Slot menu
    for (let i = 0; i < econ.menuMaxDrinks; i++) {
      const y = Y.menu + i * ROW;
      add(this.add.rectangle(4, y, W - 8, ROW - 2, hex(PALETTE.brown1)).setOrigin(0, 0));
      const id = s.menu[i];
      if (!id) {
        add(makeText(this, 10, y + 16, `${i + 1}. ${t.ui('menu_empty_slot')}`, { fontSize: FONT.small, color: PALETTE.tan }).setOrigin(0, 0.5));
        continue;
      }
      const e = s.tested[id];
      const cups = canMake(s.inventory, e.recipe);
      add(makeText(this, 10, y + 4, `${i + 1}. ${this.ctx.drinkName(id)}`, { fontSize: FONT.small, color: PALETTE.cream }));
      add(makeText(this, 22, y + 17, this.drinkLine(id), { fontSize: FONT.small, color: cups === 0 ? PALETTE.red2 : PALETTE[GRADE_COLOR[e.gred]] }));
      addBtn(
        new Button(this, W - 62, y, 56, ROW - 2, t.ui('remove_from_menu'), () => {
          removeFromMenu(s, id);
          this.ctx.save();
          this.render();
        }, { fill: PALETTE.red1, fontSize: FONT.small }),
      );
    }

    // Senarai drink yang dah ditest
    const total = this.testedSorted.length;
    const list = this.testedFiltered;
    this.testedHeader.setText(t.ui('menu_tested_count', { a: list.length, b: total }));
    this.gradeBtn.setText(t.ui('menu_filter_grade', { g: this.gradeFilter ?? t.ui('menu_filter_all') })).setSelected(this.gradeFilter !== null);
    this.stockBtn.setText(t.ui(`menu_filter_stock_${this.stockFilter}`)).setSelected(this.stockFilter !== 'all');
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    if (list.length === 0) {
      const msg = total === 0 ? t.ui('menu_tested_empty') : t.ui('menu_filter_empty');
      add(makeText(this, W / 2, Y.tested + 40, msg, { fontSize: FONT.normal, color: PALETTE.lightYellow, align: 'center', wordWrapWidth: W - 20 }).setOrigin(0.5));
    }
    list.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((e, i) => {
      const y = Y.tested + i * ROW;
      const id = recipeId(e.recipe);
      const inMenu = s.menu.includes(id);
      add(this.add.rectangle(4, y, W - 8, ROW - 2, hex(inMenu ? PALETTE.green1 : PALETTE.coffee1)).setOrigin(0, 0));
      add(makeText(this, 10, y + 4, this.ctx.drinkName(id), { fontSize: FONT.small, color: PALETTE.cream }));
      const cups = canMake(s.inventory, e.recipe);
      add(makeText(this, 10, y + 17, this.drinkLine(id), { fontSize: FONT.small, color: cups === 0 ? PALETTE.red2 : PALETTE[GRADE_COLOR[e.gred]] }));
      if (!inMenu) {
        addBtn(
          new Button(this, W - 38, y, 32, ROW - 2, t.ui('menu_add'), () => this.add_(id), { fill: PALETTE.green2, fontSize: FONT.big }),
        );
      }
    });
    this.pageText.setText(t.ui('page', { a: this.page + 1, b: pages }));
    this.prevBtn.setEnabled(pages > 1);
    this.nextBtn.setEnabled(pages > 1);
    this.openBtn.setEnabled(s.menu.length >= econ.menuMinDrinks);
  }

  private add_(id: string): void {
    const t = this.ctx.texts;
    const r = addToMenu(this.ctx.state, id, this.ctx.economy);
    if (r === 'full') toast(this, W / 2, Y.toast, t.ui('menu_full', { max: this.ctx.economy.menuMaxDrinks }), PALETTE.red2);
    if (r === 'ok') this.ctx.save();
    this.render();
  }

  private openShop(): void {
    const t = this.ctx.texts;
    if (this.ctx.state.menu.length < this.ctx.economy.menuMinDrinks) {
      toast(this, W / 2, Y.toast, t.ui('menu_need_drink', { n: this.ctx.economy.menuMinDrinks }), PALETTE.red2);
      return;
    }
    // Drink takde stok: amaran dulu (SPEC P2 §6.3)
    const s = this.ctx.state;
    const empty = s.menu.filter((id) => s.tested[id] && missingStock(s.inventory, s.tested[id].recipe).length);
    if (empty.length) {
      showDialog(this, t.ui('shop_no_stock_warn', { senarai: empty.map((id) => this.ctx.drinkName(id)).join(', ') }), [
        { label: t.ui('shop_go_market'), fill: PALETTE.blue2, onClick: () => this.scene.start('Market') },
        { label: t.ui('shop_open_anyway'), fill: PALETTE.green2, onClick: () => this.scene.start('Shop') },
        { label: t.ui('cancel'), onClick: () => {} },
      ]);
      return;
    }
    this.scene.start('Shop');
  }
}
