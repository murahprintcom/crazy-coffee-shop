import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { type HaulItem, fishingGrade, pickCatch, tripRng } from '../core/forage';
import { type Rng, fmt, pick } from '../core/text';
import type { IngGrade } from '../data/types';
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
const LOC = 'jeti';
const Y = { header: 20, msg: 64, sea: 150, float: 215, bar: 262, haul: 336, jetty: 360, tap: 406 };
const BAR = { x: 25, w: 220, h: 18 };

type Phase = 'intro' | 'ready' | 'waiting' | 'bite' | 'cooldown' | 'over';

/** Mini-game Memancing di Jeti (SPEC Prototype 5 §4.3). */
export class FishingScene extends Phaser.Scene {
  private ctx!: GameContext;
  private F!: ForageText;
  private rng!: Rng;
  private phase: Phase = 'intro';
  private timeLeft = 0;
  private waitLeft = 0;
  private cooldownLeft = 0;
  private pos = -1;
  private dir = 1;
  private passes = 0;
  private items: HaulItem[] = [];
  private lost = 0;
  private msg!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private float!: Phaser.GameObjects.Container;
  private line!: Phaser.GameObjects.Graphics;
  private bar!: Phaser.GameObjects.Graphics;
  private needle!: Phaser.GameObjects.Rectangle;
  private alert!: Phaser.GameObjects.Text;
  private tapBtn!: Button;
  private haulIcons: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Fishing');
  }

  create(): void {
    this.ctx = getContext(this);
    this.F = forageText(this.ctx);
    this.phase = 'intro';
    this.items = [];
    this.lost = 0;
    this.haulIcons = [];
    const f = this.ctx.forage;
    this.timeLeft = f.locations[LOC].durationSec;
    setupCamera(this);
    this.drawScenery();

    // Bar atas: tajuk, masa, berhenti
    stickerTopBar(this, Y.header);
    makeText(this, 4, Y.header / 2, fmt(this.F.title, { icon: f.locations[LOC].icon, nama: this.F.locations[LOC].name }), { fontSize: FONT.small, color: TOPBAR_TEXT, bold: true }).setOrigin(0, 0.5);
    this.timerText = makeText(this, W - 44, Y.header / 2, '', { fontSize: FONT.normal, color: TOPBAR_TEXT, bold: true }).setOrigin(1, 0.5);
    new Button(this, W - 36, 0, 36, 32, this.F.quit, () => this.finish(), { fill: PALETTE.redDark, fontSize: FONT.big });

    this.msg = makeText(this, W / 2, Y.msg, '', { fontSize: FONT.big, bold: true, color: PALETTE.white, align: 'center', wordWrapWidth: W - 20 })
      .setOrigin(0.5)
      .setStroke(PALETTE.outline, 4)
      .setDepth(10);

    // Pelampung + tali joran
    this.line = this.add.graphics().setDepth(3);
    const fl = this.add.graphics();
    fl.fillStyle(hex(PALETTE.outline)).fillRect(-4, -6, 8, 12);
    fl.fillStyle(hex(PALETTE.red)).fillRect(-3, -5, 6, 5);
    fl.fillStyle(hex(PALETTE.white)).fillRect(-3, 0, 6, 5);
    this.float = this.add.container(W / 2, Y.float, [fl]).setDepth(4).setVisible(false);
    this.alert = makeText(this, W / 2, Y.float - 22, '❗', { fontSize: FONT.huge }).setOrigin(0.5).setDepth(6).setVisible(false);

    // Bar tangkap
    this.bar = this.add.graphics().setDepth(5).setVisible(false);
    this.drawBar();
    this.needle = this.add.rectangle(0, Y.bar + BAR.h / 2, 4, BAR.h + 10, hex(PALETTE.yellow)).setStrokeStyle(1, hex(PALETTE.outline)).setDepth(6).setVisible(false);

    this.tapBtn = new Button(this, 12, Y.tap, W - 24, 64, this.F.fishing.tap, () => this.tap(), { fill: PALETTE.orange, fontSize: FONT.huge, sound: false });
    this.tapBtn.setVisible(false);

    this.updateTimer();
    showForageIntro(this, this.ctx, LOC, () => this.begin());
  }

  // ---------------------------------------------------------------- lukisan

  private drawScenery(): void {
    const g = this.add.graphics().setDepth(0);
    // Langit
    g.fillStyle(hex(PALETTE.blueLight)).fillRect(0, Y.header, W, Y.sea - Y.header);
    g.fillStyle(hex(PALETTE.white)).fillRect(30, 96, 40, 8).fillRect(38, 90, 22, 6).fillRect(180, 118, 48, 8).fillRect(190, 112, 26, 6);
    g.fillStyle(hex(PALETTE.yellow)).fillCircle(220, 80, 16);
    g.fillStyle(hex(PALETTE.yellowLight)).fillCircle(216, 76, 8);
    // Laut + ombak
    g.fillStyle(hex(PALETTE.teal)).fillRect(0, Y.sea, W, Y.jetty - Y.sea);
    g.fillStyle(hex(PALETTE.tealDark)).fillRect(0, Y.sea + 70, W, Y.jetty - Y.sea - 70);
    g.fillStyle(hex(PALETTE.tealLight));
    for (let r = 0; r < 6; r++) for (let x = (r % 2) * 20; x < W; x += 40) g.fillRect(x, Y.sea + 8 + r * 34, 12, 2);
    g.fillStyle(hex(PALETTE.outline)).fillRect(0, Y.sea, W, 2);
    // Bot jauh
    g.fillStyle(hex(PALETTE.outline)).fillRect(40, Y.sea - 10, 34, 10);
    g.fillStyle(hex(PALETTE.red)).fillRect(42, Y.sea - 9, 30, 5);
    g.fillStyle(hex(PALETTE.outline)).fillRect(55, Y.sea - 26, 2, 16);
    g.fillStyle(hex(PALETTE.cream)).fillTriangle(57, Y.sea - 26, 57, Y.sea - 12, 70, Y.sea - 12);
    // Jeti kayu
    g.fillStyle(hex(PALETTE.outline)).fillRect(0, Y.jetty, W, H - Y.jetty);
    for (let i = 0; i * 18 < H - Y.jetty; i++) {
      g.fillStyle(hex(i % 2 ? PALETTE.brown : PALETTE.brownLight)).fillRect(0, Y.jetty + 2 + i * 18, W, 16);
      g.fillStyle(hex(PALETTE.brownDark));
      for (let x = (i * 37) % 60; x < W; x += 60) g.fillRect(x, Y.jetty + 2 + i * 18, 2, 16);
    }
    // Joran di jeti
    g.fillStyle(hex(PALETTE.outline)).fillRect(226, Y.jetty - 46, 4, 56);
    g.fillStyle(hex(PALETTE.tan)).fillRect(227, Y.jetty - 45, 2, 54);
  }

  private drawBar(): void {
    const g = this.bar;
    const fz = this.ctx.forage.fishing;
    const x = (p: number) => BAR.x + ((p + 1) / 2) * BAR.w;
    const band = (lim: number, color: string) => g.fillStyle(hex(color)).fillRect(x(-lim), Y.bar, x(lim) - x(-lim), BAR.h);
    g.fillStyle(hex(PALETTE.outline)).fillRect(BAR.x - 2, Y.bar - 2, BAR.w + 4, BAR.h + 4);
    g.fillStyle(hex(PALETTE.redDark)).fillRect(BAR.x, Y.bar, BAR.w, BAR.h);
    band(fz.greenZone, PALETTE.greenDark);
    band(fz.gradeByDistance.B, PALETTE.green);
    band(fz.gradeByDistance.A, PALETTE.lime);
    band(fz.gradeByDistance.S, PALETTE.limeLight);
  }

  private drawLine(): void {
    this.line.clear();
    if (!this.float.visible) return;
    this.line.lineStyle(1, hex(PALETTE.outline));
    this.line.lineBetween(228, Y.jetty - 46, this.float.x, this.float.y - 4);
  }

  // ---------------------------------------------------------------- aliran

  private begin(): void {
    this.rng = tripRng(this.ctx.state, LOC);
    this.tapBtn.setVisible(true);
    this.toReady();
  }

  private toReady(): void {
    this.phase = 'ready';
    this.float.setVisible(false);
    this.alert.setVisible(false);
    this.showBar(false);
    this.msg.setText(this.F.fishing.cast);
    this.tapBtn.setText(this.F.fishing.tap);
  }

  private showBar(on: boolean): void {
    this.bar.setVisible(on);
    this.needle.setVisible(on);
  }

  private tap(): void {
    switch (this.phase) {
      case 'ready': {
        playSfx('cast');
        const [a, b] = this.ctx.forage.fishing.biteWaitSec;
        this.waitLeft = a + this.rng() * (b - a);
        this.phase = 'waiting';
        this.float.setVisible(true).setPosition(W / 2 + (this.rng() - 0.5) * 80, Y.float);
        this.tweens.killTweensOf(this.float);
        this.tweens.add({ targets: this.float, y: Y.float + 3, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.msg.setText(this.F.fishing.wait);
        break;
      }
      case 'waiting':
        playSfx('meh');
        this.cooldown(this.F.fishing.early);
        break;
      case 'bite':
        this.judge();
        break;
      default:
        break;
    }
  }

  private judge(): void {
    const grade = fishingGrade(this.pos, this.ctx.forage);
    this.showBar(false);
    this.alert.setVisible(false);
    if (!grade) {
      playSfx('bad');
      this.cooldown(this.F.fishing.miss);
      return;
    }
    const c = pickCatch(LOC, this.ctx.forage, this.rng);
    const item: HaulItem = { id: c.id, units: c.units, grade };
    this.items.push(item);
    this.lost += keepCatch(this.ctx, item);
    playSfx('splash');
    if (grade === 'S') {
      this.time.delayedCall(150, () => playSfx('good'));
      flashGold(this);
    }
    else this.time.delayedCall(150, () => playSfx('drink'));
    this.popCatch(item);
    this.cooldown(pick(this.F.catch_lines[c.id] ?? [''], this.rng), this.ctx.forage.fishing.catchPauseSec);
  }

  private popCatch(item: HaulItem): void {
    const x = this.float.x;
    const y = this.float.y;
    this.float.setVisible(false);
    this.drawLine();
    const icon = this.add.image(x, y, 'ingredients', frame(this, 'ingredients', item.id)).setScale(2).setDepth(8);
    const badge = this.gradeBadge(x + 18, y - 18, item.grade).setDepth(9);
    const units = makeText(this, x, y + 24, fmt(this.F.haul.units, { n: item.units }), { fontSize: FONT.big, bold: true, color: PALETTE.white }).setOrigin(0.5).setStroke(PALETTE.outline, 3).setDepth(9);
    this.tweens.add({ targets: [icon, badge, units], y: '-=40', duration: 350, ease: 'Back.easeOut' });
    this.time.delayedCall(1300, () => {
      // Terbang ke jalur hasil di jeti
      const slot = this.haulIcons.length / 2;
      const tx = 14 + (slot % 16) * 16;
      this.tweens.add({
        targets: icon,
        x: tx,
        y: Y.haul,
        scale: 1,
        duration: 300,
        onComplete: () => {
          this.haulIcons.push(icon, this.gradeBadge(tx + 6, Y.haul - 8, item.grade, true).setDepth(9));
        },
      });
      badge.destroy();
      units.destroy();
    });
  }

  private gradeBadge(x: number, y: number, grade: IngGrade, small = false): Phaser.GameObjects.Text {
    return makeText(this, x, y, grade, { fontSize: small ? FONT.small : FONT.big, bold: true, color: PALETTE[ING_GRADE_COLOR[grade]] })
      .setOrigin(0.5)
      .setStroke(PALETTE.outline, small ? 2 : 3);
  }

  private cooldown(text: string, sec = this.ctx.forage.fishing.missPauseSec): void {
    this.phase = 'cooldown';
    this.cooldownLeft = sec;
    this.msg.setText(text);
    this.tweens.killTweensOf(this.float);
    this.float.setVisible(false);
  }

  private finish(): void {
    if (this.phase === 'over') return;
    // Belum mula (masih di panel pengenalan): balik terus
    if (this.phase === 'intro') {
      this.scene.start('Market');
      return;
    }
    this.phase = 'over';
    this.tapBtn.setVisible(false);
    this.showBar(false);
    this.msg.setText(this.timeLeft <= 0 ? this.F.time_up : '');
    this.time.delayedCall(this.timeLeft <= 0 ? 900 : 0, () => this.scene.start('Haul', { loc: LOC, items: this.items, lost: this.lost }));
  }

  private updateTimer(): void {
    this.timerText.setText(fmt(this.F.timer, { n: Math.max(0, Math.ceil(this.timeLeft)) }));
  }

  update(_t: number, deltaMs: number): void {
    if (this.phase === 'intro' || this.phase === 'over') return;
    const dt = Math.min(deltaMs, 100) / 1000;
    this.timeLeft -= dt;
    this.updateTimer();
    const fz = this.ctx.forage.fishing;

    if (this.phase === 'waiting') {
      this.waitLeft -= dt;
      if (this.waitLeft <= 0) {
        this.phase = 'bite';
        playSfx('bite');
        this.pos = -1;
        this.dir = 1;
        this.passes = 0;
        this.alert.setVisible(true).setPosition(this.float.x, Y.float - 22);
        this.tweens.killTweensOf(this.float);
        this.tweens.add({ targets: this.float, y: Y.float + 6, duration: 90, yoyo: true, repeat: -1 });
        this.showBar(true);
        this.msg.setText(this.F.fishing.bite);
      }
    } else if (this.phase === 'bite') {
      this.pos += this.dir * fz.needleSpeed * dt;
      if (this.pos >= 1 || this.pos <= -1) {
        this.pos = Phaser.Math.Clamp(this.pos, -1, 1);
        this.dir = -this.dir;
        this.passes++;
        if (this.passes >= fz.biteWindowSweeps) {
          this.showBar(false);
          this.alert.setVisible(false);
          playSfx('meh');
          this.cooldown(this.F.fishing.escaped);
        }
      }
      this.needle.x = BAR.x + ((this.pos + 1) / 2) * BAR.w;
    } else if (this.phase === 'cooldown') {
      this.cooldownLeft -= dt;
      if (this.cooldownLeft <= 0) {
        if (this.timeLeft <= 0) this.finish();
        else this.toReady();
      }
    }
    if (this.timeLeft <= 0 && (this.phase === 'ready' || this.phase === 'waiting')) this.finish();
    this.drawLine();
  }
}
