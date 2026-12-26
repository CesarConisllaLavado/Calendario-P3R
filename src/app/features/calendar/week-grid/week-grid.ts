import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { WEEKDAYS_ABBR } from '../../../core/constants/defaults';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { ClockService } from '../../../core/services/clock.service';
import {
  dateKey,
  getSemesterWeekNumber,
  getWeekDatesFromAnchor,
} from '../../../core/utils/date.utils';

interface WeekEventBlock {
  time: string;
  title: string;
  sub: string;
  topPx: number;
  isCurrentHour: boolean;
  milestone: boolean;
  eventIdx: number;
  recurringId?: string;
}

interface WeekDayColumn {
  year: number;
  month: number;
  day: number;
  iso: string;
  abbr: string;
  isSat: boolean;
  isSun: boolean;
  isToday: boolean;
  isSelected: boolean;
  blocks: WeekEventBlock[];
}

@Component({
  selector: 'p3-week-grid',
  standalone: true,
  templateUrl: './week-grid.html',
  styleUrl: './week-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeekGridComponent {
  readonly store = inject(CalendarStoreService);
  private readonly clock = inject(ClockService);

  readonly hourLabels = Array.from({ length: 12 }, (_, i) => ({
    hour: 8 + i,
    label: `${String(8 + i).padStart(2, '0')}:00`,
  }));

  readonly currentHour = computed(() => this.clock.snapshot().hours);

  isHourOccluded(hour: number): boolean {
    if (!this.hasTodayColumn() || !this.nowLine().visible) return false;
    const snap = this.clock.snapshot();
    if (hour === snap.hours && snap.minutes < 26) return true;
    if (hour === snap.hours + 1 && snap.minutes > 42) return true;
    return false;
  }

  readonly weekData = computed(() => {
    const dates = getWeekDatesFromAnchor(
      this.store.currentYear(),
      this.store.currentMonth(),
      this.store.selectedDay()
    );
    const semWeek = getSemesterWeekNumber(dates[0], this.store.semesterStartDate());
    const semLabel = semWeek >= 1 && semWeek <= this.store.totalWeeks() ? `S${semWeek}` : '—';
    const today = this.store.today();
    const layer = this.store.calLayer();
    this.store.events();
    this.store.recurring();
    const activeHour = this.clock.snapshot().hours;

    const columns: WeekDayColumn[] = dates.map((d, idx) => {
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const day = d.getDate();
      const iso = dateKey(y, m, day);
      const isToday = y === today.year && m === today.month && day === today.day;
      const isSelected =
        y === this.store.currentYear() &&
        m === this.store.currentMonth() &&
        day === this.store.selectedDay();
      const ev = this.store.getResolvedDayEvent(y, m, day, layer);

      const blocks: WeekEventBlock[] = (ev?.agenda ?? []).map((a, aIdx) => {
        const [hhStr, mmStr] = String(a.time || '09:00').split(':');
        const rawHr = parseInt(hhStr, 10) || 9;
        const hr = Math.max(8, Math.min(19, rawHr));
        const mn = parseInt(mmStr, 10) || 0;
        const topPx = (hr - 8) * 50 + (mn / 60) * 50 + 2;
        return {
          time: a.endTime ? `${a.time}–${a.endTime}` : a.time,
          title: a.title,
          sub: a.sub,
          topPx,
          isCurrentHour: isToday && rawHr === activeHour,
          milestone: Boolean(ev?.milestone),
          eventIdx: a.eventIdx ?? aIdx,
          recurringId: a.recurringId,
        };
      });

      return {
        year: y,
        month: m,
        day,
        iso,
        abbr: WEEKDAYS_ABBR[idx] ?? '',
        isSat: idx === 5,
        isSun: idx === 6,
        isToday,
        isSelected,
        blocks,
      };
    });

    return { semLabel, columns };
  });

  readonly hasTodayColumn = computed(() =>
    this.weekData().columns.some((c) => c.isToday)
  );

  readonly nowLine = computed(() => {
    const snap = this.clock.snapshot();
    const visible = snap.hours >= 8 && snap.hours <= 19;
    const clampedHr = Math.max(8, Math.min(19.9, snap.hours + snap.minutes / 60));
    return {
      visible,
      label: `${snap.hoursStr}:${snap.minutesStr}`,
      topPx: (clampedHr - 8) * 50,
    };
  });

  onBlockClick(event: MouseEvent, col: WeekDayColumn, blk: WeekEventBlock): void {
    event.stopPropagation();
    this.store.jumpToDate(col.year, col.month, col.day, true);
    if (blk.recurringId) {
      this.store.editRecurringActivity(blk.recurringId);
      return;
    }
    this.store.editEventItem(col.iso, blk.eventIdx);
  }

  onSlotClick(col: WeekDayColumn, hourLabel: string): void {
    this.store.jumpToDate(col.year, col.month, col.day, true);
    this.store.openEventModal({
      isRecurring: false,
      date: col.iso,
      time: hourLabel,
    });
  }
}
