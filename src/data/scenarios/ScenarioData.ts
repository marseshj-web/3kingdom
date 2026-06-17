export type AIPersonality = 'aggressive' | 'defensive' | 'expansionist' | 'diplomatic';

export interface KingdomData {
  id: number;
  nameKr: string;
  nameZh: string;
  nameEn: string;
  color: number;
  rulerOfficerId: number;
  aiPersonality: AIPersonality;
  provinceIds: number[];
}

export interface ScenarioData {
  id: string;
  nameKr: string;
  nameZh: string;
  nameEn: string;
  year: number;
  month: number;
  description: string;
  kingdoms: KingdomData[];
}
