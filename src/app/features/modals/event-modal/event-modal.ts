import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WEEKDAYS_ABBR } from '../../../core/constants/defaults';
import {
  ActivityModality,
  EventAccentType,
  RecurringCategory,
  RecurringDurationMode,
  RecurringTimeSlot,
  Subject,
} from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

@Component({
  selector: 'p3-event-modal',
  standalone: true,
  imports: [FormsModule, P3ModalComponent],
  templateUrl: './event-modal.html',
  styleUrl: './event-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventModalComponent {
  readonly store = inject(CalendarStoreService);
  readonly weekdayLabels = WEEKDAYS_ABBR;

  title = '';
  date = '';
  time = '09:00';
  sub = '';
  type: EventAccentType = 'cyan';
  milestone = false;

  readonly isRecurring = signal<boolean>(false);
  readonly selectedSubject = signal<string | null>(null);
  readonly confirmDelete = signal<boolean>(false);

  category: RecurringCategory = 'clase';
  modality: ActivityModality = 'presencial';
  readonly slots = signal<RecurringTimeSlot[]>([{ weekday: 0, time: '09:00', endTime: '10:30' }]);
  readonly durationMode = signal<RecurringDurationMode>('forever');
  startDate = '';
  endDate = '';

  readonly isEditingExisting = computed(
    () => Boolean(this.store.editingEventRef() || this.store.editingRecurringId())
  );

  readonly modalTitle = computed(() => {
    if (this.store.editingRecurringId()) return 'Editar actividad';
    if (this.store.editingEventRef()) return 'Editar evento';
    return this.isRecurring() ? 'Nueva actividad' : 'Nuevo evento';
  });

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
        this.isRecurring.set(Boolean(prefill?.isRecurring));
        this.confirmDelete.set(false);
        this.category = prefill?.category ?? 'clase';
        this.modality = prefill?.modality ?? 'presencial';

        const matchedSub = this.store
          .subjects()
          .find((s) => this.title.toLowerCase().includes(s.name.toLowerCase()));
        this.selectedSubject.set(matchedSub?.name ?? null);

        const initialSlots: RecurringTimeSlot[] = prefill?.slots?.length
          ? prefill.slots.map((s) => ({
              weekday: s.weekday,
              time: s.time || '09:00',
              endTime: s.endTime || '',
            }))
          : (prefill?.weekdays?.length ? prefill.weekdays : [0]).map((w) => ({
              weekday: w,
              time: prefill?.time ?? '09:00',
              endTime: prefill?.endTime ?? '10:30',
            }));
        this.slots.set(initialSlots);
        this.durationMode.set(prefill?.durationMode ?? 'forever');
        this.startDate = prefill?.startDate ?? '';
        this.endDate = prefill?.endDate ?? '';
      }
    });
  }

  pickSubject(s: Subject): void {
    this.selectedSubject.set(s.name);
    if (!this.title.trim()) {
      this.title = s.name;
    }
    if (!this.sub.trim() && s.prof) {
      const parts = s.prof.split('·');
      this.sub = parts[1] ? parts[1].trim() : s.prof;
    }
    this.type = s.type === 'magenta' ? 'cyan' : s.type;
  }

  clearSelectedSubject(): void {
    this.selectedSubject.set(null);
  }

  addSlot(): void {
    const current = this.slots();
    const last = current[current.length - 1];
    const usedDays = new Set(current.map((s) => s.weekday));
    let nextDay = last ? (last.weekday + 2) % 7 : 0;
    if (usedDays.has(nextDay)) {
      for (let i = 0; i < 7; i++) {
        if (!usedDays.has(i)) {
          nextDay = i;
          break;
        }
      }
    }
    this.slots.set([
      ...current,
      {
        weekday: nextDay,
        time: last?.time || '09:00',
        endTime: last?.endTime || '10:30',
      },
    ]);
  }

  removeSlot(idx: number): void {
    if (this.slots().length <= 1) return;
    this.slots.update((list) => list.filter((_, i) => i !== idx));
  }

  updateSlotWeekday(idx: number, raw: string | number): void {
    const weekday = Number(raw);
    if (Number.isNaN(weekday)) return;
    this.slots.update((list) =>
      list.map((s, i) => (i === idx ? { ...s, weekday } : s))
    );
  }

  updateSlotTime(idx: number, field: 'time' | 'endTime', value: string): void {
    this.slots.update((list) =>
      list.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
    );
  }

  closeClean(): void {
    this.confirmDelete.set(false);
    this.store.closeModals();
  }

  onSubmit(): void {
    if (this.isRecurring()) {
      this.store.saveRecurringActivity({
        title: this.title,
        category: this.category,
        modality: this.modality,
        slots: this.slots(),
        sub: this.sub,
        type: this.type,
        durationMode: this.durationMode(),
        startDate: this.startDate,
        endDate: this.endDate,
      });
      return;
    }

    this.store.saveEvent({
      title: this.title,
      date: this.date,
      time: this.time,
      sub: this.sub,
      type: this.type,
      milestone: this.milestone,
    });
  }

  confirmDeleteEditing(): void {
    const recId = this.store.editingRecurringId();
    if (recId) {
      this.store.deleteRecurringActivity(recId);
      this.closeClean();
      return;
    }

    const evRef = this.store.editingEventRef();
    if (evRef) {
      this.store.deleteEventItem(evRef.iso, evRef.idx);
      this.closeClean();
    }
  }
}
