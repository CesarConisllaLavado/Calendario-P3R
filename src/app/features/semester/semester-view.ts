import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { PwaService } from '../../core/services/pwa.service';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

@Component({
  selector: 'p3-semester-view',
  standalone: true,
  imports: [P3ViewHeaderComponent],
  templateUrl: './semester-view.html',
  styleUrl: './semester-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SemesterViewComponent {
  readonly store = inject(CalendarStoreService);
  readonly pwa = inject(PwaService);

  readonly subjectsCountPadded = computed(() =>
    String(this.store.subjects().length).padStart(2, '0')
  );

  readonly upcomingHitosCountPadded = computed(() =>
    String(this.store.upcomingMilestones().length).padStart(2, '0')
  );

  readonly nextHitoNote = computed(() => {
    const first = this.store.upcomingMilestones()[0];
    return first ? `Próx: ${first.name}` : 'Sin hitos próximos';
  });
}
