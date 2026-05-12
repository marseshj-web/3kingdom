import { openDB, type IDBPDatabase } from 'idb';
import type { GameState } from '../models/GameState';

const DB_NAME = 'sangukji';
const STORE = 'saves';
const VERSION = 1;
const SLOT_COUNT = 3;

interface SaveEntry {
  slot: number;
  date: string;
  label: string;
  data: object;
}

export class SaveManager {
  private db: IDBPDatabase | null = null;

  async init(): Promise<void> {
    this.db = await openDB(DB_NAME, VERSION, {
      upgrade(db) {
        db.createObjectStore(STORE, { keyPath: 'slot' });
      },
    });
  }

  async save(slot: number, state: GameState): Promise<void> {
    if (!this.db) return;
    const entry: SaveEntry = {
      slot,
      date: new Date().toISOString(),
      label: state.dateLabel,
      data: state.serialize(),
    };
    await this.db.put(STORE, entry);
  }

  async load(slot: number): Promise<object | null> {
    if (!this.db) return null;
    const entry: SaveEntry | undefined = await this.db.get(STORE, slot);
    return entry?.data ?? null;
  }

  async listSlots(): Promise<{ slot: number; label: string; date: string }[]> {
    if (!this.db) return [];
    const all: SaveEntry[] = await this.db.getAll(STORE);
    return all.map(e => ({ slot: e.slot, label: e.label, date: e.date }));
  }

  get slotCount(): number { return SLOT_COUNT; }
}

export const saveManager = new SaveManager();
