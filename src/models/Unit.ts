export type UnitType = 'infantry' | 'cavalry' | 'archer' | 'naval' | 'siege';

let nextUnitId = 1000;

export class Unit {
  id: number;
  armyId: number;
  commanderOfficerId: number;
  type: UnitType;
  soldiers: number;
  maxSoldiers: number;
  morale: number = 80;

  constructor(armyId: number, commanderOfficerId: number, type: UnitType, soldiers: number) {
    this.id = nextUnitId++;
    this.armyId = armyId;
    this.commanderOfficerId = commanderOfficerId;
    this.type = type;
    this.soldiers = soldiers;
    this.maxSoldiers = soldiers;
  }

  get combatPower(): number {
    return Math.floor(this.soldiers * (this.morale / 100));
  }
}

export function resetUnitIdCounter(start: number): void {
  nextUnitId = start;
}
