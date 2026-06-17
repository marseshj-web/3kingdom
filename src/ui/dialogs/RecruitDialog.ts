import type { GameState } from '../../models/GameState';
import type { Officer } from '../../models/Officer';
import type { RecruitSystem } from '../../systems/RecruitSystem';

export class RecruitDialog {
  private el: HTMLElement;
  private listEl: HTMLElement;
  private detailEl: HTMLElement;
  private state: GameState | null = null;
  private recruitSystem: RecruitSystem;
  private selectedTargetId: number | null = null;
  private onChanged: () => void;

  constructor(container: HTMLElement, recruitSystem: RecruitSystem, onChanged: () => void) {
    this.recruitSystem = recruitSystem;
    this.onChanged = onChanged;

    this.el = document.createElement('div');
    this.el.id = 'recruit-dialog';
    this.el.style.cssText = `
      position: fixed;
      left: 50%; top: 50%;
      transform: translate(-50%, -50%);
      width: 560px;
      max-height: 75vh;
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
    title.textContent = '등용';
    title.style.cssText = 'margin:0 0 10px;color:#f5c842;font-size:16px;border-bottom:1px solid #8b6914;padding-bottom:6px;';

    const subtitle = document.createElement('div');
    subtitle.textContent = '재야의 무장을 등용합니다. 자국 무장 한 명을 사자로 보내 설득합니다. (성공 여부와 무관히 금 100 소모)';
    subtitle.style.cssText = 'font-size:12px;color:#a89880;margin-bottom:10px;';

    const body = document.createElement('div');
    body.style.cssText = 'display:flex;gap:12px;';

    this.listEl = document.createElement('div');
    this.listEl.style.cssText = 'width:240px;max-height:55vh;overflow-y:auto;border-right:1px solid #4a3a10;padding-right:8px;';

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

    this.el.append(title, subtitle, body, closeBtn);
    container.appendChild(this.el);
  }

  show(state: GameState): void {
    this.state = state;
    this.selectedTargetId = null;
    this.renderList();
    this.detailEl.innerHTML = '<div style="color:#888;">왼쪽에서 등용 대상을 선택하세요.</div>';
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

    const free = this.recruitSystem.listFreeOfficers(this.state);
    if (free.length === 0) {
      this.listEl.innerHTML = '<div style="color:#888;font-size:12px;">재야 무장이 없습니다.</div>';
      return;
    }

    for (const o of free) {
      const item = document.createElement('div');
      item.style.cssText = `
        padding:6px 8px;margin-bottom:4px;
        background:rgba(40,30,15,0.85);border:1px solid #4a3a10;
        cursor:pointer;font-size:12px;
      `;
      const total = o.leadership + o.war + o.intelligence + o.politics + o.charisma;
      item.innerHTML = `
        <div style="display:flex;justify-content:space-between;">
          <strong style="color:#f5c842;">${o.nameKr}</strong>
          <span style="color:#a0c0a0;">총 ${total}</span>
        </div>
        <div style="color:#c8b080;font-size:11px;">통${o.leadership} 무${o.war} 지${o.intelligence} 정${o.politics} 매${o.charisma}</div>
      `;
      if (this.selectedTargetId === o.id) {
        item.style.borderColor = '#f5c842';
        item.style.background = 'rgba(80,60,20,0.85)';
      }
      item.onclick = () => {
        this.selectedTargetId = o.id;
        this.renderList();
        this.renderDetail(o);
      };
      this.listEl.appendChild(item);
    }
  }

  private renderDetail(target: Officer): void {
    if (!this.state) return;
    const recruiters = this.recruitSystem.listRecruiters(this.state);

    const kingdom = this.state.playerKingdom!;
    const skills = target.skills.length > 0 ? target.skills.join(', ') : '—';

    this.detailEl.innerHTML = `
      <div style="font-size:15px;color:#f5c842;margin-bottom:6px;">${target.nameKr} <span style="color:#888;font-size:12px;">(${target.nameZh})</span></div>
      <div>통솔 ${target.leadership} · 무력 ${target.war} · 지력 ${target.intelligence}</div>
      <div>정치 ${target.politics} · 매력 ${target.charisma}</div>
      <div>특기: ${skills}</div>
      <div>나이: ${target.age}세</div>
      <div style="margin:10px 0;border-top:1px solid #4a3a10;"></div>
      <div style="margin-bottom:6px;">사자 선택:</div>
      <select id="rd-recruiter" style="width:100%;background:#1a1008;color:#e8d5a3;border:1px solid #8b6914;font-family:serif;padding:4px;margin-bottom:8px;"></select>
      <div id="rd-rate" style="font-size:12px;color:#c0a050;margin-bottom:10px;"></div>
      <div style="display:flex;gap:6px;">
        <button id="rd-confirm" style="flex:1;padding:6px;background:#1a4020;border:1px solid #f5c842;color:#f5c842;font-family:serif;cursor:pointer;">등용 시도 (금 100)</button>
      </div>
      <div id="rd-result" style="margin-top:10px;font-size:12px;min-height:18px;"></div>
    `;

    const select = this.detailEl.querySelector<HTMLSelectElement>('#rd-recruiter')!;
    if (recruiters.length === 0) {
      select.innerHTML = '<option value="">사자 후보 없음 (모두 임무 중)</option>';
    } else {
      for (const r of recruiters) {
        const opt = document.createElement('option');
        opt.value = String(r.id);
        opt.textContent = `${r.nameKr} (매 ${r.charisma} / 통 ${r.leadership})`;
        select.appendChild(opt);
      }
    }

    const rateEl = this.detailEl.querySelector<HTMLElement>('#rd-rate')!;
    const updateRate = (): void => {
      const rid = Number(select.value);
      const recruiter = this.state!.officers.get(rid);
      if (!recruiter) { rateEl.textContent = ''; return; }
      const rate = this.recruitSystem.successRate(recruiter, target);
      rateEl.textContent = `예상 성공률: ${rate}% / 보유 금: ${kingdom.totalGold.toLocaleString()}`;
    };
    select.onchange = updateRate;
    updateRate();

    const resultEl = this.detailEl.querySelector<HTMLElement>('#rd-result')!;
    this.detailEl.querySelector<HTMLButtonElement>('#rd-confirm')!.onclick = () => {
      const rid = Number(select.value);
      if (!rid) return;
      const result = this.recruitSystem.recruit(this.state!, rid, target.id);
      resultEl.textContent = result.message;
      resultEl.style.color = result.success ? '#80c080' : '#d04040';
      this.renderList();
      if (result.success) {
        this.selectedTargetId = null;
        this.detailEl.innerHTML = `<div style="color:#80c080;font-size:14px;">${result.message}</div>`;
      }
      this.onChanged();
    };
  }
}
