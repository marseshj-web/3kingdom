import type { GameState } from '../../models/GameState';
import type { SaveManager, SaveMeta } from '../../core/SaveManager';

export type SaveLoadMode = 'save' | 'load';

export class SaveLoadDialog {
  private el: HTMLElement;
  private listEl: HTMLElement;
  private titleEl: HTMLElement;
  private mode: SaveLoadMode = 'save';
  private state: GameState | null = null;
  private saveManager: SaveManager;
  /** 로드 시 호출되는 콜백 — 호출자가 새 GameState로 씬을 재초기화 */
  private onLoad: (slot: number) => Promise<void>;

  constructor(
    container: HTMLElement,
    saveManager: SaveManager,
    onLoad: (slot: number) => Promise<void>,
  ) {
    this.saveManager = saveManager;
    this.onLoad = onLoad;

    this.el = document.createElement('div');
    this.el.id = 'save-load-dialog';
    this.el.style.cssText = `
      position: fixed;
      left: 50%; top: 50%;
      transform: translate(-50%, -50%);
      width: 520px;
      max-height: 78vh;
      background: rgba(20,15,10,0.98);
      border: 2px solid #f5c842;
      color: #e8d5a3;
      font-family: serif;
      padding: 16px;
      box-sizing: border-box;
      display: none;
      z-index: 260;
    `;

    this.titleEl = document.createElement('h3');
    this.titleEl.style.cssText = 'margin:0 0 10px;color:#f5c842;font-size:16px;border-bottom:1px solid #8b6914;padding-bottom:6px;';

    this.listEl = document.createElement('div');
    this.listEl.style.cssText = 'max-height:60vh;overflow-y:auto;';

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '닫기 (Esc)';
    closeBtn.style.cssText = `
      width:100%;margin-top:12px;padding:6px;
      background:#1a1008;border:1px solid #8b6914;
      color:#e8d5a3;font-family:serif;cursor:pointer;
    `;
    closeBtn.onclick = () => this.hide();

    this.el.append(this.titleEl, this.listEl, closeBtn);
    container.appendChild(this.el);
  }

  show(mode: SaveLoadMode, state: GameState | null): void {
    this.mode = mode;
    this.state = state;
    this.titleEl.textContent = mode === 'save' ? '저장' : '불러오기';
    void this.renderList();
    this.el.style.display = 'block';
  }

  hide(): void {
    this.el.style.display = 'none';
  }

  get isVisible(): boolean {
    return this.el.style.display !== 'none';
  }

  private async renderList(): Promise<void> {
    this.listEl.innerHTML = '<div style="color:#888;font-size:12px;">불러오는 중…</div>';
    const metas = await this.saveManager.listMeta();
    const metaBySlot = new Map<number, SaveMeta>();
    for (const m of metas) metaBySlot.set(m.slot, m);

    const slotIds: number[] = [
      this.saveManager.autosaveSlot,
      ...this.saveManager.manualSlotIds,
    ];

    this.listEl.innerHTML = '';
    for (const slot of slotIds) {
      const isAutosave = slot === this.saveManager.autosaveSlot;
      const meta = metaBySlot.get(slot);
      this.listEl.appendChild(this.renderSlot(slot, isAutosave, meta));
    }
  }

  private renderSlot(slot: number, isAutosave: boolean, meta: SaveMeta | undefined): HTMLElement {
    const wrap = document.createElement('div');
    wrap.style.cssText = `
      display:flex;align-items:center;gap:10px;
      padding:10px;margin-bottom:6px;
      background:rgba(40,30,15,0.85);
      border:1px solid ${isAutosave ? '#4a6a3a' : '#4a3a10'};
      border-radius:3px;
    `;

    const label = document.createElement('div');
    label.style.cssText = 'min-width:84px;font-size:12px;color:#a89880;';
    label.textContent = isAutosave ? '자동 저장' : `슬롯 ${slot}`;

    const body = document.createElement('div');
    body.style.cssText = 'flex:1;font-size:12px;line-height:1.6;';
    if (meta) {
      const hex = '#' + meta.kingdomColor.toString(16).padStart(6, '0');
      const savedAt = new Date(meta.savedAt).toLocaleString('ko-KR', {
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
      });
      body.innerHTML = `
        <div style="font-size:13px;color:#f5c842;">
          <span style="display:inline-block;width:10px;height:10px;background:${hex};border:1px solid #fff5;margin-right:5px;vertical-align:middle;"></span>
          ${meta.kingdomName} · ${meta.dateLabel}
        </div>
        <div style="color:#a89880;font-size:11px;">경과 ${meta.turnCount}월 · 저장 ${savedAt}</div>
      `;
    } else {
      body.innerHTML = '<div style="color:#666;">— 비어 있음 —</div>';
    }

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:4px;';

    const makeBtn = (text: string, bg: string, color: string, onClick: () => void, disabled = false): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.textContent = text;
      btn.disabled = disabled;
      btn.style.cssText = `
        padding:5px 10px;background:${bg};border:1px solid #8b6914;
        color:${disabled ? '#666' : color};font-family:serif;font-size:12px;
        cursor:${disabled ? 'not-allowed' : 'pointer'};
      `;
      btn.onclick = () => { if (!disabled) onClick(); };
      return btn;
    };

    if (this.mode === 'save') {
      const canSave = !!this.state && !isAutosave;
      actions.appendChild(makeBtn('저장', '#1a4020', '#f5c842', async () => {
        if (!this.state) return;
        if (meta && !confirm(`슬롯 ${slot}의 기존 저장(${meta.dateLabel} ${meta.kingdomName})을 덮어쓸까요?`)) return;
        await this.saveManager.save(slot, this.state);
        await this.renderList();
      }, !canSave));
    } else {
      actions.appendChild(makeBtn('불러오기', '#1a3a5a', '#a0c0ff', async () => {
        if (!meta) return;
        await this.onLoad(slot);
        this.hide();
      }, !meta));
    }

    if (meta) {
      actions.appendChild(makeBtn('삭제', '#3a1a1a', '#c08080', async () => {
        if (!confirm(`슬롯 ${slot}의 저장을 삭제할까요?`)) return;
        await this.saveManager.deleteSlot(slot);
        await this.renderList();
      }));
    }

    wrap.append(label, body, actions);
    return wrap;
  }
}
