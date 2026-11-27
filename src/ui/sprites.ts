import Phaser from 'phaser';

// Sprite dijana oleh `npm run sprites` ke public/assets/. Senarai sheet & nama frame
// dibaca dari assets/sprites.json, jadi code tak hardcode nombor frame.

interface SheetInfo {
  file: string;
  frameW: number;
  frameH: number;
  frames: string[];
}
interface Manifest {
  sheets: Record<string, SheetInfo>;
}

const MANIFEST = 'sprites';

/** Panggil dalam preload(): muat manifest, kemudian semua spritesheet di dalamnya. */
export function preloadSprites(scene: Phaser.Scene): void {
  scene.load.once(`filecomplete-json-${MANIFEST}`, (_key: string, _type: string, data: Manifest) => {
    for (const [key, s] of Object.entries(data.sheets)) {
      scene.load.spritesheet(key, `assets/${s.file}`, { frameWidth: s.frameW, frameHeight: s.frameH });
    }
  });
  scene.load.json(MANIFEST, 'assets/sprites.json');
}

/** Indeks frame ikut nama, cth frame(scene, 'ingredients', 'budu'). */
export function frame(scene: Phaser.Scene, sheet: string, name: string): number {
  const m = scene.cache.json.get(MANIFEST) as Manifest;
  const i = m.sheets[sheet]?.frames.indexOf(name) ?? -1;
  if (i < 0) throw new Error(`Frame tiada: ${sheet}/${name} (jalankan npm run sprites?)`);
  return i;
}

export function hasFrame(scene: Phaser.Scene, sheet: string, name: string): boolean {
  const m = scene.cache.json.get(MANIFEST) as Manifest;
  return (m.sheets[sheet]?.frames.indexOf(name) ?? -1) >= 0;
}

/** Cipta animasi yang dikongsi semua scene. Panggil sekali selepas sprite dimuat. */
export function createAnims(scene: Phaser.Scene, customerIds: string[]): void {
  const seq = (sheet: string, names: string[]) => names.map((n) => ({ key: sheet, frame: frame(scene, sheet, n) }));
  for (const id of customerIds) {
    const sheet = `customer_${id}`;
    scene.anims.create({ key: `${sheet}_walk`, frames: seq(sheet, ['walk_0', 'walk_1', 'walk_2', 'walk_3']), frameRate: 8, repeat: -1 });
  }
  scene.anims.create({ key: 'barista_stir', frames: seq('barista', ['stir_0', 'stir_1', 'stir_2', 'stir_3']), frameRate: 12, repeat: -1 });
  scene.anims.create({ key: 'cup_sparkle', frames: seq('cups', ['sparkle_0', 'sparkle_1']), frameRate: 4, repeat: -1 });
}
