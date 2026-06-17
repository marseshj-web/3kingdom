import type { GameState } from '../../models/GameState';
import type { Province } from '../../models/Province';
import type { OfficerTask } from '../../models/Officer';
import { OfficerCard } from '../components/OfficerCard';

function statBar(value: number): string {
  const filled = Math.round(value / 10);
  return `${'█'.repeat(filled)}${'░'.repeat(10 - filled)} ${value}`;
}

export class InternalAffairsDialog {
  private el: HTMLElement;
  private titleEl: HTMLElement;
  private statsEl: HTMLElement;
  private officersEl: HTMLElement;
  private cards: Map<number, OfficerCard> = new Map();
  private currentProvinceId: number | null = null;
  private state: GameState | null = null;

  constructor(container: HTMLElement) {
    this.el = document.createElement('div');
    this.el.id = 'ia-dialog';
    this.el.style.cssText = `
      position: fixed;
      right: 240px; top: 48px;
      width: 280px;
      max-height: calc(100vh - 48px);
      overflow-y: auto;
      background: rgba(20,15,10,0.97);
      border-left: 2px solid #8b6914;
      border-bottom: 2px solid #8b6914;
      color: #e8d5a3;
      font-family: serif;
      padding: 12px;
      box-sizing: border-box;
      display: none;
      z-index: 90;
    `;

    this.titleEl = document.createElement('h3');
    this.titleEl.style.cssText = 'margin:0 0 8px 0;color:#f5c842;font-size:15px;border-bottom:1px solid #8b6914;padding-bottom:6px;';

    this.statsEl = document.createElement('div');
    this.statsEl.style.cssText = 'font-size:12px;color:#c8b080;line-height:2;margin-bottom:10px;font-family:monospace;';

    const officersTitle = document.createElement('div');
    officersTitle.textContent = '주둔 무장';
    officersTitle.style.cssText = 'font-size:12px;color:#a0c0ff;margin-bottom:6px;';

    this.officersEl = document.createElement('div');

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '닫기 (Esc)';
    closeBtn.style.cssText = `
      width:100%;margin-top:8px;padding:4px;
      background:#1a1008;border:1px solid #8b6914;
      color:#e8d5a3;font-family:serif;cursor:pointer;
    `;
    closeBtn.onclick = () => this.hide();

    this.el.append(this.titleEl, this.statsEl, officersTitle, this.officersEl, closeBtn);
    container.appendChild(this.el);
  }

  show(provinceId: number, state: GameState): void {
    this.currentProvinceId = provinceId;
    this.state = state;

    const province = state.provinces.get(provinceId);
    if (!province) return;

    this.titleEl.textContent = `${province.nameKr} — 내정`;
    this.renderStats(province);
    this.renderOfficers(state, province);
    this.el.style.display = 'block';
  }

  private renderStats(province: Province): void {
    this.statsEl.innerHTML = `
      <div>🌾 농업 ${statBar(province.agriculture)}</div>
      <div>💰 상업 ${statBar(province.commerce)}</div>
      <div>⚙ 기술 ${statBar(province.technology)}</div>
      <div>⚔ 사기 ${statBar(province.morale)}</div>
      <div>🛡 치안 ${statBar(province.stability)}</div>
      <div style="margin-top:4px;color:#a0c0a0;">
        인구 ${province.population.toLocaleString()} · 식량 ${province.food.toLocaleString()} · 금 ${province.gold.toLocaleString()}
      </div>
    `;
  }

  private renderOfficers(state: GameState, province: Province): void {
    this.officersEl.innerHTML = '';
    this.cards.clear();

    const officers = state.officersInProvince(province.id);

    if (officers.length === 0) {
      const msg = document.createElement('div');
      msg.textContent = '주둔 무장 없음';
      msg.style.cssText = 'color:#666;font-size:12px;';
      this.officersEl.appendChild(msg);
      return;
    }

    for (const officer of officers) {
      const card = new OfficerCard(officer, (task: OfficerTask | null) => {
        officer.taskAssignment = task;
      });
      this.cards.set(officer.id, card);
      this.officersEl.appendChild(card.el);
    }
  }

  refresh(): void {
    if (!this.currentProvinceId || !this.state) return;
    const province = this.state.provinces.get(this.currentProvinceId);
    if (!province) return;
    this.renderStats(province);
  }

  hide(): void {
    this.el.style.display = 'none';
    this.currentProvinceId = null;
  }

  get isVisible(): boolean {
    return this.el.style.display !== 'none';
  }
}
