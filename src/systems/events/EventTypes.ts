import type { GameState } from '../../models/GameState';

export interface GameEvent {
  id: string;
  /** 한 번만 발동되는 이벤트인지 (true) 또는 매월 가능한지 (false) */
  oneShot: boolean;
  /** 발동 조건 */
  condition: (state: GameState) => boolean;
  /** 효과 적용 + 사용자에게 보여줄 메시지 반환 */
  apply: (state: GameState) => EventResult;
}

export interface EventResult {
  id: string;
  title: string;
  body: string;
  /** 'historical' = 역사 이벤트, 'random' = 무작위 이벤트 */
  kind: 'historical' | 'random';
  /** 색상 강조용 */
  tone: 'good' | 'bad' | 'neutral';
}
