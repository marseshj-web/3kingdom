import { Container, Graphics } from 'pixi.js';
import { TILE_PX } from '../core/Camera';
import type { ProvinceData } from '../data/provinces/ProvinceData';
import type { KingdomData } from '../data/scenarios/ScenarioData';
import type { Province } from '../models/Province';
import type { Kingdom } from '../models/Kingdom';

export class ProvinceOverlay extends Container {
  private highlights: Map<number, Graphics> = new Map();
  private borderLayer: Graphics;
  private selected: number = 0;
  private provinceColors: Map<number, number> = new Map();
  private provincesDataMap: Map<number, ProvinceData> = new Map();
  private playerKingdomId: number;

  constructor(
    provinces: ProvinceData[],
    kingdoms: KingdomData[],
    playerKingdomId: number,
  ) {
    super();
    this.playerKingdomId = playerKingdomId;

    for (const p of provinces) {
      this.provincesDataMap.set(p.id, p);
    }

    const kingdomByProvince = new Map<number, KingdomData>();
    for (const k of kingdoms) {
      for (const pid of k.provinceIds) {
        kingdomByProvince.set(pid, k);
        this.provinceColors.set(pid, k.color);
      }
    }

    // Province fill layer
    for (const p of provinces) {
      const kingdom = kingdomByProvince.get(p.id);
      const g = new Graphics();
      const isPlayer = kingdom?.id === playerKingdomId;
      this.drawProvince(g, p, kingdom?.color ?? 0x888888, false, isPlayer);
      g.eventMode = 'none';
      this.highlights.set(p.id, g);
      this.addChild(g);
    }

    // Border layer (on top of fills)
    this.borderLayer = new Graphics();
    this.addChild(this.borderLayer);

    this.drawBorders(provinces, kingdoms, playerKingdomId);
  }

  private drawProvince(
    g: Graphics,
    p: ProvinceData,
    color: number,
    selected: boolean,
    isPlayer: boolean,
  ): void {
    g.clear();
    // Fill
    const alpha = isPlayer ? 0.55 : (selected ? 0.65 : 0.40);
    g.rect(p.tileX * TILE_PX, p.tileY * TILE_PX, TILE_PX, TILE_PX);
    g.fill({ color, alpha });

    // Selection highlight
    if (selected) {
      g.rect(p.tileX * TILE_PX, p.tileY * TILE_PX, TILE_PX, TILE_PX);
      g.stroke({ color: 0xffffff, width: 2 });
    }
  }

  private drawBorders(
    provinces: ProvinceData[],
    kingdoms: KingdomData[],
    playerKingdomId: number,
  ): void {
    const g = this.borderLayer;
    g.clear();

    const kingdomByProvince = new Map<number, number>(); // provinceId → kingdomId
    for (const k of kingdoms) {
      for (const pid of k.provinceIds) {
        kingdomByProvince.set(pid, k.id);
      }
    }

    const posMap = new Map<string, ProvinceData>();
    for (const p of provinces) {
      posMap.set(`${p.tileX},${p.tileY}`, p);
    }

    // Draw kingdom borders between tile-adjacent provinces of different kingdoms
    const drawn = new Set<string>();
    for (const p of provinces) {
      const pkId = kingdomByProvince.get(p.id) ?? 0;
      // Check right neighbor and bottom neighbor
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const neighbor = posMap.get(`${p.tileX + dx},${p.tileY + dy}`);
        if (!neighbor) continue;
        const nkId = kingdomByProvince.get(neighbor.id) ?? 0;
        if (pkId === nkId) continue;

        const edgeKey = [p.id, neighbor.id].sort().join('-');
        if (drawn.has(edgeKey)) continue;
        drawn.add(edgeKey);

        // Determine edge line coordinates
        const isVertical = dx === 1; // vertical line between left and right
        if (isVertical) {
          const lineX = (p.tileX + 1) * TILE_PX;
          const lineY1 = p.tileY * TILE_PX;
          const lineY2 = (p.tileY + 1) * TILE_PX;
          g.moveTo(lineX, lineY1);
          g.lineTo(lineX, lineY2);
        } else {
          const lineX1 = p.tileX * TILE_PX;
          const lineX2 = (p.tileX + 1) * TILE_PX;
          const lineY = (p.tileY + 1) * TILE_PX;
          g.moveTo(lineX1, lineY);
          g.lineTo(lineX2, lineY);
        }
        g.stroke({ color: 0x1a0e00, width: 2, alpha: 0.7 });
      }
    }

    // Player territory outline — gold border on all outer edges of player provinces
    const playerProvinces = provinces.filter(
      p => (kingdomByProvince.get(p.id) ?? 0) === playerKingdomId,
    );
    const playerSet = new Set(playerProvinces.map(p => `${p.tileX},${p.tileY}`));

    for (const p of playerProvinces) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nKey = `${p.tileX + dx},${p.tileY + dy}`;
        if (playerSet.has(nKey)) continue; // same kingdom neighbor — no border needed

        // Draw gold border on this edge
        if (dx === 1) {
          g.moveTo((p.tileX + 1) * TILE_PX, p.tileY * TILE_PX);
          g.lineTo((p.tileX + 1) * TILE_PX, (p.tileY + 1) * TILE_PX);
        } else if (dx === -1) {
          g.moveTo(p.tileX * TILE_PX, p.tileY * TILE_PX);
          g.lineTo(p.tileX * TILE_PX, (p.tileY + 1) * TILE_PX);
        } else if (dy === 1) {
          g.moveTo(p.tileX * TILE_PX, (p.tileY + 1) * TILE_PX);
          g.lineTo((p.tileX + 1) * TILE_PX, (p.tileY + 1) * TILE_PX);
        } else {
          g.moveTo(p.tileX * TILE_PX, p.tileY * TILE_PX);
          g.lineTo((p.tileX + 1) * TILE_PX, p.tileY * TILE_PX);
        }
        g.stroke({ color: 0xf5c842, width: 2.5, alpha: 0.9 });
      }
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
      const isPlayer = k?.id === this.playerKingdomId;
      this.drawProvince(g, p, k?.color ?? 0x888888, id === this.selected, isPlayer);
    }
  }

  refreshOwnership(
    _provinces: Map<number, Province>,
    kingdoms: Map<number, Kingdom>,
    provincesData: ProvinceData[],
    kingdomsData: KingdomData[],
  ): void {
    const newColors = new Map<number, number>();
    const kingdomByProvince = new Map<number, number>();
    for (const k of kingdoms.values()) {
      for (const pid of k.provinceIds) {
        newColors.set(pid, k.color);
        kingdomByProvince.set(pid, k.id);
      }
    }

    for (const pd of provincesData) {
      const g = this.highlights.get(pd.id);
      if (!g) continue;
      const color = newColors.get(pd.id) ?? 0x888888;
      const isSelected = pd.id === this.selected;
      const isPlayer = (kingdomByProvince.get(pd.id) ?? 0) === this.playerKingdomId;
      this.drawProvince(g, pd, color, isSelected, isPlayer);
    }

    this.provinceColors = newColors;
    this.drawBorders(provincesData, kingdomsData, this.playerKingdomId);
  }
}
