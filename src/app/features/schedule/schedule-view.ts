// Creado: 2026-12-16 23:10
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { WEEKDAYS_ABBR } from '../../core/constants/defaults';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { ClockService } from '../../core/services/clock.service';
import {
  dateKey,
  getSemesterWeekNumber,
  getWeekDatesFromAnchor,
} from '../../core/utils/date.utils';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

const START_HOUR = 0;
const END_HOUR = 23;
const ROW_HEIGHT_PX = 44;

interface ScheduleBlock {
  key: string;
  id: string;
  isEvent: boolean;
  iso?: string;
  eventIdx?: number;
  title: string;
  sub: string;
  timeRange: string;
  topPx: number;
  heightPx: number;
  leftPct: number;
  widthPct: number;
  isSplit: boolean;
  isCompact: boolean;
  isMicro: boolean;
  isCurrentHour: boolean;
}

interface ScheduleDayColumn {
  dayIdx: number;
  dayNum: number;
  iso: string;
  abbr: string;
  isSat: boolean;
  isSun: boolean;
  isToday: boolean;
  blocks: ScheduleBlock[];
}

@Component({
  selector: 'p3-schedule-view',
  standalone: true,
  imports: [P3ViewHeaderComponent],
  templateUrl: './schedule-view.html',
  styleUrl: './schedule-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScheduleViewComponent {
  readonly store = inject(CalendarStoreService);
  private readonly clock = inject(ClockService);
  private readonly scrollContainer = viewChild<ElementRef<HTMLElement>>('schedScroll');

  readonly currentHour = computed(() => this.clock.snapshot().hours);

  isHourOccluded(hour: number): boolean {
    if (!this.hasTodayColumn() || !this.nowLine().visible) return false;
    const snap = this.clock.snapshot();
    if (hour === snap.hours && snap.minutes < 26) return true;
    if (hour === snap.hours + 1 && snap.minutes > 42) return true;
    return false;
  }

  readonly hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => ({
    hour: START_HOUR + i,
    label: `${String(START_HOUR + i).padStart(2, '0')}:00`,
  }));

  readonly bodyHeightPx = (END_HOUR - START_HOUR + 1) * ROW_HEIGHT_PX;

  readonly weekDates = computed(() =>
    getWeekDatesFromAnchor(
      this.store.currentYear(),
      this.store.currentMonth(),
      this.store.selectedDay()
    )
  );

  readonly weekBadge = computed(() => {
    const semWeek = getSemesterWeekNumber(this.weekDates()[0], this.store.semesterStartDate());
    return semWeek >= 1 && semWeek <= this.store.totalWeeks() ? `S${semWeek}` : '';
  });

  readonly columns = computed<ScheduleDayColumn[]>(() => {
    const list = this.store.recurring().filter((r) => r.enabled);
    const eventsMap = this.store.events();
    const dates = this.weekDates();
    const today = this.store.today();
    const snap = this.clock.snapshot();
    const nowMin = snap.hours * 60 + snap.minutes;

    return dates.map((dObj, dayIdx) => {
      const y = dObj.getFullYear();
      const m = dObj.getMonth() + 1;
      const dayNum = dObj.getDate();
      const iso = dateKey(y, m, dayNum);
      const isToday = y === today.year && m === today.month && dayNum === today.day;

      const rawBlocks: {
        key: string;
        id: string;
        isEvent: boolean;
        iso?: string;
        eventIdx?: number;
        title: string;
        sub: string;
        timeRange: string;
        startMin: number;
        endMin: number;
        topPx: number;
        heightPx: number;
        isCompact: boolean;
        isMicro: boolean;
        isCurrentHour: boolean;
      }[] = [];

      list.forEach((rec) => {
        if (!this.store.isRecurringActiveOnDate(rec, iso)) return;
        this.store
          .getRecurringSlots(rec)
          .filter((s) => s.weekday === dayIdx)
          .forEach((slot, sIdx) => {
            const startMin = this.parseMinutes(slot.time, 8 * 60);
            const rawEnd = slot.endTime
              ? this.parseMinutes(slot.endTime, startMin + 60)
              : startMin + 60;
            const endMin = Math.max(startMin + 30, rawEnd);

            const clampedStart = Math.max(
              START_HOUR * 60,
              Math.min((END_HOUR + 1) * 60 - 30, startMin)
            );
            const clampedEnd = Math.max(
              clampedStart + 30,
              Math.min((END_HOUR + 1) * 60, endMin)
            );

            const topPx = ((clampedStart - START_HOUR * 60) / 60) * ROW_HEIGHT_PX + 1;
            const heightPx = Math.max(
              22,
              ((clampedEnd - clampedStart) / 60) * ROW_HEIGHT_PX - 2
            );

            rawBlocks.push({
              key: `rec__${rec.id}__${dayIdx}__${sIdx}__${slot.time}`,
              id: rec.id,
              isEvent: false,
              title: rec.title,
              sub: rec.sub,
              timeRange: slot.endTime ? `${slot.time}–${slot.endTime}` : slot.time,
              startMin: clampedStart,
              endMin: clampedEnd,
              topPx,
              heightPx,
              isCompact: heightPx < 52,
              isMicro: heightPx < 34,
              isCurrentHour: isToday && nowMin >= startMin && nowMin < endMin,
            });
          });
      });

      const dayEvent = eventsMap[iso];
      if (dayEvent?.agenda?.length) {
        dayEvent.agenda.forEach((item, idx) => {
          const startMin = this.parseMinutes(item.time, 9 * 60);
          const endMin = startMin + 60;
          const clampedStart = Math.max(
            START_HOUR * 60,
            Math.min((END_HOUR + 1) * 60 - 60, startMin)
          );
          const clampedEnd = Math.min((END_HOUR + 1) * 60, clampedStart + 60);
          const topPx = ((clampedStart - START_HOUR * 60) / 60) * ROW_HEIGHT_PX + 1;
          const heightPx = Math.max(
            ROW_HEIGHT_PX - 2,
            ((clampedEnd - clampedStart) / 60) * ROW_HEIGHT_PX - 2
          );

          rawBlocks.push({
            key: `ev__${iso}__${idx}__${item.time}`,
            id: `${iso}__${idx}`,
            isEvent: true,
            iso,
            eventIdx: idx,
            title: item.title || dayEvent.chip,
            sub: item.sub || '',
            timeRange: item.time || '09:00',
            startMin: clampedStart,
            endMin: clampedEnd,
            topPx,
            heightPx,
            isCompact: heightPx < 52,
            isMicro: heightPx < 34,
            isCurrentHour: isToday && nowMin >= startMin && nowMin < endMin,
          });
        });
      }

      rawBlocks.sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

      const blocks: ScheduleBlock[] = [];
      let cluster: typeof rawBlocks = [];
      let clusterEnd = -1;

      const flushCluster = () => {
        if (cluster.length === 0) return;
        const colEnds: number[] = [];
        const assigned: { item: (typeof rawBlocks)[number]; colIdx: number }[] = [];

        for (const item of cluster) {
          let colIdx = colEnds.findIndex((end) => end <= item.startMin);
          if (colIdx === -1) {
            colIdx = colEnds.length;
            colEnds.push(item.endMin);
          } else {
            colEnds[colIdx] = item.endMin;
          }
          assigned.push({ item, colIdx });
        }

        const totalCols = Math.max(1, colEnds.length);
        const widthPct = 100 / totalCols;

        for (const { item, colIdx } of assigned) {
          blocks.push({
            key: item.key,
            id: item.id,
            isEvent: item.isEvent,
            iso: item.iso,
            eventIdx: item.eventIdx,
            title: item.title,
            sub: item.sub,
            timeRange: item.timeRange,
            topPx: item.topPx,
            heightPx: item.heightPx,
            leftPct: colIdx * widthPct,
            widthPct,
            isSplit: totalCols > 1,
            isCompact: item.isCompact || totalCols > 1,
            isMicro: item.isMicro,
            isCurrentHour: item.isCurrentHour,
          });
        }
        cluster = [];
        clusterEnd = -1;
      };

      for (const b of rawBlocks) {
        if (cluster.length > 0 && b.startMin >= clusterEnd) {
          flushCluster();
        }
        cluster.push(b);
        clusterEnd = Math.max(clusterEnd, b.endMin);
      }
      flushCluster();

      return {
        dayIdx,
        dayNum,
        iso,
        abbr: WEEKDAYS_ABBR[dayIdx] ?? '',
        isSat: dayIdx === 5,
        isSun: dayIdx === 6,
        isToday,
        blocks,
      };
    });
  });

  readonly hasTodayColumn = computed(() =>
    this.columns().some((c) => c.isToday)
  );

  readonly nowLine = computed(() => {
    const snap = this.clock.snapshot();
    const totalMin = snap.hours * 60 + snap.minutes;
    const minVisible = START_HOUR * 60;
    const maxVisible = (END_HOUR + 1) * 60;
    const label = `${snap.hoursStr}:${snap.minutesStr}`;
    return {
      visible: true,
      label,
      topPx:
        ((Math.max(minVisible, Math.min(maxVisible, totalMin)) - minVisible) / 60) * ROW_HEIGHT_PX,
    };
  });

  constructor() {
    afterNextRender(() => {
      const el = this.scrollContainer()?.nativeElement;
      if (!el) return;
      const target = Math.max(0, 7 * ROW_HEIGHT_PX);
      el.scrollTop = target;
    });
  }

  navigateWeek(delta: number): void {
    const dt = new Date(
      this.store.currentYear(),
      this.store.currentMonth() - 1,
      this.store.selectedDay() + delta * 7
    );
    this.store.currentYear.set(dt.getFullYear());
    this.store.currentMonth.set(dt.getMonth() + 1);
    this.store.selectedDay.set(dt.getDate());
    this.store.hoveredDay.set(null);
  }

  onAddActivity(): void {
    this.store.openEventModal({ isRecurring: true });
  }

  onBlockClick(event: MouseEvent, blk: ScheduleBlock): void {
    event.stopPropagation();
    if (blk.isEvent && blk.iso && blk.eventIdx !== undefined) {
      this.store.editEventItem(blk.iso, blk.eventIdx);
      return;
    }
    this.store.editRecurringActivity(blk.id);
  }

  onSlotClick(dayIdx: number, hour: number): void {
    const startStr = `${String(hour).padStart(2, '0')}:00`;
    const endStr = hour >= 23 ? '23:59' : `${String(hour + 1).padStart(2, '0')}:00`;
    const colIso = this.columns()[dayIdx]?.iso;
    this.store.openEventModal({
      isRecurring: true,
      date: colIso,
      startDate: colIso,
      slots: [{ weekday: dayIdx, time: startStr, endTime: endStr }],
      time: startStr,
      endTime: endStr,
    });
  }

  private parseMinutes(timeStr: string, fallback: number): number {
    const [hStr, mStr] = String(timeStr || '').split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
    return h * 60 + m;
  }
}
