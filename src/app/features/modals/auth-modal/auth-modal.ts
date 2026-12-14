import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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

  readonly loading = signal<boolean>(false);
  readonly googleLoading = signal<boolean>(false);
  readonly errorMsg = signal<string>('');
  readonly sentEmail = signal<string>('');
  readonly sentMessage = signal<string>('');
  readonly devMagicLink = signal<string>('');

  email = '';

  constructor() {
    effect(() => {
      if (this.store.authModalOpen()) {
        const pendingErr = this.auth.consumePendingAuthError();
        this.errorMsg.set(pendingErr);
        this.loading.set(false);
        this.googleLoading.set(false);
        this.sentEmail.set('');
        this.sentMessage.set('');
        this.devMagicLink.set('');
      }
    });
  }

  onContinueWithGoogle(): void {
    if (this.loading() || this.googleLoading()) return;
    this.errorMsg.set('');
    this.googleLoading.set(true);
    const apiBase = this.cloudSync.getApiBase();
    window.location.href = this.auth.getGoogleAuthUrl(apiBase);
  }

  async onSendMagicLink(): Promise<void> {
    if (this.loading() || this.googleLoading()) return;
    const cleanEmail = this.email.trim();
    if (!cleanEmail) {
      this.errorMsg.set('Ingresa un correo electrónico válido');
      return;
    }

    this.errorMsg.set('');
    this.loading.set(true);

    const apiBase = this.cloudSync.getApiBase();
    const res = await this.auth.requestMagicLink(cleanEmail, apiBase);

    this.loading.set(false);
    if (!res.ok) {
      this.errorMsg.set(res.error || 'No se pudo enviar el enlace de acceso');
      return;
    }

    this.sentEmail.set(cleanEmail);
    this.sentMessage.set(
      res.message || 'Te enviamos un enlace de acceso a tu correo. Revisa tu bandeja de entrada.'
    );
    this.devMagicLink.set(res.devMagicLink || '');
  }

  resetSentState(): void {
    this.sentEmail.set('');
    this.sentMessage.set('');
    this.devMagicLink.set('');
    this.errorMsg.set('');
  }
}
