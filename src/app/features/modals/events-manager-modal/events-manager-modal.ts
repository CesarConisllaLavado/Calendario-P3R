// Creado: 2026-12-14 08:46
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MONTH_SHORT, WEEKDAYS_ABBR } from '../../../core/constants/defaults';
import { ActivityModality, EventAccentType } from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { getWeekdayIndex } from '../../../core/utils/date.utils';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

export interface ManagedEventRow {
  key: string;
  iso: string;
  idx: number;
  dayNum: string;
  monthShort: string;
  year: number;
  time: string;
  title: string;
  sub: string;
  type: EventAccentType;
  milestone: boolean;
  recurringId?: string;
  modality?: ActivityModality;
}

type ManagerScope = 'day' | 'all' | 'month' | 'recurring';

@Component({
  selector: 'p3-events-manager-modal',
  standalone: true,
  imports: [FormsModule, P3ModalComponent],
  templateUrl: './events-manager-modal.html',
  styleUrl: './events-manager-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsManagerModalComponent {
  readonly store = inject(CalendarStoreService);

  readonly scope = signal<ManagerScope>('all');
  readonly query = signal<string>('');

  constructor() {
    effect(() => {
      if (this.store.eventsManagerOpen()) {
        const focusIso = this.store.eventsManagerFocusDate();
        this.query.set('');
        if (focusIso) {
          this.scope.set('day');
        } else if (this.store.calLayer() === 'recurring') {
          this.scope.set('recurring');
        } else {
          this.scope.set('all');
        }
      }
    });
  }

  readonly focusDayLabel = computed<string | null>(() => {
    const iso = this.store.eventsManagerFocusDate();
    if (!iso) return null;
    const [, m, d] = iso.split('-').map(Number);
    const mon = (MONTH_SHORT[(m || 1) - 1] || '').toUpperCase();
    return `Día ${String(d || 1).padStart(2, '0')} ${mon}`;
  });

  readonly modalTitle = computed(() => {
    const dayLabel = this.focusDayLabel();
    if (dayLabel && this.scope() === 'day') {
      return `Editar ${dayLabel}`;
    }
    return this.scope() === 'recurring' ? 'Horario' : 'Editar Eventos';
  });

  readonly allRows = computed<ManagedEventRow[]>(() => {
    const map = this.store.events();
    const rows: ManagedEventRow[] = [];

    for (const [iso, ev] of Object.entries(map)) {
      if (!ev || !Array.isArray(ev.agenda)) continue;
      const [y, m, d] = iso.split('-').map(Number);
      const dayNum = String(d || 0).padStart(2, '0');
      const monthShort = (MONTH_SHORT[(m || 1) - 1] || '').toUpperCase();

      ev.agenda.forEach((item, idx) => {
        rows.push({
          key: `${iso}__${idx}`,
          iso,
          idx,
          dayNum,
          monthShort,
          year: y || 0,
          time: item.time || '09:00',
          title: item.title || ev.chip || 'Evento',
          sub: item.sub || '',
          type: ev.type || 'cyan',
          milestone: Boolean(ev.milestone),
        });
      });
    }

    rows.sort((a, b) => {
      const dateCmp = a.iso.localeCompare(b.iso);
      return dateCmp !== 0 ? dateCmp : a.time.localeCompare(b.time);
    });
    return rows;
  });

  readonly focusDayRows = computed<ManagedEventRow[]>(() => {
    const iso = this.store.eventsManagerFocusDate();
    if (!iso) return [];
    const [y, m, d] = iso.split('-').map(Number);
    const dayNum = String(d || 0).padStart(2, '0');
    const monthShort = (MONTH_SHORT[(m || 1) - 1] || '').toUpperCase();
    const weekday = getWeekdayIndex(y || 2026, m || 1, d || 1);

    const punctualRows = this.allRows().filter((r) => r.iso === iso);
    const recRows: ManagedEventRow[] = [];
    this.store
      .recurring()
      .filter((r) => this.store.isRecurringActiveOnDate(r, iso))
      .forEach((rec) => {
        this.store
          .getRecurringSlots(rec)
          .filter((s) => s.weekday === weekday)
          .forEach((slot, sIdx) => {
            recRows.push({
              key: `rec__${rec.id}__${sIdx}`,
              iso,
              idx: -1,
              dayNum,
              monthShort,
              year: y || 0,
              time: slot.endTime ? `${slot.time}–${slot.endTime}` : slot.time,
              title: rec.title,
              sub: rec.sub,
              type: rec.type,
              milestone: false,
              recurringId: rec.id,
              modality: rec.modality,
            });
          });
      });

    return [...punctualRows, ...recRows].sort((a, b) => a.time.localeCompare(b.time));
  });

  readonly filteredRows = computed<ManagedEventRow[]>(() => {
    const q = this.query().trim().toLowerCase();
    const currentScope = this.scope();
    const curPrefix = `${this.store.currentYear()}-${String(this.store.currentMonth()).padStart(2, '0')}-`;

    const source = currentScope === 'day' ? this.focusDayRows() : this.allRows();

    return source.filter((row) => {
      if (currentScope === 'month' && !row.iso.startsWith(curPrefix)) {
        return false;
      }
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.sub.toLowerCase().includes(q) ||
        row.iso.includes(q) ||
        row.monthShort.toLowerCase().includes(q)
      );
    });
  });

  readonly filteredRecurring = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.store.recurring();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.sub.toLowerCase().includes(q) ||
        r.modality.toLowerCase().includes(q) ||
        this.formatWeekdays(r.weekdays).toLowerCase().includes(q)
    );
  });

  formatRecTimeSummary(rec: ReturnType<CalendarStoreService['recurring']>[number]): string {
    const slots = this.store.getRecurringSlots(rec);
    if (slots.length === 0) return rec.time;
    const uniqueTimes = Array.from(
      new Set(slots.map((s) => (s.endTime ? `${s.time}–${s.endTime}` : s.time)))
    );
    if (uniqueTimes.length === 1) return uniqueTimes[0];
    return slots
      .map((s) => `${WEEKDAYS_ABBR[s.weekday] ?? ''} ${s.time}${s.endTime ? '–' + s.endTime : ''}`)
      .join(' · ');
  }

  formatWeekdays(days: number[]): string {
    if (!days?.length) return '—';
    return days.map((d) => WEEKDAYS_ABBR[d] ?? '').filter(Boolean).join('·');
  }

  formatDuration(mode?: string, startDate?: string, endDate?: string): string {
    if (!mode || mode === 'forever') return 'Siempre';
    if (mode === 'semester') return 'Semestre';
    const fmt = (iso?: string) => {
      if (!iso) return '';
      const [, m, d] = iso.split('-').map(Number);
      return `${d} ${MONTH_SHORT[(m || 1) - 1] ?? ''}`;
    };
    if (startDate && endDate) return `${fmt(startDate)} – ${fmt(endDate)}`;
    if (startDate) return `Desde ${fmt(startDate)}`;
    if (endDate) return `Hasta ${fmt(endDate)}`;
    return 'Siempre';
  }

  onEdit(row: ManagedEventRow): void {
    if (row.recurringId) {
      this.store.editRecurringActivity(row.recurringId);
      return;
    }
    this.store.editEventItem(row.iso, row.idx);
  }

  onRequestDelete(row: ManagedEventRow): void {
    if (row.recurringId) {
      this.store.deleteRecurringActivity(row.recurringId);
      return;
    }
    this.store.requestDeleteEventItem(row.iso, row.idx);
  }

  onEditRecurring(id: string): void {
    this.store.editRecurringActivity(id);
  }

  onDeleteRecurring(id: string): void {
    this.store.deleteRecurringActivity(id);
  }

  onAddNew(): void {
    const focusIso = this.store.eventsManagerFocusDate();
    if (this.scope() === 'recurring') {
      this.store.openEventModal({ isRecurring: true });
      return;
    }
    this.store.openEventModal({
      date: focusIso || undefined,
      isRecurring: false,
    });
  }
}
