import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { WEEKDAYS_ABBR } from '../../../core/constants/defaults';
import { EventAccentType } from '../../../core/models/calendar.models';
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
  type: EventAccentType;
  topPx: number;
  isCurrentHour: boolean;
}

interface WeekDayColumn {
  year: number;
  month: number;
  day: number;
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

  readonly hourLabels = Array.from(
    { length: 11 },
    (_, i) => `${String(8 + i).padStart(2, '0')}:00`
  );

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
      const isToday = y === today.year && m === today.month && day === today.day;
      const isSelected =
        y === this.store.currentYear() &&
        m === this.store.currentMonth() &&
        day === this.store.selectedDay();
      const ev = this.store.getResolvedDayEvent(y, m, day, layer);

      const blocks: WeekEventBlock[] = (ev?.agenda ?? []).map((a) => {
        const [hhStr, mmStr] = String(a.time || '09:00').split(':');
        const rawHr = parseInt(hhStr, 10) || 9;
        const hr = Math.max(8, Math.min(18, rawHr));
        const mn = parseInt(mmStr, 10) || 0;
        const topPx = (hr - 8) * 50 + (mn / 60) * 50 + 2;
        return {
          time: a.endTime ? `${a.time}–${a.endTime}` : a.time,
          title: a.title,
          sub: a.sub,
          type: a.eventType || ev?.type || 'cyan',
          topPx,
          isCurrentHour: isToday && rawHr === activeHour,
        };
      });

      return {
        year: y,
        month: m,
        day,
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

  readonly nowLine = computed(() => {
    const snap = this.clock.snapshot();
    const visible = snap.hours >= 8 && snap.hours <= 18;
    const clampedHr = Math.max(8, Math.min(18.8, snap.hours + snap.minutes / 60));
    return {
      visible,
      topPx: (clampedHr - 8) * 50,
    };
  });

  onBlockClick(event: MouseEvent, col: WeekDayColumn): void {
    event.stopPropagation();
    this.store.jumpToDate(col.year, col.month, col.day, true);
  }

  onDayDoubleClick(col: WeekDayColumn): void {
    this.store.jumpToDate(col.year, col.month, col.day, true);
    this.store.openEventModal({
      date: dateKey(col.year, col.month, col.day),
    });
  }
}
