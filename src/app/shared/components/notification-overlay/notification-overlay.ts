// Creado: 2026-12-16 22:26
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'p3-notification-overlay',
  standalone: true,
  templateUrl: './notification-overlay.html',
  styleUrl: './notification-overlay.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationOverlayComponent {
  readonly notifications = inject(NotificationService);
}
