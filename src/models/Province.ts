import type { ProvinceData, TerrainType } from '../data/provinces/ProvinceData';

export class Province {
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

  kingdomId: number;
  governorId: number | null = null;

  agriculture: number;
  commerce: number;
  technology: number;
  morale: number = 60;
  stability: number = 70;

  population: number;
  food: number;
  gold: number;

  constructor(data: ProvinceData) {
    this.id = data.id;
    this.nameKr = data.nameKr;
    this.nameZh = data.nameZh;
    this.nameEn = data.nameEn;
    this.region = data.region;
    this.tileX = data.tileX;
    this.tileY = data.tileY;
    this.adjacentIds = [...data.adjacentIds];
    this.terrain = data.terrain;
    this.wallLevel = data.wallLevel;
    this.portLevel = data.portLevel;
    this.kingdomId = data.scenarioKingdomId;

    this.agriculture = data.baseAgriculture;
    this.commerce = data.baseCommerce;
    this.technology = data.baseTechnology;
    this.population = data.basePop;
    this.food = Math.floor(data.basePop * 0.3);
    this.gold = Math.floor(data.baseCommerce * 50);
  }

  monthlyFoodIncome(): number {
    return Math.floor((this.agriculture * this.population) / 5000);
  }

  monthlyGoldIncome(): number {
    return Math.floor((this.commerce * this.population) / 8000);
  }
}
