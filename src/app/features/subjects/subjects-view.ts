import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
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

  formatSchedule(slots: string[]): string {
    if (!slots?.length) return 'Por definir';
    const times = new Set<string>();
    const days: string[] = [];
    for (const s of slots) {
      const parts = s.trim().split(/\s+/);
      if (parts.length === 2) {
        const day = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
        days.push(day);
        times.add(parts[1]);
      } else {
        return slots.join(', ');
      }
    }
    if (times.size === 1) {
      return `${days.join(', ')} ${Array.from(times)[0]}`;
    }
    return slots.join(', ');
  }

  isUrgentSubject(subjectName: string): boolean {
    return this.store
      .tasks()
      .some((t) => !t.done && t.urgent && t.subject.toLowerCase() === subjectName.toLowerCase());
  }

  urgentLabelFor(subjectName: string, fallbackNext: string): string {
    const task = this.store
      .tasks()
      .find((t) => !t.done && t.urgent && t.subject.toLowerCase() === subjectName.toLowerCase());
    if (!task) return fallbackNext;
    const shortTitle = fallbackNext.split('·')[0].trim();
    return shortTitle ? `${shortTitle} · ${task.due}` : task.due;
  }
}
