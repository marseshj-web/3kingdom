import { Container, Graphics } from 'pixi.js';
import { TILE_PX } from '../core/Camera';
import type { ProvinceData } from '../data/provinces/ProvinceData';
import type { KingdomData } from '../data/scenarios/ScenarioData';
import type { Province } from '../models/Province';
import type { Kingdom } from '../models/Kingdom';

export class ProvinceOverlay extends Container {
  private highlights: Map<number, Graphics> = new Map();
  private selected: number = 0;
  private provinceColors: Map<number, number> = new Map();

  constructor(provinces: ProvinceData[], kingdoms: KingdomData[]) {
    super();
    const kingdomByProvince = new Map<number, KingdomData>();
    for (const k of kingdoms) {
      for (const pid of k.provinceIds) {
        kingdomByProvince.set(pid, k);
        this.provinceColors.set(pid, k.color);
      }
    }

    for (const p of provinces) {
      const kingdom = kingdomByProvince.get(p.id);
      const g = new Graphics();
      this.drawProvince(g, p, kingdom?.color ?? 0x888888, false);
      g.eventMode = 'none';
      this.highlights.set(p.id, g);
      this.addChild(g);
    }
  }

  private drawProvince(g: Graphics, p: ProvinceData, color: number, selected: boolean): void {
    g.clear();
    g.rect(p.tileX * TILE_PX, p.tileY * TILE_PX, TILE_PX, TILE_PX);
    g.fill({ color, alpha: selected ? 0.65 : 0.38 });
    if (selected) {
      g.rect(p.tileX * TILE_PX, p.tileY * TILE_PX, TILE_PX, TILE_PX);
      g.stroke({ color: 0xffffff, width: 2 });
    }
  }

  select(provinceId: number, provinces: ProvinceData[], kingdoms: KingdomData[]): void {
    const prev = this.selected;
    this.selected = provinceId;

    const kingdomByProvince = new Map<number, KingdomData>();
    for (const k of kingdoms) {
      for (const pid of k.provinceIds) {
        kingdomByProvince.set(pid, k);
      }
    }

    for (const id of [prev, provinceId]) {
      if (id === 0) continue;
      const p = provinces.find(x => x.id === id);
      const g = this.highlights.get(id);
      if (!p || !g) continue;
      const k = kingdomByProvince.get(id);
      this.drawProvince(g, p, k?.color ?? 0x888888, id === this.selected);
    }
  }

  refreshOwnership(
    provinces: Map<number, Province>,
    kingdoms: Map<number, Kingdom>,
    provincesData: ProvinceData[],
    _kingdomsData: KingdomData[],
  ): void {
    // rebuild province→color map from live kingdom ownership
    const newColors = new Map<number, number>();
    for (const k of kingdoms.values()) {
      for (const pid of k.provinceIds) {
        newColors.set(pid, k.color);
      }
    }

    for (const pd of provincesData) {
      const g = this.highlights.get(pd.id);
      if (!g) continue;
      const runtimeProvince = provinces.get(pd.id);
      const color = runtimeProvince ? (newColors.get(pd.id) ?? 0x888888) : 0x888888;
      const isSelected = pd.id === this.selected;
      this.drawProvince(g, pd, color, isSelected);
    }

    this.provinceColors = newColors;
  }
}
