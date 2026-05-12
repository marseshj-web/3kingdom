import type { GameState } from '../models/GameState';
import { Army } from '../models/Army';
import type { Province } from '../models/Province';
import { bus } from '../core/EventBus';

export interface RaiseArmyOptions {
  provinceId: number;
  commanderOfficerId: number;
  soldiers: number;
  foodCost: number;
  goldCost: number;
}

export interface MarchResult {
  armyId: number;
  fromProvinceId: number;
  toProvinceId: number;
}

const TERRAIN_SUPPLY_DRAIN: Record<string, number> = {
  plains: 5,
  mountains: 12,
  river: 8,
  coast: 6,
  swamp: 15,
};

export class MilitarySystem {
  raiseArmy(state: GameState, opts: RaiseArmyOptions): Army | null {
    const province = state.provinces.get(opts.provinceId);
    if (!province) return null;
    if (province.kingdomId !== state.playerKingdomId) return null;
    if (province.food < opts.foodCost || province.gold < opts.goldCost) return null;

    province.food -= opts.foodCost;
    province.gold -= opts.goldCost;

    const army = new Army(state.playerKingdomId, opts.commanderOfficerId, opts.provinceId);
    army.addUnit(opts.commanderOfficerId, 'infantry', Math.floor(opts.soldiers * 0.6));
    army.addUnit(opts.commanderOfficerId, 'cavalry', Math.floor(opts.soldiers * 0.25));
    army.addUnit(opts.commanderOfficerId, 'archer', Math.floor(opts.soldiers * 0.15));

    state.armies.set(army.id, army);
    bus.emit<{ army: Army }>('army:created', { army });
    return army;
  }

  issueMarshOrder(state: GameState, armyId: number, targetProvinceId: number): boolean {
    const army = state.armies.get(armyId);
    if (!army || army.kingdomId !== state.playerKingdomId) return false;

    const province = state.provinces.get(army.provinceId);
    if (!province || !province.adjacentIds.includes(targetProvinceId)) return false;

    army.moveOrderThisTurn = targetProvinceId;
    bus.emit('army:order:march', { armyId, targetProvinceId });
    return true;
  }

  cancelMarchOrder(state: GameState, armyId: number): void {
    const army = state.armies.get(armyId);
    if (army) army.moveOrderThisTurn = null;
  }

  processPlayerMarches(state: GameState): MarchResult[] {
    const results: MarchResult[] = [];
    for (const army of state.armies.values()) {
      if (army.kingdomId !== state.playerKingdomId) continue;
      if (!army.moveOrderThisTurn) continue;

      const from = army.provinceId;
      const to = army.moveOrderThisTurn;
      const targetProvince = state.provinces.get(to);
      if (!targetProvince) { army.moveOrderThisTurn = null; continue; }

      this.doMarch(army, from, to, targetProvince);
      results.push({ armyId: army.id, fromProvinceId: from, toProvinceId: to });
      bus.emit<MarchResult>('army:marched', { armyId: army.id, fromProvinceId: from, toProvinceId: to });
    }
    return results;
  }

  processAIMarches(state: GameState, kingdomId: number): MarchResult[] {
    const results: MarchResult[] = [];
    for (const army of state.armies.values()) {
      if (army.kingdomId !== kingdomId) continue;
      if (!army.targetProvinceId) continue;

      const from = army.provinceId;
      const target = army.targetProvinceId;
      const targetProvince = state.provinces.get(target);
      if (!targetProvince) { army.targetProvinceId = null; continue; }

      this.doMarch(army, from, target, targetProvince);
      results.push({ armyId: army.id, fromProvinceId: from, toProvinceId: target });
      bus.emit<MarchResult>('army:marched', { armyId: army.id, fromProvinceId: from, toProvinceId: target });
    }
    return results;
  }

  private doMarch(army: Army, _from: number, to: number, targetProvince: Province): void {
    // supply drain based on destination terrain
    const drain = TERRAIN_SUPPLY_DRAIN[targetProvince.terrain] ?? 8;
    army.supplyLevel = Math.max(0, army.supplyLevel - drain);
    army.provinceId = to;
    army.moveOrderThisTurn = null;
    // clear persistent target once arrived
    if (army.targetProvinceId === to) army.targetProvinceId = null;
    army.status = 'stationed';
  }

  processSupplyDrain(state: GameState): void {
    for (const army of state.armies.values()) {
      if (army.status === 'stationed') {
        const province = state.provinces.get(army.provinceId);
        // stationed armies drain food from their province
        if (province && province.kingdomId === army.kingdomId) {
          const drain = Math.floor(army.totalSoldiers / 100);
          province.food = Math.max(0, province.food - drain);
        }
      }
      // gradual supply decay for all armies
      if (army.supplyLevel < 100) {
        army.supplyLevel = Math.min(100, army.supplyLevel + 3);
      }
    }
  }

  disbandArmy(state: GameState, armyId: number): void {
    const army = state.armies.get(armyId);
    if (!army || army.kingdomId !== state.playerKingdomId) return;
    state.armies.delete(armyId);
    bus.emit('army:disbanded', { armyId });
  }
}
