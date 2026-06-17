export type OfficerSkill = 'fire' | 'flood' | 'stone' | 'taunt' | 'inspire' | 'rally';

export interface OfficerData {
  id: number;
  nameKr: string;
  nameZh: string;
  nameEn: string;
  leadership: number;
  war: number;
  intelligence: number;
  politics: number;
  charisma: number;
  skills: OfficerSkill[];
  birthYear: number;
  deathYear: number | null;
  kingdomId: number;
  provinceId: number;
}
