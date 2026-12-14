import { Injectable, computed, signal } from '@angular/core';
import { STORAGE_KEYS } from '../constants/defaults';
import { AuthResponse, AuthSession } from '../models/calendar.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly session = signal<AuthSession | null>(this.loadSession());
  readonly guestNudgeDismissed = signal<boolean>(this.loadNudgeDismissed());
  readonly pendingAuthError = signal<string>('');

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAuthenticated = computed(() => Boolean(this.session()?.token));

  readonly displayFirstName = computed(() => {
    const name = this.user()?.name?.trim() || '';
    return name.split(/\s+/)[0] || 'Mi cuenta';
  });

  readonly initials = computed(() => {
    const name = this.user()?.name?.trim() || '';
    if (!name) return 'P3';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  });

  private loadSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.auth);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AuthSession>;
        if (parsed.token && parsed.user?.id && parsed.user?.email) {
          return { token: parsed.token, user: parsed.user };
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  private loadNudgeDismissed(): boolean {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.nudgeDismissed) === '1';
    } catch {
      return false;
    }
  }

  private saveSession(session: AuthSession): void {
    this.session.set(session);
    try {
      localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(session));
    } catch {
      return;
    }
  }

  dismissGuestNudge(): void {
    this.guestNudgeDismissed.set(true);
    try {
      sessionStorage.setItem(STORAGE_KEYS.nudgeDismissed, '1');
    } catch {
      return;
    }
  }

  clearSession(): void {
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.auth);
    } catch {
      return;
    }
  }

  async requestMagicLink(
    email: string,
    apiBase: string
  ): Promise<{ ok: boolean; message?: string; devMagicLink?: string; error?: string }> {
    try {
      const redirectUrl = `${window.location.origin}${window.location.pathname}`;
      const res = await fetch(`${apiBase}/api/auth/magic-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, redirectUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        devMagicLink?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'No se pudo enviar el enlace de acceso' };
      }
      return {
        ok: true,
        message: data.message,
        devMagicLink: data.devMagicLink,
      };
    } catch {
      return { ok: false, error: 'Sin conexión con el servidor API' };
    }
  }

  async verifyMagicLink(
    token: string,
    apiBase: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${apiBase}/api/auth/magic-link/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthResponse;
      if (!res.ok || !data.token || !data.user) {
        return {
          ok: false,
          error: data.error || 'El enlace mágico expiró o ya fue utilizado',
        };
      }
      this.saveSession({ token: data.token, user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Sin conexión con el servidor API' };
    }
  }

  async completeTokenSession(
    jwtToken: string,
    apiBase: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${apiBase}/api/auth/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      const data = (await res.json().catch(() => ({}))) as AuthResponse;
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'No se pudo validar tu sesión de Google' };
      }
      this.saveSession({ token: jwtToken, user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Sin conexión con el servidor API' };
    }
  }

  getGoogleAuthUrl(apiBase: string): string {
    const redirectUrl = `${window.location.origin}${window.location.pathname}`;
    const base = apiBase ? apiBase.replace(/\/+$/, '') : '';
    return `${base}/api/auth/google?redirect=${encodeURIComponent(redirectUrl)}`;
  }

  consumePendingAuthError(): string {
    const msg = this.pendingAuthError();
    if (msg) this.pendingAuthError.set('');
    return msg;
  }

  async register(
    name: string,
    email: string,
    password: string,
    apiBase: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${apiBase}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthResponse;
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'No se pudo crear la cuenta' };
      }
      this.saveSession({ token: data.token, user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Sin conexión con el servidor API' };
    }
  }

  async login(
    email: string,
    password: string,
    apiBase: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${apiBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthResponse;
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'Credenciales incorrectas' };
      }
      this.saveSession({ token: data.token, user: data.user });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Sin conexión con el servidor API' };
    }
  }
}
