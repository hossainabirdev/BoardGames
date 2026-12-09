export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
  createdAt: number;
}

type ToastListener = (toasts: ToastItem[]) => void;

class ToastService {
  private toasts: ToastItem[] = [];
  private listeners = new Set<ToastListener>();
  private timers = new Map<string, number>();

  getToasts(): ToastItem[] {
    return this.toasts;
  }

  subscribe(listener: ToastListener): () => void {
    this.listeners.add(listener);
    listener(this.toasts);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.toasts);
    }
  }

  show(tone: ToastTone, message: string, durationMs = 4200): string {
    const cleaned = message.trim();
    if (!cleaned) return '';

    const duplicate = this.toasts.find(
      (t) => t.tone === tone && t.message === cleaned && Date.now() - t.createdAt < 1200,
    );
    if (duplicate) return duplicate.id;

    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nextItem: ToastItem = {
      id,
      tone,
      message: cleaned,
      createdAt: Date.now(),
    };

    const nextList = [...this.toasts, nextItem];
    if (nextList.length > 3) {
      const removed = nextList.shift();
      if (removed) {
        const oldTimer = this.timers.get(removed.id);
        if (oldTimer !== undefined && typeof window !== 'undefined') {
          window.clearTimeout(oldTimer);
          this.timers.delete(removed.id);
        }
      }
    }

    this.toasts = nextList;
    this.emit();

    if (typeof window !== 'undefined' && durationMs > 0) {
      const timer = window.setTimeout(() => {
        this.dismiss(id);
      }, durationMs);
      this.timers.set(id, timer);
    }

    return id;
  }

  success(message: string, durationMs = 3600): string {
    return this.show('success', message, durationMs);
  }

  error(message: string, durationMs = 4800): string {
    return this.show('error', message, durationMs);
  }

  info(message: string, durationMs = 3400): string {
    return this.show('info', message, durationMs);
  }

  warning(message: string, durationMs = 4400): string {
    return this.show('warning', message, durationMs);
  }

  dismiss(id: string): void {
    const timer = this.timers.get(id);
    if (timer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timer);
      this.timers.delete(id);
    }
    const next = this.toasts.filter((t) => t.id !== id);
    if (next.length !== this.toasts.length) {
      this.toasts = next;
      this.emit();
    }
  }
}

export const toastService = new ToastService();
