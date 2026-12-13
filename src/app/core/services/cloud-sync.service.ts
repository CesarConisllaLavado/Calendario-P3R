import { Injectable, inject, signal } from '@angular/core';
import { DEFAULT_API_URL, STORAGE_KEYS } from '../constants/defaults';
import {
  CalendarStatePayload,
  RemoteStateResponse,
  SyncConfig,
  SyncMode,
  SyncStatus,
} from '../models/calendar.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class CloudSyncService {
  private readonly auth = inject(AuthService);
  private pushTimer: ReturnType<typeof setTimeout> | null = null;

  readonly config = signal<SyncConfig>(this.loadConfig());
  readonly status = signal<SyncStatus>({
    mode: 'offline',
    text: this.auth.isAuthenticated()
      ? 'Verificando servidor...'
      : 'Modo invitado · Solo guardado local',
  });

  private loadConfig(): SyncConfig {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.sync);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SyncConfig>;
        return { apiUrl: typeof parsed.apiUrl === 'string' ? parsed.apiUrl : '' };
      }
    } catch {
      return { apiUrl: '' };
    }
    return { apiUrl: '' };
  }

  updateConfig(apiUrl: string): void {
    const next: SyncConfig = { apiUrl: apiUrl.trim() };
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

  getApiBase(): string {
    const configured = this.config().apiUrl.trim();
    if (configured) {
      return configured.replace(/\/+$/, '');
    }
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return '';
    }
    return DEFAULT_API_URL.replace(/\/+$/, '');
  }

  private getApiHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = this.auth.token();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  schedulePush(getPayload: () => CalendarStatePayload): void {
    if (!this.auth.isAuthenticated()) {
      this.setStatus('offline', 'Modo invitado · Solo guardado local');
      return;
    }
    if (this.pushTimer !== null) {
      clearTimeout(this.pushTimer);
    }
    this.pushTimer = setTimeout(() => {
      void this.pushState(getPayload());
    }, 320);
  }

  async pushState(payload: CalendarStatePayload): Promise<boolean> {
    if (!this.auth.isAuthenticated()) {
      this.setStatus('offline', 'Modo invitado · Solo guardado local');
      return false;
    }
    try {
      const res = await fetch(`${this.getApiBase()}/api/state`, {
        method: 'PUT',
        headers: this.getApiHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        this.auth.clearSession();
        this.setStatus('error', 'Sesión expirada · Inicia sesión');
        return false;
      }
      if (!res.ok) return false;
      const data = (await res.json()) as RemoteStateResponse;
      const storageLabel =
        data.storage === 'neon-postgres' ? 'Neon PostgreSQL' : 'Servidor local';
      this.setStatus('ok', `Sincronizado · ${storageLabel}`);
      return true;
    } catch {
      this.setStatus('offline', 'Sin conexión (guardado local)');
      return false;
    }
  }

  async pullState(): Promise<RemoteStateResponse | null> {
    if (!this.auth.isAuthenticated()) {
      this.setStatus('offline', 'Modo invitado · Solo guardado local');
      return null;
    }
    try {
      const res = await fetch(`${this.getApiBase()}/api/state`, {
        method: 'GET',
        headers: this.getApiHeaders(),
      });
      if (res.status === 401) {
        this.auth.clearSession();
        this.setStatus('error', 'Sesión expirada · Inicia sesión');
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
      this.setStatus('offline', 'Sin conexión (guardado local)');
      return null;
    }
  }
}
