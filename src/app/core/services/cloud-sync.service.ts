import { Injectable, signal } from '@angular/core';
import { STORAGE_KEYS } from '../constants/defaults';
import {
  CalendarStatePayload,
  RemoteStateResponse,
  SyncConfig,
  SyncMode,
  SyncStatus,
} from '../models/calendar.models';

@Injectable({ providedIn: 'root' })
export class CloudSyncService {
  private pushTimer: ReturnType<typeof setTimeout> | null = null;

  readonly config = signal<SyncConfig>(this.loadConfig());
  readonly status = signal<SyncStatus>({
    mode: 'offline',
    text: 'Verificando servidor...',
  });

  private loadConfig(): SyncConfig {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.sync);
      if (raw) {
        return Object.assign({ apiUrl: '', apiToken: '' }, JSON.parse(raw) as Partial<SyncConfig>);
      }
    } catch {
      return { apiUrl: '', apiToken: '' };
    }
    return { apiUrl: '', apiToken: '' };
  }

  updateConfig(apiUrl: string, apiToken: string): void {
    const next: SyncConfig = {
      apiUrl: apiUrl.trim(),
      apiToken: apiToken.trim(),
    };
    this.config.set(next);
    try {
      localStorage.setItem(STORAGE_KEYS.sync, JSON.stringify(next));
    } catch {
      return;
    }
  }

  setStatus(mode: SyncMode, text: string): void {
    this.status.set({ mode, text });
  }

  private getApiBase(): string {
    return this.config().apiUrl.trim().replace(/\/+$/, '');
  }

  private getApiHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = this.config().apiToken.trim();
    if (token) {
      headers['X-API-Token'] = token;
    }
    return headers;
  }

  schedulePush(getPayload: () => CalendarStatePayload): void {
    if (this.pushTimer !== null) {
      clearTimeout(this.pushTimer);
    }
    this.pushTimer = setTimeout(() => {
      void this.pushState(getPayload());
    }, 320);
  }

  async pushState(payload: CalendarStatePayload): Promise<boolean> {
    try {
      const res = await fetch(`${this.getApiBase()}/api/state`, {
        method: 'PUT',
        headers: this.getApiHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        this.setStatus('error', 'Token requerido (Configura API_TOKEN)');
        return false;
      }
      if (!res.ok) return false;
      const data = (await res.json()) as RemoteStateResponse;
      const storageLabel =
        data.storage === 'neon-postgres' ? 'Neon PostgreSQL' : 'Servidor local';
      this.setStatus('ok', `Sincronizado · ${storageLabel}`);
      return true;
    } catch {
      this.setStatus('offline', 'Modo offline (guardado local)');
      return false;
    }
  }

  async pullState(): Promise<RemoteStateResponse | null> {
    try {
      const res = await fetch(`${this.getApiBase()}/api/state`, {
        method: 'GET',
        headers: this.getApiHeaders(),
      });
      if (res.status === 401) {
        this.setStatus('error', 'Token requerido (Configura API_TOKEN)');
        return null;
      }
      if (!res.ok) {
        this.setStatus('offline', 'Modo offline (sin backend activo)');
        return null;
      }
      const data = (await res.json()) as RemoteStateResponse;
      const storageLabel =
        data.storage === 'neon-postgres' ? 'Neon PostgreSQL' : 'Servidor local';
      if (data.initialized) {
        this.setStatus('ok', `Conectado · ${storageLabel}`);
      }
      return data;
    } catch {
      this.setStatus('offline', 'Modo offline (guardado local)');
      return null;
    }
  }
}
