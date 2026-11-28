import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import { BOOK_GRADES, type BookEntry, type StockFilter, bookEntries, bookStats, buyHint, drinkName, nextHintCost } from '../core/book';
import { canMake, unitsOf } from '../core/inventory';
import type { TopRecipe } from '../core/radar';
import type { Grade } from '../core/recipe';
import type { RecipeKey } from '../data/types';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { showDialog } from '../ui/Dialog';
import { FAMILY_COLOR, GRADE_COLOR, PALETTE, hex, mixToPalette } from '../ui/palette';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';

const W = 270;
const COLS = 7;
const ROWS = 8;
const PER_PAGE = COLS * ROWS;
const SLOT = 32;
const GAP = 4;
const Y = { header: 20, progress: 27, filter: 38, grid: 78, detail: 370, toast: 420, bottomBar: 432 };
const STOCK_NEXT: Record<StockFilter, StockFilter> = { all: 'can', can: 'cannot', cannot: 'all' };

/** Buku Resepi (SPEC §9.2): semua gred, tapisan gred & stok, grid slot, panel butiran. */
export class BookScene extends Phaser.Scene {
  private ctx!: GameContext;
  // Tapisan & halaman kekal bila buka buku semula (scene diguna semula)
  private grade: Grade | null = 'SSS';
  private stock: StockFilter = 'all';
  private page = 0;
  /** Skrin untuk butang "balik" (Lab atau Pasar). */
  private backTo = 'Lab';
  private selected: BookEntry | null = null;
  private entries: BookEntry[] = [];
  private slotBtns: Button[] = [];
  private gradeBtn!: Button;
  private stockBtn!: Button;
  private prevBtn!: Button;
  private nextBtn!: Button;
  private pageText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Rectangle;
  private detail!: Phaser.GameObjects.Text;
  private hintBtn!: Button;

  constructor() {
    super('Book');
  }

  create(data: { from?: string }): void {
    this.ctx = getContext(this);
    this.backTo = data?.from === 'Market' ? 'Market' : 'Lab';
    this.sys.settings.data = {};
    this.slotBtns = [];
    this.selected = null;
    const t = this.ctx.texts;
    setupCamera(this);

    // Tajuk + peratus koleksi Top 90
    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    makeText(this, 4, Y.header / 2, `📘 ${t.ui('book_title')}`, { fontSize: FONT.normal, bold: true }).setOrigin(0, 0.5);
    this.progressText = makeText(this, W - 4, Y.header / 2, '', { fontSize: FONT.normal, color: PALETTE.yellow }).setOrigin(1, 0.5);
    this.add.rectangle(4, Y.progress, W - 8, 6, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.progressBar = this.add.rectangle(4, Y.progress, 0, 6, hex(PALETTE.yellow)).setOrigin(0, 0);

    // Baris tapisan: [Gred ▾] [Stok] [◀ 1/2 ▶]
    this.gradeBtn = new Button(this, 4, Y.filter, 88, 32, '', () => this.chooseGrade(), { fill: PALETTE.purple1, fontSize: FONT.small });
    this.stockBtn = new Button(this, 94, Y.filter, 88, 32, '', () => {
      this.stock = STOCK_NEXT[this.stock];
      this.page = 0;
      this.selected = null;
      this.render();
    }, { fill: PALETTE.blue1, fontSize: FONT.small });
    this.prevBtn = new Button(this, 184, Y.filter, 32, 32, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    this.pageText = makeText(this, 225, Y.filter + 16, '', { fontSize: FONT.small }).setOrigin(0.5);
    this.nextBtn = new Button(this, 234, Y.filter, 32, 32, '▶', () => this.turn(1), { fill: PALETTE.brown1 });

    // Grid slot
    const left = (W - (COLS * SLOT + (COLS - 1) * GAP)) / 2;
    for (let i = 0; i < PER_PAGE; i++) {
      const x = left + (i % COLS) * (SLOT + GAP);
      const y = Y.grid + Math.floor(i / COLS) * (SLOT + GAP);
      this.slotBtns.push(new Button(this, x, y, SLOT, SLOT, '', () => this.selectSlot(i), { fontSize: FONT.big }));
    }

    // Panel butiran
    this.add.rectangle(4, Y.detail - 4, W - 8, 1, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.detail = makeText(this, 6, Y.detail, '', { fontSize: FONT.small, color: PALETTE.beige, wordWrapWidth: W - 12 });

    // Bar bawah
    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    const backLabel = this.backTo === 'Market' ? t.ui('back_to_market') : t.ui('back_to_lab');
    new Button(this, 4, Y.bottomBar + 6, 96, 36, backLabel, () => this.scene.start(this.backTo), { fill: PALETTE.brown2, fontSize: FONT.small });
    this.hintBtn = new Button(this, 104, Y.bottomBar + 6, W - 108, 36, '', () => this.doBuyHint(), { fill: PALETTE.purple1, fontSize: FONT.small });

    this.render();
  }

  private cupsOf = (r: RecipeKey): number => canMake(this.ctx.state.inventory, r);

  private turn(dir: number): void {
    const pages = Math.max(1, Math.ceil(this.entries.length / PER_PAGE));
    this.page = (this.page + dir + pages) % pages;
    this.selected = null;
    this.render();
  }

  /** Pilih gred: Semua + setiap gred (Top 90 tunjuk jumpa/jumlah, A–F tunjuk bilangan ditest). */
  private chooseGrade(): void {
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const st = bookStats(this.ctx.top90, s.discovered);
    const all = bookEntries(this.ctx.top90, s, null, 'all', this.cupsOf);
    const pick = (g: Grade | null) => {
      this.grade = g;
      this.page = 0;
      this.selected = null;
      this.render();
    };
    const label = (g: Grade): string => {
      if (g === 'SSS' || g === 'SS' || g === 'S') return t.ui('tier_tab', { tier: g, n: st.byTier[g].found, total: st.byTier[g].total });
      return t.ui('menu_filter_grade_option', { g, n: all.filter((e) => e.grade === g).length });
    };
    showDialog(this, t.ui('menu_filter_grade_title'), [
      { label: t.ui('menu_filter_grade_option', { g: t.ui('menu_filter_all'), n: all.length }), fill: PALETTE.purple1, onClick: () => pick(null) },
      // Gred A–F hanya kalau ada drink ditest dengan gred tu
      ...BOOK_GRADES.filter((g) => ['SSS', 'SS', 'S'].includes(g) || all.some((e) => e.grade === g)).map((g) => ({
        label: label(g),
        fill: PALETTE.purple1,
        onClick: () => pick(g),
      })),
    ]);
  }

  private render(): void {
    const t = this.ctx.texts;
    const s = this.ctx.state;

    const st = bookStats(this.ctx.top90, s.discovered);
    this.progressText.setText(t.ui('book_progress', { n: st.found, total: st.total, pct: st.pct }));
    this.progressBar.width = Math.round(((W - 8) * st.found) / st.total);

    this.entries = bookEntries(this.ctx.top90, s, this.grade, this.stock, this.cupsOf);
    const pages = Math.max(1, Math.ceil(this.entries.length / PER_PAGE));
    this.page = Math.min(this.page, pages - 1);
    this.gradeBtn.setText(t.ui('menu_filter_grade', { g: this.grade ?? t.ui('menu_filter_all') })).setSelected(this.grade !== null);
    this.stockBtn.setText(t.ui(`book_filter_stock_${this.stock}`)).setSelected(this.stock !== 'all');
    this.pageText.setText(t.ui('page', { a: this.page + 1, b: pages }));
    this.prevBtn.setEnabled(pages > 1);
    this.nextBtn.setEnabled(pages > 1);

    const list = this.pageEntries;
    this.slotBtns.forEach((btn, i) => {
      const e = list[i];
      if (!e) {
        btn.setVisible(false);
        return;
      }
      const color = PALETTE[GRADE_COLOR[e.grade]];
      btn.setVisible(true).setSelected(e.id === this.selected?.id);
      if (e.found && e.recipe) {
        const fill = mixToPalette([e.recipe.base, e.recipe.flavour].map((id) => PALETTE[FAMILY_COLOR[this.ctx.ingredientById.get(id)!.family] ?? 'tan']));
        // Top 90 = ★, drink biasa = huruf gred
        btn.setFill(fill).setText(e.top ? '★' : e.grade);
        btn.label.setColor(color).setStroke(PALETTE.outline, 3);
        // Takde stok langsung: malapkan sikit
        btn.bg.setAlpha(this.cupsOf(e.recipe) > 0 ? 1 : 0.55);
      } else {
        btn.setFill(PALETTE.brown1).setText('?');
        btn.label.setColor(color).setStroke(PALETTE.outline, 0);
        btn.bg.setAlpha(1);
      }
    });

    if (!this.selected) {
      const msg = this.entries.length ? t.ui('book_tap_slot') : t.ui('menu_filter_empty');
      this.detail.setText(msg).setColor(PALETTE.beige);
    }
    this.refreshHintBtn();
  }

  private get pageEntries(): BookEntry[] {
    return this.entries.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE);
  }

  private selectSlot(i: number): void {
    const e = this.pageEntries[i];
    if (!e) return;
    this.selected = e;
    this.render();
    this.refreshDetail();
  }

  /** Baris stok: setiap bahan & unit dalam stor, + berapa cawan boleh buat. */
  private stockLine(r: RecipeKey): string {
    const t = this.ctx.texts;
    const inv = this.ctx.state.inventory;
    const parts = [r.base, r.flavour, r.topping].map((id) => {
      const n = unitsOf(inv, id);
      const nama = this.ctx.ingredientById.get(id)?.name ?? id;
      return t.ui(n > 0 ? 'book_stock_item' : 'book_stock_item_none', { nama, n });
    });
    return t.ui('book_stock', { senarai: parts.join(' · '), n: this.cupsOf(r) });
  }

  private refreshDetail(): void {
    const e = this.selected;
    if (!e) return;
    const t = this.ctx.texts;

    if (e.found && e.recipe) {
      const r = e.recipe;
      const ing = (id: string) => this.ctx.ingredientById.get(id)?.name ?? id;
      const name = e.top ? drinkName(e.top, this.ctx.ingredientById, t.data.drink_name_generator) : this.ctx.drinkName(e.id);
      const recipe = t.ui('selection', { base: ing(r.base), flavour: ing(r.flavour), topping: ing(r.topping), bentuk: t.bentuk(r.bentuk) });
      const tested = this.ctx.state.tested[e.id];
      const stats = tested ? t.ui('recipe_stats', { grade: tested.gred, sedap: tested.sedap, crazy: tested.crazy }) : e.grade;
      const star = e.top ? '★ ' : '';
      this.detail.setText(`${star}${name}\n${recipe}\n${stats}\n${this.stockLine(r)}`).setColor(PALETTE.cream);
    } else if (e.top?.tier === 'SSS') {
      const idx = this.ctx.top90.filter((x) => x.tier === 'SSS').indexOf(e.top) + 1;
      const hints = this.hintsFor(e.top);
      const opened = this.ctx.state.hintsOpened[e.top.id] ?? 0;
      const lines = hints.slice(0, opened).map((h, k) => `${k + 1}. ${h}`);
      this.detail
        .setText([t.ui('unknown_legendary', { n: idx }), ...(lines.length ? lines : [t.ui('hint_none_yet')])].join('\n'))
        .setColor(PALETTE.lightYellow);
    } else {
      this.detail.setText(t.ui('unknown_signature', { tier: e.grade })).setColor(PALETTE.beige);
    }
    this.refreshHintBtn();
  }

  private hintsFor(top: TopRecipe): string[] {
    return (top.name && this.ctx.texts.data.recipe_book_hints[top.name]) || [];
  }

  private refreshHintBtn(): void {
    const t = this.ctx.texts;
    const top = this.selected?.top;
    if (!top || top.tier !== 'SSS' || this.selected?.found) {
      this.hintBtn.setVisible(false);
      return;
    }
    this.hintBtn.setVisible(true);
    const cost = nextHintCost(this.ctx.state, top, this.hintsFor(top).length, this.ctx.economy);
    if (cost === null) {
      this.hintBtn.setText(t.ui('hint_all_open')).setEnabled(false);
    } else {
      const k = (this.ctx.state.hintsOpened[top.id] ?? 0) + 1;
      this.hintBtn.setText(`📘 ${t.ui('hint_buy', { k, cost })}`).setEnabled(true);
    }
  }

  private doBuyHint(): void {
    const top = this.selected?.top;
    if (!top) return;
    const t = this.ctx.texts;
    const res = buyHint(this.ctx.state, top, this.hintsFor(top).length, this.ctx.economy);
    if (!res.ok) {
      if (res.reason === 'no_mi') toast(this, W / 2, Y.toast, t.ui('not_enough_mi'), PALETTE.red2);
      return;
    }
    this.ctx.save();
    toast(this, W / 2, Y.toast, `-${res.cost} MI`, PALETTE.teal);
    this.refreshDetail();
  }
}
