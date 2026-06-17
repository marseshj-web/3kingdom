import type { GameEvent } from './EventTypes';

/**
 * 역사 이벤트. 각 oneShot=true.
 * condition 안에서 state.year/month로 시점을 체크하고,
 * 이미 발동된 이벤트는 EventSystem의 firedSet으로 차단되므로
 * 여기서는 시점만 검사한다.
 */
export const HISTORICAL_EVENTS: GameEvent[] = [
  {
    id: 'anti_dong_zhuo_coalition',
    oneShot: true,
    condition: (s) => s.year >= 190,
    apply: (s) => {
      // 동탁(id=1)에 인접한 모든 세력이 그를 적대 (호의도 큰 감소)
      const dz = s.kingdoms.get(1);
      const message: string[] = [];
      if (dz && !dz.isDefeated) {
        for (const k of s.kingdoms.values()) {
          if (k.id === 1 || k.isDefeated) continue;
          let rel = k.relations.get(1);
          if (!rel) { rel = { state: 'neutral', attitude: 0, truceUntilMonth: null }; k.relations.set(1, rel); }
          rel.attitude = Math.max(-100, rel.attitude - 60);
          let back = dz.relations.get(k.id);
          if (!back) { back = { state: 'neutral', attitude: 0, truceUntilMonth: null }; dz.relations.set(k.id, back); }
          back.attitude = Math.max(-100, back.attitude - 60);
          message.push(k.nameKr);
        }
      }
      return {
        id: 'anti_dong_zhuo_coalition',
        title: '반동탁 연합군 결성',
        body: `각지의 제후들이 동탁을 토벌하기 위해 결집합니다.\n호의도 -60: ${message.join(', ') || '—'}`,
        kind: 'historical',
        tone: 'neutral',
      };
    },
  },
  {
    id: 'dong_zhuo_assassination',
    oneShot: true,
    condition: (s) => {
      if (s.year < 192) return false;
      // 동탁이 여전히 살아있을 때
      const dz = s.kingdoms.get(1);
      if (!dz || dz.isDefeated) return false;
      const ruler = s.officers.get(dz.rulerOfficerId);
      return !!ruler && ruler.kingdomId === 1;
    },
    apply: (s) => {
      const dz = s.kingdoms.get(1);
      if (!dz) {
        return { id: 'dong_zhuo_assassination', title: '동탁 사망', body: '동탁이 사망했습니다.', kind: 'historical', tone: 'neutral' };
      }
      const ruler = s.officers.get(dz.rulerOfficerId);
      if (ruler) {
        // 군주 사망 → 다음 후계자(같은 세력 최고 통솔)로 승계, 없으면 세력 와해
        s.officers.delete(ruler.id);
        const idx = dz.officerIds.indexOf(ruler.id);
        if (idx !== -1) dz.officerIds.splice(idx, 1);
        const heir = [...s.officers.values()]
          .filter(o => o.kingdomId === 1)
          .sort((a, b) => b.leadership - a.leadership)[0];
        if (heir) {
          dz.rulerOfficerId = heir.id;
        } else {
          // 와해: 모든 군현이 무주공산이 됨
          for (const pid of dz.provinceIds) {
            const p = s.provinces.get(pid);
            if (p) p.kingdomId = 0;
            const adjK = [...s.kingdoms.values()].find(x => x.id !== 1 && x.provinceIds.includes(pid));
            if (adjK) {
              // 무주 처리만; 다른 세력이 진군해 점령해야 함
            }
          }
          dz.provinceIds = [];
          dz.isDefeated = true;
        }
      }
      const successor = s.officers.get(dz.rulerOfficerId);
      return {
        id: 'dong_zhuo_assassination',
        title: '동탁, 여포에게 살해되다',
        body: `왕윤의 연환계로 여포가 동탁을 척살하였습니다.${successor ? `\n새로운 군주: ${successor.nameKr}` : '\n동탁군이 와해되었습니다.'}`,
        kind: 'historical',
        tone: 'bad',
      };
    },
  },
  {
    id: 'guandu_omen',
    oneShot: true,
    condition: (s) => s.year >= 200 && s.month >= 6,
    apply: () => ({
      id: 'guandu_omen',
      title: '관도의 풍운',
      body: '북방에 전운이 감돕니다. 원소와 조조의 충돌이 임박했습니다.',
      kind: 'historical',
      tone: 'neutral',
    }),
  },
];
