import type { GameState } from '../../models/GameState';
import type { EventResult } from './EventTypes';
import { HISTORICAL_EVENTS } from './HistoricalEvents';
import { RANDOM_EVENTS } from './RandomEvents';
import { bus } from '../../core/EventBus';

export class EventSystem {
  private fired: Set<string> = new Set();

  /** 매월 호출 — 발동된 이벤트 목록 반환 (역사 우선, 무작위는 매월 최대 1개) */
  processMonth(state: GameState): EventResult[] {
    const results: EventResult[] = [];

    // 1. 역사 이벤트: 시점 조건 만족하는 모든 미발동 이벤트
    for (const ev of HISTORICAL_EVENTS) {
      if (this.fired.has(ev.id)) continue;
      if (!ev.condition(state)) continue;
      const r = ev.apply(state);
      this.fired.add(ev.id);
      results.push(r);
    }

    // 2. 무작위 이벤트: condition을 통과한 것 중 1개만 발동
    const rolled = RANDOM_EVENTS.filter(ev => ev.condition(state));
    if (rolled.length > 0) {
      const pick = rolled[Math.floor(Math.random() * rolled.length)];
      results.push(pick.apply(state));
    }

    for (const r of results) bus.emit<EventResult>('event:fired', r);
    return results;
  }

  /** 테스트/디버그용 — 발동 이력 초기화 */
  reset(): void {
    this.fired.clear();
  }

  hasFired(eventId: string): boolean {
    return this.fired.has(eventId);
  }
}
