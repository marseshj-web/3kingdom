import type { OfficerData, OfficerSkill } from '../data/officers/OfficerData';

export class Officer {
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
  loyalty: number = 80;
  health: number = 100;
  age: number = 0;

  taskAssignment: OfficerTask | null = null;

  constructor(data: OfficerData, currentYear: number) {
    this.id = data.id;
    this.nameKr = data.nameKr;
    this.nameZh = data.nameZh;
    this.nameEn = data.nameEn;
    this.leadership = data.leadership;
    this.war = data.war;
    this.intelligence = data.intelligence;
    this.politics = data.politics;
    this.charisma = data.charisma;
    this.skills = [...data.skills];
    this.birthYear = data.birthYear;
    this.deathYear = data.deathYear;
    this.kingdomId = data.kingdomId;
    this.provinceId = data.provinceId;
    this.age = currentYear - data.birthYear;
  }

  get displayName(): string { return this.nameKr; }

  isAlive(year: number): boolean {
    return this.deathYear === null || year <= this.deathYear;
  }
}

export type OfficerTask =
  | 'agriculture'
  | 'commerce'
  | 'technology'
  | 'stability'
  | 'training'
  | 'recruit';
