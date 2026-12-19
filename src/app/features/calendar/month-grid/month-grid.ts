import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  ActivityModality,
  CalendarEvent,
  EventAccentType,
} from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { dateKey } from '../../../core/utils/date.utils';

interface ChipDisplay {
  label: string;
  type: EventAccentType;
  isRecurring: boolean;
  modality?: ActivityModality;
}

const HOLD_DURATION_MS = 580;

@Component({
  selector: 'p3-month-grid',
  standalone: true,
  templateUrl: './month-grid.html',
  styleUrl: './month-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthGridComponent implements AfterViewInit, OnDestroy {
  readonly store = inject(CalendarStoreService);

  private readonly rowsRef = viewChild<ElementRef<HTMLDivElement>>('calendarRows');
  private readonly cursorRef = viewChild<ElementRef<HTMLDivElement>>('calTriCursor');
  private lastMonthKey = '';

  readonly holdingDay = signal<number | null>(null);
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressNextClick = false;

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

  ngOnDestroy(): void {
    this.cancelHold();
  }

  @HostListener('window:resize')
  onResize(): void {
    requestAnimationFrame(() => this.positionTriangleOnDay(this.store.activeDay(), true));
  }

  @HostListener('window:pointerup')
  onWindowPointerUp(): void {
    this.cancelHold();
  }

  onDayPointerDown(event: PointerEvent, day: number): void {
    if (event.button !== 0) return;
    this.cancelHold();
    this.holdingDay.set(day);
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      this.holdingDay.set(null);
      this.suppressNextClick = true;
      this.store.selectDay(day);
      this.store.openEventsManagerForDay(
        dateKey(this.store.currentYear(), this.store.currentMonth(), day)
      );
      setTimeout(() => {
        this.suppressNextClick = false;
      }, 250);
    }, HOLD_DURATION_MS);
  }

  cancelHold(): void {
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.holdingDay() !== null) {
      this.holdingDay.set(null);
    }
  }

  onDayClick(day: number): void {
    if (this.suppressNextClick) return;
    this.store.selectDay(day);
  }

  onDayDoubleClick(day: number): void {
    this.cancelHold();
    this.store.selectDay(day);
    this.store.openEventModal({
      date: dateKey(this.store.currentYear(), this.store.currentMonth(), day),
    });
  }

  getVisibleChips(ev: CalendarEvent): ChipDisplay[] {
    const items: ChipDisplay[] = ev.agenda?.length
      ? ev.agenda.map((a) => ({
          label: a.title,
          type: a.eventType ?? ev.type,
          isRecurring: Boolean(a.recurringId),
          modality: a.modality,
        }))
      : [{ label: ev.chip, type: ev.type, isRecurring: false }];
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
