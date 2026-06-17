import type { GameState } from '../../models/GameState';
import type { Kingdom } from '../../models/Kingdom';
import type { DiplomacySystem, DiplomaticState } from '../../systems/DiplomacySystem';

const STATE_LABEL: Record<DiplomaticState, string> = {
  war: '⚔ 전쟁',
  neutral: '· 중립',
  truce: '🕊 휴전',
  alliance: '🤝 동맹',
};

const STATE_COLOR: Record<DiplomaticState, string> = {
  war: '#d04040',
  neutral: '#a89880',
  truce: '#80a0c0',
  alliance: '#80c080',
};

export class DiplomacyDialog {
  private el: HTMLElement;
  private listEl: HTMLElement;
  private detailEl: HTMLElement;
  private state: GameState | null = null;
  private diplomacy: DiplomacySystem;
  private selectedTargetId: number | null = null;
  private onChanged: () => void;

  constructor(container: HTMLElement, diplomacy: DiplomacySystem, onChanged: () => void) {
    this.diplomacy = diplomacy;
    this.onChanged = onChanged;

    this.el = document.createElement('div');
    this.el.id = 'diplomacy-dialog';
    this.el.style.cssText = `
      position: fixed;
      left: 50%; top: 50%;
      transform: translate(-50%, -50%);
      width: 520px;
      max-height: 70vh;
      background: rgba(20,15,10,0.98);
      border: 2px solid #f5c842;
      color: #e8d5a3;
      font-family: serif;
      padding: 16px;
      box-sizing: border-box;
      display: none;
      z-index: 250;
    `;

    const title = document.createElement('h3');
    title.textContent = '외교';
    title.style.cssText = 'margin:0 0 10px;color:#f5c842;font-size:16px;border-bottom:1px solid #8b6914;padding-bottom:6px;';

    const body = document.createElement('div');
    body.style.cssText = 'display:flex;gap:12px;';

    this.listEl = document.createElement('div');
    this.listEl.style.cssText = 'width:200px;max-height:50vh;overflow-y:auto;border-right:1px solid #4a3a10;padding-right:8px;';

    this.detailEl = document.createElement('div');
    this.detailEl.style.cssText = 'flex:1;font-size:13px;line-height:1.7;';

    body.append(this.listEl, this.detailEl);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '닫기 (Esc)';
    closeBtn.style.cssText = `
      width:100%;margin-top:12px;padding:6px;
      background:#1a1008;border:1px solid #8b6914;
      color:#e8d5a3;font-family:serif;cursor:pointer;
    `;
    closeBtn.onclick = () => this.hide();

    this.el.append(title, body, closeBtn);
    container.appendChild(this.el);
  }

  show(state: GameState): void {
    this.state = state;
    this.selectedTargetId = null;
    this.renderList();
    this.detailEl.innerHTML = '<div style="color:#888;">왼쪽에서 세력을 선택하세요.</div>';
    this.el.style.display = 'block';
  }

  hide(): void {
    this.el.style.display = 'none';
  }

  get isVisible(): boolean {
    return this.el.style.display !== 'none';
  }

  private renderList(): void {
    if (!this.state) return;
    this.listEl.innerHTML = '';

    const player = this.state.playerKingdom!;
    const others = [...this.state.kingdoms.values()]
      .filter(k => k.id !== player.id && !k.isDefeated);

    for (const k of others) {
      const rel = this.diplomacy.getRelation(player, k);
      const item = document.createElement('div');
      item.style.cssText = `
        padding:6px 8px;margin-bottom:4px;
        background:rgba(40,30,15,0.85);border:1px solid #4a3a10;
        cursor:pointer;font-size:13px;
        display:flex;justify-content:space-between;align-items:center;
      `;
      const hex = '#' + k.color.toString(16).padStart(6, '0');
      item.innerHTML = `
        <span><span style="display:inline-block;width:10px;height:10px;background:${hex};border:1px solid #fff5;margin-right:6px;vertical-align:middle;"></span>${k.nameKr}</span>
        <span style="color:${STATE_COLOR[rel.state]};font-size:11px;">${STATE_LABEL[rel.state]}</span>
      `;
      if (this.selectedTargetId === k.id) {
        item.style.borderColor = '#f5c842';
        item.style.background = 'rgba(80,60,20,0.85)';
      }
      item.onclick = () => {
        this.selectedTargetId = k.id;
        this.renderList();
        this.renderDetail(k);
      };
      this.listEl.appendChild(item);
    }
    if (others.length === 0) {
      this.listEl.innerHTML = '<div style="color:#888;font-size:12px;">대상 세력이 없습니다.</div>';
    }
  }

  private renderDetail(target: Kingdom): void {
    if (!this.state) return;
    const player = this.state.playerKingdom!;
    const rel = this.diplomacy.getRelation(player, target);

    const truceText = rel.truceUntilMonth
      ? `${Math.floor(rel.truceUntilMonth / 12)}년 ${rel.truceUntilMonth % 12 || 12}월까지`
      : '—';

    this.detailEl.innerHTML = `
      <div style="font-size:15px;color:#f5c842;margin-bottom:6px;">${target.nameKr}</div>
      <div>상태: <span style="color:${STATE_COLOR[rel.state]}">${STATE_LABEL[rel.state]}</span></div>
      <div>호의도: ${this.attitudeBar(rel.attitude)}</div>
      <div>휴전 종료: ${truceText}</div>
      <div>군현 수: ${target.provinceIds.length}</div>
      <div style="margin:10px 0;border-top:1px solid #4a3a10;"></div>
      <div id="dip-actions" style="display:flex;flex-direction:column;gap:6px;"></div>
      <div id="dip-result" style="margin-top:10px;font-size:12px;color:#c0a050;min-height:18px;"></div>
    `;

    const actionsEl = this.detailEl.querySelector<HTMLElement>('#dip-actions')!;
    const resultEl = this.detailEl.querySelector<HTMLElement>('#dip-result')!;

    const addBtn = (label: string, bg: string, onClick: () => void): void => {
      const btn = document.createElement('button');
      btn.textContent = label;
      btn.style.cssText = `
        padding:6px 10px;background:${bg};border:1px solid #8b6914;
        color:#e8d5a3;font-family:serif;font-size:12px;cursor:pointer;
        text-align:left;
      `;
      btn.onclick = onClick;
      actionsEl.appendChild(btn);
    };

    if (rel.state !== 'alliance') {
      addBtn('🤝 동맹 제안', '#1a3a20', () => {
        const ev = this.diplomacy.proposeAlliance(this.state!, player.id, target.id);
        resultEl.textContent = ev.message;
        resultEl.style.color = ev.success ? '#80c080' : '#c0a050';
        this.renderList();
        if (ev.success) this.renderDetail(target);
        this.onChanged();
      });
    }
    if (rel.state === 'war') {
      addBtn('🕊 휴전 제안', '#1a3a4a', () => {
        const ev = this.diplomacy.proposeTruce(this.state!, player.id, target.id);
        resultEl.textContent = ev.message;
        resultEl.style.color = ev.success ? '#80c080' : '#c0a050';
        this.renderList();
        if (ev.success) this.renderDetail(target);
        this.onChanged();
      });
    }
    if (rel.state !== 'war') {
      addBtn('⚔ 선전포고', '#5a1a1a', () => {
        if (!confirm(`${target.nameKr}에 선전포고하시겠습니까?`)) return;
        const ev = this.diplomacy.declareWar(this.state!, player.id, target.id);
        resultEl.textContent = ev.message;
        resultEl.style.color = ev.success ? '#d04040' : '#c0a050';
        this.renderList();
        if (ev.success) this.renderDetail(target);
        this.onChanged();
      });
    }
    addBtn('💰 조공 (금 200)', '#4a3a10', () => {
      const ev = this.diplomacy.sendTribute(this.state!, player.id, target.id, 200);
      resultEl.textContent = ev.message;
      resultEl.style.color = ev.success ? '#80c080' : '#c0a050';
      if (ev.success) this.renderDetail(target);
      this.onChanged();
    });
  }

  private attitudeBar(v: number): string {
    const clamped = Math.max(-100, Math.min(100, v));
    const sign = clamped >= 0 ? '+' : '';
    const color = clamped >= 30 ? '#80c080' : clamped <= -30 ? '#d04040' : '#c8b080';
    return `<span style="color:${color}">${sign}${clamped}</span>`;
  }
}
