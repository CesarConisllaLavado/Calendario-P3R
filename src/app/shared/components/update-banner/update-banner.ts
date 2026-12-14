// Creado: 2026-12-13 22:15
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DesktopUpdaterService } from '../../../core/services/desktop-updater.service';
import { P3ModalComponent } from '../p3-modal/p3-modal';

export interface ReleaseNoteItem {
  lead: string;
  text: string;
}

@Component({
  selector: 'p3-update-banner',
  standalone: true,
  imports: [P3ModalComponent],
  templateUrl: './update-banner.html',
  styleUrl: './update-banner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdateBannerComponent {
  readonly updater = inject(DesktopUpdaterService);

  readonly modalTitle = computed(() =>
    this.updater.version() ? `Actualización v${this.updater.version()}` : 'Nueva actualización'
  );

  readonly canDismiss = computed(
    () => this.updater.status() !== 'downloading' && this.updater.status() !== 'installing'
  );

  readonly noteItems = computed<ReleaseNoteItem[]>(() => {
    const raw = this.updater.notes().trim();
    if (!raw) return [];

    const lines = raw.split(/\r?\n/);
    const items: ReleaseNoteItem[] = [];
    let skipSection = false;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (/^#{1,6}\s+/.test(line)) {
        const heading = line.replace(/^#{1,6}\s+/, '').toLowerCase();
        skipSection =
          heading.includes('instalaci') ||
          heading.includes('actualizaci') ||
          heading.includes('descarga');
        continue;
      }

      if (skipSection) continue;

      const cleaned = line
        .replace(/^[-*•]\s+/, '')
        .replace(/`([^`]+)`/g, '$1');

      const boldLeadMatch = cleaned.match(/^\*\*([^*]+)\*\*\s*(.*)$/);
      if (boldLeadMatch) {
        items.push({
          lead: boldLeadMatch[1].replace(/:$/, '').trim(),
          text: boldLeadMatch[2].replace(/^[:\-–]\s*/, '').trim(),
        });
      } else {
        items.push({
          lead: '',
          text: cleaned.replace(/\*\*([^*]+)\*\*/g, '$1'),
        });
      }
    }

    return items;
  });

  onModalClosed(): void {
    if (this.canDismiss()) {
      this.updater.dismiss();
    }
  }
}
