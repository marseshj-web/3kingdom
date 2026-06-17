import { openDB, type IDBPDatabase } from 'idb';
import type { GameState, SavedGameState } from '../models/GameState';

const DB_NAME = 'sangukji';
const STORE = 'saves';
const VERSION = 1;

/** 일반 슬롯 (3개) + 자동저장 슬롯 (1개) */
const MANUAL_SLOT_COUNT = 3;
const AUTOSAVE_SLOT = 0;
const MANUAL_SLOTS = [1, 2, 3] as const;

export interface SaveMeta {
  slot: number;
  isAutosave: boolean;
  savedAt: string;
  dateLabel: string;     // "189년 4월" 등
  kingdomName: string;   // "동탁"
  kingdomColor: number;  // 0xRRGGBB
  scenarioId: string;
  turnCount: number;     // 시나리오 시작 이후 경과 월수
}

export interface SaveEntry {
  slot: number;
  meta: SaveMeta;
  data: SavedGameState;
}

export class SaveManager {
  private db: IDBPDatabase | null = null;

  async init(): Promise<void> {
    this.db = await openDB(DB_NAME, VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'slot' });
        }
      },
    });
  }

  async save(slot: number, state: GameState): Promise<void> {
    if (!this.db) return;
    const data = state.serialize();
    const k = state.playerKingdom;
    const startYear = this.scenarioStartYear(data.scenarioId);
    const startMonth = this.scenarioStartMonth(data.scenarioId);
    const turnCount = (data.year - startYear) * 12 + (data.month - startMonth);
    const entry: SaveEntry = {
      slot,
      meta: {
        slot,
        isAutosave: slot === AUTOSAVE_SLOT,
        savedAt: new Date().toISOString(),
        dateLabel: state.dateLabel,
        kingdomName: k?.nameKr ?? '?',
        kingdomColor: k?.color ?? 0x888888,
        scenarioId: data.scenarioId,
        turnCount,
      },
      data,
    };
    await this.db.put(STORE, entry);
  }

  async autosave(state: GameState): Promise<void> {
    await this.save(AUTOSAVE_SLOT, state);
  }

  async load(slot: number): Promise<SavedGameState | null> {
    if (!this.db) return null;
    const entry: SaveEntry | undefined = await this.db.get(STORE, slot);
    return entry?.data ?? null;
  }

  async loadMeta(slot: number): Promise<SaveMeta | null> {
    if (!this.db) return null;
    const entry: SaveEntry | undefined = await this.db.get(STORE, slot);
    return entry?.meta ?? null;
  }

  async deleteSlot(slot: number): Promise<void> {
    if (!this.db) return;
    await this.db.delete(STORE, slot);
  }

  async listMeta(): Promise<SaveMeta[]> {
    if (!this.db) return [];
    const all: SaveEntry[] = await this.db.getAll(STORE);
    return all.map(e => e.meta).sort((a, b) => a.slot - b.slot);
  }

  get autosaveSlot(): number { return AUTOSAVE_SLOT; }
  get manualSlotIds(): readonly number[] { return MANUAL_SLOTS; }
  get manualSlotCount(): number { return MANUAL_SLOT_COUNT; }

  // 시나리오별 시작 시점 (현재 1개뿐이지만 추후 확장 대비)
  private scenarioStartYear(scenarioId: string): number {
    return scenarioId === '189_yellow_turbans' ? 189 : 189;
  }
  private scenarioStartMonth(scenarioId: string): number {
    return scenarioId === '189_yellow_turbans' ? 4 : 1;
  }
}

export const saveManager = new SaveManager();
