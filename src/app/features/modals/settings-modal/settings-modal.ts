import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { CloudSyncService } from '../../../core/services/cloud-sync.service';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

@Component({
  selector: 'p3-settings-modal',
  standalone: true,
  imports: [FormsModule, P3ModalComponent],
  templateUrl: './settings-modal.html',
  styleUrl: './settings-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsModalComponent {
  readonly store = inject(CalendarStoreService);
  readonly cloudSync = inject(CloudSyncService);
  readonly auth = inject(AuthService);

  semesterName = '';
  semesterStart = '';
  totalWeeks = 18;
  useRealToday = false;
  apiUrl = '';

  constructor() {
    effect(() => {
      if (this.store.settingsModalOpen()) {
        const s = this.store.settings();
        const cfg = this.cloudSync.config();
        this.semesterName = s.semesterName;
        this.semesterStart = s.semesterStart;
        this.totalWeeks = this.store.totalWeeks();
        this.useRealToday = Boolean(s.useRealToday);
        this.apiUrl = cfg.apiUrl;
      }
    });
  }

  onSyncNow(): void {
    void this.store.syncNowManual(this.apiUrl);
  }

  onSubmit(): void {
    this.store.saveSettings({
      semesterName: this.semesterName,
      semesterStart: this.semesterStart,
      totalWeeks: this.totalWeeks,
      useRealToday: this.useRealToday,
      apiUrl: this.apiUrl,
    });
  }
}
