import type { KingdomData, AIPersonality } from '../data/scenarios/ScenarioData';
import type { RelationEntry } from '../systems/DiplomacySystem';

export class Kingdom {
  id: number;
  nameKr: string;
  nameZh: string;
  nameEn: string;
  color: number;
  rulerOfficerId: number;
  aiPersonality: AIPersonality;
  isPlayer: boolean = false;
  isDefeated: boolean = false;

  provinceIds: number[];
  officerIds: number[] = [];

  totalGold: number = 0;
  totalFood: number = 0;

  /** otherKingdomId → 외교 관계 */
  relations: Map<number, RelationEntry> = new Map();

  constructor(data: KingdomData) {
    this.id = data.id;
    this.nameKr = data.nameKr;
    this.nameZh = data.nameZh;
    this.nameEn = data.nameEn;
    this.color = data.color;
    this.rulerOfficerId = data.rulerOfficerId;
    this.aiPersonality = data.aiPersonality;
    this.provinceIds = [...data.provinceIds];
  }
}
