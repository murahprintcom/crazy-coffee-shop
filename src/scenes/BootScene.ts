import Phaser from 'phaser';
import { DATA_FILES } from '../data/load';
import { initContext } from '../game';

// Muat semua fail JSON sebelum masuk game
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    for (const [key, path] of Object.entries(DATA_FILES)) {
      this.load.json(key, path);
    }
  }

  create(): void {
    initContext(this);
    this.scene.start('Title');
  }
}
