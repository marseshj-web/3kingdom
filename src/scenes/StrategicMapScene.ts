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
import { TurnSystem } from '../systems/TurnSystem';
import { MilitarySystem } from '../systems/MilitarySystem';
import { bus } from '../core/EventBus';
import type { ProvinceClickEvent } from '../map/MapInteraction';
import type { ArmySelectEvent } from '../map/ArmyTokenLayer';
import type { ProvinceData } from '../data/provinces/ProvinceData';
import type { KingdomData } from '../data/scenarios/ScenarioData';
import type { GameState } from '../models/GameState';
import type { BattleReport } from '../systems/CombatResolver';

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
  private turnSystem: TurnSystem;
  private militarySystem: MilitarySystem;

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

    // --- Pixi world ---
    this.world = new Container();
    app.stage.addChild(this.world);

    this.camera = new Camera(app, this.world);
    this.tileMap = new TileMap(MAP_COLS, MAP_ROWS, provincesData);
    this.overlay = new ProvinceOverlay(provincesData, kingdomsData);
    this.armyLayer = new ArmyTokenLayer();

    this.world.addChild(this.tileMap);
    this.world.addChild(this.overlay);
    this.world.addChild(this.armyLayer);

    // --- HTML UI ---
    this.hud = new StrategicHUD(document.body, () => this.endTurn());
    this.panel = new ProvincePanel(document.body, (pid) => this.iaDialog.show(pid, state));
    this.iaDialog = new InternalAffairsDialog(document.body);
    this.armyPanel = new ArmyPanel(document.body, this.militarySystem, state, () => this.armyLayer.refresh(state));
    this.raiseArmyDialog = new RaiseArmyDialog(document.body, this.militarySystem, () => {
      this.armyLayer.refresh(state);
      this.hud.update(state);
    });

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
      [...this.state.kingdoms.values()].map(k => ({ id: k.id, provinceIds: k.provinceIds, nameZh: k.nameZh, nameEn: k.nameEn, color: k.color, rulerOfficerId: k.rulerOfficerId, aiPersonality: k.aiPersonality }))
    );
    if (this.iaDialog.isVisible) this.iaDialog.refresh();
    if (this.armyPanel.isVisible) this.armyPanel.refresh();
    this.showTurnSummary(summary.battles);
  }

  private showTurnSummary(battles: BattleReport[]): void {
    if (battles.length === 0) {
      this.showToast(`${this.state.dateLabel} — 턴 종료`);
      return;
    }

    const lines = battles.map(b => {
      const atk = this.state.kingdoms.get(b.attackerKingdomId)?.nameZh ?? '?';
      const def = this.state.kingdoms.get(b.defenderKingdomId)?.nameZh ?? '?';
      const prov = this.state.provinces.get(b.provinceId)?.nameZh ?? '?';
      const result = b.attackerWon ? `${atk} 점령!` : `${def} 방어 성공`;
      return `${prov}: ${result} (아군손실 ${b.attackerLost} / 적군손실 ${b.defenderLost})`;
    });

    const box = document.createElement('div');
    box.style.cssText = `
      position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);
      min-width:320px;max-width:480px;
      background:rgba(20,15,10,0.98);border:2px solid #f5c842;
      color:#e8d5a3;font-family:serif;padding:16px;z-index:400;
    `;
    box.innerHTML = `
      <h3 style="margin:0 0 10px;color:#f5c842;">전투 결과 — ${this.state.dateLabel}</h3>
      <div style="font-size:13px;line-height:2;">${lines.map(l => `<div>${l}</div>`).join('')}</div>
      <button style="margin-top:12px;width:100%;padding:6px;background:#1a1008;border:1px solid #8b6914;color:#e8d5a3;font-family:serif;cursor:pointer;">확인</button>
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
      span.textContent = p.nameZh;
      span.style.cssText = `
        position:absolute;font-size:10px;color:#1a0e00;
        text-shadow:0 0 3px rgba(255,255,200,0.9);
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
