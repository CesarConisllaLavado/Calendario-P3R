// Creado: 2026-12-14 08:46
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MONTH_SHORT } from '../../../core/constants/defaults';
import { EventAccentType } from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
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
}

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

  readonly scope = signal<'all' | 'month'>('all');
  readonly query = signal<string>('');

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

  readonly filteredRows = computed<ManagedEventRow[]>(() => {
    const q = this.query().trim().toLowerCase();
    const curPrefix = `${this.store.currentYear()}-${String(this.store.currentMonth()).padStart(2, '0')}-`;

    return this.allRows().filter((row) => {
      if (this.scope() === 'month' && !row.iso.startsWith(curPrefix)) {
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

  onEdit(row: ManagedEventRow): void {
    this.store.editEventItem(row.iso, row.idx);
  }

  onRequestDelete(row: ManagedEventRow): void {
    this.store.requestDeleteEventItem(row.iso, row.idx);
  }

  onAddNew(): void {
    this.store.openEventModal();
  }
}
