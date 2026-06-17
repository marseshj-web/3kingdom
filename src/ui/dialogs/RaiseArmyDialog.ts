import type { GameState } from '../../models/GameState';
import { MilitarySystem } from '../../systems/MilitarySystem';

const COST_PER_100 = { food: 50, gold: 30 };

export class RaiseArmyDialog {
  private el: HTMLElement;
  private state: GameState | null = null;
  private provinceId: number | null = null;
  private militarySystem: MilitarySystem;
  private onCreated: () => void;

  constructor(container: HTMLElement, militarySystem: MilitarySystem, onCreated: () => void) {
    this.militarySystem = militarySystem;
    this.onCreated = onCreated;

    this.el = document.createElement('div');
    this.el.style.cssText = `
      position: fixed;
      left: 50%; top: 50%;
      transform: translate(-50%, -50%);
      width: 300px;
      background: rgba(20,15,10,0.98);
      border: 2px solid #f5c842;
      color: #e8d5a3;
      font-family: serif;
      padding: 20px;
      box-sizing: border-box;
      display: none;
      z-index: 300;
    `;

    this.el.innerHTML = `
      <h3 style="margin:0 0 12px;color:#f5c842;font-size:15px;">모병 (募兵)</h3>
      <div id="ra-province" style="margin-bottom:8px;font-size:13px;"></div>
      <div id="ra-resources" style="margin-bottom:12px;font-size:12px;color:#a0c0a0;"></div>
      <div style="margin-bottom:8px;">
        <label style="font-size:13px;">지휘관:</label><br>
        <select id="ra-commander" style="width:100%;background:#1a1008;color:#e8d5a3;border:1px solid #8b6914;font-family:serif;padding:4px;margin-top:4px;"></select>
      </div>
      <div style="margin-bottom:12px;">
        <label style="font-size:13px;">병력 수: <span id="ra-count">1000</span>명</label><br>
        <input id="ra-slider" type="range" min="100" max="5000" step="100" value="1000" style="width:100%;margin-top:4px;">
        <div id="ra-cost" style="font-size:11px;color:#c0a050;margin-top:4px;"></div>
      </div>
      <div style="display:flex;gap:8px;">
        <button id="ra-confirm" style="flex:1;padding:6px;background:#1a4020;border:1px solid #f5c842;color:#f5c842;font-family:serif;cursor:pointer;">모병</button>
        <button id="ra-cancel" style="flex:1;padding:6px;background:#1a1008;border:1px solid #8b6914;color:#e8d5a3;font-family:serif;cursor:pointer;">취소</button>
      </div>
    `;

    container.appendChild(this.el);

    const slider = this.el.querySelector<HTMLInputElement>('#ra-slider')!;
    slider.oninput = () => this.updateCost();

    this.el.querySelector('#ra-confirm')!.addEventListener('click', () => this.confirm());
    this.el.querySelector('#ra-cancel')!.addEventListener('click', () => this.hide());
  }

  show(provinceId: number, state: GameState): void {
    this.provinceId = provinceId;
    this.state = state;

    const province = state.provinces.get(provinceId)!;
    this.el.querySelector('#ra-province')!.textContent = `${province.nameKr} — 모병`;
    this.el.querySelector<HTMLElement>('#ra-resources')!.innerHTML =
      `보유 식량: ${province.food.toLocaleString()} / 금: ${province.gold.toLocaleString()}`;

    // populate commanders
    const select = this.el.querySelector<HTMLSelectElement>('#ra-commander')!;
    select.innerHTML = '';
    const officers = state.officersInProvince(provinceId);
    if (officers.length === 0) {
      select.innerHTML = '<option value="">무장 없음</option>';
    } else {
      for (const o of officers) {
        const opt = document.createElement('option');
        opt.value = String(o.id);
        opt.textContent = `${o.nameKr} (통 ${o.leadership})`;
        select.appendChild(opt);
      }
    }

    this.el.querySelector<HTMLInputElement>('#ra-slider')!.value = '1000';
    this.updateCost();
    this.el.style.display = 'block';
  }

  hide(): void {
    this.el.style.display = 'none';
  }

  private updateCost(): void {
    const soldiers = Number(this.el.querySelector<HTMLInputElement>('#ra-slider')!.value);
    const batches = soldiers / 100;
    const foodCost = Math.round(batches * COST_PER_100.food);
    const goldCost = Math.round(batches * COST_PER_100.gold);
    this.el.querySelector('#ra-count')!.textContent = soldiers.toLocaleString();
    this.el.querySelector('#ra-cost')!.textContent = `소모: 식량 ${foodCost.toLocaleString()} / 금 ${goldCost.toLocaleString()}`;
  }

  private confirm(): void {
    if (!this.state || !this.provinceId) return;
    const soldiers = Number(this.el.querySelector<HTMLInputElement>('#ra-slider')!.value);
    const commanderIdStr = this.el.querySelector<HTMLSelectElement>('#ra-commander')!.value;
    const commanderOfficerId = Number(commanderIdStr);
    if (!commanderOfficerId) return;

    const batches = soldiers / 100;
    const foodCost = Math.round(batches * COST_PER_100.food);
    const goldCost = Math.round(batches * COST_PER_100.gold);

    const army = this.militarySystem.raiseArmy(this.state, {
      provinceId: this.provinceId,
      commanderOfficerId,
      soldiers,
      foodCost,
      goldCost,
    });

    if (!army) {
      alert('자원이 부족합니다.');
      return;
    }

    this.hide();
    this.onCreated();
  }
}
