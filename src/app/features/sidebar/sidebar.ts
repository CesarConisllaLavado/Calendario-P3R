import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NAV_ITEMS } from '../../core/constants/defaults';
import { NavView } from '../../core/models/calendar.models';
import { AuthService } from '../../core/services/auth.service';
import { CalendarStoreService } from '../../core/services/calendar-store.service';

@Component({
  selector: 'p3-sidebar',
  standalone: true,
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  readonly store = inject(CalendarStoreService);
  readonly auth = inject(AuthService);
  readonly navItems = NAV_ITEMS;
  readonly hoveredNav = signal<NavView | null>(null);

  readonly focusedNav = computed(() => this.hoveredNav() ?? this.store.currentView());

  readonly focusedIndex = computed(() => {
    const id = this.focusedNav();
    const idx = this.navItems.findIndex((item) => item.id === id);
    return idx >= 0 ? idx : 0;
  });

  readonly whiteBarTransform = computed(() => {
    const y = this.focusedIndex() * 48;
    return `translate3d(0, ${y}px, 0) rotate(-1deg)`;
  });

  readonly redBarTransform = computed(() => {
    const y = this.focusedIndex() * 48;
    return `translate3d(4px, ${y - 4}px, 0) rotate(-1deg)`;
  });

  readonly showGuestNudge = computed(
    () => !this.auth.isAuthenticated() && !this.auth.guestNudgeDismissed()
  );

  onFooterAction(): void {
    if (this.auth.isAuthenticated()) {
      this.store.openSettingsModal();
    } else {
      this.store.openAuthModal('login');
    }
  }

  onFooterKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.onFooterAction();
    }
  }
}
