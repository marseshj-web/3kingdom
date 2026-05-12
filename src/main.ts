import { Application } from 'pixi.js';
import { StrategicMapScene } from './scenes/StrategicMapScene';
import { GameState } from './models/GameState';
import { saveManager } from './core/SaveManager';
import type { ProvinceData } from './data/provinces/ProvinceData';
import type { OfficerData } from './data/officers/OfficerData';
import type { ScenarioData, KingdomData } from './data/scenarios/ScenarioData';
import provincesRaw from './data/provinces/provinces.json';
import scenarioRaw from './data/scenarios/189_yellow_turbans.json';
import officersRaw from './data/officers/officers.json';

const provincesData = provincesRaw as ProvinceData[];
const scenarioData = scenarioRaw as ScenarioData;
const officersData = officersRaw as OfficerData[];

async function main() {
  await saveManager.init();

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

  // 동탁(1번 세력)으로 플레이
  const playerKingdomId = 1;

  const state = new GameState(
    scenarioData,
    provincesData,
    officersData,
    playerKingdomId,
  );

  new StrategicMapScene(
    app,
    provincesData,
    scenarioData.kingdoms as KingdomData[],
    state,
  );
}

main().catch(console.error);
