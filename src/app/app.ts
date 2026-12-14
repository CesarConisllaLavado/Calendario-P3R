import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
} from '@angular/core';
import { CalendarStoreService } from './core/services/calendar-store.service';
import { PwaService } from './core/services/pwa.service';
import { CalendarViewComponent } from './features/calendar/calendar-view/calendar-view';
import { HudPanelComponent } from './features/hud-panel/hud-panel';
import { AuthModalComponent } from './features/modals/auth-modal/auth-modal';
import { EventModalComponent } from './features/modals/event-modal/event-modal';
import { SettingsModalComponent } from './features/modals/settings-modal/settings-modal';
import { SubjectModalComponent } from './features/modals/subject-modal/subject-modal';
import { SemesterViewComponent } from './features/semester/semester-view';
import { SidebarComponent } from './features/sidebar/sidebar';
import { SubjectsViewComponent } from './features/subjects/subjects-view';
import { TasksViewComponent } from './features/tasks/tasks-view';
import { UpdateBannerComponent } from './shared/components/update-banner/update-banner';

@Component({
  selector: 'p3-root',
  standalone: true,
  imports: [
    SidebarComponent,
    HudPanelComponent,
    CalendarViewComponent,
    SubjectsViewComponent,
    TasksViewComponent,
    SemesterViewComponent,
    EventModalComponent,
    SubjectModalComponent,
    SettingsModalComponent,
    AuthModalComponent,
    UpdateBannerComponent,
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
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.store.closeModals();
    }
  }
}
