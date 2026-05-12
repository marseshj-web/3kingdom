import { Container, Graphics } from 'pixi.js';
import { TILE_PX } from '../core/Camera';
import type { ProvinceData } from '../data/provinces/ProvinceData';

const TERRAIN_COLORS: Record<string, number> = {
  plains: 0xc8e6a0,
  mountains: 0x9e8c6e,
  river: 0x7ec8d8,
  coast: 0x5ba3c9,
  swamp: 0x8fb88f,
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
    // init empty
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

  private drawTiles(provinces: ProvinceData[]): void {
    const bg = new Graphics();
    // ocean background
    bg.rect(0, 0, this.cols * TILE_PX, this.rows * TILE_PX);
    bg.fill(0x4a90c4);
    this.addChild(bg);

    // draw one tile per province (centered on its tile coord)
    for (const p of provinces) {
      const color = TERRAIN_COLORS[p.terrain] ?? 0xcccccc;
      const g = new Graphics();
      g.rect(p.tileX * TILE_PX + 1, p.tileY * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
      g.fill({ color, alpha: 1 });
      g.rect(p.tileX * TILE_PX, p.tileY * TILE_PX, TILE_PX, TILE_PX);
      g.stroke({ color: 0x000000, alpha: 0.2, width: 1 });
      this.addChild(g);
    }
  }

  getProvinceIdAt(tileX: number, tileY: number): number {
    if (tileY < 0 || tileY >= this.rows || tileX < 0 || tileX >= this.cols) return 0;
    return this.grid[tileY]?.[tileX] ?? 0;
  }
}
