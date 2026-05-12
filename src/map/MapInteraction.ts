import { Application } from 'pixi.js';
import { Camera } from '../core/Camera';
import { TileMap } from './TileMap';
import { bus } from '../core/EventBus';

export interface ProvinceClickEvent {
  provinceId: number;
}

export class MapInteraction {
  private clickStartX = 0;
  private clickStartY = 0;

  constructor(app: Application, camera: Camera, tileMap: TileMap) {
    app.canvas.addEventListener('mousedown', (e) => {
      this.clickStartX = e.clientX;
      this.clickStartY = e.clientY;
    });

    app.canvas.addEventListener('mouseup', (e) => {
      // only treat as click if mouse didn't move much (not a pan)
      const dx = Math.abs(e.clientX - this.clickStartX);
      const dy = Math.abs(e.clientY - this.clickStartY);
      if (dx > 5 || dy > 5) return;
      if (e.button !== 0) return;

      const rect = app.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = camera.screenToWorld(sx, sy);
      const { tx, ty } = camera.worldToTile(world.x, world.y);
      const provinceId = tileMap.getProvinceIdAt(tx, ty);
      if (provinceId > 0) {
        bus.emit<ProvinceClickEvent>('map:province:click', { provinceId });
      }
    });
  }
}
