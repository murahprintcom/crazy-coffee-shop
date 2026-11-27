import Phaser from 'phaser';
import { type LabOutcome, labTestCost, runLabTest } from '../core/lab';
import type { Bentuk, Ingredient, RecipeKey } from '../data/types';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { FAMILY_COLOR, GRADE_COLOR, PALETTE, hex, mixToPalette } from '../ui/palette';
import { ICON, SlotPicker } from '../ui/SlotPicker';
import { FONT, makeText } from '../ui/text';

// Masa animasi UI (ms)
const ANIM = { bar: 600, toast: 1400, shake: 200, flash: 300 };
const RIGHT_X = 258;
const BAR_W = 110;

/** Lab Rasa (SPEC §9.1) — versi placeholder M2: kotak warna, tiada sprite. */
export class LabScene extends Phaser.Scene {
  private ctx!: GameContext;
  private pick: { base: Ingredient | null; flavour: Ingredient | null; topping: Ingredient | null; bentuk: Bentuk | null } = {
    base: null,
    flavour: null,
    topping: null,
    bentuk: null,
  };

  private topBar!: Phaser.GameObjects.Text;
  private selectionText!: Phaser.GameObjects.Text;
  private testBtn!: Button;
  private bookBtn!: Button;
  private bentukBtns = new Map<Bentuk, Button>();
  private cup!: Phaser.GameObjects.Graphics;
  private sedapBar!: Phaser.GameObjects.Rectangle;
  private crazyBar!: Phaser.GameObjects.Rectangle;
  private sedapNum!: Phaser.GameObjects.Text;
  private crazyNum!: Phaser.GameObjects.Text;
  private gradeText!: Phaser.GameObjects.Text;
  private radarBoxes: Phaser.GameObjects.Rectangle[] = [];
  private radarTarget!: Phaser.GameObjects.Rectangle;
  private radarMsg!: Phaser.GameObjects.Text;
  private reaction!: Phaser.GameObjects.Text;
  private busy = false;

  constructor() {
    super('Lab');
  }

  create(): void {
    this.ctx = getContext(this);
    const t = this.ctx.texts;
    this.cameras.main.setBackgroundColor(PALETTE.uiDark);

    // ---- Bar atas
    this.add.rectangle(0, 0, 480, 18, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.topBar = makeText(this, 6, 9, '', { fontSize: FONT.normal }).setOrigin(0, 0.5);

    // ---- Panel kiri: pilih bahan
    const ings = this.ctx.ingredients.ingredients;
    const bySlot = (s: string) => ings.filter((i) => i.slot === s);
    const rows: [keyof typeof this.pick, string][] = [
      ['base', 'slot_base'],
      ['flavour', 'slot_flavour'],
      ['topping', 'slot_topping'],
    ];
    rows.forEach(([slot, labelKey], i) => {
      new SlotPicker(this, 4, 22 + i * (ICON + 4), t.ui(labelKey).toUpperCase(), bySlot(slot), 4, (ing) => {
        (this.pick as Record<string, unknown>)[slot] = ing;
        this.refreshSelection();
      });
    });

    const bentukY = 22 + 3 * (ICON + 4);
    makeText(this, 4, bentukY + ICON / 2, t.ui('slot_bentuk').toUpperCase(), { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
    this.ctx.ingredients.bentuk.forEach((b, i) => {
      const btn = new Button(this, 44 + i * 50, bentukY, 48, ICON, t.bentuk(b), () => {
        this.pick.bentuk = b;
        this.bentukBtns.forEach((other, key) => other.setSelected(key === b));
        this.refreshSelection();
      }, { fill: PALETTE.blue1, fontSize: FONT.small });
      this.bentukBtns.set(b, btn);
    });

    this.selectionText = makeText(this, 4, 168, '', { fontSize: FONT.small, color: PALETTE.beige, wordWrapWidth: 244 });
    this.testBtn = new Button(this, 60, 194, 130, ICON, t.ui('test'), () => this.doTest(), {
      fill: PALETTE.red2,
      fontSize: FONT.big,
    });

    // ---- Panel kanan: hasil
    this.add.rectangle(RIGHT_X - 4, 20, 1, 210, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.drawBarista(440, 30);
    this.cup = this.add.graphics();
    this.drawCup();

    const barRow = (y: number, label: string, color: string) => {
      makeText(this, RIGHT_X + 4, y, label, { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
      this.add.rectangle(RIGHT_X + 42, y, BAR_W, 8, hex(PALETTE.brown1)).setOrigin(0, 0.5);
      const bar = this.add.rectangle(RIGHT_X + 42, y, 0, 8, hex(color)).setOrigin(0, 0.5);
      const num = makeText(this, RIGHT_X + 46 + BAR_W, y, '-', { fontSize: FONT.normal }).setOrigin(0, 0.5);
      return [bar, num] as const;
    };
    [this.sedapBar, this.sedapNum] = barRow(112, t.ui('sedap'), PALETTE.orange);
    [this.crazyBar, this.crazyNum] = barRow(126, t.ui('crazy'), PALETTE.purple2);

    makeText(this, 450, 104, t.ui('grade'), { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0.5);
    this.gradeText = makeText(this, 450, 122, '-', { fontSize: FONT.huge, bold: true }).setOrigin(0.5);

    // Radar
    makeText(this, RIGHT_X + 4, 146, t.ui('radar_label'), { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
    for (let i = 0; i < 3; i++) {
      const box = this.add.rectangle(RIGHT_X + 42 + i * 14, 146, 11, 11, hex(PALETTE.cream)).setStrokeStyle(1, hex(PALETTE.outline));
      this.radarBoxes.push(box);
    }
    this.radarTarget = this.add.rectangle(RIGHT_X + 92, 146, 11, 11, hex(PALETTE.brown1)).setStrokeStyle(1, hex(PALETTE.outline));
    this.radarMsg = makeText(this, RIGHT_X + 104, 146, '', { fontSize: FONT.small, wordWrapWidth: 112 }).setOrigin(0, 0.5);
    this.setRadarIdle();

    this.reaction = makeText(this, RIGHT_X + 4, 162, t.ui('lab_hint'), {
      fontSize: FONT.normal,
      color: PALETTE.lightYellow,
      wordWrapWidth: 212,
    });

    // ---- Bar bawah
    this.add.rectangle(0, 232, 480, 38, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.bookBtn = new Button(this, 4, 235, 150, ICON, '', () => this.toast(t.ui('coming_soon')), { fill: PALETTE.blue2 });
    new Button(this, 165, 235, 150, ICON, t.ui('add_to_menu'), () => this.toast(t.ui('coming_soon')), { fill: PALETTE.green1 });
    new Button(this, 326, 235, 150, ICON, `${t.ui('open_shop')} ▶`, () => this.toast(t.ui('coming_soon')), { fill: PALETTE.coffee3 });

    this.refreshTopBar();
    this.refreshSelection();
  }

  // ---------------------------------------------------------------- state -> UI

  private get recipe(): RecipeKey | null {
    const { base, flavour, topping, bentuk } = this.pick;
    if (!base || !flavour || !topping || !bentuk) return null;
    return { base: base.id, flavour: flavour.id, topping: topping.id, bentuk };
  }

  private refreshTopBar(): void {
    const t = this.ctx.texts;
    const s = this.ctx.state;
    this.topBar.setText(
      `${t.ui('day')} ${s.day}   ${t.ui('currency')} ${s.money.toFixed(2)}   🔥${t.ui('hype')} ${Math.round(s.hype)}   ` +
        `⭐${t.ui('reputation_short')} ${Math.round(s.reputation)}   📘${t.ui('mata_ilmu_short')} ${s.mataIlmu}`,
    );
    this.bookBtn.setText(`📘 ${t.ui('book_button', { n: s.discovered.length, total: this.ctx.top90.length })}`);
  }

  private refreshSelection(): void {
    const t = this.ctx.texts;
    const r = this.recipe;
    const { base, flavour, topping, bentuk } = this.pick;
    const dash = '?';
    const sel = t.ui('selection', {
      base: base?.name ?? dash,
      flavour: flavour?.name ?? dash,
      topping: topping?.name ?? dash,
      bentuk: bentuk ? t.bentuk(bentuk) : dash,
    });
    this.selectionText.setText(`${t.ui('selection_label')} ${sel}`);

    if (r) {
      const cost = labTestCost(this.ctx.scorer.cost(r), this.ctx.economy);
      this.testBtn.setText(t.ui('test_button', { n: cost.toFixed(2) })).setEnabled(!this.busy);
    } else {
      this.testBtn.setText(t.ui('test')).setEnabled(false);
    }
    this.drawCup();
  }

  // ---------------------------------------------------------------- test

  private doTest(): void {
    const r = this.recipe;
    const t = this.ctx.texts;
    if (!r || this.busy) {
      if (!r) this.toast(t.ui('pick_prompt'));
      return;
    }
    const out = runLabTest(this.ctx.state, this.ctx.scorer, this.ctx.top90, r, this.ctx.economy);
    if (!out.ok) {
      this.toast(t.ui('not_enough_money'), PALETTE.red2);
      return;
    }
    this.busy = true;
    this.testBtn.setEnabled(false);
    this.refreshTopBar();
    this.showResult(out);
  }

  private showResult(out: LabOutcome): void {
    const t = this.ctx.texts;
    const { result } = out;

    // Bar naik dengan easing, nombor bergulung
    this.sedapBar.width = 0;
    this.crazyBar.width = 0;
    this.gradeText.setText('');
    this.reaction.setText('...');
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ANIM.bar,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        this.sedapBar.width = Math.round((BAR_W * result.sedap * k) / 100);
        this.crazyBar.width = Math.round((BAR_W * result.crazy * k) / 100);
        this.sedapNum.setText(String(Math.round(result.sedap * k)));
        this.crazyNum.setText(String(Math.round(result.crazy * k)));
      },
      onComplete: () => {
        this.gradeText.setText(result.gred).setColor(PALETTE[GRADE_COLOR[result.gred]]);
        this.reaction.setText(`"${t.baristaReaction(result.gred)}"`);
        this.showRadar(out);
        if (result.gred === 'F' || result.gred === 'SSS') this.cameras.main.shake(ANIM.shake, 0.01);
        if (out.discovery) this.showDiscovery(out);

        this.toast(t.ui('mi_gained', { n: out.miGained }), PALETTE.teal);
        out.newAchievements.forEach((a, i) =>
          this.time.delayedCall((i + 1) * 500, () => this.toast(t.ui('achievement_unlocked', { nama: t.achievement(a).name }), PALETTE.yellow)),
        );
        this.refreshTopBar();
        this.busy = false;
        this.refreshSelection();
      },
    });
  }

  private setRadarIdle(): void {
    this.radarBoxes.forEach((b) => b.setFillStyle(hex(PALETTE.cream)));
    this.radarTarget.setFillStyle(hex(PALETTE.brown1));
    this.radarMsg.setText('');
  }

  private showRadar(out: LabOutcome): void {
    const t = this.ctx.texts;
    const rad = out.radar;
    if (!rad.target) {
      this.setRadarIdle();
      this.radarMsg.setText(t.ui('radar_all_found'));
      return;
    }
    const on = [rad.slots.base, rad.slots.flavour, rad.slots.topping];
    this.radarBoxes.forEach((b, i) => b.setFillStyle(hex(on[i] ? PALETTE.green3 : PALETTE.cream)));
    this.radarTarget.setFillStyle(hex(PALETTE[GRADE_COLOR[rad.target.tier]]));
    this.radarMsg.setText(t.radar(rad.message));

    // Bentuk salah: butang bentuk berkelip
    if (rad.message === '3_bentuk_salah') {
      this.bentukBtns.forEach((btn) => this.tweens.add({ targets: btn.bg, alpha: 0.3, duration: 150, yoyo: true, repeat: 3 }));
    }
  }

  private showDiscovery(out: LabOutcome): void {
    const t = this.ctx.texts;
    const top = out.discovery!;
    this.cameras.main.flash(ANIM.flash, 255, 255, 255);
    const color = PALETTE[GRADE_COLOR[top.tier]];
    const title = top.name ?? t.ui('discovery_tier', { tier: top.tier });
    const banner = this.add.rectangle(240, 120, 300, 60, hex(PALETTE.uiDark)).setStrokeStyle(2, hex(color)).setDepth(10);
    const a = makeText(this, 240, 108, t.ui('discovery'), { fontSize: FONT.huge, color, bold: true }).setOrigin(0.5).setDepth(11);
    const b = makeText(this, 240, 134, title, { fontSize: FONT.big, color: PALETTE.cream }).setOrigin(0.5).setDepth(11);
    const parts = [banner, a, b];
    parts.forEach((p) => p.setScale(0.2));
    this.tweens.add({ targets: parts, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.time.delayedCall(2200, () =>
      this.tweens.add({ targets: parts, alpha: 0, duration: 300, onComplete: () => parts.forEach((p) => p.destroy()) }),
    );
  }

  // ---------------------------------------------------------------- lukisan placeholder

  private drawBarista(x: number, y: number): void {
    const g = this.add.graphics();
    g.fillStyle(hex(PALETTE.peach)).fillRect(x - 6, y, 12, 12); // kepala
    g.fillStyle(hex(PALETTE.coffee1)).fillRect(x - 7, y - 2, 14, 4); // rambut
    g.fillStyle(hex(PALETTE.cream)).fillRect(x - 8, y + 12, 16, 22); // baju
    g.fillStyle(hex(PALETTE.green2)).fillRect(x - 6, y + 16, 12, 18); // apron
    g.fillStyle(hex(PALETTE.coffee3)).fillRect(RIGHT_X, y + 34, 220, 6); // meja
  }

  private drawCup(): void {
    const g = this.cup;
    g.clear();
    const { base, flavour, topping, bentuk } = this.pick;
    const cx = 320;
    const bottom = 98;
    const colorOf = (i: Ingredient | null): string | null => (i ? PALETTE[FAMILY_COLOR[i.family] ?? 'tan'] : null);
    const liquidSrc = [colorOf(base), colorOf(flavour)].filter((c): c is string => c !== null);
    const liquid = liquidSrc.length ? mixToPalette(liquidSrc) : PALETTE.brown1;
    const tall = bentuk !== 'hot';
    const w = tall ? 22 : 26;
    const h = tall ? 34 : 24;
    const x = cx - w / 2;
    const y = bottom - h;

    g.lineStyle(1, hex(PALETTE.outline));
    g.fillStyle(hex(PALETTE.lightTeal), bentuk === 'hot' ? 0 : 0.35).fillRect(x, y, w, h);
    g.fillStyle(hex(liquid)).fillRect(x + 1, y + 4, w - 2, h - 5);
    if (bentuk === 'hot') {
      g.fillStyle(hex(PALETTE.cream)).fillRect(x, y, w, h).fillStyle(hex(liquid)).fillRect(x + 2, y + 2, w - 4, 4);
      g.strokeRect(x + w, y + 6, 5, 10); // pemegang mug
      g.fillStyle(hex(PALETTE.beige));
      for (let i = 0; i < 3; i++) g.fillRect(x + 5 + i * 7, y - 8 - (i % 2) * 3, 2, 5); // wap
    } else if (bentuk === 'iced') {
      g.fillStyle(hex(PALETTE.white), 0.8);
      g.fillRect(x + 3, y + 8, 6, 6).fillRect(x + 12, y + 14, 6, 6).fillRect(x + 5, y + 22, 6, 6);
    } else if (bentuk === 'blended') {
      g.fillStyle(hex(PALETTE.cream)).fillRect(x + 2, y - 6, w - 4, 6).fillRect(x + 6, y - 9, w - 12, 3);
    } else if (bentuk === 'sparkling') {
      g.fillStyle(hex(PALETTE.white), 0.9);
      for (let i = 0; i < 5; i++) g.fillRect(x + 3 + ((i * 7) % (w - 6)), y + 8 + i * 5, 2, 2);
    }
    const topColor = colorOf(topping);
    if (topColor) g.fillStyle(hex(topColor)).fillRect(x + 1, y + 2, w - 2, 4);
    g.strokeRect(x, y, w, h);
  }

  // ---------------------------------------------------------------- toast

  private toast(msg: string, color: string = PALETTE.cream): void {
    const txt = makeText(this, 240, 214, msg, { fontSize: FONT.normal, color, align: 'center' }).setOrigin(0.5).setDepth(20);
    const bg = this.add
      .rectangle(240, 214, txt.width + 10, txt.height + 4, hex(PALETTE.uiDark))
      .setStrokeStyle(1, hex(color))
      .setDepth(19);
    this.tweens.add({
      targets: [txt, bg],
      y: 200,
      alpha: 0,
      delay: ANIM.toast * 0.6,
      duration: ANIM.toast * 0.4,
      onComplete: () => {
        txt.destroy();
        bg.destroy();
      },
    });
  }
}
