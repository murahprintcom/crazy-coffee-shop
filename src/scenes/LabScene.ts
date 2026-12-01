import Phaser from 'phaser';
import { VIEW, setupCamera } from '../ui/view';
import { addToMenu } from '../core/economy';
import { bestGradeOf, unitsOf } from '../core/inventory';
import { type LabOutcome, labTestCost, missingStock, runLabTest, testsLeft } from '../core/lab';
import { type Grade, normRecipe, recipeId } from '../core/recipe';
import { isSoundOn, playSfx, setSoundOn } from '../audio/sfx';
import type { Bentuk, Ingredient, RecipeKey } from '../data/types';
import { type GameContext, type LabPick, getContext } from '../game';
import { Button } from '../ui/Button';
import { showDialog } from '../ui/Dialog';
import { FAMILY_COLOR, GRADE_COLOR, PALETTE, hex, mixToPalette } from '../ui/palette';
import { ICON, SlotPicker } from '../ui/SlotPicker';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { TOPBAR_TEXT, stickerBottomBar, stickerTopBar } from '../ui/sticker';
import { toast } from '../ui/toast';

// Masa animasi UI (ms)
const ANIM = { bar: 600, shake: 200, flash: 300, stir: 1300, drink: 450, pause: 750, dramaIn: 300, dramaText: 420, celebrate: 2600 };
/** Zoom kamera masa babak dramatik (× zoom asal). */
const DRAMA_ZOOM = 1.4;
/** Kelajuan bila pemain tekan skrin untuk cepatkan babak. */
const SKIP_SPEED = 4;
/** Warna belon & reben (palette sahaja). */
const PARTY = ['red', 'yellow', 'lime', 'teal', 'pink', 'purple', 'orange', 'blue'] as const;
const CUP_X = 120;
const BARISTA_X = 220;

/** Reaksi barista ikut gred (ART-DIRECTION §4). */
const MOOD: Record<Grade, string> = { SSS: 'sss', SS: 'good', S: 'good', A: 'good', B: 'ok', C: 'confused', D: 'confused', F: 'sick' };
const W = 270;
const BAR_W = 150;
// Kedudukan menegak (portrait 270x480), atas ke bawah
const Y = {
  topBar: 20,
  table: 74,
  sedap: 96,
  crazy: 112,
  radar: 132,
  reaction: 148,
  divider: 192,
  firstRow: 198,
  selection: 344,
  test: 370,
  toast: 418,
  bottomBar: 432,
};

/** Lab Rasa (SPEC §9.1) — versi placeholder M2: kotak warna, tiada sprite. */
export class LabScene extends Phaser.Scene {
  private ctx!: GameContext;
  private get pick(): LabPick {
    return this.ctx.labPick;
  }

  private topBar!: Phaser.GameObjects.Text;
  private selectionText!: Phaser.GameObjects.Text;
  private testBtn!: Button;
  private bookBtn!: Button;
  private riuhBadge!: Phaser.GameObjects.Text;
  private bentukBtns = new Map<Bentuk, Button>();
  private pickers: SlotPicker[] = [];
  private saveWarned = false;
  private cupLiquid!: Phaser.GameObjects.Image;
  private cupTopping!: Phaser.GameObjects.Image;
  private cupFront!: Phaser.GameObjects.Image;
  private sparkle!: Phaser.GameObjects.Sprite;
  private barista!: Phaser.GameObjects.Sprite;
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
  /** Objek babak dramatik (dibuang bila keputusan keluar). */
  private drama: Phaser.GameObjects.GameObject[] = [];
  private dramaTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('Lab');
  }

  create(): void {
    this.ctx = getContext(this);
    const t = this.ctx.texts;
    // Scene Phaser diguna semula bila dibuka balik: kosongkan senarai lama
    this.bentukBtns = new Map();
    this.pickers = [];
    this.radarBoxes = [];
    this.busy = false;
    this.drama = [];
    this.dramaTimer = null;
    this.time.timeScale = 1;
    this.tweens.timeScale = 1;
    setupCamera(this);
    this.add.image(0, Y.topBar, 'bg_lab', 0).setOrigin(0, 0);

    // ---- Bar atas
    stickerTopBar(this, Y.topBar);
    this.topBar = makeText(this, 4, Y.topBar / 2, '', { fontSize: FONT.small, color: TOPBAR_TEXT }).setOrigin(0, 0.5);
    new Button(this, W - 34, 0, 34, 32, '⚙', () => this.openSettings(), { fill: PALETTE.coffee2, fontSize: FONT.big });
    new Button(this, W - 70, 0, 34, 32, t.ui('go_market'), () => this.scene.start('Market'), { fill: PALETTE.coffee2, fontSize: FONT.big });
    new Button(this, W - 106, 0, 34, 32, t.ui('go_ranking'), () => this.scene.start('Ranking', { from: 'Lab' }), { fill: PALETTE.coffee2, fontSize: FONT.big });
    // App Riuh: butang terapung di bawah bar atas + bulatan merah bilangan post baru
    new Button(this, 4, Y.topBar + 4, 32, 32, t.data.riuh.go, () => this.scene.start('Riuh', { from: 'Lab' }), { fill: PALETTE.purple1, fontSize: FONT.big });
    this.riuhBadge = makeText(this, 34, Y.topBar + 4, '', { fontSize: FONT.small, bold: true, color: PALETTE.white })
      .setOrigin(0.5)
      .setBackgroundColor(PALETTE.red)
      .setPadding(2, 0, 2, 0)
      .setDepth(3);

    // ---- Panel kiri: pilih bahan
    const ings = this.ctx.ingredients.ingredients;
    const bySlot = (s: string) => ings.filter((i) => i.slot === s);
    const byId = this.ctx.ingredientById;
    const maxFlavour = this.ctx.ingredients.scoring.flavourCount.max;
    const rowY = (i: number) => Y.firstRow + i * (ICON + 4);
    // Base: pilih 1
    const basePicker = new SlotPicker(this, 4, rowY(0), t.ui('slot_base').toUpperCase(), bySlot('base'), 4, (ids) => {
      this.pick.base = ids[0] ? byId.get(ids[0])! : null;
      this.refreshSelection();
    });
    basePicker.select(this.pick.base ? [this.pick.base.id] : []);
    // Flavour: pilih 1–3 (tekan sekali lagi untuk buang)
    const flavourPicker = new SlotPicker(
      this,
      4,
      rowY(1),
      t.ui('slot_flavour').toUpperCase(),
      bySlot('flavour'),
      4,
      (ids) => {
        this.pick.flavours = ids.map((id) => byId.get(id)!);
        this.refreshSelection();
      },
      { max: maxFlavour, onFull: () => this.toast(t.ui('flavour_max', { n: maxFlavour }), PALETTE.yellow) },
    );
    flavourPicker.select(this.pick.flavours.map((f) => f.id));
    // Topping: pilih 0–1 (petak "Tiada" = tanpa topping)
    const toppingPicker = new SlotPicker(
      this,
      4,
      rowY(2),
      t.ui('slot_topping').toUpperCase(),
      bySlot('topping'),
      4,
      (ids) => {
        this.pick.topping = ids[0] ? byId.get(ids[0])! : null;
        this.refreshSelection();
      },
      { noneLabel: t.ui('no_topping_short') },
    );
    toppingPicker.select(this.pick.topping ? [this.pick.topping.id] : []);
    for (const p of [basePicker, flavourPicker, toppingPicker]) {
      p.countOf = (id) => unitsOf(this.ctx.state.inventory, id);
      p.gradeOf = (id) => {
        const f = this.ctx.forage;
        const best = bestGradeOf(this.ctx.state.inventory, id, f.grades, f.marketGrade);
        return best && best.grade !== f.marketGrade ? best.grade : null;
      };
      this.pickers.push(p);
    }

    const bentukY = Y.firstRow + 3 * (ICON + 4);
    makeText(this, 4, bentukY + ICON / 2, t.ui('slot_bentuk').toUpperCase(), { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
    this.ctx.ingredients.bentuk.forEach((b, i) => {
      const btn = new Button(this, 44 + i * 50, bentukY, 48, ICON, t.bentuk(b), () => {
        this.pick.bentuk = b;
        this.bentukBtns.forEach((other, key) => other.setSelected(key === b));
        this.refreshSelection();
      }, { fill: PALETTE.blue1, fontSize: FONT.small });
      this.bentukBtns.set(b, btn.setSelected(this.pick.bentuk === b));
    });

    this.selectionText = makeText(this, 4, Y.selection, '', { fontSize: FONT.small, color: PALETTE.beige, wordWrapWidth: W - 8 });
    this.testBtn = new Button(this, (W - 160) / 2, Y.test, 160, 36, t.ui('test'), () => this.doTest(), {
      fill: PALETTE.red2,
      fontSize: FONT.big,
    });

    // ---- Bahagian atas: barista, cawan & hasil
    this.add.rectangle(4, Y.divider, W - 8, 1, hex(PALETTE.brown1)).setOrigin(0, 0);
    this.barista = this.add.sprite(BARISTA_X, Y.table + 2, 'barista', frame(this, 'barista', 'idle')).setOrigin(0.5, 1);
    // Meja dilukis semula di depan kaki barista
    this.add.rectangle(0, Y.table, W, 6, hex(PALETTE.coffee3)).setOrigin(0, 0);
    this.add.rectangle(0, Y.table, W, 1, hex(PALETTE.coffee4)).setOrigin(0, 0);
    this.cupLiquid = this.add.image(CUP_X, Y.table + 1, 'cups', 0).setOrigin(0.5, 1);
    this.cupTopping = this.add.image(CUP_X, Y.table + 1, 'cups', 0).setOrigin(0.5, 1);
    this.cupFront = this.add.image(CUP_X, Y.table + 1, 'cups', 0).setOrigin(0.5, 1);
    this.sparkle = this.add.sprite(CUP_X, Y.table + 1, 'cups', frame(this, 'cups', 'sparkle_0')).setOrigin(0.5, 1).setVisible(false);
    this.drawCup();

    const barRow = (y: number, label: string, color: string) => {
      makeText(this, 6, y, label, { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
      this.add.rectangle(46, y, BAR_W, 8, hex(PALETTE.outline)).setOrigin(0, 0.5);
      const bar = this.add.rectangle(46, y, 0, 8, hex(color)).setOrigin(0, 0.5);
      const num = makeText(this, 50 + BAR_W, y, '-', { fontSize: FONT.normal }).setOrigin(0, 0.5);
      return [bar, num] as const;
    };
    [this.sedapBar, this.sedapNum] = barRow(Y.sedap, t.ui('sedap'), PALETTE.orange);
    [this.crazyBar, this.crazyNum] = barRow(Y.crazy, t.ui('crazy'), PALETTE.purple2);

    makeText(this, 245, Y.sedap - 8, t.ui('grade'), { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0.5);
    this.gradeText = makeText(this, 245, Y.crazy, '-', { fontSize: FONT.huge, bold: true }).setOrigin(0.5);

    // Radar
    makeText(this, 6, Y.radar, t.ui('radar_label'), { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);
    // Satu kotak setiap bahan resepi sasaran (2–5), + kotak warna gred sasaran
    for (let i = 0; i < 5; i++) {
      const box = this.add.rectangle(48 + i * 11, Y.radar, 9, 9, hex(PALETTE.cream)).setStrokeStyle(1, hex(PALETTE.outline));
      this.radarBoxes.push(box);
    }
    this.radarTarget = this.add.rectangle(108, Y.radar, 9, 9, hex(PALETTE.outline)).setStrokeStyle(1, hex(PALETTE.outline));
    this.radarMsg = makeText(this, 117, Y.radar, '', { fontSize: FONT.small, wordWrapWidth: W - 120 }).setOrigin(0, 0.5);
    this.setRadarIdle();

    this.reaction = makeText(this, 6, Y.reaction, t.ui('lab_hint'), {
      fontSize: FONT.normal,
      color: PALETTE.lightYellow,
      wordWrapWidth: W - 12,
    });

    // ---- Bar bawah
    stickerBottomBar(this, Y.bottomBar);
    const bw = (W - 16) / 3;
    const by = Y.bottomBar + 6;
    const opts = { fontSize: FONT.small };
    this.bookBtn = new Button(this, 4, by, bw, 36, '', () => this.scene.start('Book'), { ...opts, fill: PALETTE.blue2 });
    new Button(this, 8 + bw, by, bw, 36, t.ui('add_to_menu'), () => this.addCurrentToMenu(), { ...opts, fill: PALETTE.green1 });
    new Button(this, 12 + bw * 2, by, bw, 36, `${t.ui('open_shop')} ▶`, () => this.scene.start('Menu'), { ...opts, fill: PALETTE.coffee3 });

    this.refreshTopBar();
    this.refreshSelection();

    const msg = (this.sys.settings.data as { toast?: string } | undefined)?.toast;
    if (msg) this.toast(msg, PALETTE.yellow);
    // Phaser simpan data lama kalau scene dibuka tanpa data baru: kosongkan
    this.sys.settings.data = {};
  }

  // ---------------------------------------------------------------- state -> UI

  private get recipe(): RecipeKey | null {
    const { base, flavours, topping, bentuk } = this.pick;
    if (!base || flavours.length === 0 || !bentuk) return null;
    return normRecipe({ base: base.id, flavours: flavours.map((f) => f.id), topping: topping?.id ?? null, bentuk });
  }

  private refreshTopBar(): void {
    const t = this.ctx.texts;
    const s = this.ctx.state;
    this.topBar.setText(
      `${t.ui('day')} ${s.day} ${t.ui('currency')}${s.money.toFixed(2)} 🔥${Math.round(s.hype)} ` +
        `⭐${Math.round(s.reputation)} 📘${s.mataIlmu}`,
    );
    this.bookBtn.setText(`📘 ${t.ui('book_button', { n: s.discovered.length, total: this.ctx.top90.length })}`);
    const unread = s.riuh.unread;
    this.riuhBadge.setText(String(unread)).setVisible(unread > 0);
  }

  private refreshSelection(): void {
    const t = this.ctx.texts;
    const r = this.recipe;
    const { base, flavours, topping, bentuk } = this.pick;
    const dash = '?';
    const parts = [base?.name ?? dash, ...(flavours.length ? flavours.map((f) => f.name) : [dash]), topping?.name ?? t.ui('no_topping')];
    const sel = t.ui('recipe_text', { bahan: parts.join(' + '), bentuk: bentuk ? t.bentuk(bentuk) : dash });
    this.selectionText.setText(`${t.ui('selection_label')} ${sel}`);

    const left = testsLeft(this.ctx.state, this.ctx.economy);
    if (left <= 0) {
      this.testBtn.setText(t.ui('tests_left_none')).setEnabled(false);
    } else if (r && missingStock(this.ctx.state.inventory, r).length) {
      this.testBtn.setText(t.ui('test_no_stock', { senarai: this.missingNames(r) })).setEnabled(!this.busy);
    } else if (r) {
      const cost = labTestCost(this.ctx.scorer.cost(r), this.ctx.economy);
      this.testBtn.setText(t.ui('test_button', { n: cost.toFixed(2), left, max: this.ctx.economy.labTestsPerDay })).setEnabled(!this.busy);
    } else {
      this.testBtn.setText(t.ui('test')).setEnabled(false);
    }
    this.pickers.forEach((p) => p.refresh());
    this.drawCup();
  }

  private missingNames(r: RecipeKey): string {
    return missingStock(this.ctx.state.inventory, r)
      .map((id) => this.ctx.ingredientById.get(id)?.name ?? id)
      .join(', ');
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
      if (out.reason === 'no_tests_left') this.toast(t.ui('no_tests_left', { max: this.ctx.economy.labTestsPerDay }), PALETTE.red2);
      else if (out.reason === 'no_stock') this.toast(t.ui('no_stock_toast', { senarai: this.missingNames(r) }), PALETTE.red2);
      else this.toast(t.ui('not_enough_money'), PALETTE.red2);
      this.refreshSelection();
      return;
    }
    // Auto-save selepas setiap test (SPEC §11)
    if (!this.ctx.save() && !this.saveWarned) {
      this.saveWarned = true;
      this.toast(t.ui('save_failed'), PALETTE.red2);
    }
    this.busy = true;
    this.testBtn.setEnabled(false);
    this.refreshTopBar();
    this.pickers.forEach((p) => p.refresh());
    this.showResult(out);
  }

  private showResult(out: LabOutcome): void {
    const { result } = out;

    // Barista kacau -> minum -> jeda -> reaksi (SPEC §10)
    this.sedapBar.width = 0;
    this.crazyBar.width = 0;
    this.sedapNum.setText('-');
    this.crazyNum.setText('-');
    this.gradeText.setText('');
    this.reaction.setText('...');
    this.sparkle.setVisible(false).stop();
    this.setRadarIdle();
    this.startDrama();
    this.barista.play('barista_stir');
    playSfx(this.pick.bentuk === 'blended' ? 'blender' : 'pour');
    playSfx('drumroll');
    this.time.delayedCall(ANIM.stir, () => {
      this.barista.stop().setFrame(frame(this, 'barista', 'drink'));
      playSfx('drink');
    });
    this.time.delayedCall(ANIM.stir + ANIM.drink + ANIM.pause, () => {
      this.endDrama();
      this.barista.setFrame(frame(this, 'barista', 'react_' + MOOD[result.gred]));
      this.showBars(out);
    });
  }

  // ---------------------------------------------------------------- babak dramatik

  /** Lampu malap, kamera zoom ke cawan & barista, cawan bergegar, teks debar. Tekan skrin = cepat. */
  private startDrama(): void {
    const t = this.ctx.texts;
    const cam = this.cameras.main;
    const focusX = (CUP_X + BARISTA_X) / 2;
    const focusY = Y.table - 14;
    const shade = this.add.rectangle(0, 0, W, 480, hex(PALETTE.uiDark), 0).setOrigin(0, 0).setDepth(8).setInteractive();
    this.tweens.add({ targets: shade, fillAlpha: 0.7, duration: ANIM.dramaIn });
    // Barista & cawan di atas bayang (macam lampu sorot)
    [this.barista, this.cupLiquid, this.cupTopping, this.cupFront, this.sparkle].forEach((o) => o.setDepth(9));
    const spot = this.add.ellipse(focusX, focusY + 4, 150, 24, hex(PALETTE.yellowLight), 0.12).setDepth(8.5);
    // Jangan tunjuk kawasan kosong di atas dunia: pusat sekurang-kurangnya separuh tinggi pandangan
    cam.pan(focusX, Math.max(focusY + 20, VIEW.H / 2 / DRAMA_ZOOM), ANIM.dramaIn, 'Sine.easeInOut');
    cam.zoomTo(VIEW.ZOOM * DRAMA_ZOOM, ANIM.dramaIn, 'Sine.easeInOut');

    // Teks debar bertukar-tukar
    const lines = t.data.lab_drama;
    const text = makeText(this, focusX, focusY + 34, lines[0], { fontSize: FONT.big, bold: true, color: PALETTE.yellowLight })
      .setOrigin(0.5)
      .setDepth(10);
    let k = 0;
    this.dramaTimer = this.time.addEvent({
      delay: ANIM.dramaText,
      loop: true,
      callback: () => {
        k = (k + 1) % lines.length;
        text.setText(lines[k]).setScale(1.25);
        this.tweens.add({ targets: text, scale: 1, duration: 160 });
      },
    });
    const hint = makeText(this, focusX, focusY + 54, t.data.lab_skip_hint, { fontSize: FONT.small, color: PALETTE.tan }).setOrigin(0.5).setDepth(10);
    // Cawan bergegar
    this.tweens.add({ targets: [this.cupLiquid, this.cupTopping, this.cupFront], x: CUP_X + 1, duration: 50, yoyo: true, repeat: -1 });
    // Tekan skrin untuk cepatkan
    shade.once('pointerdown', () => {
      this.time.timeScale = SKIP_SPEED;
      this.tweens.timeScale = SKIP_SPEED;
      hint.setVisible(false);
    });
    this.drama = [shade, spot, text, hint];
  }

  /** Keluar dari babak dramatik: kilat, dentuman, kamera balik. */
  private endDrama(): void {
    const cam = this.cameras.main;
    this.dramaTimer?.remove();
    this.dramaTimer = null;
    this.time.timeScale = 1;
    this.tweens.timeScale = 1;
    this.tweens.killTweensOf([this.cupLiquid, this.cupTopping, this.cupFront]);
    [this.cupLiquid, this.cupTopping, this.cupFront].forEach((o) => o.setX(CUP_X));
    this.drama.forEach((o) => o.destroy());
    this.drama = [];
    [this.barista, this.cupLiquid, this.cupTopping, this.cupFront, this.sparkle].forEach((o) => o.setDepth(0));
    cam.pan(W / 2, 240, 250, 'Sine.easeOut');
    cam.zoomTo(VIEW.ZOOM, 250, 'Sine.easeOut');
    cam.flash(ANIM.flash, 255, 255, 255);
    playSfx('crash');
  }

  // ---------------------------------------------------------------- animasi keputusan

  /** Cop gred besar di tengah skrin. */
  private gradeStamp(gred: Grade): void {
    const color = PALETTE[GRADE_COLOR[gred]];
    const stamp = makeText(this, W / 2, 120, gred, { fontSize: FONT.huge, bold: true, color }).setOrigin(0.5).setDepth(14).setScale(5).setAlpha(0);
    stamp.setStroke(PALETTE.outline, 4);
    this.tweens.add({ targets: stamp, scale: 2.4, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: stamp, alpha: 0, y: 100, delay: 1300, duration: 400, onComplete: () => stamp.destroy() });
  }

  /** Babak selepas keputusan ikut gred: parti (tinggi), biasa (sederhana), hujan (rendah). */
  private celebrate(gred: Grade): void {
    const tier = this.ctx.economy.revealTier[gred] ?? 'mid';
    const lines = this.ctx.texts.data.lab_reveal[tier];
    const msg = lines[Math.floor(Math.random() * lines.length)];
    const faceKey = tier === 'high' ? 'face_happy' : tier === 'mid' ? 'face_meh' : 'face_sad';
    const msgColor = tier === 'high' ? PALETTE.yellow : tier === 'mid' ? PALETTE.cream : PALETTE.blueLight;
    const tmp: Phaser.GameObjects.GameObject[] = [];
    const later = (ms: number) => this.time.delayedCall(ms, () => tmp.forEach((o) => o.destroy()));

    // Muka besar + ayat
    const face = this.add.image(W / 2, 170, 'fx', frame(this, 'fx', faceKey)).setDepth(13).setScale(0);
    const text = makeText(this, W / 2, 206, msg, { fontSize: FONT.big, bold: true, color: msgColor }).setOrigin(0.5).setDepth(13).setAlpha(0);
    text.setStroke(PALETTE.outline, 3);
    tmp.push(face, text);
    this.tweens.add({ targets: face, scale: 3, duration: 380, delay: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: text, alpha: 1, duration: 250, delay: 400 });
    this.tweens.add({ targets: [face, text], alpha: 0, delay: ANIM.celebrate - 500, duration: 450 });

    if (tier === 'high') {
      playSfx('fanfare');
      // Muka melompat-lompat, barista lompat
      this.tweens.add({ targets: face, y: 160, duration: 220, yoyo: true, repeat: 4, delay: 650 });
      this.tweens.add({ targets: this.barista, y: this.barista.y - 6, duration: 160, yoyo: true, repeat: 3 });
      // Belon naik dari bawah
      for (let i = 0; i < 12; i++) {
        const b = this.add
          .image(10 + Math.random() * (W - 20), 500 + Math.random() * 60, 'fx', frame(this, 'fx', 'balloon'))
          .setDepth(12)
          .setScale(1.5 + Math.random())
          .setTint(hex(PALETTE[PARTY[i % PARTY.length]]));
        tmp.push(b);
        this.tweens.add({ targets: b, y: -40, duration: 1800 + Math.random() * 900, delay: i * 70, ease: 'Sine.easeOut' });
        this.tweens.add({ targets: b, x: b.x + (Math.random() < 0.5 ? -14 : 14), duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      // Reben jatuh dari atas
      for (let i = 0; i < 16; i++) {
        const r = this.add
          .image(Math.random() * W, -20 - Math.random() * 80, 'fx', frame(this, 'fx', 'ribbon'))
          .setDepth(12)
          .setTint(hex(PALETTE[PARTY[(i + 3) % PARTY.length]]));
        tmp.push(r);
        this.tweens.add({ targets: r, y: 300 + Math.random() * 180, angle: (Math.random() - 0.5) * 540, duration: 1600 + Math.random() * 900, ease: 'Quad.easeIn' });
      }
      later(ANIM.celebrate + 800);
    } else if (tier === 'mid') {
      playSfx('meh');
      // Beberapa bintang kecil keliling cawan
      for (let i = 0; i < 4; i++) {
        const s = this.add.image(CUP_X + (i - 1.5) * 16, Y.table - 30, 'fx', frame(this, 'fx', 'star')).setDepth(12).setScale(0);
        tmp.push(s);
        this.tweens.add({ targets: s, scale: 0.8, y: s.y - 12, duration: 300, delay: 200 + i * 120, yoyo: true, hold: 300 });
      }
      later(ANIM.celebrate);
    } else {
      playSfx('sad');
      if (gred === 'F') this.cameras.main.shake(ANIM.shake * 2, 0.012);
      // Langit kelabu + awan hujan atas barista
      const grey = this.add.rectangle(0, 0, W, 480, hex(PALETTE.greyDark), 0).setOrigin(0, 0).setDepth(11);
      this.tweens.add({ targets: grey, fillAlpha: 0.45, duration: 300, yoyo: true, hold: ANIM.celebrate - 700 });
      const cloud = this.add.image(BARISTA_X, -20, 'fx', frame(this, 'fx', 'cloud')).setDepth(12).setScale(2.5);
      tmp.push(grey, cloud);
      this.tweens.add({ targets: cloud, y: Y.table - 62, duration: 400, ease: 'Back.easeOut' });
      // Titis hujan jatuh berulang
      const rain = this.time.addEvent({
        delay: 70,
        repeat: Math.floor((ANIM.celebrate - 600) / 70),
        callback: () => {
          const d = this.add.image(BARISTA_X - 18 + Math.random() * 36, Y.table - 52, 'fx', frame(this, 'fx', 'drop')).setDepth(12);
          this.tweens.add({ targets: d, y: Y.table + 2, duration: 380, onComplete: () => d.destroy() });
        },
      });
      this.time.delayedCall(ANIM.celebrate, () => rain.remove());
      later(ANIM.celebrate + 200);
    }
  }

  private showBars(out: LabOutcome): void {
    const t = this.ctx.texts;
    const { result } = out;
    this.gradeStamp(result.gred);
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
        if (result.gred === 'SSS') this.sparkle.setVisible(true).play('cup_sparkle');
        if (out.discovery) this.showDiscovery(out);
        else this.celebrate(result.gred);

        this.toast(t.ui('mi_gained', { n: out.miGained }), PALETTE.teal);
        out.newAchievements.forEach((a, i) =>
          this.time.delayedCall((i + 1) * 500, () => this.toast(t.ui('achievement_unlocked', { nama: t.achievement(a).name }), PALETTE.yellow)),
        );
        this.refreshTopBar();
        this.busy = false;
        this.refreshSelection();
        if (testsLeft(this.ctx.state, this.ctx.economy) === 0) {
          this.time.delayedCall(1200, () => this.toast(t.ui('no_tests_left', { max: this.ctx.economy.labTestsPerDay }), PALETTE.yellow));
        }
      },
    });
  }

  private setRadarIdle(): void {
    this.radarBoxes.forEach((b, i) => b.setVisible(i < 3).setFillStyle(hex(PALETTE.cream)));
    this.radarTarget.setFillStyle(hex(PALETTE.outline));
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
    // Kotak hijau = bahan betul, krim = belum; kotak lebih disembunyikan
    this.radarBoxes.forEach((b, i) => b.setVisible(i < rad.total).setFillStyle(hex(i < rad.padan ? PALETTE.green3 : PALETTE.cream)));
    this.radarTarget.setFillStyle(hex(PALETTE[GRADE_COLOR[rad.target.tier]]));
    this.radarMsg.setText(`${t.radar(rad.message)} ${t.ui('radar_count', { n: rad.padan, total: rad.total })}`);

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
    const banner = this.add.rectangle(W / 2, 140, W - 20, 60, hex(PALETTE.uiDark)).setStrokeStyle(2, hex(color)).setDepth(10);
    const a = makeText(this, W / 2, 128, t.ui('discovery'), { fontSize: FONT.huge, color, bold: true }).setOrigin(0.5).setDepth(11);
    const b = makeText(this, W / 2, 154, title, { fontSize: FONT.big, color: PALETTE.cream }).setOrigin(0.5).setDepth(11);
    const parts = [banner, a, b];
    parts.forEach((p) => p.setScale(0.2));
    this.tweens.add({ targets: parts, scale: 1, duration: 300, ease: 'Back.easeOut' });
    playSfx('discovery');
    this.confetti();
    // Kad terbang masuk ke butang Buku
    this.time.delayedCall(1800, () => {
      this.tweens.add({ targets: [a, b], alpha: 0, duration: 200 });
      this.tweens.add({
        targets: banner,
        x: this.bookBtn.bg.x + this.bookBtn.bg.width / 2,
        y: this.bookBtn.bg.y + this.bookBtn.bg.height / 2,
        scaleX: 0.12,
        scaleY: 0.4,
        duration: 500,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          parts.forEach((p) => p.destroy());
          this.tweens.add({ targets: this.bookBtn.bg, scaleY: 1.15, duration: 90, yoyo: true, repeat: 1 });
        },
      });
    });
  }

  /** Confetti piksel jatuh dari atas. */
  private confetti(): void {
    const colors = [PALETTE.red, PALETTE.yellow, PALETTE.lime, PALETTE.teal, PALETTE.pink, PALETTE.purple, PALETTE.orange, PALETTE.blue];
    for (let i = 0; i < 48; i++) {
      const c = colors[i % colors.length];
      const bit = this.add.rectangle(Math.random() * W, -10 - Math.random() * 60, 3, 3, hex(c)).setDepth(12);
      this.tweens.add({
        targets: bit,
        y: 200 + Math.random() * 220,
        x: bit.x + (Math.random() - 0.5) * 80,
        angle: Math.random() * 720,
        duration: 1200 + Math.random() * 900,
        ease: 'Quad.easeIn',
        onComplete: () => bit.destroy(),
      });
    }
  }

  // ---------------------------------------------------------------- cawan (sprite berlapis)

  private drawCup(): void {
    const { base, flavours, topping, bentuk } = this.pick;
    const colorOf = (i: Ingredient | null): string | null => (i ? PALETTE[FAMILY_COLOR[i.family] ?? 'tan'] : null);
    const b = bentuk ?? 'iced';
    const liquidSrc = [colorOf(base), ...flavours.map(colorOf)].filter((c): c is string => c !== null);
    this.cupLiquid.setFrame(frame(this, 'cups', b + '_liquid')).setVisible(liquidSrc.length > 0);
    if (liquidSrc.length) this.cupLiquid.setTint(hex(mixToPalette(liquidSrc)));
    const top = colorOf(topping);
    this.cupTopping.setFrame(frame(this, 'cups', b + '_topping')).setVisible(top !== null);
    if (top) this.cupTopping.setTint(hex(top));
    this.cupFront.setFrame(frame(this, 'cups', b + '_front')).setAlpha(bentuk ? 1 : 0.5);
  }

  // ---------------------------------------------------------------- tetapan & toast

  private addCurrentToMenu(): void {
    const t = this.ctx.texts;
    const r = this.recipe;
    if (!r) {
      this.toast(t.ui('pick_prompt'));
      return;
    }
    const id = recipeId(r);
    const res = addToMenu(this.ctx.state, id, this.ctx.economy);
    if (res === 'not_tested') this.toast(t.ui('menu_need_test'), PALETTE.red2);
    else if (res === 'already') this.toast(t.ui('menu_already'));
    else if (res === 'full') this.toast(t.ui('menu_full', { max: this.ctx.economy.menuMaxDrinks }), PALETTE.red2);
    else {
      this.ctx.save();
      this.toast(t.ui('menu_added', { nama: this.ctx.drinkName(id) }), PALETTE.green3);
    }
  }

  private openSettings(): void {
    if (this.busy) return;
    const t = this.ctx.texts;
    showDialog(this, t.ui('settings'), [
      {
        label: t.ui('reset_game'),
        fill: PALETTE.red1,
        onClick: () =>
          showDialog(this, t.ui('reset_confirm'), [
            {
              label: t.ui('reset_yes'),
              fill: PALETTE.red2,
              onClick: () => {
                this.ctx.reset();
                this.scene.restart({ toast: t.ui('reset_done') });
              },
            },
            { label: t.ui('cancel'), onClick: () => {} },
          ]),
      },
      {
        label: isSoundOn() ? t.ui('sound_on') : t.ui('sound_off'),
        fill: PALETTE.blue2,
        onClick: () => {
          setSoundOn(!isSoundOn());
          this.openSettings();
        },
      },
      { label: t.ui('close'), onClick: () => {} },
    ]);
  }

  private toast(msg: string, color: string = PALETTE.cream): void {
    toast(this, W / 2, Y.toast, msg, color);
  }
}
