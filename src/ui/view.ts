import type Phaser from 'phaser';
import { PALETTE } from './palette';
import { addBackdrop } from './sticker';

/**
 * Dunia game = 270x480 (portrait). Canvas dilukis ZOOM kali lebih besar supaya
 * teks tajam di phone; sprite tetap pixel-perfect (nearest-neighbour).
 */
export const VIEW = { W: 270, H: 480, ZOOM: 3 } as const;

/** Panggil di awal create() setiap scene. Pasang kamera + latar jubin kopitiam. */
export function setupCamera(scene: Phaser.Scene): void {
  const cam = scene.cameras.main;
  cam.setZoom(VIEW.ZOOM);
  cam.centerOn(VIEW.W / 2, VIEW.H / 2);
  cam.setBackgroundColor(PALETTE.uiDark);
  addBackdrop(scene);
}
