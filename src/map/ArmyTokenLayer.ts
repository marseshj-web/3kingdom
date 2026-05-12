import { Container, Graphics, Text } from 'pixi.js';
import { TILE_PX } from '../core/Camera';
import type { GameState } from '../models/GameState';
import type { Army } from '../models/Army';
import { bus } from '../core/EventBus';

export interface ArmySelectEvent {
  armyId: number;
}

export class ArmyTokenLayer extends Container {
  private tokens: Map<number, Container> = new Map();
  private selectedArmyId: number | null = null;

  constructor() {
    super();
  }

  refresh(state: GameState): void {
    // remove tokens for deleted armies
    for (const [id, token] of this.tokens.entries()) {
      if (!state.armies.has(id)) {
        this.removeChild(token);
        this.tokens.delete(id);
      }
    }

    // add/update tokens
    for (const army of state.armies.values()) {
      let token = this.tokens.get(army.id);
      if (!token) {
        token = this.createToken(army, state);
        this.tokens.set(army.id, token);
        this.addChild(token);
      }
      this.positionToken(token, army, state);
    }
  }

  private createToken(army: Army, state: GameState): Container {
    const c = new Container();
    c.eventMode = 'static';
    c.cursor = 'pointer';

    const kingdom = state.kingdoms.get(army.kingdomId);
    const color = kingdom?.color ?? 0xaaaaaa;
    const isPlayer = army.kingdomId === state.playerKingdomId;

    const bg = new Graphics();
    this.drawTokenBg(bg, color, isPlayer, army.id === this.selectedArmyId);
    c.addChild(bg);

    const label = new Text({
      text: this.formatSoldiers(army.totalSoldiers),
      style: {
        fontSize: 9,
        fill: 0xffffff,
        fontFamily: 'serif',
        fontWeight: 'bold',
        dropShadow: { color: 0x000000, blur: 2, distance: 1, angle: Math.PI / 4, alpha: 0.8 },
      },
    });
    label.anchor.set(0.5, 0.5);
    label.x = 14;
    label.y = 10;
    c.addChild(label);

    c.on('pointerdown', (e) => {
      e.stopPropagation();
      this.selectArmy(army.id, state);
    });

    return c;
  }

  private drawTokenBg(g: Graphics, color: number, _isPlayer: boolean, selected: boolean): void {
    g.clear();
    g.roundRect(2, 2, 24, 16, 3);
    g.fill({ color, alpha: 0.9 });
    g.roundRect(2, 2, 24, 16, 3);
    g.stroke({ color: selected ? 0xffffff : 0x000000, width: selected ? 2 : 1 });
  }

  private positionToken(token: Container, army: Army, state: GameState): void {
    const province = state.provinces.get(army.provinceId);
    if (!province) return;

    // count how many armies share this province to stack offset
    const armiesHere = [...state.armies.values()].filter(a => a.provinceId === army.provinceId);
    const idx = armiesHere.indexOf(army);
    const offsetX = (idx % 2) * 14;
    const offsetY = Math.floor(idx / 2) * 10;

    token.x = province.tileX * TILE_PX + 2 + offsetX;
    token.y = province.tileY * TILE_PX + 24 + offsetY;

    // update soldier count text
    const label = token.children[1] as Text;
    if (label) label.text = this.formatSoldiers(army.totalSoldiers);

    // update selected highlight
    const bg = token.children[0] as Graphics;
    const kingdom = state.kingdoms.get(army.kingdomId);
    const color = kingdom?.color ?? 0xaaaaaa;
    const isPlayer = army.kingdomId === state.playerKingdomId;
    this.drawTokenBg(bg, color, isPlayer, army.id === this.selectedArmyId);
  }

  private formatSoldiers(n: number): string {
    if (n >= 10000) return `${(n / 10000).toFixed(1)}만`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}천`;
    return String(n);
  }

  private selectArmy(armyId: number, state: GameState): void {
    const prev = this.selectedArmyId;
    this.selectedArmyId = armyId === prev ? null : armyId;

    // redraw both prev and current tokens
    for (const id of [prev, this.selectedArmyId]) {
      if (id === null) continue;
      const army = state.armies.get(id);
      const token = this.tokens.get(id);
      if (!army || !token) continue;
      const bg = token.children[0] as Graphics;
      const kingdom = state.kingdoms.get(army.kingdomId);
      const color = kingdom?.color ?? 0xaaaaaa;
      this.drawTokenBg(bg, color, army.kingdomId === state.playerKingdomId, id === this.selectedArmyId);
    }

    bus.emit<ArmySelectEvent | null>('army:selected', this.selectedArmyId !== null ? { armyId: this.selectedArmyId } : null);
  }

  deselect(): void {
    if (this.selectedArmyId !== null) this.selectArmy(this.selectedArmyId, { armies: new Map(), kingdoms: new Map(), provinces: new Map() } as unknown as GameState);
    this.selectedArmyId = null;
  }

  get selectedId(): number | null { return this.selectedArmyId; }
}
