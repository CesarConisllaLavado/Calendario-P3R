import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthModalTab } from '../../../core/models/calendar.models';
import { AuthService } from '../../../core/services/auth.service';
import { CalendarStoreService } from '../../../core/services/calendar-store.service';
import { CloudSyncService } from '../../../core/services/cloud-sync.service';
import { P3ModalComponent } from '../../../shared/components/p3-modal/p3-modal';

@Component({
  selector: 'p3-auth-modal',
  standalone: true,
  imports: [FormsModule, P3ModalComponent],
  templateUrl: './auth-modal.html',
  styleUrl: './auth-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthModalComponent {
  readonly store = inject(CalendarStoreService);
  private readonly auth = inject(AuthService);
  private readonly cloudSync = inject(CloudSyncService);

  readonly tab = signal<AuthModalTab>('login');
  readonly loading = signal<boolean>(false);
  readonly errorMsg = signal<string>('');

  name = '';
  email = '';
  password = '';

  readonly modalTitle = computed(() =>
    this.tab() === 'register' ? 'Crear Cuenta' : 'Iniciar Sesión'
  );

  constructor() {
    effect(() => {
      if (this.store.authModalOpen()) {
        this.tab.set(this.store.authModalTab());
        this.errorMsg.set('');
        this.loading.set(false);
        this.password = '';
      }
    });
  }

  switchTab(next: AuthModalTab): void {
    this.tab.set(next);
    this.errorMsg.set('');
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return;
    this.errorMsg.set('');
    this.loading.set(true);

    const apiBase = this.cloudSync.getApiBase();
    const res =
      this.tab() === 'register'
        ? await this.auth.register(this.name, this.email, this.password, apiBase)
        : await this.auth.login(this.email, this.password, apiBase);

    this.loading.set(false);
    if (!res.ok) {
      this.errorMsg.set(res.error || 'No se pudo completar el acceso');
      return;
    }

    this.name = '';
    this.email = '';
    this.password = '';
    await this.store.completeAuthSync();
  }
}
