export type TerrainType = 'plains' | 'mountains' | 'river' | 'coast' | 'swamp';

export interface ProvinceData {
  id: number;
  nameKr: string;
  nameZh: string;
  nameEn: string;
  region: string;
  tileX: number;
  tileY: number;
  adjacentIds: number[];
  terrain: TerrainType;
  wallLevel: number;
  portLevel: number;
  basePop: number;
  baseAgriculture: number;
  baseCommerce: number;
  baseTechnology: number;
  scenarioKingdomId: number;
}
