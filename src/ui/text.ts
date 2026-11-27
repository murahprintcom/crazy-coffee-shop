import Phaser from 'phaser';
import { PALETTE } from './palette';
import { VIEW } from './view';

// Saiz font (px dalam dunia 270x480). Font: monospace sistem (boleh papar emoji dari JSON),
// dilukis pada resolusi VIEW.ZOOM supaya tajam di phone.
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
    resolution: VIEW.ZOOM,
    align: opts.align ?? 'left',
  };
  if (opts.wordWrapWidth) style.wordWrap = { width: opts.wordWrapWidth, useAdvancedWrap: true };
  return scene.add.text(x, y, text, style);
}
