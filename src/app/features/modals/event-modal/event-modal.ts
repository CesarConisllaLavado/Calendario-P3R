import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EventAccentType } from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

@Component({
  selector: 'p3-event-modal',
  standalone: true,
  imports: [FormsModule, P3ModalComponent],
  templateUrl: './event-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventModalComponent {
  readonly store = inject(CalendarStoreService);

  title = '';
  date = '';
  time = '09:00';
  sub = '';
  type: EventAccentType = 'cyan';
  milestone = false;

  readonly modalTitle = computed(() =>
    this.store.editingEventRef() ? 'Editar Evento' : 'Nuevo Evento'
  );

  constructor() {
    effect(() => {
      if (this.store.eventModalOpen()) {
        const prefill = this.store.eventModalPrefill();
        this.title = prefill?.title ?? '';
        this.date = prefill?.date ?? '';
        this.time = prefill?.time ?? '09:00';
        this.sub = prefill?.sub ?? '';
        this.type = prefill?.type ?? 'cyan';
        this.milestone = Boolean(prefill?.milestone);
      }
    });
  }

  onSubmit(): void {
    this.store.saveEvent({
      title: this.title,
      date: this.date,
      time: this.time,
      sub: this.sub,
      type: this.type,
      milestone: this.milestone,
    });
  }
}
