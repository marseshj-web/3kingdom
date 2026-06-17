import type { ScenarioData, KingdomData } from '../data/scenarios/ScenarioData';
import type { SaveMeta } from '../core/SaveManager';

export interface StartOptions {
  scenarioId: string;
  playerKingdomId: number;
}

export interface ContinueOption {
  meta: SaveMeta;
  onContinue: () => Promise<void>;
}

export class TitleScreen {
  private el: HTMLElement;
  private scenarios: ScenarioData[];
  private selectedScenarioId: string;
  private selectedKingdomId: number | null = null;
  private onStart: (opts: StartOptions) => void;
  private continueOption: ContinueOption | null;

  constructor(
    scenarios: ScenarioData[],
    onStart: (opts: StartOptions) => void,
    continueOption: ContinueOption | null = null,
  ) {
    this.scenarios = scenarios;
    this.selectedScenarioId = scenarios[0].id;
    this.onStart = onStart;
    this.continueOption = continueOption;

    this.el = document.createElement('div');
    this.el.id = 'title-screen';
    this.el.style.cssText = `
      position: fixed; inset: 0;
      background:
        radial-gradient(ellipse at center, rgba(80,40,20,0.6) 0%, rgba(20,15,10,0.95) 60%),
        linear-gradient(180deg, #1a1008 0%, #0a0604 100%);
      color: #e8d5a3;
      font-family: serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    `;

    const title = document.createElement('h1');
    title.textContent = '三國志';
    title.style.cssText = `
      font-size: 72px; margin: 0; color: #f5c842;
      text-shadow: 0 0 24px rgba(245,200,66,0.4), 0 2px 6px rgba(0,0,0,0.8);
      letter-spacing: 12px;
    `;

    const subtitle = document.createElement('div');
    subtitle.textContent = '삼국지 — Web Remake';
    subtitle.style.cssText = 'font-size: 18px; color: #c8b080; margin-bottom: 32px; letter-spacing: 6px;';

    this.el.append(title, subtitle);
    if (this.continueOption) this.renderContinueSection();
    this.renderScenarioSection();
    this.renderKingdomSection();
    this.renderStartButton();

    document.body.appendChild(this.el);
  }

  private renderContinueSection(): void {
    if (!this.continueOption) return;
    const m = this.continueOption.meta;
    const hex = '#' + m.kingdomColor.toString(16).padStart(6, '0');
    const wrap = document.createElement('div');
    wrap.style.cssText = `
      margin-bottom: 24px; padding: 12px 16px;
      background: rgba(40,30,15,0.85); border: 1px solid #8b6914;
      display: flex; align-items: center; gap: 14px;
      max-width: 520px;
    `;
    const swatch = document.createElement('div');
    swatch.style.cssText = `width:18px;height:18px;background:${hex};border:1px solid #fff5;`;
    const info = document.createElement('div');
    info.style.cssText = 'flex:1;font-size:13px;line-height:1.5;';
    const savedAt = new Date(m.savedAt).toLocaleString('ko-KR', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    info.innerHTML = `
      <div style="color:#f5c842;font-size:14px;">자동 저장 — ${m.kingdomName} · ${m.dateLabel}</div>
      <div style="color:#a89880;font-size:11px;">경과 ${m.turnCount}월 · 저장 ${savedAt}</div>
    `;
    const btn = document.createElement('button');
    btn.textContent = '이어하기';
    btn.style.cssText = `
      padding: 8px 22px; background: #8b3a10;
      border: 1px solid #f5c842; color: #f5c842;
      font-family: serif; font-size: 14px; cursor: pointer; letter-spacing: 2px;
    `;
    btn.onclick = () => { void this.continueOption!.onContinue(); };
    wrap.append(swatch, info, btn);
    this.el.appendChild(wrap);
  }

  private renderScenarioSection(): void {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom: 24px; text-align: center;';

    const label = document.createElement('div');
    label.textContent = '시나리오';
    label.style.cssText = 'font-size: 14px; color: #a89880; margin-bottom: 8px; letter-spacing: 4px;';

    const select = document.createElement('select');
    select.style.cssText = `
      background: #2a2010; color: #e8d5a3;
      border: 1px solid #8b6914; padding: 8px 16px;
      font-family: serif; font-size: 15px;
      min-width: 280px;
    `;
    for (const s of this.scenarios) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.year}년 — ${s.nameKr}`;
      select.appendChild(opt);
    }
    select.onchange = () => {
      this.selectedScenarioId = select.value;
      this.selectedKingdomId = null;
      this.refreshKingdoms();
      this.refreshDescription();
    };

    const desc = document.createElement('div');
    desc.id = 'ts-description';
    desc.style.cssText = `
      margin-top: 12px; max-width: 600px;
      font-size: 13px; color: #a89880; line-height: 1.6;
      padding: 8px 12px; background: rgba(0,0,0,0.3);
      border-left: 2px solid #8b6914;
    `;

    wrap.append(label, select, desc);
    this.el.appendChild(wrap);
    this.refreshDescription();
  }

  private refreshDescription(): void {
    const desc = this.el.querySelector<HTMLElement>('#ts-description');
    if (!desc) return;
    const sc = this.scenarios.find(s => s.id === this.selectedScenarioId);
    desc.textContent = sc?.description ?? '';
  }

  private renderKingdomSection(): void {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom: 24px; text-align: center;';

    const label = document.createElement('div');
    label.textContent = '세력 선택';
    label.style.cssText = 'font-size: 14px; color: #a89880; margin-bottom: 8px; letter-spacing: 4px;';

    const grid = document.createElement('div');
    grid.id = 'ts-kingdom-grid';
    grid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
      max-width: 720px;
    `;

    wrap.append(label, grid);
    this.el.appendChild(wrap);
    this.refreshKingdoms();
  }

  private refreshKingdoms(): void {
    const grid = this.el.querySelector<HTMLElement>('#ts-kingdom-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const sc = this.scenarios.find(s => s.id === this.selectedScenarioId);
    if (!sc) return;

    for (const k of sc.kingdoms as KingdomData[]) {
      const card = document.createElement('div');
      const hex = '#' + k.color.toString(16).padStart(6, '0');
      card.style.cssText = `
        padding: 10px 8px;
        background: rgba(40,30,15,0.85);
        border: 2px solid #4a3a10;
        text-align: center;
        cursor: pointer;
        transition: border-color 0.15s, background 0.15s;
      `;
      card.innerHTML = `
        <div style="width:24px;height:24px;background:${hex};border:1px solid #fff5;margin:0 auto 6px;border-radius:3px;"></div>
        <div style="font-size:14px;color:#f5c842;font-weight:bold;">${k.nameKr}</div>
        <div style="font-size:11px;color:#a89880;">군현 ${k.provinceIds.length}</div>
      `;
      if (this.selectedKingdomId === k.id) {
        card.style.borderColor = '#f5c842';
        card.style.background = 'rgba(80,60,20,0.85)';
      }
      card.onmouseenter = () => {
        if (this.selectedKingdomId !== k.id) card.style.borderColor = '#8b6914';
      };
      card.onmouseleave = () => {
        if (this.selectedKingdomId !== k.id) card.style.borderColor = '#4a3a10';
      };
      card.onclick = () => {
        this.selectedKingdomId = k.id;
        this.refreshKingdoms();
        this.refreshStartButton();
      };
      grid.appendChild(card);
    }
  }

  private renderStartButton(): void {
    const btn = document.createElement('button');
    btn.id = 'ts-start';
    btn.textContent = '세력을 선택하세요';
    btn.disabled = true;
    btn.style.cssText = `
      padding: 12px 48px;
      background: #2a2010;
      border: 2px solid #8b6914;
      color: #888;
      font-family: serif;
      font-size: 17px;
      cursor: not-allowed;
      letter-spacing: 4px;
    `;
    btn.onclick = () => {
      if (!this.selectedKingdomId) return;
      this.onStart({
        scenarioId: this.selectedScenarioId,
        playerKingdomId: this.selectedKingdomId,
      });
    };
    this.el.appendChild(btn);
  }

  private refreshStartButton(): void {
    const btn = this.el.querySelector<HTMLButtonElement>('#ts-start');
    if (!btn) return;
    if (this.selectedKingdomId) {
      btn.disabled = false;
      btn.textContent = '천하대업 시작';
      btn.style.background = '#8b3a10';
      btn.style.borderColor = '#f5c842';
      btn.style.color = '#f5c842';
      btn.style.cursor = 'pointer';
    } else {
      btn.disabled = true;
      btn.textContent = '세력을 선택하세요';
      btn.style.background = '#2a2010';
      btn.style.borderColor = '#8b6914';
      btn.style.color = '#888';
      btn.style.cursor = 'not-allowed';
    }
  }

  destroy(): void {
    this.el.remove();
  }
}
