// Creado: 2026-12-14 08:48
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

@Component({
  selector: 'p3-onboarding-modal',
  standalone: true,
  imports: [P3ModalComponent],
  templateUrl: './onboarding-modal.html',
  styleUrl: './onboarding-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnboardingModalComponent {
  readonly store = inject(CalendarStoreService);
}
