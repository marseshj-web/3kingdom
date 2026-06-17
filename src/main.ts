import { Application } from 'pixi.js';
import { StrategicMapScene } from './scenes/StrategicMapScene';
import { GameState } from './models/GameState';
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

async function startGame(opts: StartOptions): Promise<void> {
  const scenarioData = scenarios.find(s => s.id === opts.scenarioId)!;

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

  const state = new GameState(
    scenarioData,
    provincesData,
    officersData,
    opts.playerKingdomId,
  );

  new StrategicMapScene(
    app,
    provincesData,
    scenarioData.kingdoms as KingdomData[],
    state,
  );
}

async function main(): Promise<void> {
  await saveManager.init();

  const title = new TitleScreen(scenarios, (opts) => {
    title.destroy();
    void startGame(opts);
  });
  void title;
}

main().catch(console.error);
