import type { GameEvent } from './EventTypes';
import type { GameState } from '../../models/GameState';
import type { Province } from '../../models/Province';

function pickPlayerProvince(state: GameState): Province | null {
  const player = state.playerKingdom;
  if (!player || player.provinceIds.length === 0) return null;
  const pid = player.provinceIds[Math.floor(Math.random() * player.provinceIds.length)];
  return state.provinces.get(pid) ?? null;
}

/**
 * 무작위 이벤트. oneShot=false (반복 발동 가능).
 * condition은 발동 확률을 표현 (Math.random()으로 직접 확인).
 * EventSystem에서 이 중 매월 최대 1개만 발동.
 */
export const RANDOM_EVENTS: GameEvent[] = [
  {
    id: 'bountiful_harvest',
    oneShot: false,
    condition: () => Math.random() < 0.06, // 약 6%
    apply: (s) => {
      const p = pickPlayerProvince(s);
      if (!p) return { id: 'bountiful_harvest', title: '풍년', body: '풍년이 들었습니다.', kind: 'random', tone: 'good' };
      const gain = Math.floor(p.population * 0.08);
      p.food += gain;
      s.recalcKingdomTotals();
      return {
        id: 'bountiful_harvest',
        title: '풍년',
        body: `${p.nameKr}에 풍년이 들어 식량 +${gain.toLocaleString()}을 얻었습니다.`,
        kind: 'random', tone: 'good',
      };
    },
  },
  {
    id: 'famine',
    oneShot: false,
    condition: () => Math.random() < 0.04,
    apply: (s) => {
      const p = pickPlayerProvince(s);
      if (!p) return { id: 'famine', title: '흉년', body: '흉년이 들었습니다.', kind: 'random', tone: 'bad' };
      const loss = Math.floor(p.food * 0.25);
      p.food = Math.max(0, p.food - loss);
      p.stability = Math.max(0, p.stability - 8);
      s.recalcKingdomTotals();
      return {
        id: 'famine',
        title: '흉년',
        body: `${p.nameKr}에 흉년이 들어 식량 -${loss.toLocaleString()}, 치안 -8.`,
        kind: 'random', tone: 'bad',
      };
    },
  },
  {
    id: 'plague',
    oneShot: false,
    condition: () => Math.random() < 0.03,
    apply: (s) => {
      const p = pickPlayerProvince(s);
      if (!p) return { id: 'plague', title: '역병', body: '역병이 돌았습니다.', kind: 'random', tone: 'bad' };
      const popLoss = Math.floor(p.population * 0.05);
      p.population = Math.max(1000, p.population - popLoss);
      // 주둔군 병력 감소
      const armies = s.armiesInProvince(p.id);
      let troopLoss = 0;
      for (const a of armies) {
        const before = a.totalSoldiers;
        a.takeCasualties(0.05);
        troopLoss += before - a.totalSoldiers;
      }
      return {
        id: 'plague',
        title: '역병 발생',
        body: `${p.nameKr}에 역병이 돌아 인구 -${popLoss.toLocaleString()}${troopLoss > 0 ? `, 주둔 병력 -${troopLoss.toLocaleString()}` : ''}.`,
        kind: 'random', tone: 'bad',
      };
    },
  },
  {
    id: 'earthquake',
    oneShot: false,
    condition: () => Math.random() < 0.02,
    apply: (s) => {
      const p = pickPlayerProvince(s);
      if (!p) return { id: 'earthquake', title: '지진', body: '지진이 발생했습니다.', kind: 'random', tone: 'bad' };
      p.wallLevel = Math.max(0, p.wallLevel - 1);
      p.stability = Math.max(0, p.stability - 12);
      return {
        id: 'earthquake',
        title: '지진',
        body: `${p.nameKr}에 지진이 발생해 성벽 -1, 치안 -12.`,
        kind: 'random', tone: 'bad',
      };
    },
  },
  {
    id: 'wandering_sage',
    oneShot: false,
    condition: () => Math.random() < 0.025,
    apply: (s) => {
      const p = pickPlayerProvince(s);
      if (!p) return { id: 'wandering_sage', title: '현자', body: '—', kind: 'random', tone: 'good' };
      p.technology = Math.min(100, p.technology + 6);
      return {
        id: 'wandering_sage',
        title: '현자의 방문',
        body: `${p.nameKr}에 현자가 머물러 기술 +6.`,
        kind: 'random', tone: 'good',
      };
    },
  },
];
