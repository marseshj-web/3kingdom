type Handler<T> = (payload: T) => void;

export class EventBus {
  private listeners: Map<string, Handler<unknown>[]> = new Map();

  on<T>(event: string, handler: Handler<T>): void {
    const list = this.listeners.get(event) ?? [];
    list.push(handler as Handler<unknown>);
    this.listeners.set(event, list);
  }

  off<T>(event: string, handler: Handler<T>): void {
    const list = this.listeners.get(event);
    if (!list) return;
    const idx = list.indexOf(handler as Handler<unknown>);
    if (idx !== -1) list.splice(idx, 1);
  }

  emit<T>(event: string, payload: T): void {
    const list = this.listeners.get(event);
    if (!list) return;
    for (const h of list) h(payload);
  }
}

export const bus = new EventBus();
