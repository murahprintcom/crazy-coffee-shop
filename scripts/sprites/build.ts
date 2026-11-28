// Senarai semua sprite sheet. Dipakai oleh gen-sprites.ts dan test.
import { BARISTA_MOODS, CHAR_H, CHAR_W, CUSTOMERS, baristaFrames, customerFrames } from './characters.ts';
import type { Sheet } from './canvas.ts';
import { CUP_H, CUP_W, cupFrames } from './cups.ts';
import { INGREDIENT_IDS, INGREDIENT_SIZE, ingredientIcon } from './ingredients.ts';
import { UI_SIZE, labBackground, marketBackground, shopBackground, uiFrames } from './ui.ts';
import { LOGO_SIZE, logoFrames, upgradeIconFrames } from './league.ts';
import { FX_SIZE, fxFrames } from './fx.ts';

export { BARISTA_MOODS };

export function buildAllSheets(): Sheet[] {
  const lab = labBackground();
  const shop = shopBackground();
  const market = marketBackground();
  return [
    {
      key: 'ingredients',
      frameW: INGREDIENT_SIZE,
      frameH: INGREDIENT_SIZE,
      frames: INGREDIENT_IDS.map((id) => ({ name: id, canvas: ingredientIcon(id) })),
    },
    { key: 'cups', frameW: CUP_W, frameH: CUP_H, frames: cupFrames() },
    { key: 'barista', frameW: CHAR_W, frameH: CHAR_H, frames: baristaFrames() },
    ...Object.keys(CUSTOMERS).map((id) => ({ key: `customer_${id}`, frameW: CHAR_W, frameH: CHAR_H, frames: customerFrames(id) })),
    { key: 'ui', frameW: UI_SIZE, frameH: UI_SIZE, frames: uiFrames() },
    { key: 'logos', frameW: LOGO_SIZE, frameH: LOGO_SIZE, frames: logoFrames() },
    { key: 'upgrade_icons', frameW: LOGO_SIZE, frameH: LOGO_SIZE, frames: upgradeIconFrames() },
    { key: 'fx', frameW: FX_SIZE, frameH: FX_SIZE, frames: fxFrames() },
    { key: 'bg_lab', frameW: lab.w, frameH: lab.h, frames: [{ name: 'bg', canvas: lab }] },
    { key: 'bg_shop', frameW: shop.w, frameH: shop.h, frames: [{ name: 'bg', canvas: shop }] },
    { key: 'bg_market', frameW: market.w, frameH: market.h, frames: [{ name: 'bg', canvas: market }] },
  ];
}
