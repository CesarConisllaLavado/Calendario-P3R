// Creado: 2026-12-13 22:15
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DesktopUpdaterService } from '../../../core/services/desktop-updater.service';

@Component({
  selector: 'p3-update-banner',
  standalone: true,
  templateUrl: './update-banner.html',
  styleUrl: './update-banner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdateBannerComponent {
  readonly updater = inject(DesktopUpdaterService);
}
