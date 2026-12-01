import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { type HaulItem, orchardGrade, pickCatch, tripRng } from '../core/forage';
import { type Rng, fmt, pick } from '../core/text';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { ING_GRADE_COLOR, PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { TOPBAR_TEXT, stickerTopBar } from '../ui/sticker';
import { FONT, makeText } from '../ui/text';
import { VIEW, setupCamera } from '../ui/view';
import { type ForageText, flashGold, forageText, keepCatch, showForageIntro } from './forageCommon';

const W = VIEW.W;
const H = VIEW.H;
const LOC = 'kampung';
const Y = { header: 20, msg: 46, canopy: 120, spawn: 112, basket: 392, grass: 410, arrows: 444 };
/** Bahan "masuk" bakul bila sampai paras ni (atas bibir bakul). */
const CATCH_Y = Y.basket - 6;

type Phase = 'intro' | 'play' | 'drain' | 'over';

interface Drop {
  obj: Phaser.GameObjects.GameObject & { x: number; y: number; destroy(): void };
  lane: number;
  speed: number;
  /** Id bahan, atau null kalau hazard. */
  id: string | null;
  units: number;
  hazard: string | null;
}

/** Mini-game Kutip Bahan di Kampung (SPEC Prototype 5 §4.4). */
export class OrchardScene extends Phaser.Scene {
  private ctx!: GameContext;
  private F!: ForageText;
  private rng!: Rng;
  private phase: Phase = 'intro';
  private timeLeft = 0;
  private nextDrop = 0;
  private lane = 1;
  private combo = 0;
  private caught = 0;
  private drops: Drop[] = [];
  private items: HaulItem[] = [];
  private lost = 0;
  private basket!: Phaser.GameObjects.Container;
  private msg!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private countText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private arrows: Phaser.GameObjects.GameObject[] = [];
  private msgTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('Orchard');
  }

  private get lanes(): number {
    return this.ctx.forage.orchard.lanes;
  }

  private laneX(i: number): number {
    return (W * (i + 0.5)) / this.lanes;
  }

  create(): void {
    this.ctx = getContext(this);
    this.F = forageText(this.ctx);
    this.phase = 'intro';
    this.items = [];
    this.drops = [];
    this.lost = 0;
    this.combo = 0;
    this.caught = 0;
    this.lane = Math.floor(this.lanes / 2);
    this.timeLeft = this.ctx.forage.locations[LOC].durationSec;
    setupCamera(this);
    this.drawScenery();

    stickerTopBar(this, Y.header);
    const L = this.ctx.forage.locations[LOC];
    makeText(this, 4, Y.header / 2, fmt(this.F.title, { icon: L.icon, nama: this.F.locations[LOC].name }), { fontSize: FONT.small, color: TOPBAR_TEXT, bold: true }).setOrigin(0, 0.5);
    this.timerText = makeText(this, W - 44, Y.header / 2, '', { fontSize: FONT.normal, color: TOPBAR_TEXT, bold: true }).setOrigin(1, 0.5);
    new Button(this, W - 36, 0, 36, 32, this.F.quit, () => this.finish(), { fill: PALETTE.redDark, fontSize: FONT.big });

    this.msg = makeText(this, W / 2, Y.msg, '', { fontSize: FONT.normal, bold: true, color: PALETTE.white, align: 'center', wordWrapWidth: W - 50 })
      .setOrigin(0.5)
      .setStroke(PALETTE.outline, 4)
      .setDepth(10);
    this.comboText = makeText(this, 8, Y.basket + 30, '', { fontSize: FONT.big, bold: true, color: PALETTE.yellow }).setStroke(PALETTE.outline, 3).setOrigin(0, 0.5).setDepth(10);
    this.countText = makeText(this, W - 8, Y.basket + 30, '', { fontSize: FONT.big, bold: true, color: PALETTE.cream }).setStroke(PALETTE.outline, 3).setOrigin(1, 0.5).setDepth(10);

    // Bakul
    const g = this.add.graphics();
    g.fillStyle(hex(PALETTE.outline)).fillRect(-18, -8, 36, 18);
    g.fillStyle(hex(PALETTE.tan)).fillRect(-16, -6, 32, 14);
    g.fillStyle(hex(PALETTE.tanDark));
    for (let x = -14; x < 16; x += 6) g.fillRect(x, -6, 2, 14);
    g.fillStyle(hex(PALETTE.tanLight)).fillRect(-16, -6, 32, 2);
    this.basket = this.add.container(this.laneX(this.lane), Y.basket, [g]).setDepth(7);

    // Petunjuk anak panah (separuh kiri / kanan skrin)
    for (const [x, t] of [
      [W / 4, '◀'],
      [(3 * W) / 4, '▶'],
    ] as const) {
      this.arrows.push(
        this.add.rectangle(x, Y.arrows + 14, W / 2 - 12, 40, hex(PALETTE.outline), 0.35).setDepth(9),
        makeText(this, x, Y.arrows + 14, t, { fontSize: FONT.huge, color: PALETTE.cream }).setOrigin(0.5).setDepth(10),
      );
    }
    this.arrows.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(false));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointer(p));
    this.updateHud();
    showForageIntro(this, this.ctx, LOC, () => this.begin());
  }

  // ---------------------------------------------------------------- lukisan

  private drawScenery(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(hex(PALETTE.blueLight)).fillRect(0, Y.header, W, Y.grass - Y.header);
    // Rumah kayu jauh
    g.fillStyle(hex(PALETTE.outline)).fillRect(146, 268, 74, 60);
    g.fillStyle(hex(PALETTE.brownLight)).fillRect(148, 270, 70, 56);
    g.fillStyle(hex(PALETTE.brownDark)).fillRect(174, 296, 16, 30);
    g.fillStyle(hex(PALETTE.yellowLight)).fillRect(154, 282, 12, 10).fillRect(198, 282, 12, 10);
    g.fillStyle(hex(PALETTE.outline)).fillTriangle(140, 272, 183, 236, 226, 272);
    g.fillStyle(hex(PALETTE.redDark)).fillTriangle(146, 270, 183, 240, 220, 270);
    // Batang pokok
    for (const x of [40, 135, 230]) {
      g.fillStyle(hex(PALETTE.outline)).fillRect(x - 8, Y.canopy - 10, 16, Y.grass - Y.canopy + 10);
      g.fillStyle(hex(PALETTE.brown)).fillRect(x - 6, Y.canopy - 10, 12, Y.grass - Y.canopy + 10);
    }
    // Daun (kanopi)
    g.fillStyle(hex(PALETTE.outline)).fillRect(0, Y.header, W, Y.canopy - Y.header + 4);
    g.fillStyle(hex(PALETTE.greenDark)).fillRect(0, Y.header, W, Y.canopy - Y.header);
    g.fillStyle(hex(PALETTE.green));
    for (let i = 0; i < 14; i++) g.fillCircle(10 + i * 20, Y.canopy - 8 - (i % 3) * 6, 14);
    g.fillStyle(hex(PALETTE.greenLight));
    for (let i = 0; i < 9; i++) g.fillCircle(20 + i * 30, Y.header + 30 + (i % 2) * 18, 6);
    // Rumput
    g.fillStyle(hex(PALETTE.outline)).fillRect(0, Y.grass, W, 2);
    g.fillStyle(hex(PALETTE.lime)).fillRect(0, Y.grass + 2, W, H - Y.grass);
    g.fillStyle(hex(PALETTE.limeDark));
    for (let x = 0; x < W; x += 9) g.fillRect(x, Y.grass + 6 + ((x / 9) % 3) * 6, 2, 4);
  }

  private makeHazard(kind: string, x: number, y: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    if (kind === 'sarang_tebuan') {
      g.fillStyle(hex(PALETTE.outline)).fillEllipse(0, 0, 18, 22);
      g.fillStyle(hex(PALETTE.tanLight)).fillEllipse(0, 0, 14, 18);
      g.fillStyle(hex(PALETTE.tanDark)).fillRect(-7, -4, 14, 2).fillRect(-7, 2, 14, 2);
      g.fillStyle(hex(PALETTE.outline)).fillRect(-2, 6, 4, 3);
      g.fillStyle(hex(PALETTE.yellow)).fillRect(9, -8, 3, 2).fillRect(-12, -2, 3, 2);
    } else {
      g.fillStyle(hex(PALETTE.outline)).fillRect(-14, -3, 28, 6);
      g.fillStyle(hex(PALETTE.brown)).fillRect(-13, -2, 26, 4);
      g.fillStyle(hex(PALETTE.outline)).fillRect(2, -8, 3, 6);
      g.fillStyle(hex(PALETTE.green)).fillRect(4, -10, 5, 4);
    }
    return this.add.container(x, y, [g]);
  }

  // ---------------------------------------------------------------- aliran

  private begin(): void {
    this.rng = tripRng(this.ctx.state, LOC);
    this.phase = 'play';
    this.nextDrop = 0.6;
    this.arrows.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true));
    this.say(this.F.orchard.hint, 2500);
  }

  private onPointer(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' && this.phase !== 'drain') return;
    const pt = p.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    if (pt.y < Y.header + 14) return; // kawasan butang ✕
    const dir = pt.x < W / 2 ? -1 : 1;
    const next = Phaser.Math.Clamp(this.lane + dir, 0, this.lanes - 1);
    if (next === this.lane) return;
    this.lane = next;
    this.tweens.killTweensOf(this.basket);
    this.tweens.add({ targets: this.basket, x: this.laneX(next), duration: 70 });
  }

  private spawn(): void {
    const o = this.ctx.forage.orchard;
    const lane = Math.floor(this.rng() * this.lanes) % this.lanes;
    const speed = o.fallSpeed[0] + this.rng() * (o.fallSpeed[1] - o.fallSpeed[0]);
    const x = this.laneX(lane);
    if (this.rng() < o.hazardChance) {
      const kind = o.hazards[Math.floor(this.rng() * o.hazards.length) % o.hazards.length];
      this.drops.push({ obj: this.makeHazard(kind, x, Y.spawn).setDepth(6), lane, speed, id: null, units: 0, hazard: kind });
      return;
    }
    const c = pickCatch(LOC, this.ctx.forage, this.rng);
    const img = this.add.image(x, Y.spawn, 'ingredients', frame(this, 'ingredients', c.id)).setScale(1.5).setDepth(6);
    this.drops.push({ obj: img, lane, speed, id: c.id, units: c.units, hazard: null });
  }

  private land(d: Drop): void {
    const inBasket = d.lane === this.lane;
    d.obj.destroy();
    if (d.hazard) {
      if (!inBasket) return;
      this.combo = 0;
      this.cameras.main.shake(220, 0.012);
      playSfx('bad');
      this.say(this.F.orchard[d.hazard as 'sarang_tebuan' | 'ranting'] ?? '');
      this.updateHud();
      return;
    }
    if (!inBasket) {
      if (this.combo > 0) this.say(this.F.orchard.miss, 700);
      this.combo = 0;
      this.updateHud();
      return;
    }
    this.combo++;
    this.caught++;
    const grade = orchardGrade(this.combo, this.ctx.forage);
    const item: HaulItem = { id: d.id!, units: d.units, grade };
    this.items.push(item);
    this.lost += keepCatch(this.ctx, item);
    playSfx(grade === 'S' ? 'good' : 'drink');
    if (grade === 'S') flashGold(this);
    // Combo baru capai gred lebih tinggi: umum & denyut teks combo
    const gradeUp = (grade === 'A' || grade === 'S') && grade !== orchardGrade(this.combo - 1, this.ctx.forage);
    // Gred melompat dari bakul
    const pop = makeText(this, this.basket.x, Y.basket - 16, grade, { fontSize: FONT.big, bold: true, color: PALETTE[ING_GRADE_COLOR[grade]] })
      .setOrigin(0.5)
      .setStroke(PALETTE.outline, 3)
      .setDepth(11);
    this.tweens.add({ targets: pop, y: pop.y - 24, alpha: 0, duration: 600, onComplete: () => pop.destroy() });
    this.tweens.add({ targets: this.basket, scaleY: 0.8, duration: 60, yoyo: true });
    if (gradeUp) {
      this.say(fmt(this.F.orchard.grade_up, { g: grade }), 900);
      this.tweens.add({ targets: this.comboText, scale: 1.4, duration: 90, yoyo: true });
    } else if (grade === 'S' || d.id === 'durian') this.say(pick(this.F.catch_lines[d.id!] ?? [''], this.rng), 1200);
    this.updateHud();
  }

  private say(text: string, ms = 1000): void {
    this.msg.setText(text);
    this.msgTimer?.remove();
    this.msgTimer = this.time.delayedCall(ms, () => this.msg.setText(''));
  }

  private updateHud(): void {
    this.timerText.setText(fmt(this.F.timer, { n: Math.max(0, Math.ceil(this.timeLeft)) }));
    this.comboText.setText(this.combo >= 2 ? fmt(this.F.orchard.combo, { n: this.combo }) : '');
    this.countText.setText(fmt(this.F.orchard.count, { n: this.caught }));
  }

  private finish(): void {
    if (this.phase === 'over') return;
    if (this.phase === 'intro') {
      this.scene.start('Market');
      return;
    }
    const timeUp = this.timeLeft <= 0;
    this.phase = 'over';
    this.drops.forEach((d) => d.obj.destroy());
    this.drops = [];
    this.msgTimer?.remove();
    this.msg.setText(timeUp ? this.F.time_up : '');
    this.time.delayedCall(timeUp ? 900 : 0, () => this.scene.start('Haul', { loc: LOC, items: this.items, lost: this.lost }));
  }

  update(_t: number, deltaMs: number): void {
    if (this.phase !== 'play' && this.phase !== 'drain') return;
    const dt = Math.min(deltaMs, 100) / 1000;
    const o = this.ctx.forage.orchard;
    if (this.phase === 'play') {
      this.timeLeft -= dt;
      this.nextDrop -= dt;
      if (this.nextDrop <= 0) {
        this.spawn();
        this.nextDrop = o.dropEverySec[0] + this.rng() * (o.dropEverySec[1] - o.dropEverySec[0]);
      }
      // Masa tamat: tiada bahan baru, tunggu yang masih jatuh
      if (this.timeLeft <= 0) this.phase = 'drain';
    }
    for (const d of [...this.drops]) {
      d.obj.y += d.speed * dt;
      if (d.obj.y >= CATCH_Y) {
        this.drops.splice(this.drops.indexOf(d), 1);
        this.land(d);
      }
    }
    this.updateHud();
    if (this.phase === 'drain' && this.drops.length === 0) this.finish();
  }
}
