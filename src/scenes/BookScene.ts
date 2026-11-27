import Phaser from 'phaser';
import { setupCamera } from '../ui/view';
import { TIERS, bookStats, buyHint, drinkName, nextHintCost } from '../core/book';
import type { TopRecipe, TopTier } from '../core/radar';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { FAMILY_COLOR, GRADE_COLOR, PALETTE, hex, mixToPalette } from '../ui/palette';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';

const W = 270;
const COLS = 7;
const SLOT = 32;
const GAP = 4;
const Y = { header: 20, progress: 27, tabs: 38, grid: 78, detail: 370, toast: 420, bottomBar: 432 };

/** Buku Resepi (SPEC §9.2), portrait: tab ikut gred, grid slot, panel butiran. */
export class BookScene extends Phaser.Scene {
  private ctx!: GameContext;
  private tier: TopTier = 'SSS';
  private selected: TopRecipe | null = null;
  private tabBtns = new Map<TopTier, Button>();
  private slotBtns: Button[] = [];
  private progressText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Rectangle;
  private detail!: Phaser.GameObjects.Text;
  private hintBtn!: Button;

  constructor() {
    super('Book');
  }

  create(): void {
    this.ctx = getContext(this);
    this.tabBtns = new Map();
    this.slotBtns = [];
    this.selected = null;
    const t = this.ctx.texts;
    setupCamera(this);

    // Tajuk + peratus
    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    makeText(this, 4, Y.header / 2, `📘 ${t.ui('book_title')}`, { fontSize: FONT.normal, bold: true }).setOrigin(0, 0.5);
    this.progressText = makeText(this, W - 4, Y.header / 2, '', { fontSize: FONT.normal, color: PALETTE.yellow }).setOrigin(1, 0.5);
    this.add.rectangle(4, Y.progress, W - 8, 6, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.progressBar = this.add.rectangle(4, Y.progress, 0, 6, hex(PALETTE.yellow)).setOrigin(0, 0);

    // Tab gred
    const tabW = (W - 16) / 3;
    TIERS.forEach((tier, i) => {
      const btn = new Button(this, 4 + i * (tabW + 4), Y.tabs, tabW, 32, '', () => this.showTier(tier), {
        fill: PALETTE.brown2,
        fontSize: FONT.small,
      });
      this.tabBtns.set(tier, btn);
    });

    // Grid (dibina untuk jumlah terbesar, yang lebih disembunyikan)
    const maxSlots = Math.max(...TIERS.map((tr) => this.ctx.top90.filter((x) => x.tier === tr).length));
    const left = (W - (COLS * SLOT + (COLS - 1) * GAP)) / 2;
    for (let i = 0; i < maxSlots; i++) {
      const x = left + (i % COLS) * (SLOT + GAP);
      const y = Y.grid + Math.floor(i / COLS) * (SLOT + GAP);
      this.slotBtns.push(new Button(this, x, y, SLOT, SLOT, '', () => this.selectSlot(i), { fontSize: FONT.big }));
    }

    // Panel butiran
    this.add.rectangle(4, Y.detail - 4, W - 8, 1, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.detail = makeText(this, 6, Y.detail, t.ui('book_tap_slot'), {
      fontSize: FONT.small,
      color: PALETTE.beige,
      wordWrapWidth: W - 12,
    });

    // Bar bawah
    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    new Button(this, 4, Y.bottomBar + 6, 96, 36, t.ui('back_to_lab'), () => this.scene.start('Lab'), {
      fill: PALETTE.brown2,
      fontSize: FONT.small,
    });
    this.hintBtn = new Button(this, 104, Y.bottomBar + 6, W - 108, 36, '', () => this.doBuyHint(), {
      fill: PALETTE.purple1,
      fontSize: FONT.small,
    });

    this.refreshHeader();
    this.showTier(this.tier);
  }

  private get tierList(): TopRecipe[] {
    return this.ctx.top90.filter((x) => x.tier === this.tier);
  }

  private isFound(top: TopRecipe): boolean {
    return this.ctx.state.discovered.includes(top.id);
  }

  private refreshHeader(): void {
    const t = this.ctx.texts;
    const st = bookStats(this.ctx.top90, this.ctx.state.discovered);
    this.progressText.setText(t.ui('book_progress', { n: st.found, total: st.total, pct: st.pct }));
    this.progressBar.width = Math.round(((W - 8) * st.found) / st.total);
    for (const tier of TIERS) {
      const b = st.byTier[tier];
      this.tabBtns.get(tier)!.setText(t.ui('tier_tab', { tier, n: b.found, total: b.total })).setSelected(tier === this.tier);
    }
  }

  private showTier(tier: TopTier): void {
    this.tier = tier;
    this.selected = null;
    this.refreshHeader();
    const list = this.tierList;
    const tierColor = PALETTE[GRADE_COLOR[tier]];
    this.slotBtns.forEach((btn, i) => {
      const top = list[i];
      if (!top) {
        btn.setVisible(false);
        return;
      }
      btn.setVisible(true).setSelected(false);
      if (this.isFound(top)) {
        const colors = [top.base, top.flavour].map((id) => PALETTE[FAMILY_COLOR[this.ctx.ingredientById.get(id)!.family] ?? 'tan']);
        btn.setFill(mixToPalette(colors)).setText('★');
        btn.label.setColor(tierColor);
      } else {
        btn.setFill(PALETTE.brown1).setText('?');
        btn.label.setColor(tierColor);
      }
    });
    this.detail.setText(this.ctx.texts.ui('book_tap_slot'));
    this.refreshHintBtn();
  }

  private selectSlot(i: number): void {
    const top = this.tierList[i];
    if (!top) return;
    this.selected = top;
    this.slotBtns.forEach((b, j) => b.setSelected(j === i));
    this.refreshDetail();
  }

  private refreshDetail(): void {
    const top = this.selected;
    if (!top) return;
    const t = this.ctx.texts;
    const idx = this.tierList.indexOf(top) + 1;

    if (this.isFound(top)) {
      const name = drinkName(top, this.ctx.ingredientById, t.data.drink_name_generator);
      const ing = (id: string) => this.ctx.ingredientById.get(id)?.name ?? id;
      const recipe = t.ui('selection', { base: ing(top.base), flavour: ing(top.flavour), topping: ing(top.topping), bentuk: t.bentuk(top.bentuk) });
      const tested = this.ctx.state.tested[top.id];
      const stats = tested ? t.ui('recipe_stats', { grade: tested.gred, sedap: tested.sedap, crazy: tested.crazy }) : top.tier;
      this.detail.setText(`★ ${name}\n${recipe}\n${stats}`).setColor(PALETTE.cream);
    } else if (top.tier === 'SSS') {
      const hints = this.hintsFor(top);
      const opened = this.ctx.state.hintsOpened[top.id] ?? 0;
      const lines = hints.slice(0, opened).map((h, k) => `${k + 1}. ${h}`);
      this.detail
        .setText([t.ui('unknown_legendary', { n: idx }), ...(lines.length ? lines : [t.ui('hint_none_yet')])].join('\n'))
        .setColor(PALETTE.lightYellow);
    } else {
      this.detail.setText(t.ui('unknown_signature', { tier: top.tier })).setColor(PALETTE.beige);
    }
    this.refreshHintBtn();
  }

  private hintsFor(top: TopRecipe): string[] {
    return (top.name && this.ctx.texts.data.recipe_book_hints[top.name]) || [];
  }

  private refreshHintBtn(): void {
    const t = this.ctx.texts;
    const top = this.selected;
    if (!top || top.tier !== 'SSS' || this.isFound(top)) {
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
    const top = this.selected;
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
