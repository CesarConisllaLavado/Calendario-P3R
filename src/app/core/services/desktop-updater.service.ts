// Creado: 2026-12-13 22:15
import { Injectable, computed, signal } from '@angular/core';
import type { Update } from '@tauri-apps/plugin-updater';

export type UpdaterStatus =
  | 'idle'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'error';

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hora

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

@Injectable({ providedIn: 'root' })
export class DesktopUpdaterService {
  private pendingUpdate: Update | null = null;
  private isPreviewMode = false;

  readonly isDesktop = signal(isTauriRuntime());
  readonly status = signal<UpdaterStatus>('idle');
  readonly version = signal<string>('');
  readonly notes = signal<string>('');
  readonly progress = signal<number>(0);
  readonly errorMessage = signal<string>('');
  readonly dismissed = signal<boolean>(false);

  readonly visible = computed(
    () => this.status() !== 'idle' && !this.dismissed()
  );

  constructor() {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    if (params.get('previewUpdate') === '1') {
      this.isPreviewMode = true;
      this.version.set('1.4.0');
      this.notes.set(
        [
          '## Novedades y correcciones',
          '- **Eventos apilados por día:** la vista mensual ahora muestra hasta 3 eventos apilados por celda y un indicador `+N más` cuando hay eventos adicionales.',
          '- **Panel derecho (HUD):** el contador de próximo hito se oculta automáticamente cuando no hay eventos futuros.',
          '- **Experiencia de escritorio (Windows):** se desactivó el menú contextual del navegador en la aplicación Tauri.',
          '',
          '## Instalación y actualización',
          '- **Primera instalación:** descarga el instalador desde Assets.',
        ].join('\n')
      );
      this.status.set('available');
      return;
    }

    if (!this.isDesktop()) return;

    window.setTimeout(() => {
      void this.checkForUpdates();
    }, 2500);

    window.setInterval(() => {
      if (this.status() === 'idle' || this.status() === 'error') {
        void this.checkForUpdates();
      }
    }, CHECK_INTERVAL_MS);
  }

  async checkForUpdates(): Promise<void> {
    if (!this.isDesktop()) return;

    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();
      if (!update) return;

      this.pendingUpdate = update;
      this.version.set(update.version);
      this.notes.set((update.body || '').trim());
      this.errorMessage.set('');
      this.dismissed.set(false);
      this.status.set('available');
    } catch {
      // Silencioso si no hay conexión o aún no existe un release publicado
    }
  }

  async installUpdate(): Promise<void> {
    if (this.isPreviewMode) {
      this.status.set('downloading');
      this.progress.set(64);
      return;
    }

    if (!this.pendingUpdate || this.status() === 'downloading' || this.status() === 'installing') {
      return;
    }

    this.status.set('downloading');
    this.progress.set(0);
    this.errorMessage.set('');

    let totalBytes = 0;
    let downloadedBytes = 0;

    try {
      await this.pendingUpdate.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          totalBytes = event.data.contentLength ?? 0;
          downloadedBytes = 0;
          this.progress.set(0);
        } else if (event.event === 'Progress') {
          downloadedBytes += event.data.chunkLength;
          if (totalBytes > 0) {
            const pct = Math.min(100, Math.round((downloadedBytes / totalBytes) * 100));
            this.progress.set(pct);
          }
        } else if (event.event === 'Finished') {
          this.progress.set(100);
          this.status.set('installing');
        }
      });

      this.status.set('installing');
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo completar la actualización';
      this.errorMessage.set(msg);
      this.status.set('error');
    }
  }

  dismiss(): void {
    if (this.status() === 'downloading' || this.status() === 'installing') {
      return;
    }
    this.dismissed.set(true);
  }
}
