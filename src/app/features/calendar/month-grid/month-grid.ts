import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { CalendarEvent } from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { dateKey } from '../../../core/utils/date.utils';

interface ChipDisplay {
  label: string;
  eventIdx: number;
  recurringId?: string;
}

@Component({
  selector: 'p3-month-grid',
  standalone: true,
  templateUrl: './month-grid.html',
  styleUrl: './month-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthGridComponent implements AfterViewInit {
  readonly store = inject(CalendarStoreService);

  readonly skelRows = [0, 1, 2, 3, 4, 5];
  readonly skelCols = [0, 1, 2, 3, 4, 5, 6];

  private readonly rowsRef = viewChild<ElementRef<HTMLDivElement>>('calendarRows');
  private readonly cursorRef = viewChild<ElementRef<HTMLDivElement>>('calTriCursor');
  private lastMonthKey = '';

  constructor() {
    effect(() => {
      if (this.store.initialLoading()) return;
      const day = this.store.activeDay();
      const monthKey = `${this.store.currentYear()}-${this.store.currentMonth()}`;
      this.store.monthWeeks();
      const instant = monthKey !== this.lastMonthKey;
      this.lastMonthKey = monthKey;
      requestAnimationFrame(() => this.positionTriangleOnDay(day, instant));
    });
  }

  ngAfterViewInit(): void {
    if (!this.store.initialLoading()) {
      requestAnimationFrame(() => this.positionTriangleOnDay(this.store.activeDay(), true));
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (!this.store.initialLoading()) {
      requestAnimationFrame(() => this.positionTriangleOnDay(this.store.activeDay(), true));
    }
  }

  onDayClick(day: number): void {
    this.store.selectDay(day);
  }

  onDayDoubleClick(day: number): void {
    this.store.selectDay(day);
    this.store.openEventModal({
      isRecurring: false,
      date: dateKey(this.store.currentYear(), this.store.currentMonth(), day),
    });
  }

  onChipClick(event: MouseEvent, iso: string | null, chip: ChipDisplay): void {
    event.stopPropagation();
    if (chip.recurringId) {
      this.store.editRecurringActivity(chip.recurringId);
      return;
    }
    if (iso) {
      this.store.editEventItem(iso, chip.eventIdx);
    }
  }

  getVisibleChips(ev: CalendarEvent): ChipDisplay[] {
    const items: ChipDisplay[] = ev.agenda?.length
      ? ev.agenda.map((a, idx) => ({
          label: a.title,
          eventIdx: a.eventIdx ?? idx,
          recurringId: a.recurringId,
        }))
      : [{ label: ev.chip, eventIdx: 0 }];
    return items.slice(0, 1);
  }

  getOverflowCount(ev: CalendarEvent): number {
    const total = ev.agenda?.length || 1;
    return Math.max(0, total - 1);
  }

  private positionTriangleOnDay(dayNum: number, instant = false): void {
    const container = this.rowsRef()?.nativeElement;
    const tri = this.cursorRef()?.nativeElement;
    if (!container || !tri) return;

    const targetCell = container.querySelector<HTMLElement>(`.day-cell[data-day="${dayNum}"]`);
    if (!targetCell) return;

    const numEl = targetCell.querySelector<HTMLElement>('.day-num');
    if (!numEl) return;

    const cRect = container.getBoundingClientRect();
    const nRect = numEl.getBoundingClientRect();
    const scale = this.store.appScale() || 1;
    const triW = tri.offsetWidth || 74;
    const triH = tri.offsetHeight || 48;
    const x = (nRect.left - cRect.left + nRect.width / 2) / scale - triW / 2 - 2;
    const y = (nRect.top - cRect.top + nRect.height / 2) / scale - triH / 2 - 2;
    const tilt = ((dayNum * 7) % 13) - 6;

    if (instant) tri.style.transition = 'none';
    tri.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt}deg)`;
    tri.classList.add('is-ready');
    if (instant) {
      void tri.offsetWidth;
      tri.style.transition = '';
    }
  }
}
