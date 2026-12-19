import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AgendaItem } from '../../core/models/calendar.models';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { ClockService } from '../../core/services/clock.service';
import { P3ProgressBarComponent } from '../../shared/components/p3-progress-bar/p3-progress-bar';

@Component({
  selector: 'p3-hud-panel',
  standalone: true,
  imports: [P3ProgressBarComponent],
  templateUrl: './hud-panel.html',
  styleUrl: './hud-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HudPanelComponent {
  readonly store = inject(CalendarStoreService);
  readonly clock = inject(ClockService);

  readonly agendaItems = computed(() => this.store.activeDayEvent()?.agenda ?? []);

  readonly eventSummary = computed(() => {
    const count = this.agendaItems().length;
    if (count === 0) return 'Día libre';
    const noun = this.store.calLayer() === 'recurring' ? 'actividad' : 'evento';
    const plural = this.store.calLayer() === 'recurring' ? 'actividades' : 'eventos';
    return count === 1 ? `1 ${noun}` : `${count} ${plural}`;
  });

  readonly isLongWeekday = computed(() => this.store.activeDayWeekday().length >= 9);

  readonly topUpcoming = computed(() => this.store.upcomingForActiveDay().slice(0, 3));

  isCurrentHourItem(timeStr: string): boolean {
    if (!this.store.isActiveDayRealToday()) return false;
    const eventHour = parseInt(String(timeStr).split(':')[0], 10);
    return !Number.isNaN(eventHour) && eventHour === this.clock.snapshot().hours;
  }

  onEditAgendaItem(item: AgendaItem, fallbackIdx: number): void {
    if (item.recurringId) {
      this.store.editRecurringActivity(item.recurringId);
      return;
    }
    this.store.editEventItem(this.store.activeDateIso(), item.eventIdx ?? fallbackIdx);
  }

  onDeleteAgendaItem(item: AgendaItem, fallbackIdx: number): void {
    if (item.recurringId) {
      this.store.deleteRecurringActivity(item.recurringId);
      return;
    }
    this.store.requestDeleteEventItem(this.store.activeDateIso(), item.eventIdx ?? fallbackIdx);
  }
}
