import Phaser from 'phaser';
import { PALETTE } from './palette';

// Saiz font (px pada skala x1). Font sementara: monospace sistem.
// Akan diganti dengan bitmap font pixel di M5.
export const FONT = {
  small: 8,
  normal: 9,
  big: 12,
  huge: 20,
} as const;

export interface TextOpts {
  fontSize?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  wordWrapWidth?: number;
  bold?: boolean;
}

export function makeText(scene: Phaser.Scene, x: number, y: number, text: string, opts: TextOpts = {}): Phaser.GameObjects.Text {
  const style: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: 'monospace',
    fontSize: `${opts.fontSize ?? FONT.normal}px`,
    fontStyle: opts.bold ? 'bold' : 'normal',
    color: opts.color ?? PALETTE.cream,
    align: opts.align ?? 'left',
  };
  if (opts.wordWrapWidth) style.wordWrap = { width: opts.wordWrapWidth, useAdvancedWrap: true };
  return scene.add.text(x, y, text, style);
}
