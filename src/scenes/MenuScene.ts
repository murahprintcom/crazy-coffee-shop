import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import { addToMenu, noveltyOf, removeFromMenu, sellPrice } from '../core/economy';
import { canMake, expiringToday } from '../core/inventory';
import { type TestedEntry, missingStock } from '../core/lab';
import { recipeId } from '../core/recipe';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { GRADE_COLOR, PALETTE, hex } from '../ui/palette';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';
import { showDialog } from '../ui/Dialog';

const W = 270;
const ROW = 34;
const PER_PAGE = 4;
const Y = { header: 20, menu: 24, testedHeader: 236, tested: 250, pager: 388, toast: 420, bottomBar: 432 };
const GRADE_ORDER = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F'];

/** Menu Kedai (SPEC §9.3): pilih sehingga 6 drink yang dah ditest. */
export class MenuScene extends Phaser.Scene {
  private ctx!: GameContext;
  private page = 0;
  private dynamic: Phaser.GameObjects.GameObject[] = [];
  private header!: Phaser.GameObjects.Text;
  private testedHeader!: Phaser.GameObjects.Text;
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

    this.add.rectangle(4, Y.testedHeader - 6, W - 8, 1, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.testedHeader = makeText(this, 4, Y.testedHeader, '', { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);

    this.prevBtn = new Button(this, 60, Y.pager, 40, 32, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    this.pageText = makeText(this, W / 2, Y.pager + 16, '', { fontSize: FONT.small }).setOrigin(0.5);
    this.nextBtn = new Button(this, W - 100, Y.pager, 40, 32, '▶', () => this.turn(1), { fill: PALETTE.brown1 });
    new Button(this, W - 54, Y.pager, 50, 32, t.ui('menu_refill'), () => this.scene.start('Market', { refill: true }), { fill: PALETTE.blue2, fontSize: FONT.small });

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

  private turn(dir: number): void {
    const pages = Math.max(1, Math.ceil(this.testedSorted.length / PER_PAGE));
    this.page = (this.page + dir + pages) % pages;
    this.render();
  }

  private drinkLine(id: string): string {
    const s = this.ctx.state;
    const e = s.tested[id];
    const price = sellPrice(e.kos, e.gred, this.ctx.economy);
    return this.ctx.texts.ui('menu_line', { gred: e.gred, harga: price.toFixed(2), nov: Math.round(noveltyOf(s, id) * 100) });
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
      const r = e.recipe;
      const cups = canMake(s.inventory, r);
      const expiring = [r.base, r.flavour, r.topping].some((x) => expiringToday(s.inventory, x, s.day) > 0);
      const line =
        t.ui('menu_line_stock', { gred: e.gred, harga: sellPrice(e.kos, e.gred, econ).toFixed(2), nov: Math.round(noveltyOf(s, id) * 100), n: cups }) +
        (expiring ? t.ui('menu_expiring') : '');
      add(makeText(this, 10, y + 4, `${i + 1}. ${this.ctx.drinkName(id)}`, { fontSize: FONT.small, color: PALETTE.cream }));
      add(makeText(this, 22, y + 17, line, { fontSize: FONT.small, color: cups === 0 ? PALETTE.red2 : PALETTE[GRADE_COLOR[e.gred]] }));
      addBtn(
        new Button(this, W - 62, y, 56, ROW - 2, t.ui('remove_from_menu'), () => {
          removeFromMenu(s, id);
          this.ctx.save();
          this.render();
        }, { fill: PALETTE.red1, fontSize: FONT.small }),
      );
    }

    // Senarai drink yang dah ditest
    const list = this.testedSorted;
    this.testedHeader.setText(t.ui('menu_tested_header', { n: list.length }));
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    if (list.length === 0) {
      add(makeText(this, W / 2, Y.tested + 40, t.ui('menu_tested_empty'), { fontSize: FONT.normal, color: PALETTE.lightYellow, align: 'center', wordWrapWidth: W - 20 }).setOrigin(0.5));
    }
    list.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((e, i) => {
      const y = Y.tested + i * ROW;
      const id = recipeId(e.recipe);
      const inMenu = s.menu.includes(id);
      add(this.add.rectangle(4, y, W - 8, ROW - 2, hex(inMenu ? PALETTE.green1 : PALETTE.coffee1)).setOrigin(0, 0));
      add(makeText(this, 10, y + 4, this.ctx.drinkName(id), { fontSize: FONT.small, color: PALETTE.cream }));
      add(makeText(this, 10, y + 17, this.drinkLine(id), { fontSize: FONT.small, color: PALETTE[GRADE_COLOR[e.gred]] }));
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
