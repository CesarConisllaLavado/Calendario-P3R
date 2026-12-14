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

@Component({
  selector: 'p3-month-grid',
  standalone: true,
  templateUrl: './month-grid.html',
  styleUrl: './month-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthGridComponent implements AfterViewInit {
  readonly store = inject(CalendarStoreService);

  private readonly rowsRef = viewChild<ElementRef<HTMLDivElement>>('calendarRows');
  private readonly cursorRef = viewChild<ElementRef<HTMLDivElement>>('calTriCursor');
  private lastMonthKey = '';

  constructor() {
    effect(() => {
      const day = this.store.activeDay();
      const monthKey = `${this.store.currentYear()}-${this.store.currentMonth()}`;
      const scale = this.store.appScale();
      this.store.monthWeeks();
      const instant = monthKey !== this.lastMonthKey;
      this.lastMonthKey = monthKey;
      void scale;
      requestAnimationFrame(() => this.positionTriangleOnDay(day, instant));
    });
  }

  ngAfterViewInit(): void {
    requestAnimationFrame(() => this.positionTriangleOnDay(this.store.activeDay(), true));
  }

  @HostListener('window:resize')
  onResize(): void {
    requestAnimationFrame(() => this.positionTriangleOnDay(this.store.activeDay(), true));
  }

  onDayDoubleClick(day: number): void {
    this.store.selectDay(day);
    this.store.openEventModal({
      date: dateKey(this.store.currentYear(), this.store.currentMonth(), day),
    });
  }

  getVisibleChips(ev: CalendarEvent): string[] {
    const items = ev.agenda?.length ? ev.agenda.map((a) => a.title) : [ev.chip];
    if (items.length <= 3) return items;
    return items.slice(0, 2);
  }

  getOverflowCount(ev: CalendarEvent): number {
    const total = ev.agenda?.length || 1;
    return total > 3 ? total - 2 : 0;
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
