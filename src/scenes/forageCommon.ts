// Bahagian dikongsi mini-game cari bahan (SPEC P5): panel pengenalan, teks & tamat trip.
import Phaser from 'phaser';
import { type ForageStatus, type HaulItem, forageSpace, forageStatus, startTrip, storeHaul } from '../core/forage';
import { fmt } from '../core/text';
import type { GameContext } from '../game';
import { Button } from '../ui/Button';
import { PALETTE } from '../ui/palette';
import { stickerPanel } from '../ui/sticker';
import { FONT, makeText } from '../ui/text';
import { VIEW } from '../ui/view';

const W = VIEW.W;

/** Data dihantar ke skrin Hasil. */
export interface HaulData {
  loc: string;
  items: HaulItem[];
  lost: number;
}

export type ForageText = GameContext['texts']['data']['forage'] & {
  title: string;
  cost: string;
  start: string;
  closed: string;
  done: string;
  no_money: string;
  storage_warn: string;
  timer: string;
  time_up: string;
  quit: string;
  catch_lines: Record<string, string[]>;
  orchard: Record<'hint' | 'combo' | 'sarang_tebuan' | 'ranting' | 'miss' | 'count' | 'grade_up', string>;
  fishing: Record<'tap' | 'cast' | 'wait' | 'early' | 'bite' | 'miss' | 'escaped', string>;
  haul: Record<'title' | 'empty' | 'value' | 'lost' | 'ok' | 'units', string>;
};

export function forageText(ctx: GameContext): ForageText {
  return ctx.texts.data.forage as ForageText;
}

/** Nama hari lokasi buka, cth "Selasa & Jumaat". */
export function openDaysText(ctx: GameContext, loc: string): string {
  const m = ctx.market;
  return (m.supply[loc]?.days ?? []).map((d) => m.weekdays[d]).join(' & ');
}

/** Ayat kenapa tak boleh pergi (kosong kalau boleh). */
export function statusText(ctx: GameContext, loc: string, st: ForageStatus): string {
  const F = forageText(ctx);
  const nama = F.locations[loc]?.name ?? loc;
  if (st === 'closed') return fmt(F.closed, { nama, hari: openDaysText(ctx, loc) });
  if (st === 'done') return fmt(F.done, { nama, hari: openDaysText(ctx, loc) });
  if (st === 'no_money') return fmt(F.no_money, { n: ctx.forage.locations[loc].cost });
  return '';
}

/**
 * Panel pengenalan di tengah skrin. "Mula" tolak kos & panggil onStart; "Balik" ke Pasar.
 * Pulangkan semua objek supaya scene boleh buang bila permainan bermula.
 */
export function showForageIntro(scene: Phaser.Scene, ctx: GameContext, loc: string, onStart: () => void): Phaser.GameObjects.GameObject[] {
  const F = forageText(ctx);
  const L = ctx.forage.locations[loc];
  const st = forageStatus(ctx.state, loc, ctx.forage, ctx.market);
  const objs: Phaser.GameObjects.GameObject[] = [];
  const keep = <T extends Phaser.GameObjects.GameObject>(o: T) => (objs.push(o), o);
  const y0 = 120;
  keep(stickerPanel(scene, 16, y0, W - 32, 230, PALETTE.purpleDark).setDepth(20));
  keep(makeText(scene, W / 2, y0 + 22, fmt(F.title, { icon: L.icon, nama: F.locations[loc].name }), { fontSize: FONT.huge, bold: true, color: PALETTE.yellow }).setOrigin(0.5).setDepth(21));
  keep(makeText(scene, W / 2, y0 + 58, F.locations[loc].desc, { fontSize: FONT.normal, color: PALETTE.cream, align: 'center', wordWrapWidth: W - 56 }).setOrigin(0.5).setDepth(21));
  keep(makeText(scene, W / 2, y0 + 92, fmt(F.cost, { n: L.cost }), { fontSize: FONT.normal, color: PALETTE.orangeLight }).setOrigin(0.5).setDepth(21));
  keep(makeText(scene, W / 2, y0 + 106, ctx.texts.data.forage.grade_price_hint as string, { fontSize: FONT.small, color: PALETTE.lime }).setOrigin(0.5).setDepth(21));
  const space = forageSpace(ctx.state, ctx.market);
  const warn = st !== 'ok' ? statusText(ctx, loc, st) : space < ctx.forage.storageWarnBelow ? fmt(F.storage_warn, { n: space }) : '';
  if (warn) keep(makeText(scene, W / 2, y0 + 124, warn, { fontSize: FONT.small, color: PALETTE.redLight, align: 'center', wordWrapWidth: W - 56 }).setOrigin(0.5).setDepth(21));
  const start = new Button(scene, 32, y0 + 140, W - 64, 40, fmt(F.start, { n: L.cost }), () => {
    if (!startTrip(ctx.state, loc, ctx.forage, ctx.market)) return;
    ctx.save();
    objs.forEach((o) => o.destroy());
    onStart();
  }, { fill: PALETTE.green, fontSize: FONT.big });
  start.setEnabled(st === 'ok');
  start.bg.setDepth(21);
  start.label.setDepth(22);
  objs.push(start.bg, start.label);
  const back = new Button(scene, 32, y0 + 186, W - 64, 32, ctx.texts.ui('back'), () => scene.scene.start('Market'), { fill: PALETTE.brown2, fontSize: FONT.small });
  back.bg.setDepth(21);
  back.label.setDepth(22);
  objs.push(back.bg, back.label);
  return objs;
}

/** Simpan satu tangkapan terus ke stor (supaya tak hilang kalau tab ditutup). Pulangkan unit terbuang. */
export function keepCatch(ctx: GameContext, item: HaulItem): number {
  const { lost } = storeHaul(ctx.state, [item], ctx.ingredientById, ctx.market);
  ctx.save();
  return lost;
}

/** Kilat kuning sekejap bila dapat gred S. */
export function flashGold(scene: Phaser.Scene): void {
  const c = Phaser.Display.Color.HexStringToColor(PALETTE.yellowLight);
  scene.cameras.main.flash(140, c.red, c.green, c.blue);
}
