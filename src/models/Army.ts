import { Unit, type UnitType } from './Unit';

export type ArmyStatus = 'stationed' | 'marching' | 'besieging' | 'retreating';

let nextArmyId = 100;

export class Army {
  id: number;
  kingdomId: number;
  commanderOfficerId: number;
  units: Unit[] = [];
  provinceId: number;
  targetProvinceId: number | null = null;
  supplyLevel: number = 80;   // 0–100; drains per turn
  status: ArmyStatus = 'stationed';
  moveOrderThisTurn: number | null = null; // provinceId to march to

  constructor(kingdomId: number, commanderOfficerId: number, provinceId: number) {
    this.id = nextArmyId++;
    this.kingdomId = kingdomId;
    this.commanderOfficerId = commanderOfficerId;
    this.provinceId = provinceId;
  }

  addUnit(commanderOfficerId: number, type: UnitType, soldiers: number): Unit {
    const unit = new Unit(this.id, commanderOfficerId, type, soldiers);
    this.units.push(unit);
    return unit;
  }

  get totalSoldiers(): number {
    return this.units.reduce((sum, u) => sum + u.soldiers, 0);
  }

  get combatPower(): number {
    const supplyMod = 0.5 + (this.supplyLevel / 100) * 0.5; // 50–100% based on supply
    return this.units.reduce((sum, u) => sum + u.combatPower, 0) * supplyMod;
  }

  takeCasualties(ratio: number): void {
    for (const u of this.units) {
      u.soldiers = Math.max(0, Math.floor(u.soldiers * (1 - ratio)));
      u.morale = Math.max(0, u.morale - Math.floor(ratio * 60));
    }
    // remove depleted units
    for (let i = this.units.length - 1; i >= 0; i--) {
      if (this.units[i].soldiers === 0) this.units.splice(i, 1);
    }
  }

  get isAlive(): boolean {
    return this.totalSoldiers > 0;
  }
}

export function resetArmyIdCounter(start: number): void {
  nextArmyId = start;
}
