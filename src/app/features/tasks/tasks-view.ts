import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TaskFilter } from '../../core/models/calendar.models';
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

@Component({
  selector: 'p3-tasks-view',
  standalone: true,
  imports: [FormsModule, P3ViewHeaderComponent],
  templateUrl: './tasks-view.html',
  styleUrl: './tasks-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TasksViewComponent {
  readonly store = inject(CalendarStoreService);

  readonly filters: readonly { id: TaskFilter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'exam', label: 'Exámenes' },
    { id: 'delivery', label: 'Entregas' },
    { id: 'done', label: 'Listos' },
  ];

  readonly quickBarOpen = signal(false);
  readonly quickTitleInput = viewChild<ElementRef<HTMLInputElement>>('quickTitleInput');

  quickTitle = '';
  quickSubject = 'Cálculo II|crimson|exam';
  quickDue = '04 nov';

  readonly activeCountLabel = computed(() =>
    String(this.store.activeTasksCount()).padStart(2, '0')
  );

  toggleQuickBar(): void {
    this.quickBarOpen.update((open) => !open);
    if (this.quickBarOpen()) {
      setTimeout(() => this.quickTitleInput()?.nativeElement.focus(), 20);
    }
  }

  submitQuickTask(): void {
    if (!this.quickTitle.trim()) return;
    this.store.addTask(this.quickTitle, this.quickSubject, this.quickDue);
    this.quickTitle = '';
    this.quickBarOpen.set(false);
  }
}
