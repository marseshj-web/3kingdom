import { Application, Container } from 'pixi.js';

const TILE_SIZE = 48;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 2.0;
const PAN_BUTTON = 1; // middle mouse

export class Camera {
  readonly world: Container;
  private app: Application;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private _zoom = 1;

  constructor(app: Application, world: Container) {
    this.app = app;
    this.world = world;
    this.attachEvents();
  }

  get zoom(): number { return this._zoom; }

  private attachEvents(): void {
    const canvas = this.app.canvas;

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this._zoom * delta));
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      // zoom toward cursor
      this.world.x = mx - (mx - this.world.x) * (newZoom / this._zoom);
      this.world.y = my - (my - this.world.y) * (newZoom / this._zoom);
      this._zoom = newZoom;
      this.world.scale.set(newZoom);
      this.clamp();
    }, { passive: false });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === PAN_BUTTON || e.button === 0 && e.altKey) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        canvas.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.dragging) return;
      this.world.x += e.clientX - this.lastX;
      this.world.y += e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.clamp();
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === PAN_BUTTON || e.button === 0) {
        this.dragging = false;
        canvas.style.cursor = 'default';
      }
    });

    // touch pan
    let lastTouchX = 0, lastTouchY = 0;
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        lastTouchX = e.touches[0].clientX;
        lastTouchY = e.touches[0].clientY;
      }
    });
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) {
        this.world.x += e.touches[0].clientX - lastTouchX;
        this.world.y += e.touches[0].clientY - lastTouchY;
        lastTouchX = e.touches[0].clientX;
        lastTouchY = e.touches[0].clientY;
        this.clamp();
      }
    });
  }

  centerOn(tileX: number, tileY: number): void {
    const px = tileX * TILE_SIZE * this._zoom;
    const py = tileY * TILE_SIZE * this._zoom;
    this.world.x = this.app.screen.width / 2 - px;
    this.world.y = this.app.screen.height / 2 - py;
    this.clamp();
  }

  private clamp(): void {
    const mapW = 22 * TILE_SIZE * this._zoom;
    const mapH = 20 * TILE_SIZE * this._zoom;
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;

    const minX = Math.min(0, sw - mapW);
    const minY = Math.min(0, sh - mapH);
    this.world.x = Math.min(0, Math.max(minX, this.world.x));
    this.world.y = Math.min(0, Math.max(minY, this.world.y));
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.world.x) / this._zoom,
      y: (sy - this.world.y) / this._zoom,
    };
  }

  worldToTile(wx: number, wy: number): { tx: number; ty: number } {
    return {
      tx: Math.floor(wx / TILE_SIZE),
      ty: Math.floor(wy / TILE_SIZE),
    };
  }
}

export const TILE_PX = TILE_SIZE;
