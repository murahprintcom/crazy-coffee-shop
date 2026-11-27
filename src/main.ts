import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { BookScene } from './scenes/BookScene';
import { LabScene } from './scenes/LabScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { SummaryScene } from './scenes/SummaryScene';
import { TitleScene } from './scenes/TitleScene';

// Resolusi asas 270x480 (portrait), pixel art tajam
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 270,
  height: 480,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#1a1424',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, LabScene, BookScene, MenuScene, ShopScene, SummaryScene],
});

// Untuk debug semasa `npm run dev` sahaja (tiada dalam build sebenar)
if (import.meta.env.DEV) (window as unknown as { __ccs: Phaser.Game }).__ccs = game;
