import type { GameState } from '../models/GameState';
import type { Army } from '../models/Army';
import { bus } from '../core/EventBus';

export interface BattleReport {
  provinceId: number;
  attackerKingdomId: number;
  defenderKingdomId: number;
  attackerPower: number;
  defenderPower: number;
  attackerWon: boolean;
  attackerLost: number;
  defenderLost: number;
  provinceCaptured: boolean;
}

export class CombatResolver {
  resolveAllBattles(state: GameState): BattleReport[] {
    const reports: BattleReport[] = [];

    // group armies by province
    const byProvince = new Map<number, Army[]>();
    for (const army of state.armies.values()) {
      const list = byProvince.get(army.provinceId) ?? [];
      list.push(army);
      byProvince.set(army.provinceId, list);
    }

    for (const [provinceId, armies] of byProvince.entries()) {
      const kingdoms = [...new Set(armies.map(a => a.kingdomId))];
      if (kingdoms.length < 2) continue; // no conflict

      const province = state.provinces.get(provinceId);
      if (!province) continue;

      // pick the two largest forces
      const sorted = armies.slice().sort((a, b) => b.combatPower - a.combatPower);
      const attackers = sorted.filter(a => a.kingdomId !== province.kingdomId);
      const defenders = sorted.filter(a => a.kingdomId === province.kingdomId);

      if (attackers.length === 0 || defenders.length === 0) continue;

      const report = this.resolveBattle(state, provinceId, attackers, defenders);
      reports.push(report);
      bus.emit<BattleReport>('combat:resolved', report);
    }

    return reports;
  }

  private resolveBattle(
    state: GameState,
    provinceId: number,
    attackers: Army[],
    defenders: Army[],
  ): BattleReport {
    const province = state.provinces.get(provinceId)!;

    const attackerPowerRaw = attackers.reduce((s, a) => s + a.combatPower, 0);
    const defenderPowerRaw = defenders.reduce((s, a) => s + a.combatPower, 0);

    // wall bonus for defender
    const wallBonus = 1 + province.wallLevel * 0.35;
    const defenderPower = defenderPowerRaw * wallBonus;

    const attackerKingdomId = attackers[0].kingdomId;
    const defenderKingdomId = defenders[0].kingdomId;

    const attackerWon = attackerPowerRaw > defenderPower;

    // casualty calculation: loser loses more
    const winRatio = attackerWon
      ? attackerPowerRaw / Math.max(1, defenderPower)
      : defenderPower / Math.max(1, attackerPowerRaw);

    const loserCasualtyRate = Math.min(0.6, 0.3 + 0.1 / winRatio);
    const winnerCasualtyRate = loserCasualtyRate * 0.4;

    let attackerLost = 0;
    let defenderLost = 0;

    if (attackerWon) {
      for (const a of attackers) {
        const before = a.totalSoldiers;
        a.takeCasualties(winnerCasualtyRate);
        attackerLost += before - a.totalSoldiers;
      }
      for (const d of defenders) {
        const before = d.totalSoldiers;
        d.takeCasualties(loserCasualtyRate);
        defenderLost += before - d.totalSoldiers;
      }
      // remove dead armies
      for (const d of defenders) {
        if (!d.isAlive) state.armies.delete(d.id);
      }
    } else {
      for (const d of defenders) {
        const before = d.totalSoldiers;
        d.takeCasualties(winnerCasualtyRate);
        defenderLost += before - d.totalSoldiers;
      }
      for (const a of attackers) {
        const before = a.totalSoldiers;
        a.takeCasualties(loserCasualtyRate);
        attackerLost += before - a.totalSoldiers;
      }
      // repel attackers: move them back
      for (const a of attackers) {
        if (!a.isAlive) {
          state.armies.delete(a.id);
        } else {
          // retreat — find a friendly adjacent province
          const fromProvince = state.provinces.get(a.provinceId);
          const retreat = fromProvince?.adjacentIds.find(id => {
            const p = state.provinces.get(id);
            return p && p.kingdomId === a.kingdomId;
          });
          if (retreat) a.provinceId = retreat;
          a.supplyLevel = Math.max(10, a.supplyLevel - 20);
        }
      }
    }

    // province capture
    let provinceCaptured = false;
    if (attackerWon) {
      const oldKingdomId = province.kingdomId;
      const newKingdomId = attackerKingdomId;

      province.kingdomId = newKingdomId;
      province.stability = Math.max(20, province.stability - 30);
      province.morale = Math.max(20, province.morale - 20);

      const oldKingdom = state.kingdoms.get(oldKingdomId);
      const newKingdom = state.kingdoms.get(newKingdomId);
      if (oldKingdom) {
        const idx = oldKingdom.provinceIds.indexOf(provinceId);
        if (idx !== -1) oldKingdom.provinceIds.splice(idx, 1);
      }
      if (newKingdom && !newKingdom.provinceIds.includes(provinceId)) {
        newKingdom.provinceIds.push(provinceId);
      }

      provinceCaptured = true;
    }

    state.recalcKingdomTotals();

    return {
      provinceId,
      attackerKingdomId,
      defenderKingdomId,
      attackerPower: attackerPowerRaw,
      defenderPower,
      attackerWon,
      attackerLost,
      defenderLost,
      provinceCaptured,
    };
  }
}
