import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { LabScene } from './scenes/LabScene';
import { TitleScene } from './scenes/TitleScene';

// Resolusi asas 480x270, pixel art tajam
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 480,
  height: 270,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#1a1424',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, LabScene],
});
