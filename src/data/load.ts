// Senarai fail JSON dalam public/data/ (path relatif supaya jalan dari subfolder)
export const DATA_FILES = {
  ingredients: 'data/ccs_ingredients.json',
  economy: 'data/ccs_economy.json',
  customers: 'data/ccs_customers.json',
  text: 'data/ccs_text_bm.json',
  market: 'data/ccs_market.json',
  league: 'data/ccs_league.json',
  upgrades: 'data/ccs_upgrades.json',
  riuh: 'data/ccs_riuh.json',
  forage: 'data/ccs_forage.json',
} as const;

export type DataKey = keyof typeof DATA_FILES;

/**
 * Gambar jenama (bukan pixel art). Dijana dari docs/brand/ccs_logo_original.jpg
 * oleh scripts/make-logo.ps1 pada saiz tepat skrin (lebar dunia × ZOOM).
 */
export const BRAND_IMAGES = {
  logo_title: 'assets/brand/logo_title.png',
} as const;
