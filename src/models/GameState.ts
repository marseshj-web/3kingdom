import { Officer } from './Officer';
import { Province } from './Province';
import { Kingdom } from './Kingdom';
import { Army, resetArmyIdCounter } from './Army';
import { Unit, resetUnitIdCounter } from './Unit';
import type { OfficerData } from '../data/officers/OfficerData';
import type { ProvinceData } from '../data/provinces/ProvinceData';
import type { ScenarioData, KingdomData } from '../data/scenarios/ScenarioData';
import type { RelationEntry, DiplomaticState } from '../systems/DiplomacySystem';
import type { OfficerTask } from './Officer';
import type { UnitType } from './Unit';
import type { ArmyStatus } from './Army';

export type GamePhase =
  | 'internal_affairs'
  | 'military'
  | 'diplomacy'
  | 'ai_turn'
  | 'event';

export interface SavedGameState {
  version: number;
  scenarioId: string;
  year: number;
  month: number;
  phase: GamePhase;
  playerKingdomId: number;
  firedEvents: string[];
  officers: Array<{
    id: number;
    kingdomId: number;
    provinceId: number;
    loyalty: number;
    health: number;
    taskAssignment: OfficerTask | null;
    skills?: string[];
  }>;
  provinces: Array<{
    id: number;
    kingdomId: number;
    governorId: number | null;
    agriculture: number;
    commerce: number;
    technology: number;
    morale: number;
    stability: number;
    population: number;
    food: number;
    gold: number;
    wallLevel: number;
    portLevel: number;
  }>;
  kingdoms: Array<{
    id: number;
    provinceIds: number[];
    officerIds: number[];
    isDefeated: boolean;
    rulerOfficerId: number;
    totalGold: number;
    totalFood: number;
    relations: Array<{
      otherKingdomId: number;
      state: DiplomaticState;
      attitude: number;
      truceUntilMonth: number | null;
    }>;
  }>;
  armies: Array<{
    id: number;
    kingdomId: number;
    commanderOfficerId: number;
    provinceId: number;
    targetProvinceId: number | null;
    supplyLevel: number;
    status: ArmyStatus;
    moveOrderThisTurn: number | null;
    units: Array<{
      id: number;
      type: UnitType;
      soldiers: number;
      maxSoldiers: number;
      morale: number;
      commanderOfficerId: number;
    }>;
  }>;
}

const SAVE_VERSION = 1;

export class GameState {
  scenarioId: string;
  year: number;
  month: number;
  phase: GamePhase = 'internal_affairs';

  playerKingdomId: number;
  activeKingdomId: number;

  /** EventSystem이 발동시킨 oneShot 이벤트 ID들 (직렬화 대상) */
  firedEvents: Set<string> = new Set();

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
    this.scenarioId = scenario.id;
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

  serialize(): SavedGameState {
    return {
      version: SAVE_VERSION,
      scenarioId: this.scenarioId,
      year: this.year,
      month: this.month,
      phase: this.phase,
      playerKingdomId: this.playerKingdomId,
      firedEvents: [...this.firedEvents],
      officers: [...this.officers.values()].map(o => ({
        id: o.id,
        kingdomId: o.kingdomId,
        provinceId: o.provinceId,
        loyalty: o.loyalty,
        health: o.health,
        taskAssignment: o.taskAssignment,
      })),
      provinces: [...this.provinces.values()].map(p => ({
        id: p.id,
        kingdomId: p.kingdomId,
        governorId: p.governorId,
        agriculture: p.agriculture,
        commerce: p.commerce,
        technology: p.technology,
        morale: p.morale,
        stability: p.stability,
        population: p.population,
        food: p.food,
        gold: p.gold,
        wallLevel: p.wallLevel,
        portLevel: p.portLevel,
      })),
      kingdoms: [...this.kingdoms.values()].map(k => ({
        id: k.id,
        provinceIds: [...k.provinceIds],
        officerIds: [...k.officerIds],
        isDefeated: k.isDefeated,
        rulerOfficerId: k.rulerOfficerId,
        totalGold: k.totalGold,
        totalFood: k.totalFood,
        relations: [...k.relations.entries()].map(([otherKingdomId, r]) => ({
          otherKingdomId,
          state: r.state,
          attitude: r.attitude,
          truceUntilMonth: r.truceUntilMonth,
        })),
      })),
      armies: [...this.armies.values()].map(a => ({
        id: a.id,
        kingdomId: a.kingdomId,
        commanderOfficerId: a.commanderOfficerId,
        provinceId: a.provinceId,
        targetProvinceId: a.targetProvinceId,
        supplyLevel: a.supplyLevel,
        status: a.status,
        moveOrderThisTurn: a.moveOrderThisTurn,
        units: a.units.map(u => ({
          id: u.id,
          type: u.type,
          soldiers: u.soldiers,
          maxSoldiers: u.maxSoldiers,
          morale: u.morale,
          commanderOfficerId: u.commanderOfficerId,
        })),
      })),
    };
  }

  /**
   * 저장 데이터를 기반으로 새 GameState 인스턴스를 만든다.
   * 시나리오/지역/무장 기본 데이터는 외부에서 다시 주입한다.
   */
  static deserialize(
    saved: SavedGameState,
    scenario: ScenarioData,
    provincesData: ProvinceData[],
    officersData: OfficerData[],
  ): GameState {
    if (saved.version !== SAVE_VERSION) {
      throw new Error(`Save version mismatch: ${saved.version} (expected ${SAVE_VERSION})`);
    }
    if (saved.scenarioId !== scenario.id) {
      throw new Error(`Save scenario mismatch: ${saved.scenarioId} vs ${scenario.id}`);
    }

    const state = new GameState(scenario, provincesData, officersData, saved.playerKingdomId);
    state.year = saved.year;
    state.month = saved.month;
    state.phase = saved.phase;
    state.firedEvents = new Set(saved.firedEvents ?? []);

    // 1. 군현 상태 복원
    for (const ps of saved.provinces) {
      const p = state.provinces.get(ps.id);
      if (!p) continue;
      p.kingdomId = ps.kingdomId;
      p.governorId = ps.governorId;
      p.agriculture = ps.agriculture;
      p.commerce = ps.commerce;
      p.technology = ps.technology;
      p.morale = ps.morale;
      p.stability = ps.stability;
      p.population = ps.population;
      p.food = ps.food;
      p.gold = ps.gold;
      p.wallLevel = ps.wallLevel;
      p.portLevel = ps.portLevel;
    }

    // 2. 무장 상태 복원 (기본 능력치는 원본 데이터 그대로 사용)
    //    저장 시점에 죽은 무장은 다시 살리지 않음 — 저장된 ID만 유지
    const savedOfficerIds = new Set(saved.officers.map(o => o.id));
    for (const oid of [...state.officers.keys()]) {
      if (!savedOfficerIds.has(oid)) state.officers.delete(oid);
    }
    for (const os of saved.officers) {
      const o = state.officers.get(os.id);
      if (!o) continue;
      o.kingdomId = os.kingdomId;
      o.provinceId = os.provinceId;
      o.loyalty = os.loyalty;
      o.health = os.health;
      o.taskAssignment = os.taskAssignment;
    }

    // 3. 세력 복원 (relations, isDefeated, officerIds)
    for (const ks of saved.kingdoms) {
      const k = state.kingdoms.get(ks.id);
      if (!k) continue;
      k.provinceIds = [...ks.provinceIds];
      k.officerIds = [...ks.officerIds];
      k.isDefeated = ks.isDefeated;
      k.rulerOfficerId = ks.rulerOfficerId;
      k.totalGold = ks.totalGold;
      k.totalFood = ks.totalFood;
      k.relations.clear();
      for (const r of ks.relations) {
        const entry: RelationEntry = {
          state: r.state,
          attitude: r.attitude,
          truceUntilMonth: r.truceUntilMonth,
        };
        k.relations.set(r.otherKingdomId, entry);
      }
    }

    // 4. 부대 복원 — 새 Army 인스턴스를 만들고 ID/units 그대로 이식
    state.armies.clear();
    let maxArmyId = 100;
    let maxUnitId = 1000;
    for (const as of saved.armies) {
      const army = new Army(as.kingdomId, as.commanderOfficerId, as.provinceId);
      army.id = as.id;
      army.targetProvinceId = as.targetProvinceId;
      army.supplyLevel = as.supplyLevel;
      army.status = as.status;
      army.moveOrderThisTurn = as.moveOrderThisTurn;
      army.units = as.units.map(us => {
        const u = new Unit(army.id, us.commanderOfficerId, us.type, us.soldiers);
        u.id = us.id;
        u.maxSoldiers = us.maxSoldiers;
        u.morale = us.morale;
        if (us.id >= maxUnitId) maxUnitId = us.id + 1;
        return u;
      });
      if (as.id >= maxArmyId) maxArmyId = as.id + 1;
      state.armies.set(army.id, army);
    }

    // ID 카운터 갱신 (다음 신규 군 생성 시 충돌 방지)
    resetArmyIdCounter(maxArmyId);
    resetUnitIdCounter(maxUnitId);

    state.recalcKingdomTotals();
    return state;
  }
}
