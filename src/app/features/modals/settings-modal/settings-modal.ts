import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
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

  readonly confirmReset = signal(false);
  resetConfirmWord = '';

  constructor() {
    effect(() => {
      if (this.store.settingsModalOpen()) {
        const s = this.store.settings();
        this.semesterName = s.semesterName;
        this.semesterStart = s.semesterStart;
        this.totalWeeks = this.store.totalWeeks();
        this.useRealToday = Boolean(s.useRealToday);
        this.confirmReset.set(false);
        this.resetConfirmWord = '';
      }
    });
  }

  onSyncNow(): void {
    void this.store.syncNowManual();
  }

  startReset(): void {
    this.resetConfirmWord = '';
    this.confirmReset.set(true);
  }

  cancelReset(): void {
    this.resetConfirmWord = '';
    this.confirmReset.set(false);
  }

  canConfirmReset(): boolean {
    return this.resetConfirmWord.trim().toUpperCase() === 'REINICIAR';
  }

  executeReset(): void {
    if (!this.canConfirmReset()) return;
    this.confirmReset.set(false);
    this.resetConfirmWord = '';
    this.store.confirmResetCalendar();
  }

  closeClean(): void {
    this.confirmReset.set(false);
    this.resetConfirmWord = '';
    this.store.closeModals();
  }

  onSubmit(): void {
    this.store.saveSettings({
      semesterName: this.semesterName,
      semesterStart: this.semesterStart,
      totalWeeks: this.totalWeeks,
      useRealToday: this.useRealToday,
    });
  }
}
