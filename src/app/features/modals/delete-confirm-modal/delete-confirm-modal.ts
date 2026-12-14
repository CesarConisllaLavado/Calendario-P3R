// Creado: 2026-12-14 08:47
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';

const DELETE_UNLOCK_MS = 1500;

@Component({
  selector: 'p3-delete-confirm-modal',
  standalone: true,
  templateUrl: './delete-confirm-modal.html',
  styleUrl: './delete-confirm-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteConfirmModalComponent implements OnDestroy {
  readonly store = inject(CalendarStoreService);

  readonly remainingMs = signal<number>(DELETE_UNLOCK_MS);
  readonly isLocked = computed(() => this.remainingMs() > 0);
  readonly progressPct = computed(() =>
    Math.min(100, Math.max(0, Math.round(((DELETE_UNLOCK_MS - this.remainingMs()) / DELETE_UNLOCK_MS) * 100)))
  );
  readonly countdownLabel = computed(() => {
    const ms = this.remainingMs();
    if (ms <= 0) return 'Sí, eliminar';
    return `Espera ${(ms / 1000).toFixed(1)}s...`;
  });

  private timerId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const pending = this.store.pendingDeleteEvent();
      this.clearTimer();
      if (pending) {
        const startedAt = Date.now();
        this.remainingMs.set(DELETE_UNLOCK_MS);
        this.timerId = setInterval(() => {
          const left = Math.max(0, DELETE_UNLOCK_MS - (Date.now() - startedAt));
          this.remainingMs.set(left);
          if (left <= 0) {
            this.clearTimer();
          }
        }, 50);
      } else {
        this.remainingMs.set(DELETE_UNLOCK_MS);
      }
    });
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.store.cancelDeleteEventItem();
    }
  }

  onConfirm(): void {
    if (this.isLocked()) return;
    this.clearTimer();
    this.store.confirmDeleteEventItem();
  }
}
