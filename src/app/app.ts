import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
} from '@angular/core';
import { CalendarStoreService } from './core/services/calendar-store.service';
import { isTauriRuntime } from './core/services/desktop-updater.service';
import { PwaService } from './core/services/pwa.service';
import { CalendarViewComponent } from './features/calendar/calendar-view/calendar-view';
import { HudPanelComponent } from './features/hud-panel/hud-panel';
import { AuthModalComponent } from './features/modals/auth-modal/auth-modal';
import { DeleteConfirmModalComponent } from './features/modals/delete-confirm-modal/delete-confirm-modal';
import { EventModalComponent } from './features/modals/event-modal/event-modal';
import { EventsManagerModalComponent } from './features/modals/events-manager-modal/events-manager-modal';
import { OnboardingModalComponent } from './features/modals/onboarding-modal/onboarding-modal';
import { ResetModalComponent } from './features/modals/reset-modal/reset-modal';
import { SettingsModalComponent } from './features/modals/settings-modal/settings-modal';
import { SubjectModalComponent } from './features/modals/subject-modal/subject-modal';
import { ScheduleViewComponent } from './features/schedule/schedule-view';
import { SemesterViewComponent } from './features/semester/semester-view';
import { SidebarComponent } from './features/sidebar/sidebar';
import { SubjectsViewComponent } from './features/subjects/subjects-view';
import { TasksViewComponent } from './features/tasks/tasks-view';
import { NotificationOverlayComponent } from './shared/components/notification-overlay/notification-overlay';
import { UpdateBannerComponent } from './shared/components/update-banner/update-banner';

@Component({
  selector: 'p3-root',
  standalone: true,
  imports: [
    SidebarComponent,
    HudPanelComponent,
    CalendarViewComponent,
    ScheduleViewComponent,
    SubjectsViewComponent,
    TasksViewComponent,
    SemesterViewComponent,
    EventModalComponent,
    EventsManagerModalComponent,
    DeleteConfirmModalComponent,
    SubjectModalComponent,
    SettingsModalComponent,
    AuthModalComponent,
    OnboardingModalComponent,
    ResetModalComponent,
    UpdateBannerComponent,
    NotificationOverlayComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  readonly store = inject(CalendarStoreService);
  private readonly pwa = inject(PwaService);

  constructor() {
    void this.pwa;
    this.store.appScale.set(1);
    document.body.classList.remove('is-scaled');
    void this.store.handleAuthCallbackFromUrl();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('previewOnboarding') === '1') {
        this.store.onboardingModalOpen.set(true);
      }
    }
  }

  @HostListener('window:contextmenu', ['$event'])
  onContextMenu(event: MouseEvent): void {
    if (!isTauriRuntime()) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [contenteditable="true"]')) {
      return;
    }
    event.preventDefault();
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (isTauriRuntime()) {
      const key = event.key.toLowerCase();
      if (
        (event.ctrlKey && (key === 'p' || key === 's' || key === 'u')) ||
        (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight'))
      ) {
        event.preventDefault();
        return;
      }
    }

    if (event.key === 'Escape') {
      if (this.store.resetModalOpen()) {
        this.store.closeResetModal();
        return;
      }
      if (this.store.pendingDeleteEvent()) {
        this.store.cancelDeleteEventItem();
        return;
      }
      this.store.closeModals();
    }
  }
}
