import type { KingdomData, AIPersonality } from '../data/scenarios/ScenarioData';

export class Kingdom {
  id: number;
  nameZh: string;
  nameEn: string;
  color: number;
  rulerOfficerId: number;
  aiPersonality: AIPersonality;
  isPlayer: boolean = false;

  provinceIds: number[];
  officerIds: number[] = [];

  totalGold: number = 0;
  totalFood: number = 0;

  constructor(data: KingdomData) {
    this.id = data.id;
    this.nameZh = data.nameZh;
    this.nameEn = data.nameEn;
    this.color = data.color;
    this.rulerOfficerId = data.rulerOfficerId;
    this.aiPersonality = data.aiPersonality;
    this.provinceIds = [...data.provinceIds];
  }
}
