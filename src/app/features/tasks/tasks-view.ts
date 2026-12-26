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
import { CalendarStoreService } from '../../core/services/calendar-store.service';
import { P3ModalComponent } from '../../shared/components/p3-modal/p3-modal';
import { P3ViewHeaderComponent } from '../../shared/components/p3-view-header/p3-view-header';

@Component({
  selector: 'p3-tasks-view',
  standalone: true,
  imports: [FormsModule, P3ViewHeaderComponent, P3ModalComponent],
  templateUrl: './tasks-view.html',
  styleUrl: './tasks-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TasksViewComponent {
  readonly store = inject(CalendarStoreService);

  readonly quickBarOpen = signal(false);
  readonly confirmDelete = signal(false);
  readonly quickTitleInput = viewChild<ElementRef<HTMLInputElement>>('quickTitleInput');

  quickTitle = '';
  quickSubject = 'Cálculo II|crimson|delivery';
  quickDue = '';

  editTitle = '';
  editSubject = '';
  editDue = '';
  editUrgent = false;

  readonly activeTasks = computed(() => this.store.tasks().filter((t) => !t.done));
  readonly doneTasks = computed(() => this.store.tasks().filter((t) => t.done));

  readonly activeCountLabel = computed(() =>
    String(this.activeTasks().length).padStart(2, '0')
  );

  toggleQuickBar(): void {
    this.quickBarOpen.update((open) => !open);
    if (this.quickBarOpen()) {
      const firstSub = this.store.subjects()[0];
      if (firstSub) {
        this.quickSubject = `${firstSub.name}|${firstSub.type}|delivery`;
      }
      setTimeout(() => this.quickTitleInput()?.nativeElement.focus(), 20);
    }
  }

  submitQuickTask(): void {
    if (!this.quickTitle.trim()) return;
    this.store.addTask(this.quickTitle, this.quickSubject, this.quickDue || 'Sin fecha');
    this.quickTitle = '';
    this.quickDue = '';
    this.quickBarOpen.set(false);
  }

  openEditTask(taskId: string): void {
    const task = this.store.tasks().find((t) => t.id === taskId);
    if (!task) return;
    this.editTitle = task.title;
    this.editSubject = task.subject;
    this.editDue = task.due;
    this.editUrgent = Boolean(task.urgent);
    this.confirmDelete.set(false);
    this.store.openTaskModal(taskId);
  }

  closeEditTask(): void {
    this.confirmDelete.set(false);
    this.store.editingTaskId.set(null);
  }

  saveEditTask(): void {
    const id = this.store.editingTaskId();
    if (!id) return;
    this.store.updateTask(id, {
      title: this.editTitle,
      subject: this.editSubject,
      due: this.editDue,
      urgent: this.editUrgent,
    });
    this.confirmDelete.set(false);
  }

  confirmDeleteTask(): void {
    const id = this.store.editingTaskId();
    if (!id) return;
    this.store.deleteTask(id);
    this.closeEditTask();
  }

  subjectOptionsInclude(name: string): boolean {
    return this.store.subjects().some((s) => s.name === name);
  }
}
