import type { GameState } from '../models/GameState';
import { InternalAffairsSystem } from './InternalAffairsSystem';
import { MilitarySystem } from './MilitarySystem';
import { CombatResolver } from './CombatResolver';
import { AIController } from './ai/AIController';
import { bus } from '../core/EventBus';
import type { BattleReport } from './CombatResolver';

export interface MonthAdvancedEvent {
  year: number;
  month: number;
}

export interface TurnSummary {
  battles: BattleReport[];
}

export class TurnSystem {
  private iaSystem = new InternalAffairsSystem();
  private militarySys = new MilitarySystem();
  private combatResolver = new CombatResolver();
  private aiController = new AIController();

  endPlayerTurn(state: GameState): TurnSummary {
    // 1. Player internal affairs tasks
    this.iaSystem.processMonthlyTasks(state);

    // 2. Player army marches
    this.militarySys.processPlayerMarches(state);

    // 3. Combat at all contested provinces
    const battles = this.combatResolver.resolveAllBattles(state);

    // 4. AI kingdoms act
    for (const kingdom of state.kingdoms.values()) {
      if (kingdom.isPlayer) continue;
      if (kingdom.provinceIds.length === 0) continue;
      this.aiController.processTurn(state, kingdom);
    }

    // 5. AI battles
    const aiBattles = this.combatResolver.resolveAllBattles(state);
    battles.push(...aiBattles);

    // 6. Monthly income & supply drain
    this.iaSystem.processMonthlyIncome(state);
    this.militarySys.processSupplyDrain(state);

    // 7. Clear player officer task assignments
    for (const officer of state.officers.values()) {
      if (officer.kingdomId === state.playerKingdomId) {
        officer.taskAssignment = null;
      }
    }

    // 8. Advance calendar
    state.month++;
    if (state.month > 12) {
      state.month = 1;
      state.year++;
      this.processYearEnd(state);
    }

    state.phase = 'internal_affairs';
    bus.emit<MonthAdvancedEvent>('turn:month:advanced', { year: state.year, month: state.month });

    return { battles };
  }

  private processYearEnd(state: GameState): void {
    for (const [id, officer] of state.officers.entries()) {
      officer.age = state.year - officer.birthYear;
      if (officer.deathYear !== null && state.year > officer.deathYear) {
        state.officers.delete(id);
        const kingdom = state.kingdoms.get(officer.kingdomId);
        if (kingdom) {
          const idx = kingdom.officerIds.indexOf(id);
          if (idx !== -1) kingdom.officerIds.splice(idx, 1);
        }
      }
    }
  }
}
