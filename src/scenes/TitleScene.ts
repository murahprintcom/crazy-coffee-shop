import Phaser from 'phaser';
import { VIEW, setupCamera } from '../ui/view';
import { getContext } from '../game';
import { PALETTE, hex } from '../ui/palette';
import { frame } from '../ui/sprites';
import { FONT, makeText } from '../ui/text';

/** Warna bintang berkelip di latar (palette sahaja). */
const SPARKS = ['yellow', 'pink', 'teal', 'orange', 'purpleLight', 'limeLight'] as const;

// Skrin mula: logo Crazy Coffee Shop + "Tekan untuk mula".
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const ctx = getContext(this);
    const { texts } = ctx;
    const { W: width, H: height } = VIEW;
    setupCamera(this);

    // Latar: cahaya ungu lembut + bintang kecil berkelip
    // Beberapa lapisan supaya tepi cahaya lembut
    for (const [w, h, a] of [[320, 300, 0.12], [270, 240, 0.14], [220, 180, 0.16]] as const) {
      this.add.ellipse(width / 2, 200, w, h, hex(PALETTE.purple1), a);
    }
    for (let i = 0; i < 14; i++) {
      const s = this.add
        .image(10 + Math.random() * (width - 20), 20 + Math.random() * (height - 80), 'fx', frame(this, 'fx', 'star'))
        .setScale(0.3 + Math.random() * 0.3)
        .setTint(hex(PALETTE[SPARKS[i % SPARKS.length]]))
        .setAlpha(0);
      this.tweens.add({ targets: s, alpha: 0.9, duration: 700 + Math.random() * 800, delay: Math.random() * 1500, yoyo: true, repeat: -1 });
    }

    // Logo: dilukis pada saiz tepat skrin (1 piksel tekstur = 1 piksel kanvas), tapis licin
    this.textures.get('logo_title').setFilter(Phaser.Textures.FilterMode.LINEAR);
    const logo = this.add.image(width / 2, 190, 'logo_title').setScale(0);
    const base = 1 / VIEW.ZOOM;
    this.tweens.add({
      targets: logo,
      scale: base,
      duration: 650,
      ease: 'Back.easeOut',
      onComplete: () => {
        // Logo terapung perlahan
        this.tweens.add({ targets: logo, y: 184, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      },
    });

    // Barista kecil melambai di bawah logo
    this.add.sprite(width / 2, 340, 'barista', frame(this, 'barista', 'react_good')).setOrigin(0.5, 1).setScale(1.5);

    const tap = makeText(this, width / 2, 380, texts.ui('tap_to_start'), { fontSize: FONT.big, color: PALETTE.yellow, bold: true }).setOrigin(0.5);
    this.tweens.add({ targets: tap, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });
    makeText(this, width / 2, height - 14, texts.ui('title_footer'), { fontSize: FONT.small, color: PALETTE.grey }).setOrigin(0.5);

    this.input.once('pointerup', () => this.scene.start(ctx.state.day === 1 ? 'Lab' : 'Market'));
  }
}
