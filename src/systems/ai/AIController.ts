import type { GameState } from '../../models/GameState';
import type { Kingdom } from '../../models/Kingdom';
import { Army } from '../../models/Army';
import { MilitarySystem } from '../MilitarySystem';
import { InternalAffairsSystem } from '../InternalAffairsSystem';

const militarySys = new MilitarySystem();
const iaSys = new InternalAffairsSystem();

export class AIController {
  processTurn(state: GameState, kingdom: Kingdom): void {
    this.processInternalAffairs(state, kingdom);
    this.processMilitary(state, kingdom);
  }

  private processInternalAffairs(state: GameState, kingdom: Kingdom): void {
    // auto-assign officers in each province to the lowest stat task
    for (const provinceId of kingdom.provinceIds) {
      const province = state.provinces.get(provinceId);
      if (!province) continue;

      const officers = [...state.officers.values()].filter(
        o => o.kingdomId === kingdom.id && o.provinceId === provinceId && !o.taskAssignment
      );

      for (const officer of officers) {
        // pick task for the lowest stat
        const stats: { task: 'agriculture' | 'commerce' | 'technology' | 'stability'; val: number }[] = [
          { task: 'agriculture', val: province.agriculture },
          { task: 'commerce', val: province.commerce },
          { task: 'technology', val: province.technology },
          { task: 'stability', val: province.stability },
        ];
        const lowest = stats.sort((a, b) => a.val - b.val)[0];
        officer.taskAssignment = lowest.task;
      }
    }

    // AI actually processes its tasks immediately (same turn)
    const savedKingdom = state.playerKingdomId;
    // temporarily set active to AI kingdom to allow processing
    state.activeKingdomId = kingdom.id;

    // process IA for AI provinces
    for (const provinceId of kingdom.provinceIds) {
      const province = state.provinces.get(provinceId);
      if (!province) continue;
      const officers = [...state.officers.values()].filter(
        o => o.kingdomId === kingdom.id && o.provinceId === provinceId && o.taskAssignment
      );
      for (const officer of officers) {
        if (!officer.taskAssignment) continue;
        // use internal method pattern — apply task manually
        const task = officer.taskAssignment;
        const base = Math.floor((task === 'technology' ? officer.intelligence : task === 'stability' ? officer.charisma : officer.politics) / 10);
        if (task === 'agriculture') province.agriculture = Math.min(100, province.agriculture + base);
        else if (task === 'commerce') province.commerce = Math.min(100, province.commerce + base);
        else if (task === 'technology') province.technology = Math.min(100, province.technology + base);
        else if (task === 'stability') province.stability = Math.min(100, province.stability + base);
        officer.taskAssignment = null;
      }
    }

    state.activeKingdomId = savedKingdom;
    void iaSys; // suppress unused warning
    void savedKingdom;
  }

  private processMilitary(state: GameState, kingdom: Kingdom): void {
    const personality = kingdom.aiPersonality;

    // ensure each kingdom has at least one army if it has officers and provinces
    this.ensureArmies(state, kingdom);

    // evaluate targets and set march orders
    for (const army of state.armies.values()) {
      if (army.kingdomId !== kingdom.id) continue;
      if (army.targetProvinceId) continue; // already has orders

      const currentProvince = state.provinces.get(army.provinceId);
      if (!currentProvince) continue;

      const target = this.pickTarget(state, kingdom, currentProvince.adjacentIds, personality);
      if (target !== null) {
        army.targetProvinceId = target;
      }
    }

    // execute marches
    militarySys.processAIMarches(state, kingdom.id);
  }

  private ensureArmies(state: GameState, kingdom: Kingdom): void {
    const hasArmy = [...state.armies.values()].some(a => a.kingdomId === kingdom.id);
    if (hasArmy) return;

    // create a basic army at the first province with officers
    for (const provinceId of kingdom.provinceIds) {
      const officers = [...state.officers.values()].filter(
        o => o.kingdomId === kingdom.id && o.provinceId === provinceId
      );
      if (officers.length === 0) continue;

      // cost check: need some food
      const province = state.provinces.get(provinceId);
      if (!province || province.food < 500) continue;

      const commander = officers.sort((a, b) => b.leadership - a.leadership)[0];
      const soldiers = Math.min(3000, Math.floor(province.food / 2));
      const foodCost = Math.floor(soldiers * 0.5);

      const army = new Army(kingdom.id, commander.id, provinceId);
      army.addUnit(commander.id, 'infantry', Math.floor(soldiers * 0.6));
      army.addUnit(commander.id, 'cavalry', Math.floor(soldiers * 0.25));
      army.addUnit(commander.id, 'archer', Math.floor(soldiers * 0.15));

      province.food = Math.max(0, province.food - foodCost);
      state.armies.set(army.id, army);
      break;
    }
  }

  private pickTarget(
    state: GameState,
    kingdom: Kingdom,
    adjacentIds: number[],
    personality: string,
  ): number | null {
    const candidates: { provinceId: number; score: number }[] = [];

    for (const adjId of adjacentIds) {
      const adj = state.provinces.get(adjId);
      if (!adj) continue;
      if (adj.kingdomId === kingdom.id) continue; // own province

      // skip allied / truce kingdoms
      const adjKingdom = state.kingdoms.get(adj.kingdomId);
      if (adjKingdom) {
        const rel = kingdom.relations.get(adjKingdom.id);
        if (rel && (rel.state === 'alliance' || rel.state === 'truce')) continue;
      }

      // calculate enemy defender strength
      const enemyArmies = [...state.armies.values()].filter(
        a => a.provinceId === adjId && a.kingdomId !== kingdom.id
      );
      const defenderPower = enemyArmies.reduce((s, a) => s + a.combatPower, 0)
        * (1 + adj.wallLevel * 0.35);

      // own attacker strength
      const ownArmies = [...state.armies.values()].filter(
        a => a.provinceId !== adjId && a.kingdomId === kingdom.id
      );
      const attackerPower = ownArmies.reduce((s, a) => s + a.combatPower, 0);

      // only attack if power ratio favorable
      const minRatio = personality === 'aggressive' ? 1.0
        : personality === 'expansionist' ? 1.2
        : personality === 'diplomatic' ? 1.5
        : 1.3; // defensive

      if (attackerPower < defenderPower * minRatio) continue;

      // scoring: prefer rich, weak provinces
      const resourceScore = (adj.agriculture + adj.commerce) / 2;
      const defenseScore = 100 - defenderPower / 10;
      candidates.push({ provinceId: adjId, score: resourceScore + defenseScore });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].provinceId;
  }
}
