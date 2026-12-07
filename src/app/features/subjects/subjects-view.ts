import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { EventAccentType, Subject } from '../../core/models/calendar.models';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { P3ProgressBarComponent } from '../../shared/components/p3-progress-bar/p3-progress-bar';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

@Component({
  selector: 'p3-subjects-view',
  standalone: true,
  imports: [P3ViewHeaderComponent, P3ProgressBarComponent],
  templateUrl: './subjects-view.html',
  styleUrl: './subjects-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubjectsViewComponent {
  readonly store = inject(CalendarStoreService);

  readonly countLabel = computed(() =>
    String(this.store.subjects().length).padStart(2, '0')
  );

  openQuickEvent(subject: Subject): void {
    const parts = subject.prof.split('·');
    const room = parts[1] ? parts[1].trim() : subject.prof;
    const validType: EventAccentType =
      subject.type === 'magenta' ? 'cyan' : subject.type;
    this.store.openEventModal({
      title: subject.name,
      sub: room,
      type: validType,
    });
  }
}
