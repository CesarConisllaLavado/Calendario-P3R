// Creado: 2026-12-16 23:10
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MONTH_SHORT, WEEKDAYS_ABBR, WEEKDAYS_FULL } from '../../core/constants/defaults';
import {
  ActivityModality,
  EventAccentType,
  RecurringDurationMode,
} from '../../core/models/calendar.models';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { ClockService } from '../../core/services/clock.service';
import {
  dateKey,
  getWeekDatesFromAnchor,
} from '../../core/utils/date.utils';
import { P3ModalComponent } from '../../shared/components/p3-modal/p3-modal';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

const START_HOUR = 0;
const END_HOUR = 23; // inclusive last row label -> 00:00 to 23:00 (24 rows)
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
  dayLabel: string;
  durationLabel?: string;
  type: EventAccentType;
  modality?: ActivityModality;
  topPx: number;
  heightPx: number;
  leftPct: number;
  widthPct: number;
  isCompact: boolean;
  isMicro: boolean;
  isCurrentHour: boolean;
}

interface ScheduleDayColumn {
  dayIdx: number;
  dayNum: number;
  iso: string;
  abbr: string;
  fullName: string;
  isSat: boolean;
  isSun: boolean;
  isToday: boolean;
  blocks: ScheduleBlock[];
}

interface DragSelectionState {
  dayIdx: number;
  anchorHour: number;
  currentHour: number;
  laneTop: number;
}

@Component({
  selector: 'p3-schedule-view',
  standalone: true,
  imports: [P3ViewHeaderComponent, P3ModalComponent],
  templateUrl: './schedule-view.html',
  styleUrl: './schedule-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScheduleViewComponent {
  readonly store = inject(CalendarStoreService);
  private readonly clock = inject(ClockService);
  private readonly scrollContainer = viewChild<ElementRef<HTMLElement>>('schedScroll');

  readonly editMode = signal<boolean>(false);
  readonly dragState = signal<DragSelectionState | null>(null);
  readonly inspectedBlock = signal<ScheduleBlock | null>(null);

  readonly currentHour = computed(() => this.clock.snapshot().hours);

  constructor() {
    afterNextRender(() => {
      const el = this.scrollContainer()?.nativeElement;
      if (!el) return;
      const nowTop = this.nowLine().topPx;
      const target = Math.max(0, nowTop - Math.floor(el.clientHeight * 0.35));
      el.scrollTop = target;
    });
  }

  readonly hours = Array.from(
    { length: END_HOUR - START_HOUR + 1 },
    (_, i) => ({
      hour: START_HOUR + i,
      label: `${String(START_HOUR + i).padStart(2, '0')}:00`,
      halfLabel: `${String(START_HOUR + i).padStart(2, '0')}:30`,
    })
  );

  readonly bodyHeightPx = (END_HOUR - START_HOUR + 1) * ROW_HEIGHT_PX;

  readonly weekDates = computed(() =>
    getWeekDatesFromAnchor(
      this.store.currentYear(),
      this.store.currentMonth(),
      this.store.selectedDay()
    )
  );

  readonly halfHoursInUse = computed<Set<number>>(() => {
    const used = new Set<number>();
    const list = this.store.recurring().filter((r) => r.enabled);
    const eventsMap = this.store.events();
    const dates = this.weekDates();

    const markIfHalf = (timeStr?: string) => {
      if (!timeStr) return;
      const [hStr, mStr] = String(timeStr).split(':');
      const h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      if (!Number.isNaN(h) && !Number.isNaN(m) && m > 0) {
        used.add(h);
      }
    };

    dates.forEach((dObj, dayIdx) => {
      const iso = dateKey(dObj.getFullYear(), dObj.getMonth() + 1, dObj.getDate());
      list.forEach((rec) => {
        if (!this.store.isRecurringActiveOnDate(rec, iso)) return;
        this.store
          .getRecurringSlots(rec)
          .filter((s) => s.weekday === dayIdx)
          .forEach((slot) => {
            markIfHalf(slot.time);
            markIfHalf(slot.endTime);
          });
      });

      const dayEvent = eventsMap[iso];
      dayEvent?.agenda?.forEach((item) => markIfHalf(item.time));
    });

    return used;
  });

  readonly activeCount = computed(() =>
    this.columns().reduce((sum, col) => sum + col.blocks.length, 0)
  );

  readonly dragPreview = computed(() => {
    const d = this.dragState();
    if (!d) return null;
    const startH = Math.min(d.anchorHour, d.currentHour);
    const endH = Math.min(END_HOUR + 1, Math.max(d.anchorHour, d.currentHour) + 1);
    const topPx = (startH - START_HOUR) * ROW_HEIGHT_PX + 2;
    const heightPx = Math.max(ROW_HEIGHT_PX - 4, (endH - startH) * ROW_HEIGHT_PX - 4);
    const startStr = `${String(startH).padStart(2, '0')}:00`;
    const endStr = `${String(endH).padStart(2, '0')}:00`;
    const span = endH - startH;
    return {
      dayIdx: d.dayIdx,
      topPx,
      heightPx,
      label: `${startStr}–${endStr}`,
      spanLabel: span === 1 ? '1 h · Clic para confirmar' : `${span} h · Clic para confirmar`,
    };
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

      const dayLabel = `${WEEKDAYS_FULL[dayIdx] ?? ''} ${dayNum} ${(MONTH_SHORT[m - 1] ?? '').toUpperCase()}`;

      const rawBlocks: {
        key: string;
        id: string;
        isEvent: boolean;
        iso?: string;
        eventIdx?: number;
        title: string;
        sub: string;
        timeRange: string;
        dayLabel: string;
        durationLabel?: string;
        type: EventAccentType;
        modality?: ActivityModality;
        startMin: number;
        endMin: number;
        topPx: number;
        heightPx: number;
        isCompact: boolean;
        isMicro: boolean;
        isCurrentHour: boolean;
      }[] = [];

      // 1) Recurring schedule activities active on this date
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
              20,
              ((clampedEnd - clampedStart) / 60) * ROW_HEIGHT_PX - 2
            );

            rawBlocks.push({
              key: `rec__${rec.id}__${dayIdx}__${sIdx}__${slot.time}`,
              id: rec.id,
              isEvent: false,
              title: rec.title,
              sub: rec.sub,
              timeRange: slot.endTime ? `${slot.time}–${slot.endTime}` : slot.time,
              dayLabel,
              durationLabel: this.formatDurationLabel(rec.durationMode, rec.startDate, rec.endDate),
              type: rec.type,
              modality: rec.modality,
              startMin: clampedStart,
              endMin: clampedEnd,
              topPx,
              heightPx,
              isCompact: heightPx < 48,
              isMicro: heightPx < 34,
              isCurrentHour: isToday && nowMin >= startMin && nowMin < endMin,
            });
          });
      });

      // 2) Punctual events/activities scheduled on this exact date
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
            dayLabel,
            type: dayEvent.type || 'cyan',
            startMin: clampedStart,
            endMin: clampedEnd,
            topPx,
            heightPx,
            isCompact: heightPx < 48,
            isMicro: heightPx < 34,
            isCurrentHour: isToday && nowMin >= startMin && nowMin < endMin,
          });
        });
      }

      rawBlocks.sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

      // Greedy cluster-based column packing (no dead gaps when blocks don't overlap each other)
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
            dayLabel: item.dayLabel,
            durationLabel: item.durationLabel,
            type: item.type,
            modality: item.modality,
            topPx: item.topPx,
            heightPx: item.heightPx,
            leftPct: colIdx * widthPct,
            widthPct,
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
        fullName: WEEKDAYS_FULL[dayIdx] ?? '',
        isSat: dayIdx === 5,
        isSun: dayIdx === 6,
        isToday,
        blocks,
      };
    });
  });

  readonly nowLine = computed(() => {
    const snap = this.clock.snapshot();
    const totalMin = snap.hours * 60 + snap.minutes;
    const minVisible = START_HOUR * 60;
    const maxVisible = (END_HOUR + 1) * 60;
    const label = `${String(snap.hours).padStart(2, '0')}:${String(snap.minutes).padStart(2, '0')}`;
    return {
      visible: true,
      label,
      topPx:
        ((Math.max(minVisible, Math.min(maxVisible, totalMin)) - minVisible) / 60) * ROW_HEIGHT_PX,
    };
  });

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
    this.dragState.set(null);
  }

  toggleEditMode(): void {
    this.editMode.update((v) => !v);
    this.dragState.set(null);
  }

  onAddActivity(): void {
    this.store.openEventModal({ isRecurring: true });
  }

  onBlockClick(event: MouseEvent, blk: ScheduleBlock): void {
    event.stopPropagation();
    if (this.editMode()) {
      this.openBlockEditor(blk);
      return;
    }
    this.inspectedBlock.set(blk);
  }

  onBlockDoubleClick(event: MouseEvent, blk: ScheduleBlock): void {
    event.stopPropagation();
    this.inspectedBlock.set(null);
    this.openBlockEditor(blk);
  }

  closeBlockDetail(): void {
    this.inspectedBlock.set(null);
  }

  editInspectedBlock(): void {
    const blk = this.inspectedBlock();
    if (!blk) return;
    this.inspectedBlock.set(null);
    this.openBlockEditor(blk);
  }

  private openBlockEditor(blk: ScheduleBlock): void {
    if (blk.isEvent && blk.iso && blk.eventIdx !== undefined) {
      this.store.editEventItem(blk.iso, blk.eventIdx);
      return;
    }
    this.store.editRecurringActivity(blk.id);
  }

  onQuickDeleteBlock(event: MouseEvent, blk: ScheduleBlock): void {
    event.stopPropagation();
    if (blk.isEvent && blk.iso && blk.eventIdx !== undefined) {
      this.store.requestDeleteEventItem(blk.iso, blk.eventIdx);
      return;
    }
    this.store.deleteRecurringActivity(blk.id);
  }

  onLaneClick(event: MouseEvent, dayIdx: number): void {
    if (!this.editMode()) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('.sched-block')) return;

    const lane = event.currentTarget as HTMLElement | null;
    if (!lane) return;
    const rect = lane.getBoundingClientRect();
    const relY = Math.max(0, event.clientY - rect.top);
    const hour = Math.max(
      START_HOUR,
      Math.min(END_HOUR, Math.floor(relY / ROW_HEIGHT_PX) + START_HOUR)
    );

    const current = this.dragState();

    // 1st click (or switching to another weekday): start selection and follow pointer
    if (!current || current.dayIdx !== dayIdx) {
      this.dragState.set({
        dayIdx,
        anchorHour: hour,
        currentHour: hour,
        laneTop: rect.top,
      });
      return;
    }

    // 2nd click on the same weekday: confirm range and open modal
    const startH = Math.min(current.anchorHour, hour);
    const endH = Math.min(END_HOUR + 1, Math.max(current.anchorHour, hour) + 1);
    this.dragState.set(null);

    const startStr = `${String(startH).padStart(2, '0')}:00`;
    const endStr = endH >= 24 ? '23:59' : `${String(endH).padStart(2, '0')}:00`;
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

  @HostListener('window:pointermove', ['$event'])
  onWindowPointerMove(event: PointerEvent): void {
    const current = this.dragState();
    if (!current) return;
    const relY = event.clientY - current.laneTop;
    const nextHour = Math.max(
      START_HOUR,
      Math.min(END_HOUR, Math.floor(relY / ROW_HEIGHT_PX) + START_HOUR)
    );
    if (nextHour !== current.currentHour) {
      this.dragState.set({ ...current, currentHour: nextHour });
    }
  }

  @HostListener('window:keydown.escape')
  onEscapeCancel(): void {
    if (this.inspectedBlock()) {
      this.inspectedBlock.set(null);
      return;
    }
    if (this.dragState()) {
      this.dragState.set(null);
    }
  }

  private formatDurationLabel(
    mode?: RecurringDurationMode,
    startDate?: string,
    endDate?: string
  ): string {
    if (!mode || mode === 'forever') return 'Para siempre';
    if (mode === 'semester') return 'Todo el semestre';
    const fmt = (iso?: string) => {
      if (!iso) return '';
      const [, m, d] = iso.split('-').map(Number);
      return `${d} ${MONTH_SHORT[(m || 1) - 1] ?? ''}`;
    };
    if (startDate && endDate) return `${fmt(startDate)} – ${fmt(endDate)}`;
    if (startDate) return `Desde ${fmt(startDate)}`;
    if (endDate) return `Hasta ${fmt(endDate)}`;
    return 'Para siempre';
  }

  onSlotDoubleClick(dayIdx: number, hour: number): void {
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
