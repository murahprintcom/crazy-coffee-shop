import Phaser from 'phaser';
import { INFLUENCER, type Post, RIVAL_PREFIX, buyBoost, buyInfluencer, fmtLikes, markRead } from '../core/riuh';
import { playSfx } from '../audio/sfx';
import { toast } from '../ui/toast';
import { type GameContext, getContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';
import { setupCamera } from '../ui/view';

const W = 270;
const CARD = 64;
const PER_PAGE = 5;
const Y = { frame: 6, title: 22, subtitle: 38, actions: 50, feed: 84, pager: 408, bottomBar: 440 };

/** App Riuh: feed post customer (SPEC Prototype 4 §5). */
export class RiuhScene extends Phaser.Scene {
  private ctx!: GameContext;
  private backTo = 'Lab';
  private page = 0;
  private dynamic: Phaser.GameObjects.GameObject[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private pageText!: Phaser.GameObjects.Text;
  private prevBtn!: Button;
  private nextBtn!: Button;
  /** Post yang belum dibaca masa skrin dibuka (dapat tanda "BARU"). */
  private freshCount = 0;
  private boostBtn!: Button;
  private inflBtn!: Button;
  private moneyText!: Phaser.GameObjects.Text;

  constructor() {
    super('Riuh');
  }

  create(data: { from?: string }): void {
    this.ctx = getContext(this);
    this.backTo = data?.from ?? 'Lab';
    this.sys.settings.data = {};
    this.dynamic = [];
    this.timers = [];
    this.page = 0;
    const s = this.ctx.state;
    const R = this.ctx.texts.data.riuh;
    setupCamera(this);
    this.freshCount = s.riuh.unread;
    markRead(s.riuh);
    this.ctx.save();

    // Bingkai "phone dalam phone"
    this.add.rectangle(6, Y.frame, W - 12, 480 - Y.frame - 4, hex(PALETTE.outline)).setOrigin(0, 0).setStrokeStyle(3, hex(PALETTE.purple));
    this.add.rectangle(W / 2, Y.frame + 4, 40, 4, hex(PALETTE.greyDark)).setOrigin(0.5, 0);
    makeText(this, 14, Y.title, R.title, { fontSize: FONT.big, bold: true, color: PALETTE.pinkLight }).setOrigin(0, 0.5);
    makeText(this, W - 14, Y.title, R.hype.replace('{n}', String(Math.round(s.hype))), { fontSize: FONT.normal, color: PALETTE.orangeLight }).setOrigin(1, 0.5);
    this.moneyText = makeText(this, 14, Y.subtitle, '', { fontSize: FONT.small, color: PALETTE.grey }).setOrigin(0, 0.5);

    // Boost & influencer (untuk kedai hari ni)
    this.boostBtn = new Button(this, 14, Y.actions, 118, 30, '', () => this.buy('boost'), { fill: PALETTE.blue2, fontSize: FONT.small });
    this.inflBtn = new Button(this, 138, Y.actions, 118, 30, '', () => this.buy('influencer'), { fill: PALETTE.pinkDark, fontSize: FONT.small });

    // Halaman
    this.prevBtn = new Button(this, 60, Y.pager, 40, 28, '◀', () => this.turn(-1), { fill: PALETTE.purpleDark });
    this.pageText = makeText(this, W / 2, Y.pager + 14, '', { fontSize: FONT.small, color: PALETTE.cream }).setOrigin(0.5);
    this.nextBtn = new Button(this, W - 100, Y.pager, 40, 28, '▶', () => this.turn(1), { fill: PALETTE.purpleDark });

    new Button(this, 14, Y.bottomBar, W - 28, 32, this.ctx.texts.ui('back'), () => this.scene.start(this.backTo), { fill: PALETTE.brown2, fontSize: FONT.small });
    this.render();
  }

  private refreshActions(): void {
    const s = this.ctx.state;
    const R = this.ctx.texts.data.riuh;
    const D = this.ctx.riuh;
    this.moneyText.setText(`${R.subtitle}  ·  ${this.ctx.texts.ui('currency')}${s.money.toFixed(2)}`);
    this.boostBtn.setText(s.riuh.boostToday ? R.boost_active : R.boost_button.replace('{n}', String(D.boost.price))).setEnabled(!s.riuh.boostToday);
    this.inflBtn.setText(s.riuh.influencerToday ? R.influencer_active : R.influencer_button.replace('{n}', String(D.influencer.price))).setEnabled(!s.riuh.influencerToday);
  }

  private buy(what: 'boost' | 'influencer'): void {
    const R = this.ctx.texts.data.riuh;
    const D = this.ctx.riuh;
    const res = what === 'boost' ? buyBoost(this.ctx.state, D) : buyInfluencer(this.ctx.state, D);
    if (!res.ok) {
      if (res.reason === 'no_money') {
        const price = what === 'boost' ? D.boost.price : D.influencer.price;
        toast(this, W / 2, Y.pager - 10, R.no_money.replace('{n}', String(price)), PALETTE.red2);
      }
      return;
    }
    this.ctx.save();
    playSfx('cash');
    toast(this, W / 2, Y.pager - 10, what === 'boost' ? R.bought_boost : R.bought_influencer, PALETTE.lime);
    this.refreshActions();
  }

  private turn(dir: number): void {
    const pages = Math.max(1, Math.ceil(this.ctx.state.riuh.posts.length / PER_PAGE));
    this.page = (this.page + dir + pages) % pages;
    this.render();
  }

  private render(): void {
    this.dynamic.forEach((o) => o.destroy());
    this.dynamic = [];
    this.timers.forEach((e) => e.remove());
    this.timers = [];
    const posts = this.ctx.state.riuh.posts;
    const pages = Math.max(1, Math.ceil(posts.length / PER_PAGE));
    this.pageText.setText(this.ctx.texts.ui('page', { a: this.page + 1, b: pages }));
    this.prevBtn.setEnabled(pages > 1);
    this.nextBtn.setEnabled(pages > 1);
    this.refreshActions();
    if (!posts.length) {
      this.dynamic.push(
        makeText(this, W / 2, Y.feed + 60, this.ctx.texts.data.riuh.empty, { fontSize: FONT.normal, color: PALETTE.grey, align: 'center', wordWrapWidth: W - 40 }).setOrigin(0.5),
      );
      return;
    }
    posts.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((p, i) => {
      const fresh = this.page * PER_PAGE + i < this.freshCount;
      this.card(p, Y.feed + i * CARD, fresh, i);
    });
  }

  /** Satu kad post: avatar, nama samaran, ayat, like, lencana VIRAL. */
  private card(p: Post, y: number, fresh: boolean, index: number): void {
    const first = this.dynamic.length;
    const t = this.ctx.texts;
    const R = t.data.riuh;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.dynamic.push(o);
      return o;
    };
    const rival = p.customerId.startsWith(RIVAL_PREFIX) ? p.customerId.slice(RIVAL_PREFIX.length) : null;
    const negative = this.ctx.riuh.negativeKinds.includes(p.kind) || p.kind === 'influencer_bad';
    const fill = p.viral ? PALETTE.purpleDark : negative ? PALETTE.redDark : rival ? PALETTE.tealDark : PALETTE.brownDark;
    const bg = add(this.add.rectangle(12, y, W - 24, CARD - 4, hex(fill)).setOrigin(0, 0));
    if (p.viral) {
      // Bingkai berkilau: tukar warna pink <-> kuning
      bg.setStrokeStyle(2, hex(PALETTE.pink));
      let on = false;
      this.timers.push(this.time.addEvent({ delay: 300, loop: true, callback: () => bg.active && bg.setStrokeStyle(2, hex((on = !on) ? PALETTE.yellow : PALETTE.pink)) }));
    }

    // Avatar: logo rival, bintang untuk influencer, atau sprite customer
    if (rival) {
      add(this.add.image(28, y + 28, 'logos', frame(this, 'logos', rival)).setScale(1.4));
    } else if (p.customerId === INFLUENCER) {
      add(this.add.image(28, y + 28, 'fx', frame(this, 'fx', 'star')).setScale(1.4));
    } else {
      const sheet = 'customer_' + p.customerId;
      add(this.add.image(28, y + 30, sheet, frame(this, sheet, 'idle')).setScale(0.8));
    }

    const rivalName = rival ? (t.data.league.rivals[rival] ?? rival) : '';
    const handles = rival ? [rivalName.replace(/\s+/g, '')] : (R.handles[p.customerId] ?? ['anon']);
    const who = rival ? R.rival_badge : p.customerId === INFLUENCER ? R.influencer_badge : this.ctx.customers.customers.find((c) => c.id === p.customerId)?.name ?? '';
    add(makeText(this, 42, y + 4, `@${handles[p.handle % handles.length]}${p.handleNum || ''}`, { fontSize: FONT.small, bold: true, color: PALETTE.cream }));
    add(makeText(this, 42, y + 14, `${who} · ${R.day.replace('{n}', String(p.day))}`, { fontSize: FONT.small, color: PALETTE.grey }));
    const lines = R.posts[p.kind] ?? [''];
    const body = lines[p.text % lines.length].replace('{nama}', p.drinkId ? this.ctx.drinkName(p.drinkId) : '');
    add(makeText(this, 42, y + 25, body, { fontSize: FONT.small, color: negative ? PALETTE.redLight : PALETTE.lightYellow, wordWrapWidth: W - 64 }));
    const likes = add(makeText(this, W - 18, y + CARD - 9, R.likes.replace('{n}', fmtLikes(p.likes)), { fontSize: FONT.small, color: PALETTE.pinkLight }).setOrigin(1, 1));
    // Post baru: like "naik" dari 0
    if (fresh) {
      this.tweens.addCounter({
        from: 0,
        to: p.likes,
        duration: 900,
        delay: 150 + index * 80,
        ease: 'Cubic.easeOut',
        onUpdate: (tw) => likes.active && likes.setText(R.likes.replace('{n}', fmtLikes(Math.round(tw.getValue() ?? 0)))),
      });
    }

    if (p.viral) {
      const badge = add(makeText(this, W - 18, y + 4, R.viral_badge, { fontSize: FONT.small, bold: true, color: PALETTE.yellow }).setOrigin(1, 0));
      this.tweens.add({ targets: badge, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
    } else if (fresh) {
      add(makeText(this, W - 18, y + 4, t.ui('riuh_new'), { fontSize: FONT.small, bold: true, color: PALETTE.limeLight }).setOrigin(1, 0));
    }
    // Kad meluncur masuk satu-satu
    for (const o of this.dynamic.slice(first) as unknown as { x: number }[]) {
      const x0 = o.x;
      o.x = x0 + W;
      this.tweens.add({ targets: o, x: x0, duration: 260, delay: index * 60, ease: 'Cubic.easeOut' });
    }
  }
}
