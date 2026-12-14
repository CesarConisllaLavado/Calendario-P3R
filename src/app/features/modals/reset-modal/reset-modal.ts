// Creado: 2026-12-14 08:48
import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';

@Component({
  selector: 'p3-reset-modal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './reset-modal.html',
  styleUrl: './reset-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetModalComponent {
  readonly store = inject(CalendarStoreService);
  readonly requiredWord = 'REINICIAR';

  confirmText = '';

  constructor() {
    effect(() => {
      if (this.store.resetModalOpen()) {
        this.confirmText = '';
      }
    });
  }

  get isConfirmed(): boolean {
    return this.confirmText.trim().toUpperCase() === this.requiredWord;
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.store.closeResetModal();
    }
  }

  onSubmit(): void {
    if (!this.isConfirmed) return;
    this.store.confirmResetCalendar();
  }
}
