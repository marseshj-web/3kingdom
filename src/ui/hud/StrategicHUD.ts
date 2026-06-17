import type { GameState } from '../../models/GameState';
import { bus } from '../../core/EventBus';
import type { MonthAdvancedEvent } from '../../systems/TurnSystem';

export interface HUDActions {
  onEndTurn: () => void;
  onOpenDiplomacy: () => void;
  onOpenRecruit: () => void;
  onOpenSave: () => void;
  onOpenLoad: () => void;
}

export class StrategicHUD {
  private el: HTMLElement;
  private kingdomEl: HTMLElement;
  private dateEl: HTMLElement;
  private goldEl: HTMLElement;
  private foodEl: HTMLElement;
  private endTurnBtn: HTMLButtonElement;

  constructor(container: HTMLElement, actions: HUDActions) {
    const onEndTurn = actions.onEndTurn;
    this.el = document.createElement('div');
    this.el.id = 'strategic-hud';
    this.el.style.cssText = `
      position: fixed; top: 0; left: 0; right: 240px;
      height: 48px;
      background: rgba(20,15,10,0.92);
      border-bottom: 2px solid #8b6914;
      display: flex; align-items: center; gap: 20px;
      padding: 0 16px;
      color: #e8d5a3;
      font-family: serif;
      font-size: 14px;
      z-index: 100;
    `;

    this.kingdomEl = this.makeSpan('', '#f5c842', '15px');
    this.dateEl    = this.makeSpan('189년 4월', '#e8d5a3', '14px');
    this.goldEl    = this.makeSpan('💰 0', '#c9c940');
    this.foodEl    = this.makeSpan('🌾 0', '#80c080');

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

    const diplomacyBtn = this.makeMenuBtn('외교 (D)', actions.onOpenDiplomacy);
    const recruitBtn = this.makeMenuBtn('등용 (R)', actions.onOpenRecruit);
    const saveBtn = this.makeMenuBtn('저장 (S)', actions.onOpenSave);
    const loadBtn = this.makeMenuBtn('불러오기 (L)', actions.onOpenLoad);

    this.el.append(
      this.kingdomEl, this.dateEl, this.goldEl, this.foodEl,
      diplomacyBtn, recruitBtn, saveBtn, loadBtn, this.endTurnBtn,
    );
    container.appendChild(this.el);

    bus.on<MonthAdvancedEvent>('turn:month:advanced', ({ year, month }) => {
      this.dateEl.textContent = `${year}년 ${month}월`;
    });

    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'e' || e.key === 'E') onEndTurn();
      else if (e.key === 'd' || e.key === 'D') actions.onOpenDiplomacy();
      else if (e.key === 'r' || e.key === 'R') actions.onOpenRecruit();
      else if (e.key === 's' || e.key === 'S') actions.onOpenSave();
      else if (e.key === 'l' || e.key === 'L') actions.onOpenLoad();
    });
  }

  private makeMenuBtn(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.style.cssText = `
      padding: 5px 12px;
      background: #2a2010;
      border: 1px solid #8b6914;
      color: #e8d5a3;
      font-family: serif;
      font-size: 12px;
      cursor: pointer;
      border-radius: 3px;
    `;
    btn.onclick = onClick;
    return btn;
  }

  update(state: GameState): void {
    const k = state.playerKingdom;
    if (!k) return;
    this.dateEl.textContent = state.dateLabel;
    this.goldEl.textContent = `💰 ${k.totalGold.toLocaleString()}`;
    this.foodEl.textContent = `🌾 ${k.totalFood.toLocaleString()}`;

    // Color swatch + kingdom name
    const hex = '#' + k.color.toString(16).padStart(6, '0');
    this.kingdomEl.innerHTML =
      `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${hex};margin-right:5px;vertical-align:middle;border:1px solid rgba(255,255,255,0.4);"></span>` +
      `<strong>${k.nameKr}</strong>`;
  }

  private makeSpan(text: string, color: string, fontSize = '14px'): HTMLElement {
    const s = document.createElement('span');
    s.textContent = text;
    s.style.color = color;
    s.style.fontSize = fontSize;
    return s;
  }
}
