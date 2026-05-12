import type { GameState } from '../../models/GameState';
import { bus } from '../../core/EventBus';
import type { MonthAdvancedEvent } from '../../systems/TurnSystem';

export class StrategicHUD {
  private el: HTMLElement;
  private dateEl: HTMLElement;
  private goldEl: HTMLElement;
  private foodEl: HTMLElement;
  private endTurnBtn: HTMLButtonElement;

  constructor(container: HTMLElement, onEndTurn: () => void) {
    this.el = document.createElement('div');
    this.el.id = 'strategic-hud';
    this.el.style.cssText = `
      position: fixed; top: 0; left: 0; right: 240px;
      height: 48px;
      background: rgba(20,15,10,0.92);
      border-bottom: 2px solid #8b6914;
      display: flex; align-items: center; gap: 24px;
      padding: 0 16px;
      color: #e8d5a3;
      font-family: serif;
      font-size: 14px;
      z-index: 100;
    `;

    this.dateEl = this.makeSpan('189년 4월', '#f5c842', '16px');
    this.goldEl = this.makeSpan('💰 금: 0', '#c9c940');
    this.foodEl = this.makeSpan('🌾 식량: 0', '#80c080');

    this.endTurnBtn = document.createElement('button');
    this.endTurnBtn.textContent = '턴 종료 (E)';
    this.endTurnBtn.style.cssText = `
      margin-left: auto;
      padding: 6px 16px;
      background: #8b3a10;
      border: 1px solid #f5c842;
      color: #f5c842;
      font-family: serif;
      font-size: 13px;
      cursor: pointer;
      border-radius: 3px;
    `;
    this.endTurnBtn.onclick = onEndTurn;

    this.el.append(this.dateEl, this.goldEl, this.foodEl, this.endTurnBtn);
    container.appendChild(this.el);

    bus.on<MonthAdvancedEvent>('turn:month:advanced', ({ year, month }) => {
      this.dateEl.textContent = `${year}년 ${month}월`;
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'e' || e.key === 'E') onEndTurn();
    });
  }

  update(state: GameState): void {
    const k = state.playerKingdom;
    if (!k) return;
    this.dateEl.textContent = state.dateLabel;
    this.goldEl.textContent = `💰 ${k.totalGold.toLocaleString()}`;
    this.foodEl.textContent = `🌾 ${k.totalFood.toLocaleString()}`;
  }

  private makeSpan(text: string, color: string, fontSize = '14px'): HTMLElement {
    const s = document.createElement('span');
    s.textContent = text;
    s.style.color = color;
    s.style.fontSize = fontSize;
    return s;
  }
}
