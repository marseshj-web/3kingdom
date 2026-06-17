import type { GameState } from '../models/GameState';
import type { Officer } from '../models/Officer';
import type { Kingdom } from '../models/Kingdom';
import { bus } from '../core/EventBus';

export interface RecruitResult {
  success: boolean;
  message: string;
  recruiterId: number;
  targetId: number;
  cost: number;
}

const RECRUIT_GOLD_COST = 100;
const COOLDOWN_TURNS = 1;

export class RecruitSystem {
  /** 재야 무장 목록 (kingdomId === 0) */
  listFreeOfficers(state: GameState): Officer[] {
    return [...state.officers.values()]
      .filter(o => o.kingdomId === 0)
      .sort((a, b) => (b.leadership + b.war + b.intelligence + b.politics + b.charisma)
                    - (a.leadership + a.war + a.intelligence + a.politics + a.charisma));
  }

  /** 등용 가능한 자국 무장 (recruiter 후보) — 사용 중이지 않은 무장 */
  listRecruiters(state: GameState): Officer[] {
    return [...state.officers.values()]
      .filter(o => o.kingdomId === state.playerKingdomId && o.taskAssignment === null)
      .sort((a, b) => b.charisma - a.charisma);
  }

  /** 성공률 계산 (%) */
  successRate(recruiter: Officer, target: Officer): number {
    // 매력 + 통솔 vs 대상의 충성도(재야는 50으로 가정)
    // 대상이 더 능력 좋으면 어려워짐
    const persuasion = recruiter.charisma + recruiter.leadership / 2;
    const targetTotal = target.leadership + target.war + target.intelligence + target.politics + target.charisma;
    const difficulty = 50 + (targetTotal - 250) / 5;
    const rate = Math.max(10, Math.min(95, persuasion - difficulty + 30));
    return Math.floor(rate);
  }

  recruit(state: GameState, recruiterId: number, targetId: number): RecruitResult {
    const recruiter = state.officers.get(recruiterId);
    const target = state.officers.get(targetId);
    const kingdom = state.playerKingdom;

    if (!recruiter || !target || !kingdom) {
      return this.fail(recruiterId, targetId, '대상이 존재하지 않습니다.');
    }
    if (recruiter.kingdomId !== state.playerKingdomId) {
      return this.fail(recruiterId, targetId, '자국 무장만 등용을 시도할 수 있습니다.');
    }
    if (target.kingdomId !== 0) {
      return this.fail(recruiterId, targetId, '재야 무장이 아닙니다.');
    }
    if (recruiter.taskAssignment !== null) {
      return this.fail(recruiterId, targetId, `${recruiter.nameKr}은(는) 이미 다른 임무 중입니다.`);
    }
    if (kingdom.totalGold < RECRUIT_GOLD_COST) {
      return this.fail(recruiterId, targetId, '등용 자금(금 100)이 부족합니다.');
    }

    // pay
    this.deductGold(state, kingdom, RECRUIT_GOLD_COST);

    // mark recruiter busy
    recruiter.taskAssignment = 'recruit';

    const rate = this.successRate(recruiter, target);
    const roll = Math.random() * 100;
    const success = roll < rate;

    if (success) {
      // 대상을 추천자의 군현으로 합류시킴
      target.kingdomId = state.playerKingdomId;
      target.provinceId = recruiter.provinceId;
      target.loyalty = Math.min(100, 60 + Math.floor(recruiter.charisma / 4));
      if (!kingdom.officerIds.includes(target.id)) {
        kingdom.officerIds.push(target.id);
      }
      const ev: RecruitResult = {
        success: true,
        message: `${target.nameKr}이(가) 등용을 받아들였습니다! (성공률 ${rate}% / 굴림 ${Math.floor(roll)})`,
        recruiterId, targetId, cost: RECRUIT_GOLD_COST,
      };
      bus.emit<RecruitResult>('officer:recruited', ev);
      return ev;
    } else {
      const ev: RecruitResult = {
        success: false,
        message: `${target.nameKr}이(가) 등용을 거절했습니다. (성공률 ${rate}% / 굴림 ${Math.floor(roll)})`,
        recruiterId, targetId, cost: RECRUIT_GOLD_COST,
      };
      bus.emit<RecruitResult>('officer:recruited', ev);
      return ev;
    }
  }

  private fail(recruiterId: number, targetId: number, msg: string): RecruitResult {
    return { success: false, message: msg, recruiterId, targetId, cost: 0 };
  }

  private deductGold(state: GameState, k: Kingdom, gold: number): void {
    let remain = gold;
    const sorted = k.provinceIds
      .map(id => state.provinces.get(id))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .sort((a, b) => b.gold - a.gold);
    for (const p of sorted) {
      if (remain <= 0) break;
      const take = Math.min(p.gold, remain);
      p.gold -= take;
      remain -= take;
    }
    state.recalcKingdomTotals();
  }

  // suppress unused warning
  get cooldownTurns(): number { return COOLDOWN_TURNS; }
}
