import type { GameState } from '../models/GameState';
import type { Kingdom } from '../models/Kingdom';
import { bus } from '../core/EventBus';

export type DiplomaticState = 'war' | 'neutral' | 'truce' | 'alliance';

export interface RelationEntry {
  state: DiplomaticState;
  attitude: number;     // -100 (적대) ~ +100 (우호)
  truceUntilMonth: number | null; // absolute month index (year*12+month) or null
}

export interface DiplomacyEvent {
  fromKingdomId: number;
  toKingdomId: number;
  kind: 'alliance' | 'truce' | 'war' | 'tribute';
  success: boolean;
  message: string;
}

const DEFAULT_ENTRY: Omit<RelationEntry, 'state'> = {
  attitude: 0,
  truceUntilMonth: null,
};

export function absMonth(year: number, month: number): number {
  return year * 12 + month;
}

export class DiplomacySystem {
  getRelation(a: Kingdom, b: Kingdom): RelationEntry {
    let entry = a.relations.get(b.id);
    if (!entry) {
      entry = { state: 'neutral', ...DEFAULT_ENTRY };
      a.relations.set(b.id, entry);
    }
    return entry;
  }

  /** 양방향 상태를 동일하게 설정 */
  setBilateral(a: Kingdom, b: Kingdom, state: DiplomaticState, truceUntilMonth: number | null = null): void {
    const ra = this.getRelation(a, b);
    const rb = this.getRelation(b, a);
    ra.state = state;
    rb.state = state;
    ra.truceUntilMonth = truceUntilMonth;
    rb.truceUntilMonth = truceUntilMonth;
  }

  /** 동맹 제안: AI는 호의도 기반으로 판단 */
  proposeAlliance(state: GameState, fromId: number, toId: number): DiplomacyEvent {
    const from = state.kingdoms.get(fromId);
    const to = state.kingdoms.get(toId);
    if (!from || !to) return this.fail(fromId, toId, 'alliance', '대상이 존재하지 않습니다.');

    const rel = this.getRelation(from, to);
    if (rel.state === 'alliance') {
      return this.fail(fromId, toId, 'alliance', `이미 ${to.nameKr}와 동맹 상태입니다.`);
    }

    // AI 수락 판단: 호의도 + 세력 균형
    const fromPower = from.provinceIds.length;
    const toPower = to.provinceIds.length;
    const powerGap = Math.abs(fromPower - toPower);

    let acceptScore = rel.attitude + 30;
    if (powerGap <= 2) acceptScore += 20;       // 비슷한 크기면 환영
    if (to.aiPersonality === 'diplomatic') acceptScore += 25;
    if (to.aiPersonality === 'aggressive') acceptScore -= 30;
    if (rel.state === 'war') acceptScore -= 40;

    const accept = acceptScore >= 50;
    if (accept) {
      this.setBilateral(from, to, 'alliance');
      rel.attitude = Math.min(100, rel.attitude + 30);
      const back = this.getRelation(to, from);
      back.attitude = Math.min(100, back.attitude + 30);
      const ev: DiplomacyEvent = {
        fromKingdomId: fromId, toKingdomId: toId, kind: 'alliance',
        success: true, message: `${to.nameKr}이(가) 동맹 제안을 수락했습니다.`,
      };
      bus.emit<DiplomacyEvent>('diplomacy:event', ev);
      return ev;
    }
    return this.fail(fromId, toId, 'alliance', `${to.nameKr}이(가) 동맹 제안을 거절했습니다.`);
  }

  /** 휴전 제안: 전쟁 중일 때만. AI는 열세일수록 수락. 24개월 휴전. */
  proposeTruce(state: GameState, fromId: number, toId: number): DiplomacyEvent {
    const from = state.kingdoms.get(fromId);
    const to = state.kingdoms.get(toId);
    if (!from || !to) return this.fail(fromId, toId, 'truce', '대상이 존재하지 않습니다.');

    const rel = this.getRelation(from, to);
    if (rel.state !== 'war') {
      return this.fail(fromId, toId, 'truce', '전쟁 중이 아닙니다.');
    }

    const fromPower = from.provinceIds.length;
    const toPower = to.provinceIds.length;
    let acceptScore = rel.attitude + 20;
    if (toPower < fromPower) acceptScore += (fromPower - toPower) * 15; // 약하면 환영
    if (to.aiPersonality === 'aggressive') acceptScore -= 20;
    if (to.aiPersonality === 'defensive') acceptScore += 25;

    const accept = acceptScore >= 30;
    if (accept) {
      const until = absMonth(state.year, state.month) + 24;
      this.setBilateral(from, to, 'truce', until);
      const ev: DiplomacyEvent = {
        fromKingdomId: fromId, toKingdomId: toId, kind: 'truce',
        success: true, message: `${to.nameKr}와 24개월 휴전이 성립되었습니다.`,
      };
      bus.emit<DiplomacyEvent>('diplomacy:event', ev);
      return ev;
    }
    return this.fail(fromId, toId, 'truce', `${to.nameKr}이(가) 휴전을 거절했습니다.`);
  }

  /** 선전포고: 휴전 중에는 불가, 동맹/중립 모두 가능(동맹은 깨짐) */
  declareWar(state: GameState, fromId: number, toId: number): DiplomacyEvent {
    const from = state.kingdoms.get(fromId);
    const to = state.kingdoms.get(toId);
    if (!from || !to) return this.fail(fromId, toId, 'war', '대상이 존재하지 않습니다.');

    const rel = this.getRelation(from, to);
    if (rel.state === 'truce' && rel.truceUntilMonth !== null
        && absMonth(state.year, state.month) < rel.truceUntilMonth) {
      return this.fail(fromId, toId, 'war', '휴전 기간 중에는 선전포고할 수 없습니다.');
    }

    const wasAlliance = rel.state === 'alliance';
    this.setBilateral(from, to, 'war');
    rel.attitude = Math.max(-100, rel.attitude - 50);
    const back = this.getRelation(to, from);
    back.attitude = Math.max(-100, back.attitude - 50);

    const msg = wasAlliance
      ? `동맹이 파기되고 ${to.nameKr}에 선전포고했습니다.`
      : `${to.nameKr}에 선전포고했습니다.`;
    const ev: DiplomacyEvent = { fromKingdomId: fromId, toKingdomId: toId, kind: 'war', success: true, message: msg };
    bus.emit<DiplomacyEvent>('diplomacy:event', ev);
    return ev;
  }

  /** 조공: 금 송금하여 호의도 상승 */
  sendTribute(state: GameState, fromId: number, toId: number, gold: number): DiplomacyEvent {
    const from = state.kingdoms.get(fromId);
    const to = state.kingdoms.get(toId);
    if (!from || !to) return this.fail(fromId, toId, 'tribute', '대상이 존재하지 않습니다.');
    if (from.totalGold < gold) {
      return this.fail(fromId, toId, 'tribute', '보유 금이 부족합니다.');
    }

    // 송금: 가장 부유한 주에서 차감, 대상 수도에 추가
    this.deductGold(state, from, gold);
    this.addGoldToCapital(state, to, gold);

    const rel = this.getRelation(from, to);
    const back = this.getRelation(to, from);
    const gain = Math.min(40, Math.floor(gold / 100));
    rel.attitude = Math.min(100, rel.attitude + gain);
    back.attitude = Math.min(100, back.attitude + gain);

    const ev: DiplomacyEvent = {
      fromKingdomId: fromId, toKingdomId: toId, kind: 'tribute',
      success: true,
      message: `${to.nameKr}에 금 ${gold.toLocaleString()}을(를) 조공하여 호의도가 +${gain} 상승했습니다.`,
    };
    bus.emit<DiplomacyEvent>('diplomacy:event', ev);
    return ev;
  }

  /** 매월 호출: 휴전 만료 처리 */
  tickMonth(state: GameState): void {
    const now = absMonth(state.year, state.month);
    for (const k of state.kingdoms.values()) {
      for (const [otherId, rel] of k.relations.entries()) {
        if (rel.state === 'truce' && rel.truceUntilMonth !== null && now >= rel.truceUntilMonth) {
          rel.state = 'neutral';
          rel.truceUntilMonth = null;
          const other = state.kingdoms.get(otherId);
          if (other) {
            const back = this.getRelation(other, k);
            back.state = 'neutral';
            back.truceUntilMonth = null;
          }
        }
      }
    }
  }

  private fail(from: number, to: number, kind: DiplomacyEvent['kind'], msg: string): DiplomacyEvent {
    const ev: DiplomacyEvent = { fromKingdomId: from, toKingdomId: to, kind, success: false, message: msg };
    bus.emit<DiplomacyEvent>('diplomacy:event', ev);
    return ev;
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

  private addGoldToCapital(state: GameState, k: Kingdom, gold: number): void {
    const capital = state.provinces.get(k.provinceIds[0]);
    if (capital) capital.gold += gold;
    state.recalcKingdomTotals();
  }
}
