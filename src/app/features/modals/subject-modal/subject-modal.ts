import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccentType } from '../../../core/models/calendar.models';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

@Component({
  selector: 'p3-subject-modal',
  standalone: true,
  imports: [FormsModule, P3ModalComponent],
  templateUrl: './subject-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubjectModalComponent {
  readonly store = inject(CalendarStoreService);

  code = '';
  name = '';
  prof = '';
  type: AccentType = 'cyan';
  schedule = '';

  readonly modalTitle = computed(() =>
    this.store.editingSubjectIdx() !== null ? 'Editar Materia' : 'Nueva Materia'
  );

  constructor() {
    effect(() => {
      if (this.store.subjectModalOpen()) {
        const idx = this.store.editingSubjectIdx();
        const existing = idx !== null ? this.store.subjects()[idx] : null;
        if (existing) {
          this.code = existing.code;
          this.name = existing.name;
          this.prof = existing.prof;
          this.type = existing.type || 'cyan';
          this.schedule = (existing.slots || []).join(', ');
        } else {
          this.code = '';
          this.name = '';
          this.prof = '';
          this.type = 'cyan';
          this.schedule = '';
        }
      }
    });
  }

  onSubmit(): void {
    this.store.saveSubject({
      code: this.code,
      name: this.name,
      prof: this.prof,
      type: this.type,
      schedule: this.schedule,
    });
  }
}
