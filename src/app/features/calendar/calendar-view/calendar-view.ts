import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { P3ViewHeaderComponent } from '../../../shared/components/p3-view-header/p3-view-header';
import { MonthGridComponent } from '../month-grid/month-grid';
import { WeekGridComponent } from '../week-grid/week-grid';

@Component({
  selector: 'p3-calendar-view',
  standalone: true,
  imports: [P3ViewHeaderComponent, MonthGridComponent, WeekGridComponent],
  templateUrl: './calendar-view.html',
  styleUrl: './calendar-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarViewComponent {
  readonly store = inject(CalendarStoreService);

  readonly activeRecurringCount = computed(
    () => this.store.recurring().filter((r) => r.enabled).length
  );
}
