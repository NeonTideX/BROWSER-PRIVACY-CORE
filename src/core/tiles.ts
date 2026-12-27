// SPDX-License-Identifier: GPL-3.0-or-later
// RGBA8 reads are bounded independently of the size of the export surface.
// Very wide images use horizontal tiles, typical ones use full-width strips.
export const maxTilePixels = 262_144;

export function forEachTile(width: number, height: number,
                            visit: (x: number, y: number, width: number, height: number) => void) {
  if (width <= 0 || height <= 0) return;
  const columns = Math.min(width, maxTilePixels);
  const rows = Math.floor(maxTilePixels / columns);
  for (let y = 0; y < height; y += rows) {
    const h = Math.min(rows, height - y);
    for (let x = 0; x < width; x += columns) {
      visit(x, y, Math.min(columns, width - x), h);
    }
  }
}
