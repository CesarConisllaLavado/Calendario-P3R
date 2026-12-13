import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  viewChild,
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
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements AfterViewInit {
  readonly store = inject(CalendarStoreService);
  private readonly pwa = inject(PwaService);
  private readonly viewportRef = viewChild<ElementRef<HTMLDivElement>>('appViewport');

  constructor() {
    void this.pwa;
  }

  ngAfterViewInit(): void {
    this.updateViewportScale();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.updateViewportScale();
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.store.closeModals();
    }
  }

  private updateViewportScale(): void {
    const vp = this.viewportRef()?.nativeElement;
    if (!vp) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw <= 1380) {
      const scale = Math.min(vw / 1440, vh / 810);
      this.store.appScale.set(scale);
      document.body.classList.add('is-scaled');
      vp.style.width = `${(vw / scale).toFixed(2)}px`;
      vp.style.height = `${(vh / scale).toFixed(2)}px`;
      vp.style.transform = `scale(${scale.toFixed(5)})`;
    } else {
      this.store.appScale.set(1);
      document.body.classList.remove('is-scaled');
      vp.style.width = '';
      vp.style.height = '';
      vp.style.transform = '';
    }
  }
}
