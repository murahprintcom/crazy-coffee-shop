import { defineConfig } from 'vitest/config';

// base './' supaya build boleh jalan dari subfolder (gilagames.com/ccs/)
export default defineConfig({
  base: './',
  // Phaser sendiri ~1.2MB (320KB gzip), jadi naikkan had amaran
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
  test: { include: ['tests/**/*.test.ts'] },
});
