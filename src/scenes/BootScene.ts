import Phaser from 'phaser';
import { initSfx } from '../audio/sfx';
import { BRAND_IMAGES, DATA_FILES } from '../data/load';
import { initContext } from '../game';
import { createAnims, preloadSprites } from '../ui/sprites';

// Muat semua fail JSON & sprite sebelum masuk game
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    for (const [key, path] of Object.entries(DATA_FILES)) {
      this.load.json(key, path);
    }
    preloadSprites(this);
    for (const [key, path] of Object.entries(BRAND_IMAGES)) this.load.image(key, path);
  }

  create(): void {
    const ctx = initContext(this);
    createAnims(this, ctx.customers.customers.map((c) => c.id));
    initSfx(this);
    // Mesej "pusingkan phone" (HTML) — teks dari JSON
    const rotate = document.getElementById('rotate');
    if (rotate) rotate.textContent = ctx.texts.ui('rotate_phone');
    this.scene.start('Title');
  }
}
