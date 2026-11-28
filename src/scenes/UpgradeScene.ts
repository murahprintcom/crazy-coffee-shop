import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { buyUpgrade, currentLevel, levelOf, nextLevel } from '../core/upgrades';
import { roundHalfEven } from '../core/recipe';
import type { UpgradeLevel } from '../data/types';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { toast } from '../ui/toast';
import { setupCamera } from '../ui/view';

const W = 270;
const ROW = 84;
const Y = { header: 20, title: 36, rows: 52, hint: 396, toast: 418, bottomBar: 432 };

/** "Kedai Saya": beli upgrade kedai (SPEC Prototype 3 §5). */
export class UpgradeScene extends Phaser.Scene {
  private ctx!: GameContext;
  private backTo = 'Lab';
  private dynamic: Phaser.GameObjects.GameObject[] = [];
  private topBar!: Phaser.GameObjects.Text;

  constructor() {
    super('Upgrade');
  }

  create(data: { from?: string }): void {
    this.ctx = getContext(this);
    this.backTo = data?.from ?? 'Lab';
    this.sys.settings.data = {};
    this.dynamic = [];
    const t = this.ctx.texts;
    setupCamera(this);

    this.add.rectangle(0, 0, W, Y.header, hex(PALETTE.coffee1)).setOrigin(0, 0);
    this.topBar = makeText(this, 4, Y.header / 2, '', { fontSize: FONT.small }).setOrigin(0, 0.5);
    makeText(this, W / 2, Y.title, t.ui('upgrade_title'), { fontSize: FONT.big, bold: true, color: PALETTE.yellow }).setOrigin(0.5);
    makeText(this, W / 2, Y.hint, t.ui('upgrade_hint'), { fontSize: FONT.small, color: PALETTE.tan, align: 'center', wordWrapWidth: W - 16 }).setOrigin(0.5, 0);

    this.add.rectangle(0, Y.bottomBar, W, 480 - Y.bottomBar, hex(PALETTE.coffee1)).setOrigin(0, 0);
    new Button(this, 4, Y.bottomBar + 6, 110, 36, t.ui('back'), () => this.scene.start(this.backTo), { fill: PALETTE.brown2, fontSize: FONT.small });
    new Button(this, 118, Y.bottomBar + 6, W - 122, 36, t.ui('go_ranking_label'), () => this.scene.start('Ranking', { from: this.backTo }), {
      fill: PALETTE.blue2,
      fontSize: FONT.small,
    });
    this.render();
  }

  /** Teks kesan satu tahap, cth "Pengunjung +20%". */
  private desc(id: string, lv: UpgradeLevel): string {
    const tpl = this.ctx.texts.data.upgrades[id].desc;
    const n =
      lv.storageBonus ??
      lv.shelfLifeBonus ??
      (lv.visitorMult !== undefined ? roundHalfEven((lv.visitorMult - 1) * 100) : undefined) ??
      (lv.hypeDecayMult !== undefined ? roundHalfEven((1 - lv.hypeDecayMult) * 100) : 0);
    return tpl.replace('{n}', String(n));
  }

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    const t = this.ctx.texts;
    const s = this.ctx.state;
    const U = this.ctx.upgrades;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };
    this.topBar.setText(`${t.ui('day')} ${s.day}  ${t.ui('currency')}${s.money.toFixed(2)}  📦${this.ctx.market.storageCapacity}`);

    U.order.forEach((id, i) => {
      const y = Y.rows + i * ROW;
      const info = t.data.upgrades[id];
      const lv = levelOf(s, id);
      const max = U.upgrades[id].levels.length;
      const cur = currentLevel(s, id, U);
      const next = nextLevel(s, id, U);
      add(this.add.rectangle(4, y, W - 8, ROW - 6, hex(PALETTE.brown1)).setOrigin(0, 0));
      add(this.add.image(20, y + 15, 'upgrade_icons', frame(this, 'upgrade_icons', id)));
      add(makeText(this, 32, y + 8, info.name, { fontSize: FONT.big, bold: true, color: PALETTE.cream }));
      // Titik tahap ●●○
      add(makeText(this, 12, y + 26, `${'●'.repeat(lv)}${'○'.repeat(max - lv)}  ${t.ui('upgrade_level', { n: lv, max })}`, { fontSize: FONT.small, color: PALETTE.yellow }));
      // Baris kesan: susun ikut tinggi sebenar (teks panjang jadi 2 baris)
      let ty = y + 38;
      if (cur) ty += add(makeText(this, 12, ty, t.ui('upgrade_now', { desc: this.desc(id, cur) }), { fontSize: FONT.small, color: PALETTE.limeLight, wordWrapWidth: 170 })).height + 1;
      if (next) add(makeText(this, 12, ty, t.ui('upgrade_next', { desc: this.desc(id, next) }), { fontSize: FONT.small, color: PALETTE.beige, wordWrapWidth: 170 }));

      const can = next !== null && s.money >= next.price;
      const btn = new Button(this, W - 82, y + 18, 72, 40, next ? t.ui('upgrade_buy', { n: next.price }) : t.ui('upgrade_max'), () => this.buy(id), {
        fill: next ? (can ? PALETTE.green2 : PALETTE.red1) : PALETTE.coffee3,
        fontSize: FONT.normal,
      });
      btn.setEnabled(next !== null);
      this.dynamic.push(btn.bg, btn.label);
    });
  }

  private buy(id: string): void {
    const t = this.ctx.texts;
    const res = buyUpgrade(this.ctx.state, id, this.ctx.upgrades);
    if (!res.ok) {
      if (res.reason === 'no_money') {
        const price = nextLevel(this.ctx.state, id, this.ctx.upgrades)?.price ?? 0;
        toast(this, W / 2, Y.toast, t.ui('upgrade_no_money', { n: price }), PALETTE.red2);
      }
      return;
    }
    this.ctx.save();
    playSfx('good');
    toast(this, W / 2, Y.toast, t.ui('upgrade_bought', { nama: t.data.upgrades[id].name, n: res.level }), PALETTE.lime);
    this.cameras.main.flash(150, 255, 240, 200);
    this.render();
  }
}
