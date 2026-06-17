import type { GameState } from '../models/GameState';
import { InternalAffairsSystem } from './InternalAffairsSystem';
import { MilitarySystem } from './MilitarySystem';
import { CombatResolver } from './CombatResolver';
import { DiplomacySystem } from './DiplomacySystem';
import { EventSystem } from './events/EventSystem';
import { LoyaltySystem } from './LoyaltySystem';
import { AIController } from './ai/AIController';
import { bus } from '../core/EventBus';
import type { BattleReport } from './CombatResolver';
import type { EventResult } from './events/EventTypes';
import type { DefectionResult } from './LoyaltySystem';

export interface MonthAdvancedEvent {
  year: number;
  month: number;
}

export type GameOutcome = 'victory' | 'defeat' | null;

export interface TurnSummary {
  battles: BattleReport[];
  events: EventResult[];
  defections: DefectionResult[];
  outcome: GameOutcome;
}

export class TurnSystem {
  private iaSystem = new InternalAffairsSystem();
  private militarySys = new MilitarySystem();
  private combatResolver = new CombatResolver();
  private diplomacy = new DiplomacySystem();
  private events = new EventSystem();
  private loyalty = new LoyaltySystem();
  private aiController = new AIController();

  get diplomacySystem(): DiplomacySystem { return this.diplomacy; }
  get eventSystem(): EventSystem { return this.events; }
  get loyaltySystem(): LoyaltySystem { return this.loyalty; }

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

    // 9. Diplomacy tick (truce expiry)
    this.diplomacy.tickMonth(state);

    // 10. Loyalty drift + defection check
    const defections = this.loyalty.processMonth(state);

    // 11. Event evaluation (historical + random)
    const events = this.events.processMonth(state);

    // 12. Mark defeated kingdoms
    for (const k of state.kingdoms.values()) {
      if (!k.isDefeated && k.provinceIds.length === 0) {
        k.isDefeated = true;
      }
    }

    state.phase = 'internal_affairs';
    bus.emit<MonthAdvancedEvent>('turn:month:advanced', { year: state.year, month: state.month });

    const outcome = this.evaluateOutcome(state);
    return { battles, events, defections, outcome };
  }

  private evaluateOutcome(state: GameState): GameOutcome {
    const player = state.playerKingdom;
    if (!player) return null;
    if (player.provinceIds.length === 0) return 'defeat';

    const totalProvinces = state.provinces.size;
    if (player.provinceIds.length === totalProvinces) return 'victory';

    // 모든 다른 세력이 멸망했고 무주공산 외 모두 플레이어 소유면 승리
    const aliveOthers = [...state.kingdoms.values()].filter(
      k => k.id !== player.id && !k.isDefeated,
    );
    if (aliveOthers.length === 0) {
      // 남은 무주공산도 점령했는지 확인
      const ownerless = [...state.provinces.values()].filter(p => {
        const owner = state.kingdoms.get(p.kingdomId);
        return !owner || owner.isDefeated;
      });
      if (ownerless.length === 0) return 'victory';
    }
    return null;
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
