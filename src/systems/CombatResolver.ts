import type { GameState } from '../models/GameState';
import type { Army } from '../models/Army';
import type { Province } from '../models/Province';
import type { OfficerSkill } from '../data/officers/OfficerData';
import { bus } from '../core/EventBus';

export interface SkillTrigger {
  officerName: string;
  skill: OfficerSkill;
  side: 'attacker' | 'defender';
  effect: string;
}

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
  skillTriggers: SkillTrigger[];
}

const SKILL_PROC_RATE: Record<OfficerSkill, number> = {
  rally: 0.7,
  inspire: 0.6,
  taunt: 0.5,
  fire: 0.35,
  flood: 0.25,
  stone: 0.5,
};

interface SideModifier {
  attackMul: number;   // 자기 진영 공격력 배율
  enemyMul: number;    // 적 진영 공격력 배율
  bonusCasualty: number; // 적에게 추가 사상률
}

export class CombatResolver {
  resolveAllBattles(state: GameState): BattleReport[] {
    const reports: BattleReport[] = [];

    const byProvince = new Map<number, Army[]>();
    for (const army of state.armies.values()) {
      const list = byProvince.get(army.provinceId) ?? [];
      list.push(army);
      byProvince.set(army.provinceId, list);
    }

    for (const [provinceId, armies] of byProvince.entries()) {
      const kingdoms = [...new Set(armies.map(a => a.kingdomId))];
      if (kingdoms.length < 2) continue;

      const province = state.provinces.get(provinceId);
      if (!province) continue;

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

    // Skill triggers
    const skillTriggers: SkillTrigger[] = [];
    const atkMod = this.collectSideSkills(state, attackers, province, 'attacker', skillTriggers);
    const defMod = this.collectSideSkills(state, defenders, province, 'defender', skillTriggers);

    const attackerPower = attackerPowerRaw * atkMod.attackMul * defMod.enemyMul;
    const defenderPower = defenderPowerRaw * wallBonus * defMod.attackMul * atkMod.enemyMul;

    const attackerKingdomId = attackers[0].kingdomId;
    const defenderKingdomId = defenders[0].kingdomId;

    const attackerWon = attackerPower > defenderPower;

    const winRatio = attackerWon
      ? attackerPower / Math.max(1, defenderPower)
      : defenderPower / Math.max(1, attackerPower);

    let loserCasualtyRate = Math.min(0.7, 0.3 + 0.1 / winRatio);
    let winnerCasualtyRate = loserCasualtyRate * 0.4;

    // 화공/수공/석 등의 보너스 사상률
    if (attackerWon) {
      loserCasualtyRate = Math.min(0.85, loserCasualtyRate + atkMod.bonusCasualty);
      winnerCasualtyRate = Math.min(0.6, winnerCasualtyRate + defMod.bonusCasualty);
    } else {
      loserCasualtyRate = Math.min(0.85, loserCasualtyRate + defMod.bonusCasualty);
      winnerCasualtyRate = Math.min(0.6, winnerCasualtyRate + atkMod.bonusCasualty);
    }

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
      for (const a of attackers) {
        if (!a.isAlive) {
          state.armies.delete(a.id);
        } else {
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
      attackerPower,
      defenderPower,
      attackerWon,
      attackerLost,
      defenderLost,
      provinceCaptured,
      skillTriggers,
    };
  }

  /** 한 진영의 모든 군 지휘관 스킬을 평가해 진영 보정치 합성 */
  private collectSideSkills(
    state: GameState,
    armies: Army[],
    province: Province,
    side: 'attacker' | 'defender',
    log: SkillTrigger[],
  ): SideModifier {
    const mod: SideModifier = { attackMul: 1, enemyMul: 1, bonusCasualty: 0 };

    for (const army of armies) {
      const commander = state.officers.get(army.commanderOfficerId);
      if (!commander) continue;
      for (const skill of commander.skills) {
        if (Math.random() > SKILL_PROC_RATE[skill]) continue;
        const before = { ...mod };
        const effectMsg = this.applySkill(skill, mod, province);
        if (!effectMsg) continue;
        // 효과가 실제로 적용된 경우만 기록
        if (before.attackMul !== mod.attackMul || before.enemyMul !== mod.enemyMul || before.bonusCasualty !== mod.bonusCasualty) {
          log.push({ officerName: commander.nameKr, skill, side, effect: effectMsg });
        }
      }
    }
    return mod;
  }

  private applySkill(skill: OfficerSkill, mod: SideModifier, province: Province): string | null {
    switch (skill) {
      case 'rally':
        mod.attackMul *= 1.10;
        return '아군 사기 진작 (+10%)';
      case 'inspire':
        mod.attackMul *= 1.15;
        return '돌격 고무 (+15%)';
      case 'taunt':
        mod.enemyMul *= 0.88;
        return '적 도발 (-12%)';
      case 'fire':
        mod.bonusCasualty += 0.10;
        return '화공 발동 (적 사상 +10%)';
      case 'flood':
        // 수공은 강·해안 지형에서만 효과
        if (province.terrain === 'river' || province.terrain === 'coast' || province.terrain === 'swamp') {
          mod.bonusCasualty += 0.18;
          return '수공 발동 (적 사상 +18%)';
        }
        return null;
      case 'stone':
        // 원거리 — 산악·평지에서 효과적
        if (province.terrain === 'mountains' || province.terrain === 'plains') {
          mod.attackMul *= 1.08;
          mod.bonusCasualty += 0.05;
          return '투석 (+8%, 적 사상 +5%)';
        }
        mod.attackMul *= 1.04;
        return '원거리 (+4%)';
    }
  }
}

