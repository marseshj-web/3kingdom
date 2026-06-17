import type { GameState } from '../models/GameState';
import type { Officer } from '../models/Officer';
import { bus } from '../core/EventBus';

export interface DefectionResult {
  officerId: number;
  officerName: string;
  fromKingdomId: number;
  toKingdomId: number;
  reason: 'low_loyalty' | 'ruler_charisma_gap';
}

export class LoyaltySystem {
  /**
   * 매월 충성도 변화:
   *  - 군주의 매력이 무장보다 높으면 +1 (최대 100)
   *  - 군주의 매력이 무장보다 낮으면 -1 (최소 0)
   *  - 자국 군현의 평균 치안이 60 이상이면 +1 (안정감)
   *  - 군현이 적의 손에 떨어진 경우 -3 (재배치된 무장에 한해 다음 턴)
   *
   * 충성도 ≤ 25 → 적국 인접 시 이반 가능 (확률 = (30 - loyalty) * 2%)
   */
  processMonth(state: GameState): DefectionResult[] {
    const defections: DefectionResult[] = [];

    // 군주별 평균 치안 미리 계산
    const stabilityByKingdom = new Map<number, number>();
    for (const k of state.kingdoms.values()) {
      if (k.provinceIds.length === 0) continue;
      let sum = 0;
      for (const pid of k.provinceIds) {
        sum += state.provinces.get(pid)?.stability ?? 0;
      }
      stabilityByKingdom.set(k.id, sum / k.provinceIds.length);
    }

    for (const officer of state.officers.values()) {
      if (officer.kingdomId === 0) continue;
      const kingdom = state.kingdoms.get(officer.kingdomId);
      if (!kingdom || kingdom.isDefeated) continue;

      // 군주 본인은 충성도 변화 없음
      if (officer.id === kingdom.rulerOfficerId) continue;

      const ruler = state.officers.get(kingdom.rulerOfficerId);
      if (ruler) {
        if (ruler.charisma >= officer.charisma) officer.loyalty = Math.min(100, officer.loyalty + 1);
        else officer.loyalty = Math.max(0, officer.loyalty - 1);
      }

      const avgStab = stabilityByKingdom.get(kingdom.id) ?? 50;
      if (avgStab >= 60) officer.loyalty = Math.min(100, officer.loyalty + 1);
      else if (avgStab < 35) officer.loyalty = Math.max(0, officer.loyalty - 1);

      // 이반 판정
      if (officer.loyalty <= 25) {
        const defection = this.tryDefect(state, officer);
        if (defection) defections.push(defection);
      }
    }

    for (const d of defections) bus.emit<DefectionResult>('officer:defected', d);
    return defections;
  }

  /**
   * 외부 등용 호출 시 사용 — 대상 무장의 충성도 기반 성공률 보정 계수 (0~1)
   * 충성도 80 이상이면 거의 0, 20 이하면 1에 가까움
   */
  defectionPropensity(officer: Officer): number {
    return Math.max(0, Math.min(1, (80 - officer.loyalty) / 80));
  }

  private tryDefect(state: GameState, officer: Officer): DefectionResult | null {
    const province = state.provinces.get(officer.provinceId);
    if (!province) return null;
    // 인접 적국 중 호의도 + 군주 매력이 높은 곳을 선호
    const candidates: { kingdomId: number; score: number }[] = [];
    for (const adjId of province.adjacentIds) {
      const adj = state.provinces.get(adjId);
      if (!adj) continue;
      const k = state.kingdoms.get(adj.kingdomId);
      if (!k || k.isDefeated || k.id === officer.kingdomId || k.id === 0) continue;
      const ruler = state.officers.get(k.rulerOfficerId);
      const charisma = ruler?.charisma ?? 50;
      candidates.push({ kingdomId: k.id, score: charisma });
    }
    if (candidates.length === 0) return null;

    const prob = Math.max(0, 30 - officer.loyalty) * 0.02;
    if (Math.random() > prob) return null;

    candidates.sort((a, b) => b.score - a.score);
    const targetKingdomId = candidates[0].kingdomId;
    const oldKingdomId = officer.kingdomId;
    const oldKingdom = state.kingdoms.get(oldKingdomId);
    const newKingdom = state.kingdoms.get(targetKingdomId);

    if (oldKingdom) {
      const idx = oldKingdom.officerIds.indexOf(officer.id);
      if (idx !== -1) oldKingdom.officerIds.splice(idx, 1);
    }
    officer.kingdomId = targetKingdomId;
    officer.loyalty = 60;
    officer.taskAssignment = null;
    if (newKingdom && !newKingdom.officerIds.includes(officer.id)) {
      newKingdom.officerIds.push(officer.id);
      // 무장의 거처도 새 군주의 가장 가까운 군현으로
      const nearProv = province.adjacentIds.find(id => {
        const p = state.provinces.get(id);
        return p && p.kingdomId === targetKingdomId;
      });
      if (nearProv) officer.provinceId = nearProv;
    }

    return {
      officerId: officer.id,
      officerName: officer.nameKr,
      fromKingdomId: oldKingdomId,
      toKingdomId: targetKingdomId,
      reason: 'low_loyalty',
    };
  }
}
