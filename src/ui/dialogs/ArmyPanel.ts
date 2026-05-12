import type { GameState } from '../../models/GameState';
import type { Army } from '../../models/Army';
import type { MilitarySystem } from '../../systems/MilitarySystem';

export class ArmyPanel {
  private el: HTMLElement;
  private titleEl: HTMLElement;
  private infoEl: HTMLElement;
  private actionsEl: HTMLElement;
  private currentArmyId: number | null = null;
  private militarySystem: MilitarySystem;
  private state: GameState;
  private onArmyChanged: () => void;

  constructor(
    container: HTMLElement,
    militarySystem: MilitarySystem,
    state: GameState,
    onArmyChanged: () => void,
  ) {
    this.militarySystem = militarySystem;
    this.state = state;
    this.onArmyChanged = onArmyChanged;
    this.el = document.createElement('div');
    this.el.id = 'army-panel';
    this.el.style.cssText = `
      position: fixed;
      left: 0; bottom: 0;
      width: 280px;
      background: rgba(20,15,10,0.95);
      border-top: 2px solid #8b6914;
      border-right: 2px solid #8b6914;
      color: #e8d5a3;
      font-family: serif;
      padding: 12px;
      box-sizing: border-box;
      display: none;
      z-index: 90;
    `;

    this.titleEl = document.createElement('h3');
    this.titleEl.style.cssText = 'margin:0 0 8px 0;color:#f5c842;font-size:14px;border-bottom:1px solid #8b6914;padding-bottom:6px;';

    this.infoEl = document.createElement('div');
    this.infoEl.style.cssText = 'font-size:12px;color:#c8b080;line-height:1.8;margin-bottom:8px;';

    this.actionsEl = document.createElement('div');
    this.actionsEl.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';

    this.el.append(this.titleEl, this.infoEl, this.actionsEl);
    container.appendChild(this.el);
  }

  show(armyId: number): void {
    this.currentArmyId = armyId;
    this.render();
    this.el.style.display = 'block';
  }

  hide(): void {
    this.el.style.display = 'none';
    this.currentArmyId = null;
  }

  refresh(): void {
    if (this.currentArmyId !== null) this.render();
  }

  private render(): void {
    const army = this.state.armies.get(this.currentArmyId!);
    if (!army) { this.hide(); return; }

    const commander = this.state.officers.get(army.commanderOfficerId);
    const province = this.state.provinces.get(army.provinceId);
    const isPlayer = army.kingdomId === this.state.playerKingdomId;

    this.titleEl.textContent = `군 — ${commander?.nameZh ?? '?'} 지휘`;

    this.infoEl.innerHTML = `
      <div>위치: ${province?.nameZh ?? '?'}</div>
      <div>병력: ${army.totalSoldiers.toLocaleString()}명</div>
      <div>보급: ${army.supplyLevel}%</div>
      <div>상태: ${this.statusLabel(army)}</div>
      ${army.moveOrderThisTurn ? `<div style="color:#f5c842">이동 명령: ${this.state.provinces.get(army.moveOrderThisTurn)?.nameZh ?? '?'}</div>` : ''}
    `;

    this.actionsEl.innerHTML = '';

    if (!isPlayer) return;

    // adjacent march buttons
    if (province) {
      for (const adjId of province.adjacentIds) {
        const adj = this.state.provinces.get(adjId);
        if (!adj) continue;
        const isEnemy = adj.kingdomId !== this.state.playerKingdomId && adj.kingdomId !== 0;
        const btn = this.makeBtn(
          `→ ${adj.nameZh}${isEnemy ? ' ⚔' : ''}`,
          isEnemy ? '#8b1a1a' : '#1a3a5a',
          () => {
            this.militarySystem.issueMarshOrder(this.state, army.id, adjId);
            this.render();
            this.onArmyChanged();
          }
        );
        this.actionsEl.appendChild(btn);
      }
    }

    // cancel order
    if (army.moveOrderThisTurn) {
      const cancelBtn = this.makeBtn('명령 취소', '#4a3a10', () => {
        this.militarySystem.cancelMarchOrder(this.state, army.id);
        this.render();
        this.onArmyChanged();
      });
      this.actionsEl.appendChild(cancelBtn);
    }

    // disband button
    const disbandBtn = this.makeBtn('해산', '#3a1a1a', () => {
      if (confirm(`${army.totalSoldiers}명 병력을 해산하시겠습니까?`)) {
        this.militarySystem.disbandArmy(this.state, army.id);
        this.hide();
        this.onArmyChanged();
      }
    });
    this.actionsEl.appendChild(disbandBtn);
  }

  private makeBtn(text: string, bgColor: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.textContent = text;
    btn.style.cssText = `
      padding: 4px 8px;
      background: ${bgColor};
      border: 1px solid #8b6914;
      color: #e8d5a3;
      font-family: serif;
      font-size: 11px;
      cursor: pointer;
      border-radius: 3px;
    `;
    btn.onclick = onClick;
    return btn;
  }

  get isVisible(): boolean { return this.el.style.display !== 'none'; }

  private statusLabel(army: Army): string {
    if (army.moveOrderThisTurn) return '이동 예정';
    switch (army.status) {
      case 'stationed': return '주둔';
      case 'marching': return '이동 중';
      case 'besieging': return '공성 중';
      case 'retreating': return '후퇴 중';
    }
  }
}
