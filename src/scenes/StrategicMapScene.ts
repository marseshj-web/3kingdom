import { Application, Container } from 'pixi.js';
import { Camera } from '../core/Camera';
import { TileMap } from '../map/TileMap';
import { ProvinceOverlay } from '../map/ProvinceOverlay';
import { MapInteraction } from '../map/MapInteraction';
import { ArmyTokenLayer } from '../map/ArmyTokenLayer';
import { ProvincePanel } from '../ui/components/ProvincePanel';
import { StrategicHUD } from '../ui/hud/StrategicHUD';
import { InternalAffairsDialog } from '../ui/dialogs/InternalAffairsDialog';
import { ArmyPanel } from '../ui/dialogs/ArmyPanel';
import { RaiseArmyDialog } from '../ui/dialogs/RaiseArmyDialog';
import { DiplomacyDialog } from '../ui/dialogs/DiplomacyDialog';
import { RecruitDialog } from '../ui/dialogs/RecruitDialog';
import { SaveLoadDialog } from '../ui/dialogs/SaveLoadDialog';
import { TurnSystem } from '../systems/TurnSystem';
import { MilitarySystem } from '../systems/MilitarySystem';
import { RecruitSystem } from '../systems/RecruitSystem';
import { saveManager } from '../core/SaveManager';
import { bus } from '../core/EventBus';
import type { ProvinceClickEvent } from '../map/MapInteraction';
import type { ArmySelectEvent } from '../map/ArmyTokenLayer';
import type { ProvinceData } from '../data/provinces/ProvinceData';
import type { KingdomData } from '../data/scenarios/ScenarioData';
import type { GameState } from '../models/GameState';
import type { GameOutcome, TurnSummary } from '../systems/TurnSystem';

const MAP_COLS = 22;
const MAP_ROWS = 20;

export class StrategicMapScene {
  private world: Container;
  private camera: Camera;
  private tileMap: TileMap;
  private overlay: ProvinceOverlay;
  private armyLayer: ArmyTokenLayer;
  private panel: ProvincePanel;
  private hud: StrategicHUD;
  private iaDialog: InternalAffairsDialog;
  private armyPanel: ArmyPanel;
  private raiseArmyDialog: RaiseArmyDialog;
  private diplomacyDialog: DiplomacyDialog;
  private recruitDialog: RecruitDialog;
  private saveLoadDialog: SaveLoadDialog;
  private turnSystem: TurnSystem;
  private militarySystem: MilitarySystem;
  private recruitSystem: RecruitSystem;

  private provincesData: ProvinceData[];
  private state: GameState;
  private armyJustSelected = false; // prevents province-click from overriding army selection

  constructor(
    app: Application,
    provincesData: ProvinceData[],
    kingdomsData: KingdomData[],
    state: GameState,
  ) {
    this.provincesData = provincesData;
    this.state = state;
    this.turnSystem = new TurnSystem();
    this.militarySystem = new MilitarySystem();
    this.recruitSystem = new RecruitSystem();

    // --- Pixi world ---
    this.world = new Container();
    app.stage.addChild(this.world);

    this.camera = new Camera(app, this.world);
    this.tileMap = new TileMap(MAP_COLS, MAP_ROWS, provincesData);
    this.overlay = new ProvinceOverlay(provincesData, kingdomsData, state.playerKingdomId);
    this.armyLayer = new ArmyTokenLayer();

    this.world.addChild(this.tileMap);
    this.world.addChild(this.overlay);
    this.world.addChild(this.armyLayer);

    // --- HTML UI ---
    this.hud = new StrategicHUD(document.body, {
      onEndTurn: () => this.endTurn(),
      onOpenDiplomacy: () => this.diplomacyDialog.show(state),
      onOpenRecruit: () => this.recruitDialog.show(state),
      onOpenSave: () => this.saveLoadDialog.show('save', this.state),
      onOpenLoad: () => this.saveLoadDialog.show('load', this.state),
    });
    this.panel = new ProvincePanel(document.body, (pid) => this.iaDialog.show(pid, state));
    this.iaDialog = new InternalAffairsDialog(document.body);
    this.armyPanel = new ArmyPanel(document.body, this.militarySystem, state, () => this.armyLayer.refresh(state));
    this.raiseArmyDialog = new RaiseArmyDialog(document.body, this.militarySystem, () => {
      this.armyLayer.refresh(state);
      this.hud.update(state);
    });
    this.diplomacyDialog = new DiplomacyDialog(
      document.body,
      this.turnSystem.diplomacySystem,
      () => {
        this.hud.update(state);
        this.overlay.refreshOwnership(state.provinces, state.kingdoms, provincesData, kingdomsData);
      },
    );
    this.recruitDialog = new RecruitDialog(
      document.body,
      this.recruitSystem,
      () => this.hud.update(state),
    );
    this.saveLoadDialog = new SaveLoadDialog(
      document.body,
      saveManager,
      async (slot) => {
        const data = await saveManager.load(slot);
        if (data) window.dispatchEvent(new CustomEvent('game:reload', { detail: { saved: data } }));
      },
    );

    // --- Event wiring ---
    new MapInteraction(app, this.camera, this.tileMap);

    bus.on<ProvinceClickEvent>('map:province:click', ({ provinceId }) => {
      // Pixi pointerdown (army select) fires before DOM mouseup (province click).
      // Skip the province click if an army token was just selected this frame.
      if (this.armyJustSelected) { this.armyJustSelected = false; return; }

      this.iaDialog.hide();
      this.armyPanel.hide();

      const pd = provincesData.find(x => x.id === provinceId);
      if (!pd) return;
      const kd = kingdomsData.find(k => k.provinceIds.includes(provinceId));
      const isPlayer = state.playerKingdom?.provinceIds.includes(provinceId) ?? false;
      this.overlay.select(provinceId, provincesData, kingdomsData);
      this.panel.show(pd, kd, isPlayer, () => this.raiseArmyDialog.show(provinceId, state));
    });

    bus.on<ArmySelectEvent | null>('army:selected', (evt) => {
      if (!evt) { this.armyPanel.hide(); return; }
      this.armyJustSelected = true;
      this.panel.hide();
      this.iaDialog.hide();
      this.armyPanel.show(evt.armyId);
    });

    bus.on('army:created', () => {
      this.armyLayer.refresh(state);
      this.hud.update(state);
    });
    bus.on('army:disbanded', () => {
      this.armyLayer.refresh(state);
      this.hud.update(state);
    });
    bus.on('army:marched', () => this.armyLayer.refresh(state));

    bus.on('turn:month:advanced', () => {
      this.hud.update(state);
      this.armyLayer.refresh(state);
      this.overlay.refreshOwnership(state.provinces, state.kingdoms, provincesData, kingdomsData);
      if (this.iaDialog.isVisible) this.iaDialog.refresh();
      if (this.armyPanel.isVisible) this.armyPanel.refresh();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.panel.hide();
        this.iaDialog.hide();
        this.armyPanel.hide();
        this.diplomacyDialog.hide();
        this.recruitDialog.hide();
        this.saveLoadDialog.hide();
      }
    });

    this.camera.centerOn(11, 8);
    this.hud.update(state);
    this.armyLayer.refresh(state);
    this.drawProvinceLabels(app);
  }

  private endTurn(): void {
    const summary = this.turnSystem.endPlayerTurn(this.state);
    this.hud.update(this.state);
    this.armyLayer.refresh(this.state);
    this.overlay.refreshOwnership(this.state.provinces, this.state.kingdoms, this.provincesData,
      [...this.state.kingdoms.values()].map(k => ({ id: k.id, provinceIds: k.provinceIds, nameKr: k.nameKr, nameZh: k.nameZh, nameEn: k.nameEn, color: k.color, rulerOfficerId: k.rulerOfficerId, aiPersonality: k.aiPersonality }))
    );
    if (this.iaDialog.isVisible) this.iaDialog.refresh();
    if (this.armyPanel.isVisible) this.armyPanel.refresh();
    this.showTurnSummary(summary);

    if (summary.outcome) {
      this.showGameOver(summary.outcome);
      return;
    }

    // 자동저장 (실패해도 진행)
    void saveManager.autosave(this.state).catch(err => console.warn('autosave failed', err));
  }

  private showGameOver(outcome: GameOutcome): void {
    if (!outcome) return;
    const isWin = outcome === 'victory';
    const box = document.createElement('div');
    box.style.cssText = `
      position:fixed;inset:0;
      background:radial-gradient(ellipse at center, rgba(40,20,10,0.85) 0%, rgba(10,5,2,0.97) 70%);
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      color:#e8d5a3;font-family:serif;z-index:1000;
    `;
    const title = document.createElement('h1');
    title.textContent = isWin ? '천하통일' : '멸망';
    title.style.cssText = `
      font-size:80px;margin:0;
      color:${isWin ? '#f5c842' : '#d04040'};
      text-shadow:0 0 24px ${isWin ? 'rgba(245,200,66,0.5)' : 'rgba(208,64,64,0.5)'};
      letter-spacing:16px;
    `;
    const sub = document.createElement('div');
    sub.textContent = isWin
      ? `${this.state.playerKingdom?.nameKr ?? '귀하'}이(가) 천하를 통일하였습니다.`
      : `${this.state.playerKingdom?.nameKr ?? '귀하'}이(가) 멸망하였습니다.`;
    sub.style.cssText = 'font-size:18px;color:#c8b080;margin-top:12px;letter-spacing:4px;';

    const date = document.createElement('div');
    date.textContent = this.state.dateLabel;
    date.style.cssText = 'font-size:14px;color:#a89880;margin-top:8px;';

    const restart = document.createElement('button');
    restart.textContent = '다시 시작 (페이지 새로고침)';
    restart.style.cssText = `
      margin-top:32px;padding:10px 32px;
      background:#2a2010;border:1px solid #f5c842;color:#f5c842;
      font-family:serif;font-size:14px;cursor:pointer;letter-spacing:2px;
    `;
    restart.onclick = () => window.location.reload();

    box.append(title, sub, date, restart);
    document.body.appendChild(box);
  }

  private showTurnSummary(summary: TurnSummary): void {
    const { battles, events, defections } = summary;
    const hasContent = battles.length > 0 || events.length > 0 || defections.length > 0;
    if (!hasContent) {
      this.showToast(`${this.state.dateLabel} — 턴 종료`);
      return;
    }

    const sections: string[] = [];

    if (events.length > 0) {
      const evHtml = events.map(e => {
        const color = e.tone === 'good' ? '#80c080' : e.tone === 'bad' ? '#d04040' : '#f5c842';
        const tag = e.kind === 'historical' ? '【사건】' : '【발생】';
        return `<div style="margin-bottom:6px;"><span style="color:${color};font-weight:bold;">${tag} ${e.title}</span><div style="color:#c8b080;font-size:12px;margin-top:2px;white-space:pre-line;">${e.body}</div></div>`;
      }).join('');
      sections.push(`<div style="margin-bottom:10px;">${evHtml}</div>`);
    }

    if (battles.length > 0) {
      const battleHtml = battles.map(b => {
        const atk = this.state.kingdoms.get(b.attackerKingdomId)?.nameKr ?? '?';
        const def = this.state.kingdoms.get(b.defenderKingdomId)?.nameKr ?? '?';
        const prov = this.state.provinces.get(b.provinceId)?.nameKr ?? '?';
        const result = b.attackerWon ? `${atk} 점령!` : `${def} 방어 성공`;
        const skills = b.skillTriggers.length > 0
          ? `<div style="color:#a0c0ff;font-size:11px;margin-top:2px;">${b.skillTriggers.map(s => `· ${s.officerName} <em>${s.skill}</em>: ${s.effect}`).join('<br>')}</div>`
          : '';
        return `<div style="margin-bottom:6px;"><div>${prov}: ${result} (손실 ${b.attackerLost.toLocaleString()} / ${b.defenderLost.toLocaleString()})</div>${skills}</div>`;
      }).join('');
      sections.push(`<div style="margin-bottom:10px;"><div style="color:#f5c842;font-weight:bold;margin-bottom:4px;">전투 결과</div>${battleHtml}</div>`);
    }

    if (defections.length > 0) {
      const defHtml = defections.map(d => {
        const from = this.state.kingdoms.get(d.fromKingdomId)?.nameKr ?? '?';
        const to = this.state.kingdoms.get(d.toKingdomId)?.nameKr ?? '?';
        return `<div>· ${d.officerName}: ${from} → ${to}</div>`;
      }).join('');
      sections.push(`<div style="margin-bottom:10px;"><div style="color:#d04040;font-weight:bold;margin-bottom:4px;">이반</div>${defHtml}</div>`);
    }

    const box = document.createElement('div');
    box.style.cssText = `
      position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);
      min-width:360px;max-width:560px;max-height:80vh;overflow-y:auto;
      background:rgba(20,15,10,0.98);border:2px solid #f5c842;
      color:#e8d5a3;font-family:serif;padding:16px;z-index:400;
    `;
    box.innerHTML = `
      <h3 style="margin:0 0 10px;color:#f5c842;border-bottom:1px solid #4a3a10;padding-bottom:6px;">${this.state.dateLabel} — 월간 보고</h3>
      <div style="font-size:13px;line-height:1.7;">${sections.join('')}</div>
      <button style="margin-top:8px;width:100%;padding:6px;background:#1a1008;border:1px solid #8b6914;color:#e8d5a3;font-family:serif;cursor:pointer;">확인</button>
    `;
    box.querySelector('button')!.onclick = () => box.remove();
    document.body.appendChild(box);
  }

  private showToast(msg: string): void {
    const el = document.createElement('div');
    el.textContent = msg;
    el.style.cssText = `
      position:fixed;top:60px;left:50%;transform:translateX(-50%);
      background:rgba(20,15,10,0.95);border:1px solid #f5c842;
      color:#f5c842;font-family:serif;font-size:14px;
      padding:8px 20px;border-radius:4px;z-index:200;
      pointer-events:none;transition:opacity 0.5s;
    `;
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; }, 1400);
    setTimeout(() => el.remove(), 1900);
  }

  private drawProvinceLabels(app: Application): void {
    const wrapper = document.createElement('div');
    wrapper.id = 'map-labels';
    wrapper.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;z-index:50;';
    document.body.appendChild(wrapper);

    for (const p of this.provincesData) {
      const span = document.createElement('span');
      span.textContent = p.nameKr;
      span.style.cssText = `
        position:absolute;font-size:11px;color:#1a0e00;font-weight:bold;
        text-shadow:0 0 4px rgba(255,255,200,0.95);
        font-family:serif;white-space:nowrap;pointer-events:none;
      `;
      span.dataset['provinceId'] = String(p.id);
      wrapper.appendChild(span);
    }

    const TILE_PX = 48;
    app.ticker.add(() => {
      const spans = wrapper.querySelectorAll<HTMLElement>('span[data-province-id]');
      const rect = app.canvas.getBoundingClientRect();
      spans.forEach(span => {
        const id = Number(span.dataset['provinceId']);
        const p = this.provincesData.find(x => x.id === id);
        if (!p) return;
        const wx = (p.tileX + 0.5) * TILE_PX;
        const wy = (p.tileY + 0.5) * TILE_PX;
        const sx = this.world.x + wx * this.camera.zoom;
        const sy = this.world.y + wy * this.camera.zoom;
        span.style.left = `${rect.left + sx - span.offsetWidth / 2}px`;
        span.style.top = `${rect.top + sy - 6}px`;
        span.style.display = (sx > -50 && sx < rect.width + 50 && sy > -20 && sy < rect.height + 20) ? 'block' : 'none';
      });
    });
  }
}
