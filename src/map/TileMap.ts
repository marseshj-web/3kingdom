import { Container, Graphics } from 'pixi.js';
import { TILE_PX } from '../core/Camera';
import type { ProvinceData } from '../data/provinces/ProvinceData';

const TERRAIN_COLORS: Record<string, number> = {
  plains:    0xc8e6a0,
  mountains: 0xa89878,
  river:     0x7ec8d8,
  coast:     0x5ba3c9,
  swamp:     0x8fb88f,
};

// Tiles that should be drawn as "inner land" (background between provinces)
// Row → [minCol, maxCol] (inclusive)
const LAND_ROWS: Record<number, [number, number]> = {
  0:  [6, 18],
  1:  [6, 19],
  2:  [6, 17],
  3:  [7, 17],
  4:  [8, 17],
  5:  [8, 17],
  6:  [8, 15],
  7:  [6, 17],
  8:  [6, 16],
  9:  [6, 16],
  10: [6, 16],
  11: [7, 16],
  12: [7, 17],
  13: [7, 16],
  14: [7, 18],
  15: [7, 15],
  16: [8, 14],
  17: [9, 12],
};

export class TileMap extends Container {
  private grid: number[][] = [];
  private cols: number;
  private rows: number;

  constructor(cols: number, rows: number, provinces: ProvinceData[]) {
    super();
    this.cols = cols;
    this.rows = rows;
    this.buildGrid(provinces);
    this.drawTiles(provinces);
  }

  private buildGrid(provinces: ProvinceData[]): void {
    for (let y = 0; y < this.rows; y++) {
      this.grid[y] = [];
      for (let x = 0; x < this.cols; x++) {
        this.grid[y][x] = 0;
      }
    }
    for (const p of provinces) {
      if (p.tileY < this.rows && p.tileX < this.cols) {
        this.grid[p.tileY][p.tileX] = p.id;
      }
    }
  }

  private isLandTile(x: number, y: number): boolean {
    const range = LAND_ROWS[y];
    if (!range) return false;
    return x >= range[0] && x <= range[1];
  }

  private drawTiles(provinces: ProvinceData[]): void {
    const provinceSet = new Set(provinces.map(p => `${p.tileX},${p.tileY}`));

    // Ocean background (entire grid)
    const ocean = new Graphics();
    ocean.rect(0, 0, this.cols * TILE_PX, this.rows * TILE_PX);
    ocean.fill(0x4a7ab5);
    this.addChild(ocean);

    // Inner land background (non-province land tiles)
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this.isLandTile(x, y)) continue;
        if (provinceSet.has(`${x},${y}`)) continue; // province tile drawn separately

        const g = new Graphics();
        g.rect(x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
        g.fill({ color: 0xd4c4a0, alpha: 1 });
        this.addChild(g);
      }
    }

    // Province tiles — full size, no gap
    for (const p of provinces) {
      const color = TERRAIN_COLORS[p.terrain] ?? 0xcccccc;
      const g = new Graphics();
      g.rect(p.tileX * TILE_PX, p.tileY * TILE_PX, TILE_PX, TILE_PX);
      g.fill({ color, alpha: 1 });
      this.addChild(g);
    }

    // Subtle grid lines only over land tiles
    const grid = new Graphics();
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this.isLandTile(x, y)) continue;
        grid.rect(x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
        grid.stroke({ color: 0x000000, alpha: 0.08, width: 1 });
      }
    }
    this.addChild(grid);
  }

  getProvinceIdAt(tileX: number, tileY: number): number {
    if (tileY < 0 || tileY >= this.rows || tileX < 0 || tileX >= this.cols) return 0;
    return this.grid[tileY]?.[tileX] ?? 0;
  }
}
