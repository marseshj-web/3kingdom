import type { GameState } from '../models/GameState';
import type { Province } from '../models/Province';
import type { Officer } from '../models/Officer';
import type { OfficerTask } from '../models/Officer';
import { bus } from '../core/EventBus';

export interface TaskResult {
  officerId: number;
  task: OfficerTask;
  provinceId: number;
  statGained: number;
  statName: string;
}

const TASK_RELEVANT_STAT: Record<OfficerTask, keyof Officer> = {
  agriculture: 'politics',
  commerce:    'politics',
  technology:  'intelligence',
  stability:   'charisma',
  training:    'leadership',
  recruit:     'charisma',
};

const CAP = 100;

function clamp(v: number, min = 0, max = CAP): number {
  return Math.min(max, Math.max(min, v));
}

export class InternalAffairsSystem {
  processMonthlyTasks(state: GameState): TaskResult[] {
    const results: TaskResult[] = [];

    for (const officer of state.officers.values()) {
      if (officer.kingdomId !== state.playerKingdomId) continue;
      if (!officer.taskAssignment) continue;

      const province = state.provinces.get(officer.provinceId);
      if (!province || province.kingdomId !== state.playerKingdomId) {
        officer.taskAssignment = null;
        continue;
      }

      const result = this.applyTask(officer, province, officer.taskAssignment);
      if (result) {
        results.push(result);
        bus.emit('ia:task:result', result);
      }
    }

    return results;
  }

  private applyTask(officer: Officer, province: Province, task: OfficerTask): TaskResult | null {
    const statKey = TASK_RELEVANT_STAT[task];
    const officerStat = officer[statKey] as number;
    const base = Math.floor(officerStat / 10);

    let gained = 0;
    let statName = '';

    switch (task) {
      case 'agriculture':
        gained = clamp(province.agriculture + base, 0, CAP) - province.agriculture;
        province.agriculture = clamp(province.agriculture + base);
        statName = '농업';
        break;
      case 'commerce':
        gained = clamp(province.commerce + base, 0, CAP) - province.commerce;
        province.commerce = clamp(province.commerce + base);
        statName = '상업';
        break;
      case 'technology':
        gained = clamp(province.technology + base, 0, CAP) - province.technology;
        province.technology = clamp(province.technology + base);
        statName = '기술';
        break;
      case 'stability':
        gained = clamp(province.stability + base, 0, CAP) - province.stability;
        province.stability = clamp(province.stability + base);
        statName = '치안';
        break;
      case 'training':
        gained = clamp(province.morale + base, 0, CAP) - province.morale;
        province.morale = clamp(province.morale + base);
        statName = '사기';
        break;
      default:
        return null;
    }

    return { officerId: officer.id, task, provinceId: province.id, statGained: gained, statName };
  }

  processMonthlyIncome(state: GameState): void {
    for (const province of state.provinces.values()) {
      province.food += province.monthlyFoodIncome();
      province.gold += province.monthlyGoldIncome();

      // stability degrades slightly each month
      if (province.stability > 40) {
        province.stability = clamp(province.stability - 1);
      }
    }
    state.recalcKingdomTotals();
  }
}
