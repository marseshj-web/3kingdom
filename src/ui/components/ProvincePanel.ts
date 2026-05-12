import type { ProvinceData } from '../../data/provinces/ProvinceData';
import type { KingdomData } from '../../data/scenarios/ScenarioData';

const TERRAIN_LABEL: Record<string, string> = {
  plains: '평야', mountains: '산악', river: '수계', coast: '해안', swamp: '습지',
};

export class ProvincePanel {
  private el: HTMLElement;
  private nameEl: HTMLElement;
  private kingdomEl: HTMLElement;
  private statsEl: HTMLElement;
  private actionsEl: HTMLElement;
  private currentProvinceId: number | null = null;

  constructor(
    container: HTMLElement,
    onOpenIA: (provinceId: number) => void,
  ) {
    this.el = document.createElement('div');
    this.el.id = 'province-panel';
    this.el.style.cssText = `
      position: fixed; right: 0; top: 48px; width: 220px; bottom: 0;
      background: rgba(20,15,10,0.92);
      border-left: 2px solid #8b6914;
      color: #e8d5a3;
      font-family: serif;
      padding: 14px;
      box-sizing: border-box;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.15s;
      overflow-y: auto;
    `;

    this.nameEl = document.createElement('h2');
    this.nameEl.style.cssText = 'margin:0 0 4px 0;font-size:16px;color:#f5c842;border-bottom:1px solid #8b6914;padding-bottom:6px;';

    this.kingdomEl = document.createElement('p');
    this.kingdomEl.style.cssText = 'margin:5px 0;font-size:11px;color:#c9a84c;';

    this.statsEl = document.createElement('div');
    this.statsEl.style.cssText = 'margin-top:8px;font-size:12px;line-height:1.9;';

    this.actionsEl = document.createElement('div');
    this.actionsEl.style.cssText = 'margin-top:10px;display:flex;flex-direction:column;gap:5px;pointer-events:all;';

    const iaBtn = this.makeBtn('내정 명령', '#1a4020', () => {
      if (this.currentProvinceId !== null) onOpenIA(this.currentProvinceId);
    });
    iaBtn.id = 'province-ia-btn';

    this.actionsEl.appendChild(iaBtn);

    this.el.append(this.nameEl, this.kingdomEl, this.statsEl, this.actionsEl);
    container.appendChild(this.el);
  }

  show(
    province: ProvinceData,
    kingdom: KingdomData | undefined,
    isPlayerProvince: boolean,
    onRaiseArmy?: () => void,
  ): void {
    this.currentProvinceId = province.id;
    this.nameEl.textContent = `${province.nameZh} (${province.nameEn})`;
    const kName = kingdom ? kingdom.nameZh : '독립';
    this.kingdomEl.textContent = `세력: ${kName} · ${TERRAIN_LABEL[province.terrain] ?? province.terrain}`;

    this.statsEl.innerHTML = `
      <div>🌾 농업 <b>${province.baseAgriculture}</b></div>
      <div>💰 상업 <b>${province.baseCommerce}</b></div>
      <div>⚙ 기술 <b>${province.baseTechnology}</b></div>
      <hr style="border-color:#8b6914;margin:5px 0;">
      <div>인구: ${province.basePop.toLocaleString()}</div>
      <div>성벽: ${'★'.repeat(province.wallLevel)}${'☆'.repeat(3-province.wallLevel)}</div>
      <div>항구: ${'★'.repeat(province.portLevel)}${'☆'.repeat(2-province.portLevel)}</div>
    `;

    const iaBtn = document.getElementById('province-ia-btn')!;
    iaBtn.style.display = isPlayerProvince ? 'block' : 'none';

    // rebuild raise army button
    const existing = document.getElementById('province-raise-btn');
    if (existing) existing.remove();
    if (isPlayerProvince && onRaiseArmy) {
      const raiseBtn = this.makeBtn('모병 (募兵)', '#1a2a4a', onRaiseArmy);
      raiseBtn.id = 'province-raise-btn';
      this.actionsEl.appendChild(raiseBtn);
    }

    this.el.style.opacity = '1';
    this.el.style.pointerEvents = 'all';
  }

  hide(): void {
    this.el.style.opacity = '0';
    this.el.style.pointerEvents = 'none';
    this.currentProvinceId = null;
  }

  private makeBtn(text: string, bg: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.textContent = text;
    btn.style.cssText = `
      width:100%;padding:5px;
      background:${bg};border:1px solid #f5c842;
      color:#f5c842;font-family:serif;font-size:12px;
      cursor:pointer;border-radius:3px;
    `;
    btn.onclick = onClick;
    return btn;
  }
}
