import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SemesterMilestone } from '../../core/models/calendar.models';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { isTauriRuntime } from '../../core/services/desktop-updater.service';
import { P3ProgressBarComponent } from '../../shared/components/p3-progress-bar/p3-progress-bar';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

@Component({
  selector: 'p3-semester-view',
  standalone: true,
  imports: [P3ViewHeaderComponent, P3ProgressBarComponent],
  templateUrl: './semester-view.html',
  styleUrl: './semester-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SemesterViewComponent {
  readonly store = inject(CalendarStoreService);
  readonly isDesktop = isTauriRuntime();
  readonly releasesUrl = 'https://github.com/CesarConisllaLavado/Calendario-P3R/releases/latest';

  private readonly nextUpcomingKey = computed(() => {
    const first = this.store.upcomingMilestones()[0];
    return first ? `${first.y}-${first.m}-${first.d}-${first.name}` : null;
  });

  isNextUpcoming(h: SemesterMilestone): boolean {
    const key = `${h.y}-${h.m}-${h.d}-${h.name}`;
    return key === this.nextUpcomingKey();
  }
}
