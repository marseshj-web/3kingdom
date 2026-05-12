import { Officer } from './Officer';
import { Province } from './Province';
import { Kingdom } from './Kingdom';
import { Army } from './Army';
import type { OfficerData } from '../data/officers/OfficerData';
import type { ProvinceData } from '../data/provinces/ProvinceData';
import type { ScenarioData, KingdomData } from '../data/scenarios/ScenarioData';

export type GamePhase =
  | 'internal_affairs'
  | 'military'
  | 'diplomacy'
  | 'ai_turn'
  | 'event';

export class GameState {
  year: number;
  month: number;
  phase: GamePhase = 'internal_affairs';

  playerKingdomId: number;
  activeKingdomId: number;

  officers: Map<number, Officer> = new Map();
  provinces: Map<number, Province> = new Map();
  kingdoms: Map<number, Kingdom> = new Map();
  armies: Map<number, Army> = new Map();

  constructor(
    scenario: ScenarioData,
    provincesData: ProvinceData[],
    officersData: OfficerData[],
    playerKingdomId: number,
  ) {
    this.year = scenario.year;
    this.month = scenario.month;
    this.playerKingdomId = playerKingdomId;
    this.activeKingdomId = playerKingdomId;

    for (const pd of provincesData) {
      this.provinces.set(pd.id, new Province(pd));
    }

    for (const kd of scenario.kingdoms) {
      const k = new Kingdom(kd as KingdomData);
      k.isPlayer = k.id === playerKingdomId;
      this.kingdoms.set(k.id, k);
    }

    for (const od of officersData) {
      const o = new Officer(od, scenario.year);
      if (!o.isAlive(scenario.year)) continue;
      this.officers.set(o.id, o);
      const kingdom = this.kingdoms.get(o.kingdomId);
      if (kingdom) kingdom.officerIds.push(o.id);
    }

    this.recalcKingdomTotals();
  }

  recalcKingdomTotals(): void {
    for (const k of this.kingdoms.values()) {
      k.totalFood = 0;
      k.totalGold = 0;
      for (const pid of k.provinceIds) {
        const p = this.provinces.get(pid);
        if (p) {
          k.totalFood += p.food;
          k.totalGold += p.gold;
        }
      }
    }
  }

  get playerKingdom(): Kingdom | undefined {
    return this.kingdoms.get(this.playerKingdomId);
  }

  get dateLabel(): string {
    return `${this.year}년 ${this.month}월`;
  }

  officersInProvince(provinceId: number): Officer[] {
    return [...this.officers.values()].filter(
      o => o.provinceId === provinceId && o.kingdomId === this.playerKingdomId
    );
  }

  armiesInProvince(provinceId: number): Army[] {
    return [...this.armies.values()].filter(a => a.provinceId === provinceId);
  }

  playerArmiesInProvince(provinceId: number): Army[] {
    return this.armiesInProvince(provinceId).filter(a => a.kingdomId === this.playerKingdomId);
  }

  serialize(): object {
    return {
      year: this.year,
      month: this.month,
      phase: this.phase,
      playerKingdomId: this.playerKingdomId,
      officers: [...this.officers.entries()].map(([, o]) => ({
        id: o.id, loyalty: o.loyalty, health: o.health,
        kingdomId: o.kingdomId, provinceId: o.provinceId,
        taskAssignment: o.taskAssignment,
      })),
      provinces: [...this.provinces.entries()].map(([, p]) => ({
        id: p.id, kingdomId: p.kingdomId, governorId: p.governorId,
        agriculture: p.agriculture, commerce: p.commerce, technology: p.technology,
        morale: p.morale, stability: p.stability,
        population: p.population, food: p.food, gold: p.gold,
      })),
      kingdoms: [...this.kingdoms.entries()].map(([, k]) => ({
        id: k.id, provinceIds: k.provinceIds, officerIds: k.officerIds,
        totalGold: k.totalGold, totalFood: k.totalFood,
      })),
      armies: [...this.armies.entries()].map(([, a]) => ({
        id: a.id, kingdomId: a.kingdomId, commanderOfficerId: a.commanderOfficerId,
        provinceId: a.provinceId, targetProvinceId: a.targetProvinceId,
        supplyLevel: a.supplyLevel, status: a.status,
        soldiers: a.totalSoldiers,
      })),
    };
  }
}
