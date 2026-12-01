import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { BookScene } from './scenes/BookScene';
import { LabScene } from './scenes/LabScene';
import { MarketScene } from './scenes/MarketScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { SummaryScene } from './scenes/SummaryScene';
import { TitleScene } from './scenes/TitleScene';
import { RankingScene } from './scenes/RankingScene';
import { UpgradeScene } from './scenes/UpgradeScene';
import { WeekScene } from './scenes/WeekScene';
import { RiuhScene } from './scenes/RiuhScene';
import { BuyMenuScene } from './scenes/BuyMenuScene';
import { FishingScene } from './scenes/FishingScene';
import { HaulScene } from './scenes/HaulScene';
import { OrchardScene } from './scenes/OrchardScene';
import { VIEW } from './ui/view';

// Dunia 270x480 (portrait), dilukis ZOOM kali supaya teks tajam; pixel art kekal tajam
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.W * VIEW.ZOOM,
  height: VIEW.H * VIEW.ZOOM,
  pixelArt: true,
  roundPixels: true,
  disableContextMenu: true, // tiada menu bila tekan lama
  backgroundColor: '#1a1424',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, LabScene, BookScene, MenuScene, ShopScene, SummaryScene, MarketScene, RankingScene, UpgradeScene, WeekScene, RiuhScene, BuyMenuScene, FishingScene, OrchardScene, HaulScene],
});

// Untuk debug semasa `npm run dev` sahaja (tiada dalam build sebenar)
if (import.meta.env.DEV) (window as unknown as { __ccs: Phaser.Game }).__ccs = game;
