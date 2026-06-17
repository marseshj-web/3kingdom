import { Application } from 'pixi.js';
import { StrategicMapScene } from './scenes/StrategicMapScene';
import { GameState, type SavedGameState } from './models/GameState';
import { saveManager } from './core/SaveManager';
import { TitleScreen, type StartOptions } from './ui/TitleScreen';
import type { ProvinceData } from './data/provinces/ProvinceData';
import type { OfficerData } from './data/officers/OfficerData';
import type { ScenarioData, KingdomData } from './data/scenarios/ScenarioData';
import provincesRaw from './data/provinces/provinces.json';
import scenarioRaw from './data/scenarios/189_yellow_turbans.json';
import officersRaw from './data/officers/officers.json';

const provincesData = provincesRaw as ProvinceData[];
const officersData = officersRaw as OfficerData[];
const scenarios: ScenarioData[] = [scenarioRaw as ScenarioData];

let currentApp: Application | null = null;

function disposeCurrentScene(): void {
  if (currentApp) {
    currentApp.destroy(true, { children: true, texture: true });
    currentApp = null;
  }
  // 잔여 HTML UI 정리 (HUD, 라벨 등)
  for (const sel of ['#strategic-hud', '#map-labels', '#ia-dialog', '#army-panel', '#diplomacy-dialog', '#recruit-dialog', '#save-load-dialog']) {
    document.querySelectorAll(sel).forEach(el => el.remove());
  }
  document.body.style.cssText = '';
}

async function startNewGame(opts: StartOptions): Promise<void> {
  const scenarioData = scenarios.find(s => s.id === opts.scenarioId)!;
  const state = new GameState(scenarioData, provincesData, officersData, opts.playerKingdomId);
  await launchScene(state, scenarioData);
}

async function loadGame(saved: SavedGameState): Promise<void> {
  const scenarioData = scenarios.find(s => s.id === saved.scenarioId);
  if (!scenarioData) throw new Error(`Unknown scenarioId: ${saved.scenarioId}`);
  const state = GameState.deserialize(saved, scenarioData, provincesData, officersData);
  await launchScene(state, scenarioData);
}

async function launchScene(state: GameState, scenarioData: ScenarioData): Promise<void> {
  disposeCurrentScene();

  const app = new Application();
  await app.init({
    resizeTo: window,
    backgroundColor: 0x1a1008,
    antialias: false,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });

  document.body.style.cssText = 'margin:0;overflow:hidden;background:#1a1008;';
  document.body.appendChild(app.canvas);
  currentApp = app;

  new StrategicMapScene(
    app,
    provincesData,
    scenarioData.kingdoms as KingdomData[],
    state,
  );
}

window.addEventListener('game:reload', async (e: Event) => {
  const detail = (e as CustomEvent).detail as { saved: SavedGameState };
  try {
    await loadGame(detail.saved);
  } catch (err) {
    console.error('Failed to load game', err);
    alert('저장 데이터를 불러오지 못했습니다.');
  }
});

async function main(): Promise<void> {
  await saveManager.init();

  const autosaveMeta = await saveManager.loadMeta(saveManager.autosaveSlot);

  const title = new TitleScreen(
    scenarios,
    (opts) => {
      title.destroy();
      void startNewGame(opts);
    },
    autosaveMeta
      ? {
          meta: autosaveMeta,
          onContinue: async () => {
            const saved = await saveManager.load(saveManager.autosaveSlot);
            if (!saved) return;
            title.destroy();
            await loadGame(saved);
          },
        }
      : null,
  );
  void title;
}

main().catch(console.error);
